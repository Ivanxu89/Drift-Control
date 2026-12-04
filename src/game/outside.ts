import { buildOpenSpline } from './city';
import {
  Building25D,
  CityObstacle,
  FreeRoamZoneId,
  OpenRoad,
  OpenRoadKind,
  OutsideWorld,
  StreetLamp,
  TrackTheme,
  Village,
} from './types';

/**
 * Everything outside the free-roam town grid. Each zone gets a very different world:
 *  - ciudad:   the big city with a mountain pass to the east
 *  - montana:  a mountain village surrounded by switchback passes, a lake and summit villages
 *  - poblados: farmland with long country roads joining six villages
 *  - costa:    a seaside town, a coastal highway along beaches, a port and a lighthouse
 */

type P = [number, number];

interface OutsideCtx {
  streetCoords: number[];
  streetWidths: number[];
  outerMin: number;
  outerMax: number;
  theme: TrackTheme;
  signs: string[];
  buildings: Building25D[];
  lamps: StreetLamp[];
  coinSeeds: Array<{ x: number; y: number; idx: number }>;
  obstacles: CityObstacle[];
  nextCoin: () => number;
}

const ROAD_WIDTH: Record<OpenRoadKind, number> = { mountain: 122, country: 120, coastal: 134 };

/** Spatial hash of road sample points for fast nearest-road queries */
export class RoadIndex {
  private cells = new Map<string, Array<[number, number]>>();
  constructor(public roads: OpenRoad[], public cell = 160) {
    roads.forEach((rd, r) =>
      rd.points.forEach((p, i) => {
        const k = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
        let l = this.cells.get(k);
        if (!l) this.cells.set(k, (l = []));
        l.push([r, i]);
      })
    );
  }
  /** nearest road point within ~2 cells, or null */
  nearest(x: number, y: number, reach = 1): { road: number; idx: number; dist: number } | null {
    const cx = Math.floor(x / this.cell);
    const cy = Math.floor(y / this.cell);
    let best: { road: number; idx: number; dist: number } | null = null;
    for (let ox = -reach; ox <= reach; ox++) {
      for (let oy = -reach; oy <= reach; oy++) {
        const l = this.cells.get(`${cx + ox},${cy + oy}`);
        if (!l) continue;
        for (const [r, i] of l) {
          const p = this.roads[r].points[i];
          const d = Math.hypot(p.x - x, p.y - y);
          if (!best || d < best.dist) best = { road: r, idx: i, dist: d };
        }
      }
    }
    return best;
  }
  /** nearest road point anywhere (slow fallback) */
  nearestAnywhere(x: number, y: number): { road: number; idx: number; dist: number } {
    let best = { road: 0, idx: 0, dist: Infinity };
    this.roads.forEach((rd, r) => {
      for (let i = 0; i < rd.points.length; i += 3) {
        const d = Math.hypot(rd.points[i].x - x, rd.points[i].y - y);
        if (d < best.dist) best = { road: r, idx: i, dist: d };
      }
    });
    return best;
  }
}

