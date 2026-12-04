export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'RESULTS';
export type GameMode = 'freeroam' | 'pursuit' | 'race' | 'drift';
export type FreeRoamDifficulty = 'easy' | 'medium' | 'hard';

/** Police cruisers patrolling the city in Modo Libre for each difficulty. */
export const FREEROAM_POLICE_COUNT: Record<FreeRoamDifficulty, number> = { easy: 2, medium: 4, hard: 6 };

export type CarBodyId = 'relampago' | 'neko' | 'sombra' | 'oni' | 'vipera' | 'raijin' | 'kitsune' | 'kaiju' | 'titan';
export type NpcVehicleKind = 'car' | 'truck' | 'bus';
export type VinylStyle = 'none' | 'stripe' | 'twin' | 'side';
export type SpoilerStyle = 'stock' | 'lip' | 'gt';
export type RimStyle = 'classic' | 'spokes' | 'turbo';

export interface CarUpgrades {
  engine: number; // 0..3
  tires: number;  // 0..3
  turbo: number;  // 0..3
  chassis: number; // 0..3
}

export interface CarCustomization {
  paintColor: string;
  vinyl: VinylStyle;
  vinylColor: string;
  neonColor: string; // 'none' or hex
  spoiler: SpoilerStyle;
  rims: RimStyle;
  upgrades: CarUpgrades;
}

export interface CarCatalogEntry {
  id: CarBodyId;
  name: string;
  category: string;
  description: string;
  price: number;
  defaultPaint: string;
  defaultVinylColor: string;
  defaultNeon: string;
  width: number;
  length: number;
  mass: number;
  baseStats: {
    maxSpeed: number;
    accel: number;
    yawRate: number;
    slideGrip: number;
    grip: number;
    turboPower: number;
    turboRate: number;
    shields: number;
  };
  rating: {
    speed: number;
    drift: number;
    accel: number;
    control: number;
  };
}

export type TrackId = 'centro' | 'puerto' | 'mercado' | 'metropoli' | 'bahia' | 'montana' | 'aeropuerto';

export interface TrackTheme {
  ground: string;
  sidewalk: string;
  sidewalkSeam: string;
  road: string;
  roadInner: string;
  curbA: string;
  curbB: string;
  edgeLine: string;
  line: string;
  neonPrimary: string;
  neonSecondary: string;
  buildingPalettes: Array<{
    wall: string;
    roof: string;
    window: string;
    accent: string;
    brick?: boolean;
  }>;
  propKind: 'trees' | 'containers' | 'stalls' | 'towers';
}

export interface Building25D {
  x: number;
  y: number;
  w: number;
  d: number;
  height: number;
  paletteIdx: number;
  hasNeonSign: boolean;
  neonText: string;
  neonColor: string;
  roofFeature: 'ac' | 'helipad' | 'billboard' | 'vents';
  windowRows: number;
  windowCols: number;
  seed: number;
}

export interface StreetLamp {
  x: number;
  y: number;
  color: string;
  angle: number;
}

export interface TrackProp {
  x: number;
  y: number;
  kind: 'trees' | 'containers' | 'stalls' | 'towers';
  angle: number;
  variant: number;
  color: string;
}

export interface RoadCrosswalk {
  x: number;
  y: number;
  angle: number;
  width: number;
  stencil?: string;
}

export interface OverheadSignal {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lightColor: string;
}

