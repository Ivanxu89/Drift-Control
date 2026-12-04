import {
  Building25D,
  CarBodyId,
  CityBlockRect,
  CityGridData,
  CityObstacle,
  CityZone,
  MountainZone,
  OverheadSignal,
  ParkedCar,
  RoadCrosswalk,
  Roundabout,
  SidewalkPedestrian,
  StreetKind,
  StreetLamp,
  TrackPoint,
  TrackProp,
  TrackTheme,
} from './types';

/**
 * Free-roam city: 12×12 blocks with boulevards, avenues and narrow streets,
 * roundabouts, parks, parking lots, plazas and a winding mountain road to the east.
 */

function seededRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Open (non looping) Catmull-Rom road resampled every `stepDist` units */
function buildOpenSpline(cp: Array<[number, number]>, stepDist = 10): TrackPoint[] {
  const ext = [cp[0], ...cp, cp[cp.length - 1]];
  const dense: Array<{ x: number; y: number }> = [];
  for (let i = 1; i < ext.length - 2; i++) {
    const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
    for (let j = 0; j < 32; j++) {
      const t = j / 32;
      dense.push({ x: catmullRom(p0[0], p1[0], p2[0], p3[0], t), y: catmullRom(p0[1], p1[1], p2[1], p3[1], t) });
    }
  }
  dense.push({ x: cp[cp.length - 1][0], y: cp[cp.length - 1][1] });
  const uni = [dense[0]];
  let acc = 0;
  for (let i = 1; i < dense.length; i++) {
    acc += Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y);
    if (acc >= stepDist) {
      uni.push(dense[i]);
      acc = 0;
    }
  }
  return uni.map((p, i) => {
    const a = uni[Math.max(0, i - 1)];
    const b = uni[Math.min(uni.length - 1, i + 1)];
    return { x: p.x, y: p.y, heading: Math.atan2(b.x - a.x, -(b.y - a.y)) };
  });
}

export function distToPolyline(x: number, y: number, pts: TrackPoint[], step = 1): { dist: number; idx: number } {
  let best = Infinity;
  let idx = 0;
  for (let i = 0; i < pts.length; i += step) {
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) {
      best = d;
      idx = i;
    }
  }
  return { dist: Math.sqrt(best), idx };
}

export const STREET_WIDTH: Record<StreetKind, number> = { boulevard: 196, avenue: 148, street: 112 };

export interface ParkingLayout {
  cols: number[];
  rows: Array<{ y: number; facing: number }>;
  stallW: number;
  stallD: number;
}

/** Stall grid of a parking lot (shared by the generator and the renderer) */
export function parkingLayout(z: CityZone): ParkingLayout {
  const stallW = 32;
  const stallD = 54;
  const count = Math.max(2, Math.floor((z.w - 30) / stallW));
  const x0 = z.x - (count * stallW) / 2 + stallW / 2;
  const cols = Array.from({ length: count }, (_, i) => x0 + i * stallW);
  const top = z.y - z.d / 2;
  const bottom = z.y + z.d / 2;
  return {
    cols,
    rows: [
      { y: top + 10 + stallD / 2, facing: 0 },
      { y: bottom - 10 - stallD / 2, facing: Math.PI },
    ],
    stallW,
    stallD,
  };
}

