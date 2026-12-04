import {
  Building25D,
  CarBodyId,
  CityBlockRect,
  CityGridData,
  FreeRoamZoneId,
  OverheadSignal,
  ParkedCar,
  RoadCrosswalk,
  SideStreet,
  SidewalkPedestrian,
  StreetLamp,
  TrackData,
  TrackId,
  TrackPoint,
  TrackProp,
  TrackTheme,
} from './types';
import { generateCityGrid, generateFreeRoamWorld } from './city';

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
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildClosedSpline(controlPoints: Array<[number, number]>, stepDist = 10): TrackPoint[] {
  const n = controlPoints.length;
  const dense: Array<{ x: number; y: number }> = [];
  const subSteps = 32;

  for (let i = 0; i < n; i++) {
    const p0 = controlPoints[(i - 1 + n) % n];
    const p1 = controlPoints[i];
    const p2 = controlPoints[(i + 1) % n];
    const p3 = controlPoints[(i + 2) % n];
    for (let j = 0; j < subSteps; j++) {
      const t = j / subSteps;
      dense.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }

  const uniform: Array<{ x: number; y: number }> = [dense[0]];
  let accum = 0;
  for (let i = 1; i < dense.length; i++) {
    const prev = dense[i - 1];
    const curr = dense[i];
    const segLen = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    accum += segLen;
    if (accum >= stepDist) {
      uniform.push(curr);
      accum = 0;
    }
  }

  const pts: TrackPoint[] = [];
  const len = uniform.length;
  for (let i = 0; i < len; i++) {
    const prev = uniform[(i - 1 + len) % len];
    const next = uniform[(i + 1) % len];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const heading = Math.atan2(dx, -dy);
    pts.push({ x: uniform[i].x, y: uniform[i].y, heading });
  }
  return pts;
}

const NEON_SIGNS: Record<TrackId, string[]> = {
  centro: ['METRO', 'HOTEL', 'BANCO', 'CINE 24H', 'CAFÉ', 'PLAZA'],
  puerto: ['MUELLE 7', 'NAVIERA', 'TALLER', 'CARGA', 'FARO', 'DOCKS'],
  mercado: ['ARCADE', 'RAMEN', 'CLUB', 'CAFÉ 24H', 'BAZAR', 'NEÓN'],
  metropoli: ['TORRE X', 'TURBO', 'APEX', 'ARENA', 'SKYLINE', 'NITRO'],
  bahia: ['MARINA', 'SUSHI', 'SURF', 'HOTEL', 'BAR 24H', 'FARO'],
  montana: ['ONSEN', 'RYOKAN', 'MIRADOR', 'SOBA', 'TALLER', 'PASO'],
  aeropuerto: ['TERMINAL', 'CARGO', 'HANGAR 3', 'GATE 12', 'DUTY FREE', 'TAXI'],
};

const THEMES: Record<TrackId, TrackTheme> = {
  centro: {
    ground: '#2D302D',
    sidewalk: '#6E6659',
    sidewalkSeam: '#4F483E',
    road: '#273234',
    roadInner: '#212B2D',
    curbA: '#D9534F',
    curbB: '#D8D4C8',
    edgeLine: '#D4A838',
    line: 'rgba(225, 224, 212, 0.55)',
    neonPrimary: '#22D3EE',
    neonSecondary: '#F5B82E',
    buildingPalettes: [
      { wall: '#785046', roof: '#3B3632', window: '#FDE68A', accent: '#22D3EE', brick: true },
      { wall: '#545B63', roof: '#2E343B', window: '#7DD3FC', accent: '#F5B82E', brick: false },
      { wall: '#665A4E', roof: '#342E28', window: '#FCD34D', accent: '#FB7185', brick: true },
    ],
    propKind: 'trees',
  },
  puerto: {
    ground: '#232B2E',
    sidewalk: '#5E5B54',
    sidewalkSeam: '#403E39',
    road: '#222D33',
    roadInner: '#1B252A',
    curbA: '#D4A838',
    curbB: '#CFD4D8',
    edgeLine: '#E2A832',
    line: 'rgba(226, 168, 50, 0.55)',
    neonPrimary: '#F5B82E',
    neonSecondary: '#22D3EE',
    buildingPalettes: [
      { wall: '#4D5D66', roof: '#29333A', window: '#FCD34D', accent: '#F5B82E', brick: false },
      { wall: '#6D4E45', roof: '#362722', window: '#67E8F9', accent: '#22D3EE', brick: true },
      { wall: '#55545E', roof: '#2A2B33', window: '#FDBA74', accent: '#FB923C', brick: false },
    ],
    propKind: 'containers',
  },
  mercado: {
    ground: '#25232B',
    sidewalk: '#6A6156',
    sidewalkSeam: '#474038',
    road: '#252830',
    roadInner: '#1E2128',
    curbA: '#FB7185',
    curbB: '#D8D4C8',
    edgeLine: '#D4A838',
    line: 'rgba(235, 232, 224, 0.5)',
    neonPrimary: '#FB7185',
    neonSecondary: '#34D399',
    buildingPalettes: [
      { wall: '#7D4D4A', roof: '#3A2424', window: '#FDA4AF', accent: '#FB7185', brick: true },
      { wall: '#4D5C66', roof: '#273038', window: '#6EE7B7', accent: '#34D399', brick: false },
      { wall: '#6D5B49', roof: '#382E25', window: '#FDE047', accent: '#F5B82E', brick: true },
    ],
    propKind: 'stalls',
  },
  metropoli: {
    ground: '#1F252E',
    sidewalk: '#5E626A',
    sidewalkSeam: '#3E424A',
    road: '#212A36',
    roadInner: '#1A222C',
    curbA: '#22D3EE',
    curbB: '#D9E2EC',
    edgeLine: '#E0B23B',
    line: 'rgba(34, 211, 238, 0.58)',
    neonPrimary: '#22D3EE',
    neonSecondary: '#FB7185',
    buildingPalettes: [
      { wall: '#4B586E', roof: '#242D3C', window: '#67E8F9', accent: '#22D3EE', brick: false },
      { wall: '#635652', roof: '#312A28', window: '#FDE68A', accent: '#F5B82E', brick: true },
      { wall: '#504C66', roof: '#272536', window: '#FDA4AF', accent: '#FB7185', brick: false },
    ],
    propKind: 'towers',
  },
  bahia: {
    ground: '#1E2A2E',
    sidewalk: '#6B6A60',
    sidewalkSeam: '#4A4A42',
    road: '#22303A',
    roadInner: '#1B2730',
    curbA: '#38BDF8',
    curbB: '#E6E1D3',
    edgeLine: '#E7C15A',
    line: 'rgba(230, 230, 220, 0.5)',
    neonPrimary: '#38BDF8',
    neonSecondary: '#F472B6',
    buildingPalettes: [
      { wall: '#8A8578', roof: '#3E3B35', window: '#FDE68A', accent: '#38BDF8', brick: false },
      { wall: '#5B6B78', roof: '#2C343B', window: '#BAE6FD', accent: '#F472B6', brick: false },
      { wall: '#7A5E52', roof: '#3A2C26', window: '#FBCFE8', accent: '#F472B6', brick: true },
    ],
    propKind: 'trees',
  },
  montana: {
    ground: '#1D2620',
    sidewalk: '#5F6457',
    sidewalkSeam: '#41463C',
    road: '#262B2E',
    roadInner: '#1F2427',
    curbA: '#DC2626',
    curbB: '#E5E7EB',
    edgeLine: '#E5E7EB',
    line: 'rgba(250, 204, 21, 0.62)',
    neonPrimary: '#A3E635',
    neonSecondary: '#F59E0B',
    buildingPalettes: [
      { wall: '#6B4F3A', roof: '#2F241C', window: '#FCD34D', accent: '#F59E0B', brick: false },
      { wall: '#5C5F58', roof: '#2B2D29', window: '#D9F99D', accent: '#A3E635', brick: true },
      { wall: '#4E4436', roof: '#26201A', window: '#FDBA74', accent: '#F59E0B', brick: false },
    ],
    propKind: 'trees',
  },
  aeropuerto: {
    ground: '#1A1F2A',
    sidewalk: '#585E68',
    sidewalkSeam: '#3B4049',
    road: '#1F2631',
    roadInner: '#19202A',
    curbA: '#3B82F6',
    curbB: '#F8FAFC',
    edgeLine: '#FACC15',
    line: 'rgba(96, 165, 250, 0.6)',
    neonPrimary: '#60A5FA',
    neonSecondary: '#FACC15',
    buildingPalettes: [
      { wall: '#5A6270', roof: '#2A2F38', window: '#BFDBFE', accent: '#60A5FA', brick: false },
      { wall: '#6B6F78', roof: '#30333A', window: '#FEF08A', accent: '#FACC15', brick: false },
      { wall: '#4A5060', roof: '#23262E', window: '#93C5FD', accent: '#60A5FA', brick: false },
    ],
    propKind: 'containers',
  },
};

function minDistToTrack(x: number, y: number, points: TrackPoint[]): number {
  let minSq = Infinity;
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i].x - x;
    const dy = points[i].y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function generateTrackData(
  id: TrackId,
  name: string,
  district: string,
  difficulty: TrackData['difficulty'],
  description: string,
  controlPoints: Array<[number, number]>,
  roadWidth: number,
  laps: number,
  driftDuration: number,
  seed: number
): TrackData {
  const rng = seededRng(seed);
  const theme = THEMES[id];
  const points = buildClosedSpline(controlPoints, 10);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const checkpointCount = 6;
  const checkpointIndices: number[] = [];
  for (let c = 0; c < checkpointCount; c++) {
    checkpointIndices.push(Math.floor((c / checkpointCount) * points.length));
  }

  // Coins
  const coinSeeds: Array<{ x: number; y: number; idx: number }> = [];
  for (let i = 18; i < points.length - 12; i += 22) {
    const p = points[i];
    const next = points[(i + 8) % points.length];
    let diff = next.heading - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const laneOffset =
      Math.abs(diff) > 0.08
        ? Math.sign(diff) * roadWidth * 0.28
        : (rng() < 0.5 ? -1 : 1) * roadWidth * 0.22;
    for (let k = 0; k < 3; k++) {
      const idx = (i + k * 4) % points.length;
      const pt = points[idx];
      coinSeeds.push({
        x: pt.x + Math.cos(pt.heading) * laneOffset,
        y: pt.y + Math.sin(pt.heading) * laneOffset,
        idx,
      });
    }
  }

  // Crosswalks, road stencils & branching city side streets
  const crosswalks: RoadCrosswalk[] = [];
  const overheadSignals: OverheadSignal[] = [];
  const sideStreets: SideStreet[] = [];
  const stencilWords = ['SLOW', 'STOP', 'DRIFT', 'ZONA 80'];

  for (let i = 28; i < points.length - 15; i += 44) {
    const pt = points[i];
    crosswalks.push({
      x: pt.x,
      y: pt.y,
      angle: pt.heading,
      width: roadWidth,
      stencil: stencilWords[(i / 44) % stencilWords.length | 0],
    });

    // Overhead traffic light wire spanning across street every second crosswalk
    if (i % 88 === 28) {
      const span = roadWidth / 2 + 26;
      overheadSignals.push({
        x1: pt.x - Math.cos(pt.heading) * span,
        y1: pt.y - Math.sin(pt.heading) * span,
        x2: pt.x + Math.cos(pt.heading) * span,
        y2: pt.y + Math.sin(pt.heading) * span,
        lightColor: (i / 88) % 2 === 0 ? '#EF4444' : '#F59E0B',
      });
    }

    // Side street branching outward into city blocks (safely away from other track segments)
    const side = rng() < 0.5 ? 1 : -1;
    const perpX = Math.cos(pt.heading) * side;
    const perpY = Math.sin(pt.heading) * side;
    const sx1 = pt.x + perpX * (roadWidth * 0.45);
    const sy1 = pt.y + perpY * (roadWidth * 0.45);
    const sx2 = pt.x + perpX * 420;
    const sy2 = pt.y + perpY * 420;
    const midX = pt.x + perpX * 220;
    const midY = pt.y + perpY * 220;
    if (minDistToTrack(midX, midY, points) > roadWidth * 0.95) {
      sideStreets.push({
        x1: sx1,
        y1: sy1,
        x2: sx2,
        y2: sy2,
        width: roadWidth * 0.68,
      });
    }
  }

  // Streetlamps along sidewalk edges
  const lamps: StreetLamp[] = [];
  for (let i = 6; i < points.length; i += 24) {
    const pt = points[i];
    const side = (i / 24) % 2 === 0 ? 1 : -1;
    const dist = roadWidth / 2 + 26;
    const lx = pt.x + Math.cos(pt.heading) * dist * side;
    const ly = pt.y + Math.sin(pt.heading) * dist * side;
    if (minDistToTrack(lx, ly, points) >= roadWidth / 2 + 20) {
      lamps.push({
        x: lx,
        y: ly,
        color: i % 48 === 0 ? theme.neonSecondary : '#FDE68A',
        angle: pt.heading + (side > 0 ? Math.PI : 0),
      });
    }
  }

  // Sidewalk props
  const props: TrackProp[] = [];
  for (let i = 12; i < points.length; i += 20) {
    if (rng() < 0.3) continue;
    const pt = points[i];
    const side = rng() < 0.5 ? 1 : -1;
    const dist = roadWidth / 2 + 38 + rng() * 14;
    const px = pt.x + Math.cos(pt.heading) * dist * side;
    const py = pt.y + Math.sin(pt.heading) * dist * side;
    if (minDistToTrack(px, py, points) >= roadWidth / 2 + 32) {
      const colors = [theme.neonPrimary, theme.neonSecondary, '#E11D48', '#10B981'];
      props.push({
        x: px,
        y: py,
        kind: theme.propKind,
        angle: pt.heading,
        variant: rng(),
        color: colors[Math.floor(rng() * colors.length)],
      });
    }
  }

  // Parked cars along side streets (decorating urban life off the racing line)
  const parkedCars: ParkedCar[] = [];
  const parkedModels: CarBodyId[] = ['relampago', 'sombra', 'vipera', 'kitsune'];
  const parkedColors = ['#EAB308', '#16A34A', '#3B82F6', '#94A3B8', '#DC2626'];
  for (const st of sideStreets) {
    const ang = Math.atan2(st.y2 - st.y1, st.x2 - st.x1);
    const px = st.x1 + Math.cos(ang) * 145 + Math.cos(ang + Math.PI / 2) * (st.width * 0.28);
    const py = st.y1 + Math.sin(ang) * 145 + Math.sin(ang + Math.PI / 2) * (st.width * 0.28);
    if (minDistToTrack(px, py, points) > roadWidth / 2 + 55) {
      parkedCars.push({
        x: px,
        y: py,
        angle: ang + Math.PI / 2,
        carId: parkedModels[Math.floor(rng() * parkedModels.length)],
        color: parkedColors[Math.floor(rng() * parkedColors.length)],
      });
    }
  }

  // Sidewalk pedestrians
  const pedestrians: SidewalkPedestrian[] = [];
  const shirtColors = ['#22D3EE', '#F59E0B', '#E11D48', '#E2E8F0', '#34D399'];
  for (let i = 14; i < points.length; i += 28) {
    const pt = points[i];
    const side = rng() < 0.5 ? 1 : -1;
    const dist = roadWidth / 2 + 28 + rng() * 14;
    const bx = pt.x + Math.cos(pt.heading) * dist * side;
    const by = pt.y + Math.sin(pt.heading) * dist * side;
    if (minDistToTrack(bx, by, points) >= roadWidth / 2 + 22) {
      pedestrians.push({
        baseX: bx,
        baseY: by,
        axisAngle: pt.heading - Math.PI / 2,
        range: 18 + rng() * 24,
        speed: 0.7 + rng() * 0.6,
        phase: rng() * Math.PI * 2,
        shirtColor: shirtColors[Math.floor(rng() * shirtColors.length)],
      });
    }
  }

  // Helper to ensure buildings don't overlap side streets either
  const distToSideStreet = (x: number, y: number): number => {
    let minD = Infinity;
    for (const st of sideStreets) {
      const vx = st.x2 - st.x1;
      const vy = st.y2 - st.y1;
      const lenSq = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((x - st.x1) * vx + (y - st.y1) * vy) / lenSq));
      const projX = st.x1 + t * vx;
      const projY = st.y1 + t * vy;
      const d = Math.hypot(x - projX, y - projY) - st.width / 2;
      if (d < minD) minD = d;
    }
    return minD;
  };

  // 2.5D Extruded Brick & Concrete City Blocks
  const buildings: Building25D[] = [];
  const pad = 460;
  const gridStep = 178;
  const signs = NEON_SIGNS[id];
  const roofTypes: Building25D['roofFeature'][] = ['ac', 'vents', 'billboard', 'helipad'];

  for (let gx = minX - pad; gx <= maxX + pad; gx += gridStep) {
    for (let gy = minY - pad; gy <= maxY + pad; gy += gridStep) {
      const w = 104 + rng() * 54;
      const d = 100 + rng() * 52;
      const bx = gx + (rng() - 0.5) * 24;
      const by = gy + (rng() - 0.5) * 24;

      const margin = roadWidth / 2 + 64;
      const testPts: Array<[number, number]> = [
        [bx, by],
        [bx - w / 2, by - d / 2],
        [bx + w / 2, by - d / 2],
        [bx - w / 2, by + d / 2],
        [bx + w / 2, by + d / 2],
      ];
      let clear = true;
      for (const [tx, ty] of testPts) {
        if (minDistToTrack(tx, ty, points) < margin || distToSideStreet(tx, ty) < 28) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      const height = 95 + rng() * 145;
      const paletteIdx = Math.floor(rng() * theme.buildingPalettes.length);
      const hasNeonSign = rng() < 0.45;
      const neonColor = rng() < 0.5 ? theme.neonPrimary : theme.neonSecondary;
      const neonText = signs[Math.floor(rng() * signs.length)];
      const roofFeature = roofTypes[Math.floor(rng() * (height > 175 ? 4 : 3))];

      buildings.push({
        x: bx,
        y: by,
        w,
        d,
        height,
        paletteIdx,
        hasNeonSign,
        neonText,
        neonColor,
        roofFeature,
        windowRows: 3 + Math.floor(rng() * 4),
        windowCols: 3 + Math.floor(rng() * 3),
        seed: rng(),
      });
    }
  }

  // The free-roam grid is heavy: only build it when something asks for it
  let cityGridCache: CityGridData | null = null;

  return {
    id,
    name,
    district,
    difficulty,
    description,
    roadWidth,
    laps,
    driftDuration,
    theme,
    points,
    checkpointIndices,
    buildings,
    lamps,
    props,
    crosswalks,
    overheadSignals,
    sideStreets,
    parkedCars,
    pedestrians,
    coinSeeds,
    bounds: {
      minX: minX - pad,
      maxX: maxX + pad,
      minY: minY - pad,
      maxY: maxY + pad,
    },
    get cityGrid() {
      if (!cityGridCache) cityGridCache = generateCityGrid(theme, NEON_SIGNS[id], seed + 700);
      return cityGridCache;
    },
  };
}