export function buildOutside(zone: FreeRoamZoneId, rng: () => number, c: OutsideCtx): OutsideWorld {
  const { streetCoords: sc, outerMin, outerMax } = c;
  const N = sc.length;
  const mid = Math.floor(N / 2);
  const roads: OpenRoad[] = [];
  const villages: Village[] = [];
  const peaks: OutsideWorld['peaks'] = [];
  const pines: OutsideWorld['pines'] = [];
  const rocks: OutsideWorld['rocks'] = [];
  const palms: OutsideWorld['palms'] = [];
  const fields: OutsideWorld['fields'] = [];
  const lakes: OutsideWorld['lakes'] = [];
  const piers: OutsideWorld['piers'] = [];
  let sea: OutsideWorld['sea'] = null;
  let beach: OutsideWorld['beach'] = null;
  let lighthouse: OutsideWorld['lighthouse'] = null;
  let terrain: OutsideWorld['terrain'] = 'forest';
  let region = { minX: outerMax, maxX: outerMax + 2700, minY: outerMin, maxY: outerMax };

  const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  const addRoad = (cps: P[], kind: OpenRoadKind) => {
    const points = buildOpenSpline(cps, 10);
    const width = ROAD_WIDTH[kind];
    const hairpins: number[] = [];
    for (let i = 12; i < points.length - 12; i++) {
      let turn = points[i + 10].heading - points[i - 10].heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (Math.abs(turn) > 0.85 && (hairpins.length === 0 || i - hairpins[hairpins.length - 1] > 40)) hairpins.push(i);
    }
    const bbox = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    for (const p of points) {
      bbox.minX = Math.min(bbox.minX, p.x - width);
      bbox.maxX = Math.max(bbox.maxX, p.x + width);
      bbox.minY = Math.min(bbox.minY, p.y - width);
      bbox.maxY = Math.max(bbox.maxY, p.y + width);
    }
    roads.push({ points, width, kind, hairpins, bbox });
    return roads.length - 1;
  };

  /** Alternating left/right control points between two ends: tight switchbacks */
  const switchbacks = (a: P, b: P, n: number, amp: number): P[] => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const out: P[] = [];
    for (let k = 1; k < n; k++) {
      const [x, y] = lerp(a, b, k / n);
      const s = (k % 2 === 0 ? 1 : -1) * amp * (0.75 + rng() * 0.4);
      out.push([x + nx * s, y + ny * s]);
    }
    return [a, ...out, b];
  };

  /** Smooth random bends between two ends */
  const wiggle = (a: P, b: P, n: number, amp: number): P[] => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const out: P[] = [];
    for (let k = 1; k < n; k++) {
      const [x, y] = lerp(a, b, k / n);
      const s = (rng() * 2 - 1) * amp;
      out.push([x + nx * s, y + ny * s]);
    }
    return [a, ...out, b];
  };

  // Town exits: the outer street nodes, plus a short straight lead-out so roads leave the grid cleanly
  const lead = 420;
  const exitN = (col: number): P[] => [[sc[col], sc[0]], [sc[col], outerMin - lead]];
  const exitS = (col: number): P[] => [[sc[col], sc[N - 1]], [sc[col], outerMax + lead]];
  const exitE = (row: number): P[] => [[sc[N - 1], sc[row]], [outerMax + lead, sc[row]]];
  const exitW = (row: number): P[] => [[sc[0], sc[row]], [outerMin - lead, sc[row]]];
  const toward = (v: Village, from: P, inside = 0.55): P => {
    const dx = from[0] - v.x;
    const dy = from[1] - v.y;
    const l = Math.hypot(dx, dy) || 1;
    return [v.x + (dx / l) * v.r * inside, v.y + (dy / l) * v.r * inside];
  };
  const village = (x: number, y: number, r: number, name: string) => {
    const v = { x, y, r, name };
    villages.push(v);
    return v;
  };
  /** road from a town exit into a village with the given bend style */
  const exitTo = (exit: P[], v: Village, kind: OpenRoadKind, style: 'switch' | 'wiggle', n: number, amp: number) => {
    const from = exit[exit.length - 1];
    const end = toward(v, from);
    const body = style === 'switch' ? switchbacks(from, end, n, amp) : wiggle(from, end, n, amp);
    return addRoad([exit[0], ...body], kind);
  };
  const link = (a: Village, b: Village, kind: OpenRoadKind, style: 'switch' | 'wiggle', n: number, amp: number) => {
    const s = toward(a, [b.x, b.y]);
    const e = toward(b, [a.x, a.y]);
    return addRoad(style === 'switch' ? switchbacks(s, e, n, amp) : wiggle(s, e, n, amp), kind);
  };

  if (zone === 'ciudad') {
    // Original mountain pass east of the big city, from boulevard row 3 to boulevard row N-4
    const E = outerMax;
    const yA = sc[3];
    const yB = sc[N - 4];
    const xs = sc[N - 1];
    addRoad(
      [
        [xs, yA], [E + 300, yA], [E + 700, yA - 150], [E + 1100, yA + 40], [E + 950, yA + 380], [E + 520, yA + 500],
        [E + 430, yA + 860], [E + 820, yA + 1000], [E + 1300, yA + 800], [E + 1750, yA + 580], [E + 2200, yA + 780],
        [E + 2250, yA + 1200], [E + 1850, yA + 1380], [E + 1350, yA + 1440], [E + 900, yA + 1620], [E + 850, yA + 1980],
        [E + 1250, yA + 2160], [E + 1750, yA + 2040], [E + 2250, yA + 2260], [E + 2300, yB - 410], [E + 1900, yB - 180],
        [E + 1350, yB - 310], [E + 850, yB - 140], [E + 400, yB], [xs, yB],
      ],
      'mountain'
    );
    region = { minX: E, maxX: E + 2700, minY: yA - 650, maxY: yB + 650 };
    peaks.push(
      { x: E + 1650, y: yA + 250, rx: 520, ry: 300 },
      { x: E + 1600, y: (yA + yB) / 2 + 150, rx: 560, ry: 320 },
      { x: E + 1650, y: yB + 250, rx: 480, ry: 260 }
    );
  } else if (zone === 'montana') {
    terrain = 'forest';
    region = { minX: -8200, maxX: 8200, minY: -8200, maxY: 7600 };
    const cima = village(900, -6300, 240, 'Cima Ryūjin');
    const lago = village(-5700, 600, 220, 'Lago Kumo');
    const garganta = village(4700, 4700, 220, 'Garganta Oni');
    const tengu = village(5900, -3300, 210, 'Paso Tengu');
    const fuji = village(-4800, -5200, 210, 'Aldea Yuki');
    exitTo(exitN(mid), cima, 'mountain', 'switch', 11, 520);
    exitTo(exitE(mid), tengu, 'mountain', 'wiggle', 9, 520);
    exitTo(exitW(mid), lago, 'mountain', 'wiggle', 8, 480);
    exitTo(exitS(mid), garganta, 'mountain', 'switch', 12, 480);
    link(tengu, cima, 'mountain', 'switch', 10, 430);
    link(garganta, tengu, 'mountain', 'switch', 13, 460);
    link(lago, fuji, 'mountain', 'switch', 11, 420);
    link(fuji, cima, 'mountain', 'wiggle', 9, 560);
    // Loop around the lake south of Lago Kumo
    const lk = { x: -5700, y: 2700, rx: 900, ry: 620, rot: 0.15 };
    lakes.push(lk);
    const loop: P[] = [];
    for (let k = 0; k <= 12; k++) {
      const a = -Math.PI / 2 + (k / 12) * Math.PI * 2;
      const wob = 1 + (k % 2 === 0 ? 0.08 : -0.04);
      loop.push([lk.x + Math.cos(a) * (lk.rx + 330) * wob, lk.y + Math.sin(a) * (lk.ry + 330) * wob]);
    }
    loop[0] = toward(lago, loop[0]);
    loop[loop.length - 1] = loop[0];
    addRoad(loop, 'mountain');
    lakes.push({ x: 2600, y: -2600, rx: 520, ry: 360, rot: -0.4 });
    for (let k = 0; k < 16; k++) {
      peaks.push({ x: -7600 + rng() * 15200, y: -7600 + rng() * 14600, rx: 500 + rng() * 700, ry: 320 + rng() * 420 });
    }
  } else if (zone === 'poblados') {
    terrain = 'farmland';
    region = { minX: -9800, maxX: 9800, minY: -9400, maxY: 9600 };
    const kaito = village(0, -6800, 240, 'San Kaito');
    const hoshi = village(6200, -4600, 220, 'Aldea Hoshi');
    const molinos = village(7600, 1500, 240, 'Molinos de Kaze');
    const seco = village(2200, 7200, 230, 'Puerto Seco');
    const sora = village(-5600, 5400, 230, 'Villa Sora');
    const nishi = village(-7400, -2600, 230, 'Nishimura');
    exitTo(exitN(mid), kaito, 'country', 'wiggle', 5, 260);
    exitTo(exitE(mid), molinos, 'country', 'wiggle', 6, 320);
    exitTo(exitS(mid), seco, 'country', 'wiggle', 6, 300);
    exitTo(exitW(mid), nishi, 'country', 'wiggle', 6, 320);
    exitTo(exitE(1), hoshi, 'country', 'wiggle', 6, 280);
    exitTo(exitS(1), sora, 'country', 'wiggle', 6, 300);
    const ring = [kaito, hoshi, molinos, seco, sora, nishi];
    ring.forEach((v, i) => link(v, ring[(i + 1) % ring.length], 'country', 'wiggle', 7, 380));
    // fields patchwork
    const crops: Array<[string, string]> = [
      ['#4D5B2A', '#5F6E33'],
      ['#6B5A2A', '#7D6A33'],
      ['#2F4A2A', '#3A5A33'],
      ['#4A3A2C', '#57463A'],
      ['#4B3F5C', '#5A4D6E'],
      ['#3C4F2A', '#4E6236'],
    ];
    for (let gx = region.minX; gx < region.maxX; gx += 820) {
      for (let gy = region.minY; gy < region.maxY; gy += 680) {
        const x = gx + 410 + (rng() - 0.5) * 120;
        const y = gy + 340 + (rng() - 0.5) * 120;
        if (x > outerMin - 500 && x < outerMax + 500 && y > outerMin - 500 && y < outerMax + 500) continue;
        const [color, stripe] = crops[Math.floor(rng() * crops.length)];
        fields.push({ x, y, w: 700 + rng() * 120, d: 560 + rng() * 100, angle: (rng() - 0.5) * 0.25, color, stripe });
      }
    }
    lakes.push({ x: -2800, y: -3600, rx: 420, ry: 300, rot: 0.3 }, { x: 4200, y: 3900, rx: 360, ry: 260, rot: -0.2 });
  } else {
    // costa
    terrain = 'coast';
    region = { minX: -10400, maxX: 10400, minY: -7600, maxY: 5200 };
    const coastY = (x: number) => 2500 + 420 * Math.sin(x / 1500) + 200 * Math.sin(x / 530 + 1.3);
    const shore: Array<{ x: number; y: number }> = [];
    for (let x = region.minX; x <= region.maxX; x += 120) shore.push({ x, y: coastY(x) });
    sea = [...shore, { x: region.maxX, y: region.maxY }, { x: region.minX, y: region.maxY }];
    beach = [...shore, ...shore.slice().reverse().map((p) => ({ x: p.x, y: p.y - 240 }))];
    // coastal highway: one long road just inland of the beach
    const hwY = (x: number) => coastY(x) - 540;
    const hw: P[] = [];
    for (let x = -9800; x <= 9800; x += 450) hw.push([x, hwY(x)]);
    const highway = addRoad(hw, 'coastal');
    const nami = village(-6200, hwY(-6200), 240, 'Playa Nami');
    const umi = village(6400, hwY(6400), 240, 'Faro Umi');
    const hikari = village(0, -5400, 230, 'Mirador Hikari');
    const kazan = village(-6600, -4200, 210, 'Termas Kazan');
    // town connections down to the highway
    for (const col of [1, N - 2]) {
      const x = sc[col];
      addRoad([[x, sc[N - 1]], [x, outerMax + 200], [x, hwY(x)]], 'coastal');
    }
    exitTo(exitN(mid), hikari, 'mountain', 'switch', 9, 460);
    exitTo(exitW(mid), nami, 'coastal', 'wiggle', 6, 380);
    exitTo(exitE(mid), umi, 'coastal', 'wiggle', 6, 380);
    link(hikari, umi, 'coastal', 'wiggle', 8, 520);
    link(kazan, hikari, 'mountain', 'switch', 9, 420);
    link(nami, kazan, 'mountain', 'wiggle', 7, 500);
    // port piers in front of the town and the lighthouse on the eastern cape
    for (const px of [-700, -150, 400, 950]) {
      piers.push({ x: px, y: coastY(px) + 230, w: 46 + rng() * 20, d: 420 + rng() * 140 });
    }
    lighthouse = { x: 8200, y: coastY(8200) - 40 };
    for (let k = 0; k < 7; k++) {
      peaks.push({ x: -9000 + k * 3000 + rng() * 800, y: -6200 + rng() * 1800, rx: 700 + rng() * 500, ry: 380 + rng() * 260 });
    }
    // palms along the highway (mostly on the sea side)
    const hr = roads[highway];
    for (let i = 0; i < hr.points.length; i += 9) {
      if (rng() < 0.35) continue;
      const p = hr.points[i];
      const side = rng() < 0.8 ? 1 : -1;
      const off = hr.width / 2 + 34 + rng() * 40;
      palms.push({ x: p.x - Math.cos(p.heading) * off * side, y: p.y - Math.sin(p.heading) * off * side, r: 15 + rng() * 6, rot: rng() * Math.PI * 2 });
    }
  }

  // ---- Shared scenery: helpers to keep things off the asphalt ----
  const index = new RoadIndex(roads, 160);
  const clearOfRoads = (x: number, y: number, margin: number) => {
    const n = index.nearest(x, y, 2);
    if (!n) return true;
    return n.dist > roads[n.road].width / 2 + margin;
  };
  const inTown = (x: number, y: number, m: number) => x > outerMin - m && x < outerMax + m && y > outerMin - m && y < outerMax + m;
  const inVillage = (x: number, y: number, m: number) => villages.some((v) => Math.hypot(v.x - x, v.y - y) < v.r + m);
  const inLake = (x: number, y: number, m: number) =>
    lakes.some((l) => {
      const ca = Math.cos(-l.rot);
      const sa = Math.sin(-l.rot);
      const dx = x - l.x;
      const dy = y - l.y;
      const u = (dx * ca - dy * sa) / (l.rx + m);
      const v = (dx * sa + dy * ca) / (l.ry + m);
      return u * u + v * v < 1;
    });
  const inSea = (x: number, y: number, m: number) => {
    if (!sea) return false;
    const i = Math.max(0, Math.min(sea.length - 3, Math.round((x - region.minX) / 120)));
    return y > sea[i].y - 240 - m;
  };
  const freeSpot = (x: number, y: number, roadM: number) =>
    x > region.minX && x < region.maxX && y > region.minY && y < region.maxY &&
    !inTown(x, y, 60) && !inVillage(x, y, 40) && !inLake(x, y, 30) && !inSea(x, y, 20) && clearOfRoads(x, y, roadM);

  const roofs: Building25D['roofFeature'][] = ['vents', 'ac', 'vents'];
  const addHouse = (x: number, y: number, w: number, d: number, h: number, neon: boolean) => {
    c.buildings.push({
      x,
      y,
      w,
      d,
      height: h,
      paletteIdx: Math.floor(rng() * c.theme.buildingPalettes.length),
      hasNeonSign: neon,
      neonText: c.signs[Math.floor(rng() * c.signs.length)],
      neonColor: rng() < 0.5 ? c.theme.neonPrimary : c.theme.neonSecondary,
      roofFeature: roofs[Math.floor(rng() * roofs.length)],
      windowRows: 2 + Math.floor(rng() * 2),
      windowCols: 2 + Math.floor(rng() * 2),
      seed: rng(),
    });
  };

  // Villages: ring of low houses around the square, lamps and a fountain
  for (const v of villages) {
    c.obstacles.push({ x: v.x, y: v.y, r: 30 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      c.lamps.push({ x: v.x + Math.cos(a) * (v.r - 18), y: v.y + Math.sin(a) * (v.r - 18), color: '#FDE68A', angle: a });
    }
    let placed = 0;
    for (let k = 0; k < 60 && placed < 16; k++) {
      const a = rng() * Math.PI * 2;
      const rr = v.r + 90 + rng() * 220;
      const x = v.x + Math.cos(a) * rr;
      const y = v.y + Math.sin(a) * rr;
      if (!clearOfRoads(x, y, 70)) continue;
      if (c.buildings.some((b) => Math.abs(b.x - x) < 110 && Math.abs(b.y - y) < 110)) continue;
      addHouse(x, y, 80 + rng() * 50, 70 + rng() * 50, 40 + rng() * 45, rng() < 0.35);
      placed++;
    }
    for (let k = 0; k < 3; k++) {
      const a = rng() * Math.PI * 2;
      c.coinSeeds.push({ x: v.x + Math.cos(a) * v.r * 0.6, y: v.y + Math.sin(a) * v.r * 0.6, idx: c.nextCoin() });
    }
  }

  // Coins along every road, lamps on hairpins
  for (const rd of roads) {
    for (let i = 24; i < rd.points.length - 24; i += 46) {
      const p = rd.points[i];
      const lane = (i / 46) % 2 < 1 ? 24 : -24;
      c.coinSeeds.push({ x: p.x + Math.cos(p.heading) * lane, y: p.y + Math.sin(p.heading) * lane, idx: c.nextCoin() });
    }
    for (const h of rd.hairpins) {
      const p = rd.points[h];
      c.lamps.push({ x: p.x + Math.cos(p.heading) * (rd.width / 2 + 18), y: p.y + Math.sin(p.heading) * (rd.width / 2 + 18), color: '#FDE68A', angle: 0 });
    }
  }

  // Forest / trees / rocks
  const treeTries = zone === 'ciudad' ? 900 : zone === 'montana' ? 11000 : zone === 'poblados' ? 2600 : 3200;
  for (let k = 0; k < treeTries; k++) {
    const x = region.minX + 60 + rng() * (region.maxX - region.minX - 120);
    const y = region.minY + 60 + rng() * (region.maxY - region.minY - 120);
    if (!freeSpot(x, y, 34)) continue;
    if (zone === 'poblados' && fields.some((f) => Math.abs(f.x - x) < f.w / 2 - 20 && Math.abs(f.y - y) < f.d / 2 - 20) && rng() < 0.85) continue;
    if (rng() < (zone === 'montana' ? 0.1 : 0.06)) rocks.push({ x, y, r: 10 + rng() * 18 });
    else pines.push({ x, y, r: 12 + rng() * 10, shade: rng() });
  }
  // Rows of trees along country roads + farmhouses
  if (zone === 'poblados') {
    for (const rd of roads) {
      for (let i = 0; i < rd.points.length; i += 8) {
        if (rng() < 0.3) continue;
        const p = rd.points[i];
        for (const side of [-1, 1]) {
          const off = rd.width / 2 + 40;
          const x = p.x + Math.cos(p.heading) * off * side;
          const y = p.y + Math.sin(p.heading) * off * side;
          if (freeSpot(x, y, 30)) pines.push({ x, y, r: 13 + rng() * 6, shade: rng() });
        }
      }
      for (let i = 60; i < rd.points.length - 60; i += 110) {
        if (rng() < 0.4) continue;
        const p = rd.points[i];
        const side = rng() < 0.5 ? -1 : 1;
        const off = rd.width / 2 + 150 + rng() * 120;
        const x = p.x + Math.cos(p.heading) * off * side;
        const y = p.y + Math.sin(p.heading) * off * side;
        if (!freeSpot(x, y, 80)) continue;
        addHouse(x, y, 90 + rng() * 40, 70 + rng() * 30, 35 + rng() * 25, false);
        if (rng() < 0.7) addHouse(x + 110 * side, y + 40, 120, 80, 50, false); // barn
      }
    }
  }
  // Seaside houses behind the highway
  if (zone === 'costa') {
    const hr = roads[0];
    for (let i = 20; i < hr.points.length - 20; i += 26) {
      if (rng() < 0.45) continue;
      const p = hr.points[i];
      const off = hr.width / 2 + 120 + rng() * 80;
      const x = p.x + Math.cos(p.heading) * off;
      const y = p.y + Math.sin(p.heading) * off;
      if (!freeSpot(x, y, 70)) continue;
      addHouse(x, y, 90 + rng() * 40, 80 + rng() * 30, 40 + rng() * 40, rng() < 0.3);
    }
  }

  // ---- Navigation graph ----
  const nodes: Array<{ x: number; y: number }> = [];
  const adj: number[][] = [];
  const addNode = (x: number, y: number) => {
    nodes.push({ x, y });
    adj.push([]);
    return nodes.length - 1;
  };
  const connect = (a: number, b: number) => {
    if (a === b || adj[a].includes(b)) return;
    adj[a].push(b);
    adj[b].push(a);
  };
  const roadNodes: Array<Array<{ idx: number; node: number }>> = roads.map((rd) => {
    const list: Array<{ idx: number; node: number }> = [];
    for (let i = 0; i < rd.points.length; i += 6) list.push({ idx: i, node: addNode(rd.points[i].x, rd.points[i].y) });
    const last = rd.points.length - 1;
    if (list[list.length - 1].idx !== last) list.push({ idx: last, node: addNode(rd.points[last].x, rd.points[last].y) });
    for (let k = 1; k < list.length; k++) connect(list[k - 1].node, list[k].node);
    return list;
  });
  // crossings / touching roads
  const nodeHash = new Map<string, number[]>();
  const nk = (x: number, y: number) => `${Math.floor(x / 90)},${Math.floor(y / 90)}`;
  roadNodes.forEach((list, r) =>
    list.forEach(({ node }) => {
      const p = nodes[node];
      const k = nk(p.x, p.y);
      let l = nodeHash.get(k);
      if (!l) nodeHash.set(k, (l = []));
      l.push(node + r * 0); // node id
    })
  );
  const nodeRoad = new Map<number, number>();
  roadNodes.forEach((list, r) => list.forEach(({ node }) => nodeRoad.set(node, r)));
  for (const [node, r] of nodeRoad) {
    const p = nodes[node];
    const cx = Math.floor(p.x / 90);
    const cy = Math.floor(p.y / 90);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        for (const o of nodeHash.get(`${cx + ox},${cy + oy}`) ?? []) {
          if (nodeRoad.get(o) === r) continue;
          if (Math.hypot(nodes[o].x - p.x, nodes[o].y - p.y) < 75) connect(node, o);
        }
      }
    }
  }
  // village squares
  for (const v of villages) {
    const vn = addNode(v.x, v.y);
    roadNodes.forEach((list) =>
      list.forEach(({ node }) => {
        if (Math.hypot(nodes[node].x - v.x, nodes[node].y - v.y) < v.r + 40) connect(vn, node);
      })
    );
  }
  // town entrances: road ends that sit on a street node
  const cityLinks: OutsideWorld['nav']['cityLinks'] = [];
  roadNodes.forEach((list) => {
    for (const end of [list[0], list[list.length - 1]]) {
      const p = nodes[end.node];
      if (!inTown(p.x, p.y, 20)) continue;
      let best = { gx: 0, gy: 0, d: Infinity };
      for (let gx = 0; gx < N; gx++) {
        for (let gy = 0; gy < N; gy++) {
          const d = Math.hypot(sc[gx] - p.x, sc[gy] - p.y);
          if (d < best.d) best = { gx, gy, d };
        }
      }
      if (best.d < 60) cityLinks.push({ node: end.node, gx: best.gx, gy: best.gy });
    }
  });

  // Road ends: which roads continue from each end (for traffic)
  const roadEnds: OutsideWorld['roadEnds'] = roads.map((rd, r) => {
    const ends = [rd.points[0], rd.points[rd.points.length - 1]];
    return ends.map((e) => {
      const out: Array<{ road: number; idx: number }> = [];
      const v = villages.find((vv) => Math.hypot(vv.x - e.x, vv.y - e.y) < vv.r + 20);
      roads.forEach((o, r2) => {
        if (r2 === r) return;
        let best = { idx: 0, d: Infinity };
        for (let i = 0; i < o.points.length; i += 2) {
          const d = Math.hypot(o.points[i].x - (v ? v.x : e.x), o.points[i].y - (v ? v.y : e.y));
          if (d < best.d) best = { idx: i, d };
        }
        if (best.d < (v ? v.r + 30 : 60)) out.push({ road: r2, idx: best.idx });
      });
      return out;
    }) as [Array<{ road: number; idx: number }>, Array<{ road: number; idx: number }>];
  });

  return {
    terrain,
    region,
    roads,
    villages,
    peaks,
    pines,
    rocks,
    palms,
    fields,
    lakes,
    sea,
    beach,
    piers,
    lighthouse,
    nav: { nodes, adj, cityLinks },
    roadEnds,
  };
}