export function generateCityGrid(theme: TrackTheme, signs: string[], seed: number): CityGridData {
  const rng = seededRng(seed);
  const cellSize = 520;
  const gridMinIndex = -6;
  const gridMaxIndex = 6;
  const streetWidth = STREET_WIDTH.avenue;
  const apronGap = 28;

  const streetCoords: number[] = [];
  for (let i = gridMinIndex; i <= gridMaxIndex; i++) streetCoords.push(i * cellSize);
  const N = streetCoords.length;
  const centerIdx = -gridMinIndex;

  const streetKinds: StreetKind[] = streetCoords.map((_, i) =>
    i % 3 === 0 ? 'boulevard' : i % 3 === 1 ? 'avenue' : 'street'
  );
  const streetWidths = streetKinds.map((k) => STREET_WIDTH[k]);

  const blocks: CityBlockRect[] = [];
  const buildings: Building25D[] = [];
  const lamps: StreetLamp[] = [];
  const props: TrackProp[] = [];
  const crosswalks: RoadCrosswalk[] = [];
  const overheadSignals: OverheadSignal[] = [];
  const parkedCars: ParkedCar[] = [];
  const pedestrians: SidewalkPedestrian[] = [];
  const coinSeeds: Array<{ x: number; y: number; idx: number }> = [];
  const zones: CityZone[] = [];
  const obstacles: CityObstacle[] = [];
  const roundabouts: Roundabout[] = [];

  const roofTypes: Building25D['roofFeature'][] = ['ac', 'vents', 'billboard', 'helipad'];
  const parkedModels: CarBodyId[] = ['relampago', 'sombra', 'vipera', 'kitsune'];
  const parkedColors = ['#EAB308', '#16A34A', '#3B82F6', '#94A3B8', '#DC2626', '#F8FAFC', '#0F172A'];
  const shirtColors = ['#22D3EE', '#F59E0B', '#E11D48', '#E2E8F0', '#34D399'];
  const treeGreens = ['#1F4D2A', '#2E6F3E', '#24583A'];

  const addBuilding = (x: number, y: number, w: number, d: number, height: number) => {
    buildings.push({
      x,
      y,
      w,
      d,
      height,
      paletteIdx: Math.floor(rng() * theme.buildingPalettes.length),
      hasNeonSign: rng() < 0.42,
      neonText: signs[Math.floor(rng() * signs.length)],
      neonColor: rng() < 0.5 ? theme.neonPrimary : theme.neonSecondary,
      roofFeature: roofTypes[Math.floor(rng() * (height > 180 ? 4 : 3))],
      windowRows: 3 + Math.floor(rng() * 4),
      windowCols: 3 + Math.floor(rng() * 2),
      seed: rng(),
    });
  };
  const addTree = (x: number, y: number, r = 9) => {
    props.push({ x, y, kind: 'trees', angle: rng() * Math.PI, variant: rng(), color: treeGreens[Math.floor(rng() * 3)] });
    obstacles.push({ x, y, r });
  };
  const addParked = (x: number, y: number, angle: number) => {
    parkedCars.push({
      x,
      y,
      angle,
      carId: parkedModels[Math.floor(rng() * parkedModels.length)],
      color: parkedColors[Math.floor(rng() * parkedColors.length)],
    });
    // two circles along the car body
    const fx = Math.sin(angle) * 11;
    const fy = -Math.cos(angle) * 11;
    obstacles.push({ x: x + fx, y: y + fy, r: 11 }, { x: x - fx, y: y - fy, r: 11 });
  };

  // 1. Roundabouts on boulevard/avenue crossings (never at the spawn crossing)
  const roundaboutAt = new Set<string>();
  for (let ix = 1; ix < N - 1; ix++) {
    for (let iy = 1; iy < N - 1; iy++) {
      if (ix === centerIdx && iy === centerIdx) continue;
      if (streetKinds[ix] === 'street' || streetKinds[iy] === 'street') continue;
      if (rng() > 0.45) continue;
      if (roundabouts.some((r) => Math.abs(r.gx - ix) + Math.abs(r.gy - iy) <= 1)) continue;
      const big = streetKinds[ix] === 'boulevard' && streetKinds[iy] === 'boulevard';
      const r = big ? 62 : 46;
      const styles: Roundabout['style'][] = ['fountain', 'garden', 'neon'];
      roundabouts.push({
        x: streetCoords[ix],
        y: streetCoords[iy],
        r,
        ringR: r + 74,
        gx: ix,
        gy: iy,
        style: styles[Math.floor(rng() * styles.length)],
      });
      roundaboutAt.add(`${ix},${iy}`);
    }
  }

  // 2. Blocks: buildings, parks, parking lots and plazas
  for (let ix = 0; ix < N - 1; ix++) {
    for (let iy = 0; iy < N - 1; iy++) {
      const x0 = streetCoords[ix] + streetWidths[ix] / 2 + apronGap;
      const x1 = streetCoords[ix + 1] - streetWidths[ix + 1] / 2 - apronGap;
      const y0 = streetCoords[iy] + streetWidths[iy] / 2 + apronGap;
      const y1 = streetCoords[iy + 1] - streetWidths[iy + 1] / 2 - apronGap;
      const bx = (x0 + x1) / 2;
      const by = (y0 + y1) / 2;
      const bw = x1 - x0;
      const bd = y1 - y0;
      const spawnBlock = Math.abs(ix + 0.5 - centerIdx) < 1 && Math.abs(iy + 0.5 - centerIdx) < 1;

      const roll = rng();
      const kind: 'buildings' | CityZone['kind'] =
        spawnBlock || roll >= 0.3 ? 'buildings' : roll < 0.13 ? 'park' : roll < 0.23 ? 'parking' : 'plaza';

      if (kind === 'buildings') {
        blocks.push({ x: bx, y: by, w: bw, d: bd });
        if (rng() < 0.16) {
          // single landmark tower
          addBuilding(bx, by, bw - 24, bd - 24, 230 + rng() * 120);
        } else {
          const qx = bw / 4;
          const qy = bd / 4;
          for (const [sx, sy] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ]) {
            if (rng() < 0.12) continue;
            addBuilding(bx + sx * qx, by + sy * qy, bw / 2 - 10 - rng() * 14, bd / 2 - 10 - rng() * 14, 105 + rng() * 155);
          }
        }
      } else {
        const z: CityZone = { x: bx, y: by, w: bw + 8, d: bd + 8, kind, seed: rng() };
        zones.push(z);
        if (kind === 'park') {
          // pond / fountain in the middle, tree grid around two crossing footpaths
          obstacles.push({ x: bx, y: by, r: 38 });
          for (let tx = x0 + 22; tx <= x1 - 22; tx += 44) {
            for (let ty = y0 + 22; ty <= y1 - 22; ty += 44) {
              if (Math.abs(tx - bx) < 30 || Math.abs(ty - by) < 30) continue;
              if (Math.hypot(tx - bx, ty - by) < 80) continue;
              if (rng() < 0.58) addTree(tx + (rng() - 0.5) * 16, ty + (rng() - 0.5) * 16);
            }
          }
          for (let k = 0; k < 3; k++) {
            const horizontal = k % 2 === 0;
            pedestrians.push({
              baseX: horizontal ? bx + (rng() - 0.5) * 60 : bx + 14,
              baseY: horizontal ? by - 14 : by + (rng() - 0.5) * 60,
              axisAngle: horizontal ? 0 : Math.PI / 2,
              range: 60 + rng() * 40,
              speed: 0.4 + rng() * 0.4,
              phase: rng() * Math.PI * 2,
              shirtColor: shirtColors[Math.floor(rng() * shirtColors.length)],
            });
          }
        } else if (kind === 'parking') {
          const lay = parkingLayout(z);
          for (const row of lay.rows) {
            for (const cx of lay.cols) {
              if (rng() < 0.62) addParked(cx, row.y, row.facing + (rng() < 0.5 ? 0 : Math.PI));
            }
          }
          lamps.push({ x: bx - bw / 4, y: by, color: '#FDE68A', angle: 0 }, { x: bx + bw / 4, y: by, color: '#FDE68A', angle: 0 });
        } else {
          // plaza: neon kiosk + planters
          obstacles.push({ x: bx, y: by, r: 22 });
          for (const [sx, sy] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ]) {
            addTree(bx + sx * bw * 0.3, by + sy * bd * 0.3, 10);
          }
          for (let k = 0; k < 4; k++) {
            pedestrians.push({
              baseX: bx + (rng() - 0.5) * bw * 0.6,
              baseY: by + (rng() - 0.5) * bd * 0.6,
              axisAngle: rng() * Math.PI,
              range: 30 + rng() * 40,
              speed: 0.4 + rng() * 0.5,
              phase: rng() * Math.PI * 2,
              shirtColor: shirtColors[Math.floor(rng() * shirtColors.length)],
            });
          }
        }
      }

      // Corner streetlamps & props on the apron
      const ax = bw / 2 + 16;
      const ay = bd / 2 + 16;
      const corners: Array<[number, number, number]> = [
        [bx - ax, by - ay, Math.PI * 0.25],
        [bx + ax, by - ay, Math.PI * 0.75],
        [bx - ax, by + ay, -Math.PI * 0.25],
        [bx + ax, by + ay, -Math.PI * 0.75],
      ];
      corners.forEach(([lx, ly, lang], c) => {
        if ((ix + iy + c) % 2 === 0) {
          lamps.push({ x: lx, y: ly, color: (ix + iy) % 2 === 0 ? theme.neonSecondary : '#FDE68A', angle: lang });
        } else if (kind === 'buildings' && rng() < 0.55) {
          const colors = [theme.neonPrimary, theme.neonSecondary, '#E11D48', '#10B981'];
          props.push({ x: lx, y: ly, kind: theme.propKind, angle: lang, variant: rng(), color: colors[Math.floor(rng() * 4)] });
        }
      });

      if (kind === 'buildings' && rng() < 0.6) {
        const horizontal = rng() < 0.5;
        const side = rng() < 0.5 ? -1 : 1;
        pedestrians.push({
          baseX: horizontal ? bx : bx + side * (ax - 2),
          baseY: horizontal ? by + side * (ay - 2) : by,
          axisAngle: horizontal ? 0 : Math.PI / 2,
          range: 45 + rng() * 65,
          speed: 0.6 + rng() * 0.5,
          phase: rng() * Math.PI * 2,
          shirtColor: shirtColors[Math.floor(rng() * shirtColors.length)],
        });
      }
      // Parked cars along the kerb of narrow streets
      if (kind === 'buildings' && rng() < 0.3) {
        const onTop = rng() < 0.5;
        if (onTop) addParked(bx + (rng() - 0.5) * 90, by + (rng() < 0.5 ? -ay : ay), rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        else addParked(bx + (rng() < 0.5 ? -ax : ax), by + (rng() - 0.5) * 90, rng() < 0.5 ? 0 : Math.PI);
      }
    }
  }

  // 3. Skyline framing the city (west, north, south — the east side is the mountain)
  const outerMin = streetCoords[0] - streetWidths[0] / 2;
  const outerMax = streetCoords[N - 1] + streetWidths[N - 1] / 2;
  for (let i = 0; i < N - 1; i++) {
    const mid = (streetCoords[i] + streetCoords[i + 1]) / 2;
    for (const [px, py] of [
      [mid, outerMin - 210],
      [mid, outerMax + 210],
      [outerMin - 210, mid],
    ] as Array<[number, number]>) {
      if (px > outerMax - 200) continue;
      addBuilding(px, py, 220, 220, 150 + rng() * 140);
    }
  }

  // 4. Crosswalks, signals and coins
  const stencilWords = ['SLOW', 'STOP', 'CIUDAD', 'LIBRE'];
  let coinIdx = 0;
  for (let ix = 0; ix < N; ix++) {
    for (let iy = 0; iy < N; iy++) {
      const sx = streetCoords[ix];
      const sy = streetCoords[iy];
      const isRb = roundaboutAt.has(`${ix},${iy}`);
      if (!isRb && (ix + iy) % 2 === 0 && streetKinds[ix] !== 'street' && streetKinds[iy] !== 'street') {
        const span = Math.min(streetWidths[ix], streetWidths[iy]) * 0.62;
        overheadSignals.push({ x1: sx - span, y1: sy - span, x2: sx + span, y2: sy + span, lightColor: ix % 2 === 0 ? '#EF4444' : '#22C55E' });
      }
      if (!isRb) {
        if (iy < N - 1) {
          crosswalks.push({
            x: sx,
            y: sy + streetWidths[iy] * 0.56,
            angle: 0,
            width: streetWidths[ix] * 0.92,
            stencil: (ix + iy) % 3 === 0 ? stencilWords[(ix + iy) % stencilWords.length] : undefined,
          });
        }
        if (ix < N - 1) {
          crosswalks.push({ x: sx + streetWidths[ix] * 0.56, y: sy, angle: Math.PI / 2, width: streetWidths[iy] * 0.92 });
        }
      }
      if (ix < N - 1 && (ix + iy) % 3 === 0) {
        const mx = (sx + streetCoords[ix + 1]) / 2;
        const lane = rng() < 0.5 ? -30 : 30;
        coinSeeds.push({ x: mx - 36, y: sy + lane, idx: coinIdx++ }, { x: mx + 36, y: sy + lane, idx: coinIdx++ });
      }
      if (iy < N - 1 && (ix + iy) % 3 === 1) {
        const my = (sy + streetCoords[iy + 1]) / 2;
        const lane = rng() < 0.5 ? -30 : 30;
        coinSeeds.push({ x: sx + lane, y: my - 36, idx: coinIdx++ }, { x: sx + lane, y: my + 36, idx: coinIdx++ });
      }
    }
  }

  // 5. Mountain pass east of the city, from boulevard row 3 to boulevard row 9
  const E = outerMax;
  const rowA = 3;
  const rowB = N - 4;
  const yA = streetCoords[rowA];
  const yB = streetCoords[rowB];
  const xStart = streetCoords[N - 1];
  const cps: Array<[number, number]> = [
    [xStart, yA],
    [E + 300, yA],
    [E + 700, yA - 150],
    [E + 1100, yA + 40],
    [E + 950, yA + 380],
    [E + 520, yA + 500],
    [E + 430, yA + 860],
    [E + 820, yA + 1000],
    [E + 1300, yA + 800],
    [E + 1750, yA + 580],
    [E + 2200, yA + 780],
    [E + 2250, yA + 1200],
    [E + 1850, yA + 1380],
    [E + 1350, yA + 1440],
    [E + 900, yA + 1620],
    [E + 850, yA + 1980],
    [E + 1250, yA + 2160],
    [E + 1750, yA + 2040],
    [E + 2250, yA + 2260],
    [E + 2300, yB - 410],
    [E + 1900, yB - 180],
    [E + 1350, yB - 310],
    [E + 850, yB - 140],
    [E + 400, yB],
    [xStart, yB],
  ];
  const mPoints = buildOpenSpline(cps, 10);
  const mWidth = 128;
  const region = { minX: E, maxX: E + 2700, minY: yA - 650, maxY: yB + 650 };

  const pines: MountainZone['pines'] = [];
  const rocks: MountainZone['rocks'] = [];
  for (let k = 0; k < 900; k++) {
    const x = region.minX + 80 + rng() * (region.maxX - region.minX - 80);
    const y = region.minY + rng() * (region.maxY - region.minY);
    const d = distToPolyline(x, y, mPoints, 3).dist;
    if (d < mWidth / 2 + 34) continue;
    if (rng() < 0.12) rocks.push({ x, y, r: 10 + rng() * 18 });
    else pines.push({ x, y, r: 12 + rng() * 10, shade: rng() });
  }
  const hairpins: number[] = [];
  for (let i = 12; i < mPoints.length - 12; i++) {
    let turn = mPoints[i + 10].heading - mPoints[i - 10].heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) > 0.85 && (hairpins.length === 0 || i - hairpins[hairpins.length - 1] > 40)) hairpins.push(i);
  }
  for (let i = 30; i < mPoints.length - 30; i += 42) {
    const p = mPoints[i];
    const lane = (i / 42) % 2 === 0 ? 22 : -22;
    coinSeeds.push({ x: p.x + Math.cos(p.heading) * lane, y: p.y + Math.sin(p.heading) * lane, idx: coinIdx++ });
  }
  for (const h of hairpins) {
    const p = mPoints[h];
    lamps.push({ x: p.x + Math.cos(p.heading) * (mWidth / 2 + 18), y: p.y + Math.sin(p.heading) * (mWidth / 2 + 18), color: '#FDE68A', angle: 0 });
  }

  const mountain: MountainZone = {
    points: mPoints,
    width: mWidth,
    region,
    peaks: [
      { x: E + 1650, y: yA + 250, rx: 520, ry: 300 },
      { x: E + 1600, y: (yA + yB) / 2 + 150, rx: 560, ry: 320 },
      { x: E + 1650, y: yB + 250, rx: 480, ry: 260 },
    ],
    pines,
    rocks,
    hairpins,
    entranceRows: [rowA, rowB],
  };

  return {
    cellSize,
    streetWidth,
    gridMinIndex,
    gridMaxIndex,
    streetCoords,
    blocks,
    buildings,
    lamps,
    props,
    crosswalks,
    overheadSignals,
    parkedCars,
    pedestrians,
    coinSeeds,
    bounds: { minX: outerMin, maxX: region.maxX, minY: Math.min(outerMin, region.minY), maxY: Math.max(outerMax, region.maxY) },
    cityBounds: { minX: outerMin, maxX: outerMax, minY: outerMin, maxY: outerMax },
    streetKinds,
    streetWidths,
    zones,
    obstacles,
    roundabouts,
    mountain,
  };
}