export const TRACKS: TrackData[] = [
  generateTrackData(
    'centro',
    'Distrito Centro',
    'Avenida Financiera',
    'Accesible',
    'Avenidas amplias entre bloques urbanos iluminados, pasos de cebra y curvas suaves para dominar el derrape.',
    [
      [0, -860],
      [740, -840],
      [1020, -380],
      [780, 140],
      [1040, 620],
      [520, 920],
      [-180, 760],
      [-760, 880],
      [-1040, 360],
      [-720, -180],
      [-940, -640],
      [-480, -880],
    ],
    132,
    3,
    45,
    101
  ),
  generateTrackData(
    'puerto',
    'Puerto Neón',
    'Muelle Industrial',
    'Media',
    'Asfalto húmedo junto a muelles de carga, chicanes rápidas y curvas largas iluminadas con sodio y neón.',
    [
      [0, -980],
      [820, -940],
      [1120, -480],
      [620, -180],
      [1100, 260],
      [980, 780],
      [380, 980],
      [-160, 580],
      [-680, 940],
      [-1100, 500],
      [-820, -20],
      [-1060, -540],
      [-560, -980],
    ],
    122,
    3,
    45,
    202
  ),
  generateTrackData(
    'mercado',
    'Bulevar del Mercado',
    'Zona Nocturna',
    'Técnica',
    'Calles estrechas bajo rótulos luminosos, adoquines y horquillas encadenadas que exigen precisión.',
    [
      [0, -1040],
      [620, -1020],
      [920, -640],
      [440, -300],
      [960, 80],
      [520, 440],
      [940, 840],
      [400, 1120],
      [-260, 840],
      [-680, 1100],
      [-1060, 640],
      [-620, 220],
      [-1060, -220],
      [-660, -760],
    ],
    114,
    3,
    45,
    303
  ),
  generateTrackData(
    'metropoli',
    'Autopista Metrópoli',
    'Anillo Exterior',
    'Alta Velocidad',
    'Rectas largas con cables de señalización, mediana ajardinada y curvas rápidas entre torres altas.',
    [
      [0, -1160],
      [1000, -1120],
      [1360, -560],
      [1280, 220],
      [880, 560],
      [1180, 1040],
      [580, 1280],
      [-240, 1100],
      [-920, 1220],
      [-1320, 680],
      [-1040, 40],
      [-1280, -640],
      [-760, -1140],
    ],
    128,
    3,
    45,
    404
  ),
  generateTrackData(
    'bahia',
    'Bahía Sakura',
    'Paseo Marítimo',
    'Media',
    'Paseo junto al mar entre palmeras y cerezos: eses largas y rápidas con una horquilla final junto a la marina.',
    [
      [0, -900],
      [900, -1000],
      [1400, -600],
      [1300, 0],
      [1500, 600],
      [1000, 1050],
      [300, 900],
      [-200, 1150],
      [-900, 1000],
      [-1300, 500],
      [-1100, -100],
      [-1400, -600],
      [-800, -1000],
    ],
    126,
    3,
    45,
    505
  ),
  generateTrackData(
    'montana',
    'Paso del Dragón',
    'Puerto de Montaña',
    'Técnica',
    'Carretera estrecha de montaña con horquillas encadenadas: frena tarde, cruza el coche y sal derrapando.',
    [
      [0, -1100],
      [700, -1150],
      [1000, -800],
      [600, -550],
      [1050, -250],
      [1250, 250],
      [800, 450],
      [1200, 850],
      [800, 1200],
      [100, 1050],
      [-300, 1250],
      [-900, 1150],
      [-1150, 700],
      [-700, 450],
      [-1150, 100],
      [-1000, -500],
      [-600, -850],
    ],
    112,
    3,
    45,
    606
  ),
  generateTrackData(
    'aeropuerto',
    'Aeródromo Kaze',
    'Terminal de Carga',
    'Alta Velocidad',
    'Rectas enormes junto a hangares y pistas de aterrizaje iluminadas: perfecto para el nitro.',
    [
      [0, -1250],
      [1300, -1250],
      [1600, -900],
      [1500, -200],
      [1600, 500],
      [1350, 1150],
      [500, 1250],
      [-300, 1000],
      [-1100, 1250],
      [-1550, 800],
      [-1400, 0],
      [-1600, -800],
      [-1100, -1250],
    ],
    134,
    3,
    45,
    707
  ),
];