export interface SideStreet {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface ParkedCar {
  x: number;
  y: number;
  angle: number;
  carId: CarBodyId;
  color: string;
}

export interface SidewalkPedestrian {
  baseX: number;
  baseY: number;
  axisAngle: number;
  range: number;
  speed: number;
  phase: number;
  shirtColor: string;
}

export interface TrackCoin {
  x: number;
  y: number;
  idx: number;
  collected: boolean;
}

export interface TrackPoint {
  x: number;
  y: number;
  heading: number;
}

export interface CityBlockRect {
  x: number; // center x
  y: number; // center y
  w: number;
  d: number;
}

export type StreetKind = 'boulevard' | 'avenue' | 'street';

/** Open city lot: park (grass + trees), parking (lot + parked cars) or plaza (paved square) */
export interface CityZone {
  x: number;
  y: number;
  w: number;
  d: number;
  kind: 'park' | 'parking' | 'plaza';
  seed: number;
}

/** Round solid obstacle (tree trunk, fountain, parked car, kiosk) */
export interface CityObstacle {
  x: number;
  y: number;
  r: number;
}

export interface Roundabout {
  x: number;
  y: number;
  /** solid central island radius */
  r: number;
  /** outer radius of the asphalt ring */
  ringR: number;
  gx: number;
  gy: number;
  style: 'fountain' | 'garden' | 'neon';
}

/** Winding mountain road east of the city, connected to two boulevards */
export interface MountainZone {
  points: TrackPoint[];
  width: number;
  region: { minX: number; maxX: number; minY: number; maxY: number };
  peaks: Array<{ x: number; y: number; rx: number; ry: number }>;
  pines: Array<{ x: number; y: number; r: number; shade: number }>;
  rocks: Array<{ x: number; y: number; r: number }>;
  /** indices of tight corners, for chevron signs */
  hairpins: number[];
  /** street index (row) of the two city entrances */
  entranceRows: [number, number];
}

export interface CityGridData {
  cellSize: number;
  streetWidth: number;
  gridMinIndex: number; // e.g. -3
  gridMaxIndex: number; // e.g. +3
  streetCoords: number[]; // [-1560, -1040, -520, 0, 520, 1040, 1560]
  blocks: CityBlockRect[];
  buildings: Building25D[];
  lamps: StreetLamp[];
  props: TrackProp[];
  crosswalks: RoadCrosswalk[];
  overheadSignals: OverheadSignal[];
  parkedCars: ParkedCar[];
  pedestrians: SidewalkPedestrian[];
  coinSeeds: Array<{ x: number; y: number; idx: number }>;
  /** whole world incl. mountain (minimap / camera) */
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  /** drivable city rectangle */
  cityBounds: { minX: number; maxX: number; minY: number; maxY: number };
  streetKinds: StreetKind[];
  streetWidths: number[];
  zones: CityZone[];
  obstacles: CityObstacle[];
  roundabouts: Roundabout[];
  mountain: MountainZone;
}

export interface TrackData {
  id: TrackId;
  name: string;
  district: string;
  difficulty: 'Accesible' | 'Media' | 'Técnica' | 'Alta Velocidad';
  description: string;
  roadWidth: number;
  laps: number;
  driftDuration: number;
  theme: TrackTheme;
  points: TrackPoint[];
  checkpointIndices: number[];
  buildings: Building25D[];
  lamps: StreetLamp[];
  props: TrackProp[];
  crosswalks: RoadCrosswalk[];
  overheadSignals: OverheadSignal[];
  sideStreets: SideStreet[];
  parkedCars: ParkedCar[];
  pedestrians: SidewalkPedestrian[];
  coinSeeds: Array<{ x: number; y: number; idx: number }>;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  cityGrid: CityGridData;
}

export interface TrackRecord {
  bestDriftScore: number;
  bestRaceTimeMs: number | null;
  bestLapTimeMs: number | null;
  bestPursuitMs: number;
}

export interface RankingEntry {
  id: string;
  pilotName: string;
  mode: GameMode;
  trackId: TrackId;
  carId: CarBodyId;
  value: number;
  wantedLevel?: number;
  position?: number;
  isPlayer: boolean;
  createdAt: number;
}

export interface SaveState {
  pilotName: string;
  coins: number;
  selectedCar: CarBodyId;
  selectedTrack: TrackId;
  selectedMode: GameMode;
  freeroamDifficulty: FreeRoamDifficulty;
  unlockedCars: CarBodyId[];
  unlockedCosmetics: Record<string, boolean>;
  customizations: Record<CarBodyId, CarCustomization>;
  records: Record<TrackId, TrackRecord>;
  rankings: RankingEntry[];
  muted: boolean;
}

export interface MinimapNpcDot {
  x: number;
  y: number;
  kind: 'rival' | 'police' | 'traffic';
  alerted?: boolean;
}

export interface HudSnapshot {
  phase: 'countdown' | 'active' | 'finished';
  countdownVal: number;
  mode: GameMode;
  timeLeft: number;
  elapsedMs: number;
  currentLap: number;
  totalLaps: number;
  currentLapMs: number;
  bestLapMs: number | null;
  position: number;
  totalRacers: number;
  wantedLevel: number;
  wantedState: 'calm' | 'chased' | 'evading';
  evadeProgress: number;  // 0..100 while breaking line of sight
  evadedCount: number;
  arrestProgress: number;
  policeCount: number;
  score: number;
  driftCombo: number;
  driftMultiplier: number;
  isDrifting: boolean;
  coinsEarned: number;
  speedKmh: number;
  turbo: number;
  turboActive: boolean;
  lives: number;
  maxLives: number;
  bannerText: string | null;
  bannerColor: string;
  playerNormPos: { x: number; y: number };
  npcDots: MinimapNpcDot[];
  progressRatio: number;
}

export interface RaceResult {
  mode: GameMode;
  trackId: TrackId;
  carId: CarBodyId;
  reason: string;
  victory: boolean;
  score: number;
  totalTimeMs: number;
  bestLapMs: number | null;
  position?: number;
  totalRacers?: number;
  wantedLevel?: number;
  evadedCount?: number;
  coinsPicked: number;
  driftBonusCoins: number;
  completionCoins: number;
  totalCoinsEarned: number;
  isNewRecord: boolean;
  livesRemaining: number;
}