export function getTrackById(id: TrackId): TrackData {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}

/** The four free-roam worlds */
export const FREE_ROAM_ZONES: Array<{
  id: FreeRoamZoneId;
  name: string;
  jp: string;
  tag: string;
  description: string;
  themeTrack: TrackId;
  seed: number;
}> = [
  {
    id: 'ciudad',
    name: 'Gran Ciudad',
    jp: '大都会',
    tag: 'Urbana',
    description: 'La metrópolis de neón: bulevares, rotondas, parques, parkings y un puerto de montaña al este.',
    themeTrack: 'centro',
    seed: 1700,
  },
  {
    id: 'montana',
    name: 'Montañas Ryūjin',
    jp: '龍神山',
    tag: 'Curvas sin fin',
    description: 'Un pueblo de montaña rodeado de puertos con horquillas, un lago, bosques y aldeas en las cumbres.',
    themeTrack: 'montana',
    seed: 2600,
  },
  {
    id: 'poblados',
    name: 'Valle de los Pueblos',
    jp: '村の谷',
    tag: 'Carreteras largas',
    description: 'Campos de cultivo y seis pueblos unidos por carreteras comarcales larguísimas para ir a fondo.',
    themeTrack: 'mercado',
    seed: 3500,
  },
  {
    id: 'costa',
    name: 'Costa Sakura',
    jp: '桜海岸',
    tag: 'Junto al mar',
    description: 'Ciudad costera con puerto, autovía junto a las playas, faro en el cabo y carreteras al mirador.',
    themeTrack: 'bahia',
    seed: 4400,
  },
];

const freeRoamCache = new Map<FreeRoamZoneId, TrackData>();

/** Track data for a free-roam zone: theme of its district + its own world */
export function getFreeRoamTrack(zone: FreeRoamZoneId): TrackData {
  const cached = freeRoamCache.get(zone);
  if (cached) return cached;
  const meta = FREE_ROAM_ZONES.find((z) => z.id === zone) ?? FREE_ROAM_ZONES[0];
  const base = getTrackById(meta.themeTrack);
  let world: CityGridData | null = null;
  const t = Object.create(base) as TrackData;
  Object.defineProperty(t, 'cityGrid', {
    get() {
      if (!world) world = generateFreeRoamWorld(meta.id, base.theme, NEON_SIGNS[base.id], meta.seed);
      return world;
    },
  });
  Object.defineProperty(t, 'name', { value: meta.name });
  Object.defineProperty(t, 'district', { value: meta.tag });
  freeRoamCache.set(zone, t);
  return t;
}
