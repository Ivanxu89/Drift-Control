import { soundFX } from './audio';
import { RoadIndex } from './outside';
import { getCarEntry } from './catalog';
import { FloatingText, NpcRenderCar, Particle, RenderState, SkidMark } from './renderer';
import {
  CarBodyId,
  CarCustomization,
  CityBlockRect,
  FREEROAM_POLICE_COUNT,
  FreeRoamDifficulty,
  GameMode,
  HudSnapshot,
  MinimapNpcDot,
  NpcVehicleKind,
  RaceResult,
  TrackCoin,
  TrackData,
} from './types';

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onFinish: (result: RaceResult) => void;
}

export interface InputState {
  left: boolean;
  right: boolean;
  turbo: boolean;
  brake: boolean;
  /** Analog steering from the touch wheel (-1 left … 1 right). Overrides left/right when set. */
  steerAxis?: number;
  /** Touch pedals: 1 = gas pressed, 0 = released (coasts). Undefined = classic auto-throttle. */
  throttle?: number;
}

interface NpcEntity {
  id: string;
  kind: 'rival' | 'police' | 'traffic';
  vehicleKind: NpcVehicleKind;
  label?: string;
  carId: CarBodyId;
  custom: CarCustomization;
  x: number;
  y: number;
  yaw: number;
  angVel: number;
  steer: number;
  speed: number;
  baseSpeed: number;
  mass: number;
  halfW: number;
  halfL: number;
  laneOffset: number;
  trackIdx: number;
  lap: number;
  totalProgress: number;
  nearMissCooldown: number;
  // Free Roam city grid state
  alerted: boolean;
  gx: number;
  gy: number;
  dir: number; // 0:N, 1:E, 2:S, 3:W
  lastSeenX: number;
  lastSeenY: number;
  /** traffic driving an outside road */
  road?: { r: number; i: number; dir: 1 | -1 };
  /** police following the outside road graph */
  navPath?: number[];
  navTimer?: number;
}

interface ObbBody {
  x: number;
  y: number;
  yaw: number;
  vx: number;
  vy: number;
  angVel: number;
  halfW: number;
  halfL: number;
  mass: number;
}

const DIR_VEC: Array<[number, number, number]> = [
  [0, -1, 0],            // 0: North
  [1, 0, Math.PI / 2],   // 1: East
  [0, 1, Math.PI],       // 2: South
  [-1, 0, -Math.PI / 2], // 3: West
];

function makeNpcCustom(paintColor: string, vinylColor = '#F8FAFC', neonColor = 'none'): CarCustomization {
  return {
    paintColor,
    vinyl: 'none',
    vinylColor,
    neonColor,
    spoiler: 'stock',
    rims: 'classic',
    upgrades: { engine: 0, tires: 0, turbo: 0, chassis: 0 },
  };
}

function getNpcDims(carId: CarBodyId, vehicleKind: NpcVehicleKind, isPolice: boolean) {
  if (vehicleKind === 'truck') return { halfW: 14, halfL: 34, mass: 4.8 };
  if (vehicleKind === 'bus') return { halfW: 14, halfL: 39, mass: 5.8 };
  if (isPolice) return { halfW: 11, halfL: 21, mass: 1.45 };
  const entry = getCarEntry(carId);
  return { halfW: entry.width / 2, halfL: entry.length / 2, mass: entry.mass };
}

function getObbCorners(b: { x: number; y: number; yaw: number; halfW: number; halfL: number }): Array<[number, number]> {
  const cos = Math.cos(b.yaw);
  const sin = Math.sin(b.yaw);
  // local X (right) = (cos, sin), local Y (back) = (-sin, cos)
  const rx = cos * b.halfW;
  const ry = sin * b.halfW;
  const fx = sin * b.halfL;
  const fy = -cos * b.halfL;
  return [
    [b.x + fx - rx, b.y + fy - ry],
    [b.x + fx + rx, b.y + fy + ry],
    [b.x - fx + rx, b.y - fy + ry],
    [b.x - fx - rx, b.y - fy - ry],
  ];
}

function resolveObbPair(
  a: ObbBody,
  b: ObbBody
): { collided: boolean; impactSpeed: number; contactX: number; contactY: number } {
  // Broadphase quick reject
  const maxR = Math.hypot(a.halfW, a.halfL) + Math.hypot(b.halfW, b.halfL);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * dx + dy * dy > maxR * maxR) {
    return { collided: false, impactSpeed: 0, contactX: 0, contactY: 0 };
  }

  const cornersA = getObbCorners(a);
  const cornersB = getObbCorners(b);

  const axes: Array<[number, number]> = [
    [Math.cos(a.yaw), Math.sin(a.yaw)],
    [Math.sin(a.yaw), -Math.cos(a.yaw)],
    [Math.cos(b.yaw), Math.sin(b.yaw)],
    [Math.sin(b.yaw), -Math.cos(b.yaw)],
  ];

  let minOverlap = Infinity;
  let bestAxisX = 0;
  let bestAxisY = 0;

  for (const [ax, ay] of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    for (const [cx, cy] of cornersA) {
      const p = cx * ax + cy * ay;
      if (p < minA) minA = p;
      if (p > maxA) maxA = p;
    }

    let minB = Infinity;
    let maxB = -Infinity;
    for (const [cx, cy] of cornersB) {
      const p = cx * ax + cy * ay;
      if (p < minB) minB = p;
      if (p > maxB) maxB = p;
    }

    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) {
      return { collided: false, impactSpeed: 0, contactX: 0, contactY: 0 };
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxisX = ax;
      bestAxisY = ay;
    }
  }

  // Ensure normal points from A to B
  if (dx * bestAxisX + dy * bestAxisY < 0) {
    bestAxisX = -bestAxisX;
    bestAxisY = -bestAxisY;
  }

  const invMassA = 1 / a.mass;
  const invMassB = 1 / b.mass;
  const invMassSum = invMassA + invMassB;

  // Mass-weighted positional separation (heavy trucks barely budge!)
  const sep = minOverlap + 0.5;
  a.x -= bestAxisX * sep * (invMassA / invMassSum);
  a.y -= bestAxisY * sep * (invMassA / invMassSum);
  b.x += bestAxisX * sep * (invMassB / invMassSum);
  b.y += bestAxisY * sep * (invMassB / invMassSum);

  // Estimate contact point from deepest penetrating vertices
  let contactX = (a.x + b.x) / 2;
  let contactY = (a.y + b.y) / 2;
  let bestScore = -Infinity;
  for (const [cx, cy] of cornersA) {
    const proj = (cx - a.x) * bestAxisX + (cy - a.y) * bestAxisY;
    if (proj > bestScore) {
      bestScore = proj;
      contactX = cx;
      contactY = cy;
    }
  }

  const rAx = contactX - a.x;
  const rAy = contactY - a.y;
  const rBx = contactX - b.x;
  const rBy = contactY - b.y;

  // Point velocities including angular spin
  const velAx = a.vx - a.angVel * rAy;
  const velAy = a.vy + a.angVel * rAx;
  const velBx = b.vx - b.angVel * rBy;
  const velBy = b.vy + b.angVel * rBx;

  const rvx = velBx - velAx;
  const rvy = velBy - velAy;
  const velAlongNormal = rvx * bestAxisX + rvy * bestAxisY;

  if (velAlongNormal > 0) {
    return { collided: true, impactSpeed: 0, contactX, contactY };
  }

  const inertiaA = a.mass * (a.halfW * a.halfW + a.halfL * a.halfL) * 0.45;
  const inertiaB = b.mass * (b.halfW * b.halfW + b.halfL * b.halfL) * 0.45;

  const rACrossN = rAx * bestAxisY - rAy * bestAxisX;
  const rBCrossN = rBx * bestAxisY - rBy * bestAxisX;

  const denom =
    invMassSum + (rACrossN * rACrossN) / inertiaA + (rBCrossN * rBCrossN) / inertiaB;

  const restitution = 0.34;
  const j = (-(1 + restitution) * velAlongNormal) / denom;
  const ix = j * bestAxisX;
  const iy = j * bestAxisY;

  a.vx -= ix * invMassA;
  a.vy -= iy * invMassA;
  b.vx += ix * invMassB;
  b.vy += iy * invMassB;

  a.angVel = Math.max(-5.2, Math.min(5.2, a.angVel - (rACrossN * j) / inertiaA));
  b.angVel = Math.max(-5.2, Math.min(5.2, b.angVel + (rBCrossN * j) / inertiaB));

  // Tangential scrape impulse
  const tx = -bestAxisY;
  const ty = bestAxisX;
  const vt = rvx * tx + rvy * ty;
  const jt = (-vt * 0.22) / invMassSum;
  a.vx -= jt * tx * invMassA;
  a.vy -= jt * ty * invMassA;
  b.vx += jt * tx * invMassB;
  b.vy += jt * ty * invMassB;

  return { collided: true, impactSpeed: Math.abs(velAlongNormal), contactX, contactY };
}

function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  blocks: CityBlockRect[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const minSegX = Math.min(x1, x2);
  const maxSegX = Math.max(x1, x2);
  const minSegY = Math.min(y1, y2);
  const maxSegY = Math.max(y1, y2);

  for (const b of blocks) {
    const bx0 = b.x - b.w / 2;
    const bx1 = b.x + b.w / 2;
    const by0 = b.y - b.d / 2;
    const by1 = b.y + b.d / 2;

    if (maxSegX < bx0 || minSegX > bx1 || maxSegY < by0 || minSegY > by1) continue;

    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (x1 < bx0 || x1 > bx1) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (bx0 - x1) * inv;
      let t2 = (bx1 - x1) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (y1 < by0 || y1 > by1) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (by0 - y1) * inv;
      let t2 = (by1 - y1) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin < tmax) return false;
  }
  return true;
}

export class DriftEngine {
  private track: TrackData;
  private carId: CarBodyId;
  private custom: CarCustomization;
  private mode: GameMode;
  private attractMode: boolean;
  private callbacks: EngineCallbacks;

  private phase: 'countdown' | 'active' | 'finished' = 'countdown';
  private countdownTimer = 2.6;
  private lastBeepStep = 4;

  // Effective stats with garage upgrades
  private maxSpeed = 285;
  private accel = 2.3;
  private yawRate = 3.15;
  private slideGrip = 3.5;
  private grip = 8.8;
  private turboPower = 1.28;
  private turboRate = 36;
  private maxLives = 3;
  private playerMass = 1.25;
  private playerHalfW = 11;
  private playerHalfL = 21;

  // Vehicle kinematics
  private x = 0;
  private y = 0;
  private yaw = 0;
  private vang = 0;
  private angVel = 0;
  private speed = 0;
  private steer = 0;
  private nearestIdx = 0;
  private playerTotalProgress = 0;

  // Camera
  private camX = 0;
  private camY = 0;
  private camZoom = 1;
  private shakeTimer = 0;
  private shakeStrength = 0;
  private hitstopTimer = 0;

  // Gameplay counters
  private simTime = 0;
  private timeLeft = 45;
  private elapsedMs = 0;
  private currentLap = 1;
  private currentLapMs = 0;
  private bestLapMs: number | null = null;
  private nextCheckpoint = 1;
  private position = 1;
  private totalRacers = 1;
  private wantedLevel = 1;
  private wantedState: 'calm' | 'chased' | 'evading' = 'calm';
  private evadeProgress = 0;
  private evadedCount = 0;
  private arrestProgress = 0;
  private sirenTimer = 0;
  private score = 0;
  private driftAccum = 0;
  private driftTime = 0;
  private calmTime = 0;
  private driftMult = 1;
  private turboCharge = 65;
  private turboActive = false;
  private lives = 3;
  private crashTimer = 0;
  private invulnTimer = 0;
  private coinsPicked = 0;
  private driftBonusCoins = 0;
  private bannerText: string | null = null;
  private bannerColor = '#F5B82E';
  private bannerTimer = 0;
  private hudEmitAccum = 0;

  // World entities
  private coins: TrackCoin[] = [];
  private skids: SkidMark[] = [];
  private particles: Particle[] = [];
  private floats: FloatingText[] = [];
  private npcs: NpcEntity[] = [];
  private difficulty: FreeRoamDifficulty = 'medium';

  constructor(
    track: TrackData,
    carId: CarBodyId,
    custom: CarCustomization,
    mode: GameMode,
    attractMode: boolean,
    callbacks: EngineCallbacks,
    difficulty: FreeRoamDifficulty = 'medium'
  ) {
    this.difficulty = difficulty;
    this.track = track;
    this.carId = carId;
    this.custom = custom;
    this.mode = mode;
    this.attractMode = attractMode;
    this.callbacks = callbacks;

    this.computeStats();
    this.resetSession();
  }

  public finishFreeRoam() {
    if (this.mode !== 'freeroam' || this.phase === 'finished') return;
    this.finishGame(true, 'Sesión en Ciudad Abierta finalizada');
  }

  private computeStats() {
    const entry = getCarEntry(this.carId);
    const up = this.custom.upgrades;
    this.maxSpeed = entry.baseStats.maxSpeed + up.engine * 18;
    this.accel = entry.baseStats.accel + up.engine * 0.25;
    this.yawRate = entry.baseStats.yawRate + up.tires * 0.14;
    this.slideGrip = entry.baseStats.slideGrip - up.tires * 0.12;
    this.grip = entry.baseStats.grip + up.tires * 0.55;
    this.turboPower = entry.baseStats.turboPower + up.turbo * 0.04;
    this.turboRate = Math.max(20, entry.baseStats.turboRate - up.turbo * 4);
    this.maxLives = entry.baseStats.shields + (up.chassis > 0 ? 1 : 0);
    this.playerMass = entry.mass + up.chassis * 0.12;
    this.playerHalfW = entry.width / 2;
    this.playerHalfL = entry.length / 2;
  }

  private resetSession() {
    if (this.mode === 'freeroam' && !this.attractMode) {
      // Spawn at central avenue intersection right lane facing East
      this.x = -120;
      this.y = 36;
      this.yaw = Math.PI / 2;
      this.vang = Math.PI / 2;
    } else {
      const startPt = this.track.points[0];
      this.x = startPt.x;
      this.y = startPt.y;
      this.yaw = startPt.heading;
      this.vang = startPt.heading;
    }

    this.angVel = 0;
    this.speed = this.attractMode ? this.maxSpeed * 0.72 : 0;
    this.steer = 0;
    this.nearestIdx = 0;
    this.playerTotalProgress = 0;
    this.camX = this.x;
    this.camY = this.y;
    this.camZoom = this.attractMode ? 0.92 : 1;

    this.phase = this.attractMode ? 'active' : 'countdown';
    this.countdownTimer = this.mode === 'freeroam' ? 1.7 : 2.6;
    this.lastBeepStep = 4;

    this.timeLeft = this.track.driftDuration;
    this.elapsedMs = 0;
    this.currentLap = 1;
    this.currentLapMs = 0;
    this.bestLapMs = null;
    this.nextCheckpoint = 1;
    this.position = this.mode === 'race' ? 4 : 1;
    this.totalRacers = this.mode === 'race' ? 4 : 1;
    this.wantedLevel = this.mode === 'pursuit' ? 1 : 0;
    this.wantedState = this.mode === 'pursuit' ? 'chased' : 'calm';
    this.evadeProgress = 0;
    this.evadedCount = 0;
    this.arrestProgress = 0;
    this.sirenTimer = 0;

    this.score = 0;
    this.driftAccum = 0;
    this.driftTime = 0;
    this.calmTime = 0;
    this.driftMult = 1;
    this.turboCharge = 70;
    this.turboActive = false;
    this.lives = this.mode === 'pursuit' || this.mode === 'freeroam' ? this.maxLives + 1 : this.maxLives;
    this.crashTimer = 0;
    this.invulnTimer = 0;
    this.coinsPicked = 0;
    this.driftBonusCoins = 0;
    this.bannerText = null;
    this.bannerTimer = 0;

    this.coins =
      this.mode === 'freeroam'
        ? this.track.cityGrid.coinSeeds.map((c) => ({ ...c, collected: false }))
        : this.track.coinSeeds.map((c) => ({ ...c, collected: false }));
    this.skids = [];
    this.particles = [];
    this.floats = [];
    this.npcs = [];

    this.spawnInitialNpcs();
    this.emitHud();
  }

  private spawnInitialNpcs() {
    if (this.mode === 'freeroam' && !this.attractMode) {
      this.spawnFreeRoamCityTraffic();
      return;
    }

    const pts = this.track.points;
    const n = pts.length;

    if (this.attractMode) {
      const trafficOffsets = [16, 48, 95, 145];
      const colors = ['#EAB308', '#3B82F6', '#10B981', '#E11D48'];
      const bodies: CarBodyId[] = ['sombra', 'relampago', 'vipera', 'kitsune'];
      trafficOffsets.forEach((off, i) => {
        const idx = off % n;
        const pt = pts[idx];
        const lane = i % 2 === 0 ? -24 : 24;
        const vKind: NpcVehicleKind = i === 2 ? 'truck' : 'car';
        const isPol = i === 0;
        const dims = getNpcDims(bodies[i % bodies.length], vKind, isPol);
        this.npcs.push({
          id: `attract-${i}`,
          kind: isPol ? 'police' : 'traffic',
          vehicleKind: vKind,
          carId: bodies[i % bodies.length],
          custom: makeNpcCustom(isPol ? '#0F172A' : colors[i]),
          x: pt.x + Math.cos(pt.heading) * lane,
          y: pt.y + Math.sin(pt.heading) * lane,
          yaw: pt.heading,
          angVel: 0,
          steer: 0,
          speed: 175,
          baseSpeed: 175 + i * 12,
          mass: dims.mass,
          halfW: dims.halfW,
          halfL: dims.halfL,
          laneOffset: lane,
          trackIdx: idx,
          lap: 1,
          totalProgress: idx,
          nearMissCooldown: 0,
          alerted: isPol,
          gx: 0,
          gy: 0,
          dir: 0,
          lastSeenX: 0,
          lastSeenY: 0,
        });
      });
      return;
    }

    if (this.mode === 'race') {
      const rivals: Array<{
        label: string;
        carId: CarBodyId;
        color: string;
        neon: string;
        idxOffset: number;
        lane: number;
        baseSpeed: number;
      }> = [
        { label: 'ELENA', carId: 'titan', color: '#06B6D4', neon: '#22D3EE', idxOffset: 9, lane: -24, baseSpeed: 292 },
        { label: 'MATEO', carId: 'kitsune', color: '#10B981', neon: '#34D399', idxOffset: 6, lane: 24, baseSpeed: 280 },
        { label: 'SOFÍA', carId: 'vipera', color: '#E11D48', neon: '#FB7185', idxOffset: 3, lane: -18, baseSpeed: 268 },
      ];

      rivals.forEach((rv, i) => {
        const idx = rv.idxOffset % n;
        const pt = pts[idx];
        const dims = getNpcDims(rv.carId, 'car', false);
        this.npcs.push({
          id: `rival-${i}`,
          kind: 'rival',
          vehicleKind: 'car',
          label: rv.label,
          carId: rv.carId,
          custom: {
            ...makeNpcCustom(rv.color, '#F8FAFC', rv.neon),
            vinyl: 'stripe',
            spoiler: 'gt',
            // Each rival shows off a different JDM body kit
            ...([
              { widebody: 'overfender', frontAero: 'splitter', intake: 'scoop', decal: 'touge' },
              { widebody: 'street', frontAero: 'canards', intake: 'louvers', decal: 'hinomaru' },
              { widebody: 'street', frontAero: 'lip', intake: 'naca', decal: 'katana' },
            ] as const)[i % 3],
          },
          x: pt.x + Math.cos(pt.heading) * rv.lane,
          y: pt.y + Math.sin(pt.heading) * rv.lane,
          yaw: pt.heading,
          angVel: 0,
          steer: 0,
          speed: 0,
          baseSpeed: rv.baseSpeed,
          mass: dims.mass,
          halfW: dims.halfW,
          halfL: dims.halfL,
          laneOffset: rv.lane,
          trackIdx: idx,
          lap: 1,
          totalProgress: idx,
          nearMissCooldown: 0,
          alerted: false,
          gx: 0,
          gy: 0,
          dir: 0,
          lastSeenX: 0,
          lastSeenY: 0,
        });
      });
    } else if (this.mode === 'pursuit') {
      const trafficColors = ['#EAB308', '#3B82F6', '#10B981', '#94A3B8', '#F97316', '#E11D48'];
      const trafficModels: CarBodyId[] = ['sombra', 'relampago', 'vipera', 'sombra', 'relampago', 'kitsune'];
      for (let i = 0; i < 6; i++) {
        const idx = Math.floor(((i + 0.5) / 6) * n) % n;
        const pt = pts[idx];
        const lane = i % 2 === 0 ? -24 : 24;
        const vKind: NpcVehicleKind = i === 1 ? 'truck' : i === 4 ? 'bus' : 'car';
        const dims = getNpcDims(trafficModels[i], vKind, false);
        this.npcs.push({
          id: `traffic-${i}`,
          kind: 'traffic',
          vehicleKind: vKind,
          carId: trafficModels[i],
          custom: makeNpcCustom(trafficColors[i], vKind === 'bus' ? '#F5B82E' : '#E2E8F0'),
          x: pt.x + Math.cos(pt.heading) * lane,
          y: pt.y + Math.sin(pt.heading) * lane,
          yaw: pt.heading,
          angVel: 0,
          steer: 0,
          speed: vKind === 'car' ? 145 : 112,
          baseSpeed: vKind === 'car' ? 145 + (i % 3) * 18 : 112,
          mass: dims.mass,
          halfW: dims.halfW,
          halfL: dims.halfL,
          laneOffset: lane,
          trackIdx: idx,
          lap: 1,
          totalProgress: idx,
          nearMissCooldown: 0,
          alerted: false,
          gx: 0,
          gy: 0,
          dir: 0,
          lastSeenX: 0,
          lastSeenY: 0,
        });
      }

      this.spawnPoliceUnit(1);
    }
  }

  private spawnFreeRoamCityTraffic() {
    const grid = this.track.cityGrid;
    const coords = grid.streetCoords;
    const gLen = coords.length;

    const addGridNpc = (
      id: string,
      kind: NpcEntity['kind'],
      vehicleKind: NpcVehicleKind,
      carId: CarBodyId,
      color: string,
      vinylColor: string,
      gx: number,
      gy: number,
      dir: number,
      baseSpeed: number
    ) => {
      gx = Math.max(0, Math.min(gLen - 1, gx));
      gy = Math.max(0, Math.min(gLen - 1, gy));
      const [, , heading] = DIR_VEC[dir];
      const next = this.pickNextGridIntersection(gx, gy, dir, false, 0, 0);
      const lane = 36;
      const sx = coords[gx] + Math.cos(heading) * lane;
      const sy = coords[gy] + Math.sin(heading) * lane;
      const dims = getNpcDims(carId, vehicleKind, kind === 'police');
      this.npcs.push({
        id,
        kind,
        vehicleKind,
        carId,
        custom: makeNpcCustom(color, vinylColor),
        x: sx,
        y: sy,
        yaw: heading,
        angVel: 0,
        steer: 0,
        speed: baseSpeed * 0.7,
        baseSpeed,
        mass: dims.mass,
        halfW: dims.halfW,
        halfL: dims.halfL,
        laneOffset: lane,
        trackIdx: 0,
        lap: 1,
        totalProgress: 0,
        nearMissCooldown: 0,
        alerted: false,
        gx: next.nx,
        gy: next.ny,
        dir: next.ndir,
        lastSeenX: this.x,
        lastSeenY: this.y,
      });
    };

    // 12 City Cars
    const carColors = ['#EAB308', '#3B82F6', '#10B981', '#94A3B8', '#F97316', '#E11D48', '#A855F7', '#06B6D4'];
    const carBodies: CarBodyId[] = ['sombra', 'relampago', 'vipera', 'kitsune'];
    const mid = Math.floor(gLen / 2);
    const big = gLen >= 13;
    for (let i = 0; i < (big ? 26 : 12); i++) {
      const gx = (i * 5 + 1) % gLen;
      const gy = (i * 7 + 2) % gLen;
      // Avoid spawning right on the player's spawn crossing
      const safeGx = gx === mid && gy === mid ? mid - 1 : gx;
      addGridNpc(
        `city-car-${i}`,
        'traffic',
        'car',
        carBodies[i % carBodies.length],
        carColors[i % carColors.length],
        '#F8FAFC',
        safeGx,
        gy,
        i % 4,
        142 + (i % 4) * 14
      );
    }

    // 4 Heavy Cargo Trucks
    const truckColors = ['#DC2626', '#2563EB', '#D97706', '#059669', '#7C3AED', '#0891B2'];
    const cargoColors = ['#E2E8F0', '#CBD5E1', '#FDE68A', '#D1FAE5', '#E9D5FF', '#CFFAFE'];
    const truckSpawns: Array<[number, number, number]> = [
      [1, 2, 1],
      [mid + 1, 1, 2],
      [gLen - 2, mid + 1, 3],
      [2, gLen - 2, 0],
      [mid - 3, mid + 2, 1],
      [gLen - 3, 3, 2],
    ];
    truckSpawns.slice(0, big ? 6 : 2).forEach(([gx, gy, dir], i) => {
      addGridNpc(
        `city-truck-${i}`,
        'traffic',
        'truck',
        'titan',
        truckColors[i],
        cargoColors[i],
        gx,
        gy,
        dir,
        112 + i * 5
      );
    });

    // 4 Urban Transit Buses
    const busColors = ['#1D4ED8', '#047857', '#B91C1C', '#0F766E', '#1D4ED8', '#B45309'];
    const busStripes = ['#F5B82E', '#F8FAFC', '#FDE047', '#22D3EE', '#F8FAFC', '#FDE047'];
    const busSpawns: Array<[number, number, number]> = [
      [mid, 1, 1],
      [1, mid + 1, 0],
      [gLen - 2, 2, 2],
      [mid + 2, gLen - 2, 3],
      [3, 3, 1],
      [gLen - 4, gLen - 4, 3],
    ];
    busSpawns.slice(0, big ? 6 : 2).forEach(([gx, gy, dir], i) => {
      addGridNpc(
        `city-bus-${i}`,
        'traffic',
        'bus',
        'titan',
        busColors[i],
        busStripes[i],
        gx,
        gy,
        dir,
        104 + i * 4
      );
    });

    // Patrolling Police Cruisers across different quadrants (start calm until LoS!)
    // Count depends on difficulty: Fácil 2 · Medio 4 · Difícil 6
    const policeSpawns: Array<[number, number, number]> = [
      [mid + 1, mid, 3], // 1 intersection ahead East on the central boulevard so the player meets a patrol early
      [mid - 2, mid - 2, 1],
      [mid + 2, mid + 3, 0],
      [mid - 4, mid + 2, 2],
      [mid + 4, mid - 3, 3],
      [mid - 1, mid + 4, 1],
    ].slice(0, FREEROAM_POLICE_COUNT[this.difficulty]) as Array<[number, number, number]>;
    policeSpawns.forEach(([gx, gy, dir], i) => {
      addGridNpc(
        `city-police-${i}`,
        'police',
        'car',
        i >= 3 ? 'vipera' : 'relampago',
        '#0F172A',
        '#F8FAFC',
        gx,
        gy,
        dir,
        155
      );
    });

    // Traffic on the outside roads (country roads, passes, coastal highway)
    const outW = grid.outside;
    const roadCount = { ciudad: 4, montana: 12, poblados: 20, costa: 18 }[grid.zone];
    const roadColors = ['#F8FAFC', '#EAB308', '#3B82F6', '#10B981', '#DC2626', '#94A3B8', '#F97316', '#7C3AED'];
    for (let k = 0; k < roadCount && outW.roads.length > 0; k++) {
      const r = k % outW.roads.length;
      const pts = outW.roads[r].points;
      if (pts.length < 40) continue;
      const i = 15 + Math.floor(((k * 0.618) % 1) * (pts.length - 30));
      const dir: 1 | -1 = k % 2 === 0 ? 1 : -1;
      const p = pts[i];
      const heavy = grid.zone !== 'montana' && k % 5 === 4;
      const vehicleKind: NpcVehicleKind = heavy ? (k % 10 === 4 ? 'truck' : 'bus') : 'car';
      const carId = carBodies[k % carBodies.length];
      const dims = getNpcDims(carId, vehicleKind, false);
      const baseSpeed = heavy ? 150 : 175 + (k % 4) * 12;
      this.npcs.push({
        id: `road-${k}`,
        kind: 'traffic',
        vehicleKind,
        carId,
        custom: makeNpcCustom(roadColors[k % roadColors.length], '#E2E8F0'),
        x: p.x + Math.cos(p.heading) * 28 * dir,
        y: p.y + Math.sin(p.heading) * 28 * dir,
        yaw: dir === 1 ? p.heading : normalizeAngle(p.heading + Math.PI),
        angVel: 0,
        steer: 0,
        speed: baseSpeed * 0.7,
        baseSpeed,
        mass: dims.mass,
        halfW: dims.halfW,
        halfL: dims.halfL,
        laneOffset: 28,
        trackIdx: 0,
        lap: 1,
        totalProgress: 0,
        nearMissCooldown: 0,
        alerted: false,
        gx: 0,
        gy: 0,
        dir: 0,
        lastSeenX: this.x,
        lastSeenY: this.y,
        road: { r, i, dir },
      });
    }
  }

  private pickNextGridIntersection(
    gx: number,
    gy: number,
    currDir: number,
    chaseMode: boolean,
    targetX: number,
    targetY: number
  ): { nx: number; ny: number; ndir: number } {
    const coords = this.track.cityGrid.streetCoords;
    const maxIdx = coords.length - 1;
    const opposite = (currDir + 2) % 4;
    const candidates: Array<{ nx: number; ny: number; ndir: number; score: number }> = [];

    for (let d = 0; d < 4; d++) {
      const [dx, dy] = DIR_VEC[d];
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 0 || nx > maxIdx || ny < 0 || ny > maxIdx) continue;
      if (d === opposite && candidates.length > 0) continue; // avoid U-turn if other choices exist

      if (chaseMode) {
        const dist = Math.hypot(coords[nx] - targetX, coords[ny] - targetY);
        candidates.push({ nx, ny, ndir: d, score: -dist });
      } else {
        const straightBonus = d === currDir ? 0.35 : 0;
        candidates.push({ nx, ny, ndir: d, score: Math.random() + straightBonus });
      }
    }

    // Include opposite if dead-end corner only had opposite
    if (candidates.length === 0) {
      const [dx, dy] = DIR_VEC[opposite];
      const nx = Math.max(0, Math.min(maxIdx, gx + dx));
      const ny = Math.max(0, Math.min(maxIdx, gy + dy));
      return { nx, ny, ndir: opposite };
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates[0];
  }

  private spawnPoliceUnit(unitNumber: number) {
    const pts = this.track.points;
    const n = pts.length;
    const offsetBack = 24 + unitNumber * 12;
    const idx = (this.nearestIdx - offsetBack + n) % n;
    const pt = pts[idx];
    const lane = unitNumber % 2 === 0 ? 22 : -22;
    const carId: CarBodyId = unitNumber >= 3 ? 'vipera' : 'relampago';
    const dims = getNpcDims(carId, 'car', true);

    this.npcs.push({
      id: `police-${unitNumber}`,
      kind: 'police',
      vehicleKind: 'car',
      carId,
      custom: makeNpcCustom('#0F172A'),
      x: pt.x + Math.cos(pt.heading) * lane,
      y: pt.y + Math.sin(pt.heading) * lane,
      yaw: pt.heading,
      angVel: 0,
      steer: 0,
      speed: 220,
      baseSpeed: 282 + unitNumber * 12,
      mass: dims.mass,
      halfW: dims.halfW,
      halfL: dims.halfL,
      laneOffset: lane,
      trackIdx: idx,
      lap: 1,
      totalProgress: idx,
      nearMissCooldown: 0,
      alerted: true,
      gx: 0,
      gy: 0,
      dir: 0,
      lastSeenX: this.x,
      lastSeenY: this.y,
    });
  }

  private findNearestTrackIndex(x: number, y: number, hintIdx: number): { idx: number; dist: number } {
    const pts = this.track.points;
    const n = pts.length;
    let bestIdx = hintIdx;
    let bestDistSq = Infinity;

    for (let offset = -32; offset <= 45; offset++) {
      const idx = (hintIdx + offset + n) % n;
      const dx = pts[idx].x - x;
      const dy = pts[idx].y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }

    if (bestDistSq > (this.track.roadWidth * 1.8) ** 2) {
      for (let i = 0; i < n; i += 2) {
        const dx = pts[i].x - x;
        const dy = pts[i].y - y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    return { idx: bestIdx, dist: Math.sqrt(bestDistSq) };
  }

  private spawnFloat(x: number, y: number, text: string, color: string, size = 20) {
    if (this.attractMode) return;
    this.floats.push({ x, y, text, color, size, t: 0 });
  }

  private showBanner(text: string, color: string) {
    if (this.attractMode) return;
    this.bannerText = text;
    this.bannerColor = color;
    this.bannerTimer = 1.6;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        t: 0,
        life: 0.4 + Math.random() * 0.35,
        color,
        size: 3 + Math.random() * 3.5,
        kind: 'spark',
      });
    }
  }

  private bankDrift() {
    const pts = Math.round(this.driftAccum);
    if (pts >= 20) {
      this.score += pts;
      this.spawnFloat(this.x, this.y - 32, `+${pts}`, '#34D399', 24);
      const isEpic = this.driftTime >= 1.7 || pts >= 180;
      if (isEpic) {
        const bonusCoin = Math.max(2, Math.floor(pts / 70));
        this.driftBonusCoins += bonusCoin;
        this.showBanner(`¡DERRAPE ÉPICO! +${bonusCoin} MONEDAS`, '#F5B82E');
        soundFX.driftBank(true);
      } else {
        soundFX.driftBank(false);
      }
    }
    this.driftAccum = 0;
    this.driftTime = 0;
    this.driftMult = 1;
  }

  private obstacleCells: Map<string, Array<{ x: number; y: number; r: number }>> | null = null;
  private roundaboutByNode: Map<string, { x: number; y: number; r: number; ringR: number }> | null = null;

  private cellKey(x: number, y: number): string {
    const c = this.track.cityGrid.cellSize;
    return `${Math.floor(x / c)},${Math.floor(y / c)}`;
  }

  /** Lazily bucket round obstacles (trees, fountains, parked cars, roundabout islands) by city cell */
  private getObstacleCells() {
    if (this.obstacleCells) return this.obstacleCells;
    const map = new Map<string, Array<{ x: number; y: number; r: number }>>();
    const grid = this.track.cityGrid;
    const add = (o: { x: number; y: number; r: number }) => {
      const k = this.cellKey(o.x, o.y);
      let list = map.get(k);
      if (!list) map.set(k, (list = []));
      list.push(o);
    };
    grid.obstacles.forEach(add);
    grid.roundabouts.forEach((rb) => add({ x: rb.x, y: rb.y, r: rb.r }));
    this.obstacleCells = map;
    return map;
  }

  private roundaboutAtNode(gx: number, gy: number) {
    if (!this.roundaboutByNode) {
      this.roundaboutByNode = new Map();
      for (const rb of this.track.cityGrid.roundabouts) this.roundaboutByNode.set(`${rb.gx},${rb.gy}`, rb);
    }
    return this.roundaboutByNode.get(`${gx},${gy}`);
  }

  /** Distance at which an NPC counts as having reached a grid node (bigger at roundabouts) */
  private nodeReach(gx: number, gy: number, base: number): number {
    const rb = this.roundaboutAtNode(gx, gy);
    return rb ? rb.r + 62 : base;
  }

  /** If the straight line to the target crosses a roundabout island, steer around the ring (counter-clockwise) */
  private avoidIslands(x: number, y: number, tx: number, ty: number): [number, number] {
    for (const rb of this.track.cityGrid.roundabouts) {
      const dcx = x - rb.x;
      const dcy = y - rb.y;
      const dist = Math.hypot(dcx, dcy);
      if (dist > rb.ringR + 90) continue;
      const sx = tx - x;
      const sy = ty - y;
      const l2 = sx * sx + sy * sy || 1;
      const t = Math.max(0, Math.min(1, -(dcx * sx + dcy * sy) / l2));
      const px = x + sx * t - rb.x;
      const py = y + sy * t - rb.y;
      if (Math.hypot(px, py) > rb.r + 28) continue;
      const a = Math.atan2(dcy, dcx);
      const ring = rb.r + 40;
      const na = a - 0.7;
      return [rb.x + Math.cos(na) * ring, rb.y + Math.sin(na) * ring];
    }
    return [tx, ty];
  }

  private roadIndex: RoadIndex | null = null;
  private navHash: Map<string, number[]> | null = null;

  private getRoadIndex(): RoadIndex {
    if (!this.roadIndex) this.roadIndex = new RoadIndex(this.track.cityGrid.outside.roads, 160);
    return this.roadIndex;
  }

  /** Nearest outside-road point within a couple of hundred units */
  private roadInfo(x: number, y: number) {
    return this.getRoadIndex().nearest(x, y, 1);
  }

  private inTown(x: number, y: number, m = 4): boolean {
    const cb = this.track.cityGrid.cityBounds;
    return x > cb.minX - m && x < cb.maxX + m && y > cb.minY - m && y < cb.maxY + m;
  }

  private villageAt(x: number, y: number, extra = 0) {
    return this.track.cityGrid.outside.villages.find((v) => Math.hypot(v.x - x, v.y - y) < v.r + extra);
  }

  private nearestNavNode(x: number, y: number): number {
    const nodes = this.track.cityGrid.outside.nav.nodes;
    const C = 300;
    if (!this.navHash) {
      this.navHash = new Map();
      nodes.forEach((n, i) => {
        const k = `${Math.floor(n.x / C)},${Math.floor(n.y / C)}`;
        let l = this.navHash!.get(k);
        if (!l) this.navHash!.set(k, (l = []));
        l.push(i);
      });
    }
    const cx = Math.floor(x / C);
    const cy = Math.floor(y / C);
    for (let ring = 1; ring <= 8; ring++) {
      let best = -1;
      let bd = Infinity;
      for (let ox = -ring; ox <= ring; ox++) {
        for (let oy = -ring; oy <= ring; oy++) {
          for (const i of this.navHash.get(`${cx + ox},${cy + oy}`) ?? []) {
            const d = Math.hypot(nodes[i].x - x, nodes[i].y - y);
            if (d < bd) {
              bd = d;
              best = i;
            }
          }
        }
      }
      if (best >= 0) return best;
    }
    return 0;
  }

  /** Breadth-first path over the road graph (nodes are evenly spaced, so hops ≈ distance) */
  private navPath(from: number, to: number): number[] {
    const adj = this.track.cityGrid.outside.nav.adj;
    if (from === to) return [to];
    const prev = new Int32Array(adj.length).fill(-1);
    prev[from] = from;
    const queue = [from];
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi];
      if (u === to) break;
      for (const v of adj[u]) {
        if (prev[v] !== -1) continue;
        prev[v] = u;
        queue.push(v);
      }
    }
    if (prev[to] === -1) return [to];
    const path: number[] = [];
    for (let u = to; u !== from; u = prev[u]) path.push(u);
    path.push(from);
    return path.reverse();
  }

  private resolveFreeRoamVehicleVsBlocks(
    entity: { x: number; y: number; yaw: number; speed: number; vang?: number; angVel: number },
    radius: number,
    isPlayer: boolean
  ) {
    const grid = this.track.cityGrid;
    let hitWall = false;

    // 1. Outside the town the car must stay on a road or inside a village square
    const outW = grid.outside;
    const inTown = this.inTown(entity.x, entity.y, 4);
    const ri = this.roadInfo(entity.x, entity.y);
    const vil = this.villageAt(entity.x, entity.y, 0);
    const onRoad = !!ri && ri.dist < outW.roads[ri.road].width / 2 + 10;
    if (!inTown && !vil && outW.roads.length > 0) {
      const near = ri ?? this.getRoadIndex().nearestAnywhere(entity.x, entity.y);
      const rd = outW.roads[near.road];
      const limit = rd.width / 2 - radius - 2;
      const vNear = this.villageAt(entity.x, entity.y, 70);
      if (vNear && near.dist > limit) {
        const dx = entity.x - vNear.x;
        const dy = entity.y - vNear.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const lim = vNear.r - radius - 2;
        entity.x = vNear.x + (dx / d) * lim;
        entity.y = vNear.y + (dy / d) * lim;
        entity.speed *= 0.86;
        if (entity.speed > 90) hitWall = true;
      } else if (near.dist > limit) {
        const p = rd.points[near.idx];
        const dx = entity.x - p.x;
        const dy = entity.y - p.y;
        const len = Math.max(1, near.dist);
        entity.x = p.x + (dx / len) * limit;
        entity.y = p.y + (dy / len) * limit;
        const vHeading = entity.vang ?? entity.yaw;
        const roadDir = Math.abs(normalizeAngle(p.heading - vHeading)) < Math.PI / 2 ? p.heading : normalizeAngle(p.heading + Math.PI);
        if (entity.vang !== undefined) entity.vang = normalizeAngle(entity.vang + normalizeAngle(roadDir - entity.vang) * 0.6);
        entity.yaw = normalizeAngle(entity.yaw + normalizeAngle(roadDir - entity.yaw) * 0.35);
        entity.speed *= 0.86;
        if (entity.speed > 90) hitWall = true;
      }
    }

    // 2. Clamp to the town rectangle, except where a road leaves it
    const cb = grid.cityBounds;
    const pad = radius + 6;
    const free = onRoad || !!vil || !inTown;
    const minX = free ? -Infinity : cb.minX + pad;
    const maxX = free ? Infinity : cb.maxX - pad;
    const minY = free ? -Infinity : cb.minY + pad;
    const maxY = free ? Infinity : cb.maxY - pad;

    if (entity.x < minX) {
      entity.x = minX;
      entity.speed *= 0.75;
      hitWall = true;
    } else if (entity.x > maxX) {
      entity.x = maxX;
      entity.speed *= 0.75;
      hitWall = true;
    }
    if (entity.y < minY) {
      entity.y = minY;
      entity.speed *= 0.75;
      hitWall = true;
    } else if (entity.y > maxY) {
      entity.y = maxY;
      entity.speed *= 0.75;
      hitWall = true;
    }

    // 2. Solid city block AABB collision + smooth wall slide
    for (const blk of grid.blocks) {
      const hw = blk.w / 2 + radius;
      const hd = blk.d / 2 + radius;
      const dx = entity.x - blk.x;
      const dy = entity.y - blk.y;

      if (Math.abs(dx) < hw && Math.abs(dy) < hd) {
        const penX = hw - Math.abs(dx);
        const penY = hd - Math.abs(dy);
        let nx = 0;
        let ny = 0;
        if (penX < penY) {
          nx = dx >= 0 ? 1 : -1;
          entity.x = blk.x + nx * hw;
        } else {
          ny = dy >= 0 ? 1 : -1;
          entity.y = blk.y + ny * hd;
        }

        // Slide velocity vector along wall tangent
        const vHeading = entity.vang ?? entity.yaw;
        let vx = Math.sin(vHeading) * entity.speed;
        let vy = -Math.cos(vHeading) * entity.speed;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          vx -= vn * 1.15 * nx;
          vy -= vn * 1.15 * ny;
          entity.speed = Math.hypot(vx, vy) * 0.84;
          const slideAng = Math.atan2(vx, -vy);
          if (entity.vang !== undefined) {
            entity.vang = normalizeAngle(entity.vang + normalizeAngle(slideAng - entity.vang) * 0.65);
          }
          entity.yaw = normalizeAngle(entity.yaw + normalizeAngle(slideAng - entity.yaw) * 0.45);
          if (Math.abs(vn) > 75) hitWall = true;
        }
      }
    }

    // 3. Round obstacles: trees, fountains, parked cars, roundabout islands
    const cells = this.getObstacleCells();
    const c = grid.cellSize;
    const cx = Math.floor(entity.x / c);
    const cy = Math.floor(entity.y / c);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const list = cells.get(`${cx + ox},${cy + oy}`);
        if (!list) continue;
        for (const o of list) {
          const dx = entity.x - o.x;
          const dy = entity.y - o.y;
          const minD = o.r + radius;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD) continue;
          const d = Math.sqrt(d2) || 1;
          const nx = dx / d;
          const ny = dy / d;
          entity.x = o.x + nx * minD;
          entity.y = o.y + ny * minD;
          const vHeading = entity.vang ?? entity.yaw;
          let vx = Math.sin(vHeading) * entity.speed;
          let vy = -Math.cos(vHeading) * entity.speed;
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            vx -= vn * 1.1 * nx;
            vy -= vn * 1.1 * ny;
            entity.speed = Math.hypot(vx, vy) * 0.8;
            const slideAng = Math.atan2(vx, -vy);
            if (entity.vang !== undefined) entity.vang = normalizeAngle(entity.vang + normalizeAngle(slideAng - entity.vang) * 0.6);
            entity.yaw = normalizeAngle(entity.yaw + normalizeAngle(slideAng - entity.yaw) * 0.4);
            if (Math.abs(vn) > 75) hitWall = true;
          }
        }
      }
    }

    if (hitWall && isPlayer && this.shakeTimer <= 0 && !this.attractMode) {
      this.shakeTimer = 0.16;
      this.shakeStrength = 5;
      this.spawnBurst(entity.x, entity.y, '#F5B82E', 7, 120);
      soundFX.crash();
    }
  }

  private handleBarrierHit(dist: number, nearestPtIdx: number) {
    const pts = this.track.points;
    const pt = pts[nearestPtIdx];
    const halfRoad = this.track.roadWidth / 2;

    if (this.mode === 'drift' && !this.attractMode && this.invulnTimer <= 0) {
      this.lives--;
      this.crashTimer = 0.72;
      this.hitstopTimer = 0.05;
      this.shakeTimer = 0.3;
      this.shakeStrength = 9;
      soundFX.crash();

      if (this.driftAccum >= 20) {
        this.spawnFloat(this.x, this.y - 40, 'DERRAPE PERDIDO', '#FB7185', 18);
      }
      this.driftAccum = 0;
      this.driftTime = 0;
      this.driftMult = 1;

      this.spawnBurst(this.x, this.y, this.custom.paintColor, 18, 190);
      this.spawnBurst(this.x, this.y, '#F5B82E', 10, 140);
      this.showBanner(this.lives > 0 ? '¡IMPACTO! -1 ESCUDO' : '¡SIN ESCUDOS!', '#FB7185');

      if (this.lives <= 0) {
        this.finishGame(false, '¡Sin escudos!');
      }
      return;
    }

    const dx = this.x - pt.x;
    const dy = this.y - pt.y;
    const len = Math.max(1, dist);
    const maxAllowed = halfRoad - 6;
    this.x = pt.x + (dx / len) * maxAllowed;
    this.y = pt.y + (dy / len) * maxAllowed;
    this.speed *= 0.82;
    this.vang = normalizeAngle(this.vang + normalizeAngle(pt.heading - this.vang) * 0.35);
    this.yaw = normalizeAngle(this.yaw + normalizeAngle(pt.heading - this.yaw) * 0.3);

    if (this.shakeTimer <= 0 && !this.attractMode) {
      this.shakeTimer = 0.16;
      this.shakeStrength = 5;
      this.hitstopTimer = 0.03;
      this.spawnBurst(this.x, this.y, '#F5B82E', 7, 120);
      soundFX.crash();
    }
  }

  private finishGame(victory: boolean, reason: string) {
    if (this.phase === 'finished') return;
    if (this.driftAccum >= 20 && this.crashTimer <= 0) {
      this.bankDrift();
    }
    this.phase = 'finished';

    const lifeBonus = this.mode === 'drift' ? Math.max(0, this.lives) * 120 : 0;
    this.score += lifeBonus;

    let completionCoins = 15;
    if (this.mode === 'race') {
      const podiumRewards = [95, 65, 45, 25];
      completionCoins = victory ? podiumRewards[Math.max(0, Math.min(3, this.position - 1))] : 15;
    } else if (this.mode === 'pursuit') {
      const survivalSecs = this.elapsedMs / 1000;
      completionCoins = Math.max(15, Math.round(survivalSecs * 1.9));
    } else if (this.mode === 'freeroam') {
      completionCoins = Math.max(15, Math.floor(this.score / 85) + this.evadedCount * 10);
    } else {
      completionCoins = Math.max(15, Math.floor(this.score / 55));
    }

    const totalCoinsEarned = this.coinsPicked * 4 + this.driftBonusCoins + completionCoins;

    if ((this.mode === 'pursuit' || this.mode === 'freeroam') && !victory) {
      soundFX.busted();
    } else {
      soundFX.win();
    }

    this.emitHud();
    this.callbacks.onFinish({
      mode: this.mode,
      trackId: this.track.id,
      carId: this.carId,
      reason,
      victory,
      score: Math.round(this.score),
      totalTimeMs: Math.round(this.elapsedMs),
      bestLapMs: this.bestLapMs ? Math.round(this.bestLapMs) : null,
      position: this.mode === 'race' ? this.position : undefined,
      totalRacers: this.mode === 'race' ? this.totalRacers : undefined,
      wantedLevel: this.mode === 'pursuit' || this.mode === 'freeroam' ? this.wantedLevel : undefined,
      evadedCount: this.mode === 'freeroam' ? this.evadedCount : undefined,
      coinsPicked: this.coinsPicked,
      driftBonusCoins: this.driftBonusCoins,
      completionCoins,
      totalCoinsEarned,
      isNewRecord: false,
      livesRemaining: this.lives,
    });
  }

  private getAttractSteer(): number {
    const pts = this.track.points;
    const lookIdx = (this.nearestIdx + 16) % pts.length;
    const target = pts[lookIdx];
    const desired = Math.atan2(target.x - this.x, -(target.y - this.y));
    const diff = normalizeAngle(desired - this.yaw);
    return Math.max(-1, Math.min(1, diff * 2.2));
  }

  private syncBodyToPlayer(body: ObbBody) {
    this.x = body.x;
    this.y = body.y;
    this.angVel = body.angVel;
    const newSpd = Math.hypot(body.vx, body.vy);
    this.speed = Math.min(this.maxSpeed * 1.35, newSpd);
    if (newSpd > 8) {
      this.vang = Math.atan2(body.vx, -body.vy);
    }
  }

  private syncBodyToNpc(npc: NpcEntity, body: ObbBody) {
    npc.x = body.x;
    npc.y = body.y;
    npc.angVel = body.angVel;
    const newSpd = Math.hypot(body.vx, body.vy);
    npc.speed = Math.min(420, newSpd);
    if (newSpd > 8) {
      const velAng = Math.atan2(body.vx, -body.vy);
      npc.yaw = normalizeAngle(npc.yaw + normalizeAngle(velAng - npc.yaw) * 0.35);
    }
  }

  private updateNpcs(dt: number): boolean {
    const isFreeRoam = this.mode === 'freeroam' && !this.attractMode;
    const pts = this.track.points;
    const n = pts.length;
    const halfRoad = this.track.roadWidth / 2;
    const coords = this.track.cityGrid.streetCoords;

    const grid = this.track.cityGrid;
    const outW = grid.outside;
    const playerOut = isFreeRoam && !this.inTown(this.x, this.y, -10);
    const playerRi = playerOut ? this.roadInfo(this.x, this.y) : null;
    const gN = coords.length;
    const inwardDir = (gx: number, gy: number) => (gx >= gN - 1 ? 3 : gx <= 0 ? 1 : gy <= 0 ? 2 : 0);

    let closestPoliceDist = Infinity;
    let anyPoliceHasLos = false;
    let alertedPoliceCount = 0;

    for (const npc of this.npcs) {
      if (npc.nearMissCooldown > 0) npc.nearMissCooldown -= dt;

      // Apply residual angular spin from impacts
      if (Math.abs(npc.angVel) > 0.01) {
        npc.yaw = normalizeAngle(npc.yaw + npc.angVel * dt);
        npc.angVel *= Math.exp(-5.5 * dt);
      }

      let targetX = npc.x;
      let targetY = npc.y;
      let targetSpd = npc.baseSpeed;

      if (isFreeRoam) {
        const distToPlayer = Math.hypot(this.x - npc.x, this.y - npc.y);

        if (npc.kind === 'police') {
          if (distToPlayer < closestPoliceDist) closestPoliceDist = distToPlayer;

          const hasLos =
            distToPlayer < 460 &&
            hasLineOfSight(npc.x, npc.y, this.x, this.y, this.track.cityGrid.blocks);

          // Police Detection Cone when patrolling
          if (!npc.alerted && hasLos && distToPlayer < 330) {
            const angToPlayer = Math.atan2(this.x - npc.x, -(this.y - npc.y));
            const coneDiff = Math.abs(normalizeAngle(angToPlayer - npc.yaw));
            const suspicious = this.speed > 175 || this.driftAccum > 15 || this.wantedState !== 'calm';
            const fov = suspicious ? 0.85 : 0.56;
            if (coneDiff <= fov || distToPlayer < 120) {
              npc.alerted = true;
              npc.lastSeenX = this.x;
              npc.lastSeenY = this.y;
              if (this.wantedState === 'calm') {
                this.showBanner('¡PATRULLA ALERTADA! ¡PIÉRDELOS ENTRE CALLES!', '#FB7185');
                soundFX.sirenChirp();
              } else if (this.wantedState === 'evading') {
                this.showBanner('¡TE HAN VUELTO A LOCALIZAR!', '#FB7185');
                soundFX.sirenChirp();
              }
              this.wantedState = 'chased';
              this.evadeProgress = 0;
            }
          }

          if (npc.alerted) {
            alertedPoliceCount++;
            if (hasLos) {
              anyPoliceHasLos = true;
              npc.lastSeenX = this.x;
              npc.lastSeenY = this.y;
            }
            // If chased & far away, relocate cruiser smoothly onto an avenue near player
            if (this.wantedState === 'chased' && distToPlayer > 1180 && playerOut && playerRi) {
              // Player escaped out of town: bring the cruiser onto their road, behind them
              const rpts = outW.roads[playerRi.road].points;
              const back = playerRi.idx > 50 ? -45 : 45;
              const idx = Math.max(0, Math.min(rpts.length - 1, playerRi.idx + back));
              const p = rpts[idx];
              npc.x = p.x;
              npc.y = p.y;
              npc.yaw = back < 0 ? p.heading : normalizeAngle(p.heading + Math.PI);
              npc.speed = 230;
              npc.navPath = undefined;
            } else if (this.wantedState === 'chased' && distToPlayer > 1180) {
              const pGx = Math.max(0, Math.min(coords.length - 1, Math.round((this.x - coords[0]) / this.track.cityGrid.cellSize)));
              const pGy = Math.max(0, Math.min(coords.length - 1, Math.round((this.y - coords[0]) / this.track.cityGrid.cellSize)));
              const offGx = Math.max(0, Math.min(coords.length - 1, pGx + (Math.random() < 0.5 ? -1 : 1)));
              const offGy = Math.max(0, Math.min(coords.length - 1, pGy + (Math.random() < 0.5 ? -1 : 1)));
              npc.gx = offGx;
              npc.gy = offGy;
              npc.x = coords[offGx] + 36;
              npc.y = coords[offGy];
              npc.speed = 230;
            }

            const npcOut = !this.inTown(npc.x, npc.y, -10);
            // town entrance best placed between this cruiser and the player
            let link = outW.nav.cityLinks[0];
            if (link) {
              let bd = Infinity;
              for (const l of outW.nav.cityLinks) {
                const n2 = outW.nav.nodes[l.node];
                const d = Math.hypot(n2.x - npc.x, n2.y - npc.y) * 0.5 + Math.hypot(n2.x - this.x, n2.y - this.y);
                if (d < bd) {
                  bd = d;
                  link = l;
                }
              }
            }
            const linkNode = link ? outW.nav.nodes[link.node] : null;
            const nearLink = !!linkNode && Math.hypot(linkNode.x - npc.x, linkNode.y - npc.y) < 260;
            const useGraph = !!link && (npcOut || (playerOut && nearLink));
            if (!(hasLos && distToPlayer < 360) && useGraph) {
              // Follow the road graph toward the player (or back to the town entrance nearest to them)
              npc.navTimer = (npc.navTimer ?? 0) - dt;
              if (!npc.navPath || npc.navTimer <= 0) {
                const from = this.nearestNavNode(npc.x, npc.y);
                const goal = playerOut ? this.nearestNavNode(this.x, this.y) : link.node;
                npc.navPath = this.navPath(from, goal);
                npc.navTimer = 0.6;
              }
              const path = npc.navPath;
              while (path.length > 1 && Math.hypot(outW.nav.nodes[path[0]].x - npc.x, outW.nav.nodes[path[0]].y - npc.y) < 75) path.shift();
              const look = outW.nav.nodes[path[Math.min(1, path.length - 1)]];
              targetX = look.x;
              targetY = look.y;
              targetSpd = 240 + this.wantedLevel * 16;
              if (!playerOut && linkNode && Math.hypot(linkNode.x - npc.x, linkNode.y - npc.y) < 90) {
                // back at the town edge: hand over to the street grid
                npc.gx = link.gx;
                npc.gy = link.gy;
                npc.dir = inwardDir(link.gx, link.gy);
                npc.navPath = undefined;
              }
            } else if (hasLos && distToPlayer < 360) {
              targetX = this.x + Math.sin(this.yaw) * 24;
              targetY = this.y - Math.cos(this.yaw) * 24;
              targetSpd = Math.max(265, this.maxSpeed * (0.94 + this.wantedLevel * 0.04));
            } else {
              // Navigate street grid toward last seen or current player area
              let goalX = hasLos ? this.x : npc.lastSeenX;
              let goalY = hasLos ? this.y : npc.lastSeenY;
              if (playerOut && linkNode) {
                goalX = linkNode.x;
                goalY = linkNode.y;
              }
              if (npc.navPath) {
                // just came back into town from the road graph: snap onto the nearest street node
                npc.gx = Math.max(0, Math.min(gN - 1, Math.round((npc.x - coords[0]) / grid.cellSize)));
                npc.gy = Math.max(0, Math.min(gN - 1, Math.round((npc.y - coords[0]) / grid.cellSize)));
                npc.dir = inwardDir(npc.gx, npc.gy);
                npc.navPath = undefined;
              }
              const [, , dHeading] = DIR_VEC[npc.dir];
              const nodeX = coords[npc.gx] + Math.cos(dHeading) * npc.laneOffset;
              const nodeY = coords[npc.gy] + Math.sin(dHeading) * npc.laneOffset;
              if (Math.hypot(nodeX - npc.x, nodeY - npc.y) < this.nodeReach(npc.gx, npc.gy, 55)) {
                const next = this.pickNextGridIntersection(npc.gx, npc.gy, npc.dir, true, goalX, goalY);
                npc.gx = next.nx;
                npc.gy = next.ny;
                npc.dir = next.ndir;
              }
              const [, , nHeading] = DIR_VEC[npc.dir];
              targetX = coords[npc.gx] + Math.cos(nHeading) * npc.laneOffset;
              targetY = coords[npc.gy] + Math.sin(nHeading) * npc.laneOffset;
              targetSpd = 245 + this.wantedLevel * 18;
            }
          } else {
            // Calm grid patrol
            const [, , dHeading] = DIR_VEC[npc.dir];
            const nodeX = coords[npc.gx] + Math.cos(dHeading) * npc.laneOffset;
            const nodeY = coords[npc.gy] + Math.sin(dHeading) * npc.laneOffset;
            if (Math.hypot(nodeX - npc.x, nodeY - npc.y) < this.nodeReach(npc.gx, npc.gy, 46)) {
              const next = this.pickNextGridIntersection(npc.gx, npc.gy, npc.dir, false, 0, 0);
              npc.gx = next.nx;
              npc.gy = next.ny;
              npc.dir = next.ndir;
            }
            const [, , nHeading] = DIR_VEC[npc.dir];
            targetX = coords[npc.gx] + Math.cos(nHeading) * npc.laneOffset;
            targetY = coords[npc.gy] + Math.sin(nHeading) * npc.laneOffset;
          }
        } else {
          if (npc.road) {
            // Outside traffic: keep right along the road, continue onto another road at junctions
            const rr = npc.road;
            let rpts = outW.roads[rr.r].points;
            const lane = (i: number): [number, number] => {
              const q = rpts[i];
              return [q.x + Math.cos(q.heading) * 28 * rr.dir, q.y + Math.sin(q.heading) * 28 * rr.dir];
            };
            const [lx, ly] = lane(rr.i);
            if (Math.hypot(lx - npc.x, ly - npc.y) < 46) rr.i += rr.dir * 3;
            if (rr.i <= 0 || rr.i >= rpts.length - 1) {
              const ends = outW.roadEnds[rr.r][rr.i <= 0 ? 0 : 1];
              if (ends.length > 0 && Math.random() < 0.85) {
                const c2 = ends[Math.floor(Math.random() * ends.length)];
                const len2 = outW.roads[c2.road].points.length;
                const dir2: 1 | -1 = c2.idx < len2 / 2 ? 1 : -1;
                npc.road = { r: c2.road, i: Math.max(1, Math.min(len2 - 2, c2.idx + dir2 * 3)), dir: dir2 };
              } else {
                rr.dir = rr.dir === 1 ? -1 : 1;
                rr.i = Math.max(1, Math.min(rpts.length - 2, rr.i));
              }
            }
            const rr2 = npc.road;
            rpts = outW.roads[rr2.r].points;
            const q = rpts[Math.max(0, Math.min(rpts.length - 1, rr2.i + rr2.dir * 4))];
            targetX = q.x + Math.cos(q.heading) * 28 * rr2.dir;
            targetY = q.y + Math.sin(q.heading) * 28 * rr2.dir;
          } else {
            // City Grid Traffic (Cars, Trucks, Buses)
            const [, , dHeading] = DIR_VEC[npc.dir];
            const nodeX = coords[npc.gx] + Math.cos(dHeading) * npc.laneOffset;
            const nodeY = coords[npc.gy] + Math.sin(dHeading) * npc.laneOffset;
            if (Math.hypot(nodeX - npc.x, nodeY - npc.y) < this.nodeReach(npc.gx, npc.gy, 48)) {
              const next = this.pickNextGridIntersection(npc.gx, npc.gy, npc.dir, false, 0, 0);
              npc.gx = next.nx;
              npc.gy = next.ny;
              npc.dir = next.ndir;
            }
            const [, , nHeading] = DIR_VEC[npc.dir];
            targetX = coords[npc.gx] + Math.cos(nHeading) * npc.laneOffset;
            targetY = coords[npc.gy] + Math.sin(nHeading) * npc.laneOffset;
          }

          // Brake smoothly if a vehicle is directly ahead in lane
          const fwdX = Math.sin(npc.yaw);
          const fwdY = -Math.cos(npc.yaw);
          for (const other of this.npcs) {
            if (other === npc) continue;
            const odx = other.x - npc.x;
            const ody = other.y - npc.y;
            const forwardProj = odx * fwdX + ody * fwdY;
            const lateralProj = Math.abs(odx * -fwdY + ody * fwdX);
            if (forwardProj > 0 && forwardProj < npc.halfL + other.halfL + 58 && lateralProj < 22) {
              targetSpd = Math.min(targetSpd, other.speed * 0.72);
            }
          }
        }
      } else if (npc.kind === 'police' && !this.attractMode) {
        const distToPlayer = Math.hypot(this.x - npc.x, this.y - npc.y);
        if (distToPlayer < closestPoliceDist) closestPoliceDist = distToPlayer;

        if (distToPlayer > 780) {
          const spawnBack = Math.random() < 0.7 ? -34 : 42;
          const newIdx = (this.nearestIdx + spawnBack + n) % n;
          const spPt = pts[newIdx];
          npc.trackIdx = newIdx;
          npc.x = spPt.x + Math.cos(spPt.heading) * npc.laneOffset;
          npc.y = spPt.y + Math.sin(spPt.heading) * npc.laneOffset;
          npc.yaw = spPt.heading;
          npc.speed = Math.max(220, this.speed * 0.95);
          continue;
        }

        if (distToPlayer < 240) {
          targetX = this.x + Math.sin(this.yaw) * 26;
          targetY = this.y - Math.cos(this.yaw) * 26;
          targetSpd = Math.max(npc.baseSpeed, this.maxSpeed * (0.94 + this.wantedLevel * 0.04));
        } else {
          const forwardDelta = (this.nearestIdx - npc.trackIdx + n) % n;
          const dir = forwardDelta <= n / 2 ? 1 : -1;
          const lookIdx = (npc.trackIdx + dir * 12 + n) % n;
          const pt = pts[lookIdx];
          targetX = pt.x + Math.cos(pt.heading) * npc.laneOffset;
          targetY = pt.y + Math.sin(pt.heading) * npc.laneOffset;
          targetSpd = npc.baseSpeed + this.wantedLevel * 18;
        }
      } else {
        const lookIdx = (npc.trackIdx + 14) % n;
        const pt = pts[lookIdx];
        targetX = pt.x + Math.cos(pt.heading) * npc.laneOffset;
        targetY = pt.y + Math.sin(pt.heading) * npc.laneOffset;

        if (npc.kind === 'rival') {
          const aheadIdx = (npc.trackIdx + 22) % n;
          const turn = Math.abs(normalizeAngle(pts[aheadIdx].heading - pts[npc.trackIdx].heading));
          const cornerFactor = turn > 0.35 ? 0.84 : 1.0;
          const gap = this.playerTotalProgress - npc.totalProgress;
          const rubberBand = gap > 35 ? 1.12 : gap < -45 ? 0.9 : 1.0;
          targetSpd = npc.baseSpeed * cornerFactor * rubberBand;
        }
      }

      if (isFreeRoam) [targetX, targetY] = this.avoidIslands(npc.x, npc.y, targetX, targetY);
      const desiredHeading = Math.atan2(targetX - npc.x, -(targetY - npc.y));
      const angDiff = normalizeAngle(desiredHeading - npc.yaw);
      const maxTurnRate = npc.vehicleKind === 'car' ? 3.5 : 2.3;
      npc.steer = Math.max(-1, Math.min(1, angDiff * 2.2));
      npc.yaw = normalizeAngle(npc.yaw + npc.steer * maxTurnRate * dt);
      npc.speed += (targetSpd - npc.speed) * Math.min(1, dt * 2.4);

      npc.x += Math.sin(npc.yaw) * npc.speed * dt;
      npc.y -= Math.cos(npc.yaw) * npc.speed * dt;

      if (isFreeRoam) {
        this.resolveFreeRoamVehicleVsBlocks(npc, npc.halfW + 2, false);
      } else {
        const prevIdx = npc.trackIdx;
        const nearest = this.findNearestTrackIndex(npc.x, npc.y, npc.trackIdx);
        npc.trackIdx = nearest.idx;
        const fwd = (npc.trackIdx - prevIdx + n) % n;
        if (fwd > 0 && fwd < 50) {
          npc.totalProgress += fwd;
          if (npc.trackIdx < prevIdx && prevIdx > n * 0.7 && npc.trackIdx < n * 0.3) {
            npc.lap++;
          }
        }

        if (nearest.dist > halfRoad - 10) {
          const pt = pts[nearest.idx];
          const dx = npc.x - pt.x;
          const dy = npc.y - pt.y;
          const len = Math.max(1, nearest.dist);
          npc.x = pt.x + (dx / len) * (halfRoad - 12);
          npc.y = pt.y + (dy / len) * (halfRoad - 12);
          npc.yaw = normalizeAngle(npc.yaw + normalizeAngle(pt.heading - npc.yaw) * 0.35);
        }
      }
    }

    // Real Mass-Weighted OBB Collisions: Player <-> NPCs & NPC <-> NPCs
    if (!this.attractMode && this.crashTimer <= 0) {
      const playerBody: ObbBody = {
        x: this.x,
        y: this.y,
        yaw: this.yaw,
        vx: Math.sin(this.vang) * this.speed,
        vy: -Math.cos(this.vang) * this.speed,
        angVel: this.angVel,
        halfW: this.playerHalfW,
        halfL: this.playerHalfL,
        mass: this.playerMass,
      };

      for (const npc of this.npcs) {
        const npcBody: ObbBody = {
          x: npc.x,
          y: npc.y,
          yaw: npc.yaw,
          vx: Math.sin(npc.yaw) * npc.speed,
          vy: -Math.cos(npc.yaw) * npc.speed,
          angVel: npc.angVel,
          halfW: npc.halfW,
          halfL: npc.halfL,
          mass: npc.mass,
        };

        const res = resolveObbPair(playerBody, npcBody);
        if (res.collided) {
          this.syncBodyToPlayer(playerBody);
          this.syncBodyToNpc(npc, npcBody);

          if (res.impactSpeed > 45) {
            this.spawnBurst(res.contactX, res.contactY, '#F5B82E', 10, 155);
            if (this.shakeTimer <= 0) {
              this.shakeTimer = 0.2;
              this.shakeStrength = npc.mass > 3 ? 10 : 7;
              this.hitstopTimer = 0.035;
              soundFX.crash();
            }
          }

          // Hitting a police car in Free Roam alerts police immediately!
          if (isFreeRoam && npc.kind === 'police' && !npc.alerted) {
            npc.alerted = true;
            npc.lastSeenX = this.x;
            npc.lastSeenY = this.y;
            this.wantedState = 'chased';
            this.evadeProgress = 0;
            this.showBanner('¡AGRESIÓN A PATRULLA! ¡HUYE!', '#FB7185');
            soundFX.sirenChirp();
          }

          if ((this.mode === 'pursuit' || this.mode === 'freeroam') && this.invulnTimer <= 0 && res.impactSpeed > 75) {
            this.lives--;
            this.invulnTimer = 1.15;
            const hitName =
              npc.kind === 'police'
                ? '¡EMBESTIDA POLICIAL!'
                : npc.vehicleKind === 'truck'
                ? '¡IMPACTO CON CAMIÓN!'
                : npc.vehicleKind === 'bus'
                ? '¡IMPACTO CON AUTOBÚS!'
                : '¡CHOQUE DE TRÁFICO!';
            this.showBanner(hitName, '#FB7185');
            if (this.lives <= 0) {
              this.finishGame(false, '¡Vehículo destrozado!');
              return true;
            }
          }
        } else if (
          (this.mode === 'pursuit' || isFreeRoam) &&
          npc.kind === 'traffic' &&
          npc.nearMissCooldown <= 0 &&
          Math.hypot(this.x - npc.x, this.y - npc.y) < npc.halfL + 28 &&
          this.speed > 180
        ) {
          npc.nearMissCooldown = 2.5;
          this.score += 50;
          this.turboCharge = Math.min(100, this.turboCharge + 12);
          this.spawnFloat(this.x, this.y - 26, 'ROZAMIENTO +50', '#22D3EE', 18);
          soundFX.checkpoint();
        }
      }
    }

    // NPC <-> NPC real collisions (cars bouncing off trucks/buses on intersections!)
    for (let i = 0; i < this.npcs.length; i++) {
      for (let j = i + 1; j < this.npcs.length; j++) {
        const a = this.npcs[i];
        const b = this.npcs[j];
        const bodyA: ObbBody = {
          x: a.x,
          y: a.y,
          yaw: a.yaw,
          vx: Math.sin(a.yaw) * a.speed,
          vy: -Math.cos(a.yaw) * a.speed,
          angVel: a.angVel,
          halfW: a.halfW,
          halfL: a.halfL,
          mass: a.mass,
        };
        const bodyB: ObbBody = {
          x: b.x,
          y: b.y,
          yaw: b.yaw,
          vx: Math.sin(b.yaw) * b.speed,
          vy: -Math.cos(b.yaw) * b.speed,
          angVel: b.angVel,
          halfW: b.halfW,
          halfL: b.halfL,
          mass: b.mass,
        };
        const res = resolveObbPair(bodyA, bodyB);
        if (res.collided) {
          this.syncBodyToNpc(a, bodyA);
          this.syncBodyToNpc(b, bodyB);
        }
      }
    }

    // Free Roam Police LoS Chase & Evasion State Machine
    if (isFreeRoam) {
      if (this.wantedState !== 'calm') {
        const activeCount = Math.max(1, alertedPoliceCount);
        this.wantedLevel = Math.min(4, activeCount);

        if (anyPoliceHasLos || closestPoliceDist < 145) {
          this.wantedState = 'chased';
          this.evadeProgress = 0;

          this.sirenTimer -= dt;
          if (this.sirenTimer <= 0) {
            this.sirenTimer = closestPoliceDist < 240 ? 2.6 : 5.2;
            if (closestPoliceDist < 360) soundFX.sirenChirp();
          }

          if (closestPoliceDist < 64 && this.speed < 120) {
            this.arrestProgress = Math.min(100, this.arrestProgress + dt * 34);
            if (this.arrestProgress >= 100) {
              this.finishGame(false, '¡Detenido por la policía!');
              return true;
            }
          } else {
            this.arrestProgress = Math.max(0, this.arrestProgress - dt * 28);
          }
        } else {
          // Out of sight -> Evading!
          this.wantedState = 'evading';
          this.arrestProgress = Math.max(0, this.arrestProgress - dt * 35);
          this.evadeProgress = Math.min(100, this.evadeProgress + dt * 16);
          if (this.evadeProgress >= 100) {
            this.wantedState = 'calm';
            this.evadeProgress = 0;
            this.wantedLevel = 0;
            this.arrestProgress = 0;
            this.evadedCount++;
            this.score += 250;
            this.driftBonusCoins += 15;
            for (const npc of this.npcs) {
              if (npc.kind === 'police') npc.alerted = false;
            }
            this.showBanner('¡POLICÍA DESPISTADA! +250 PTS · +15 MONEDAS', '#34D399');
            soundFX.win();
          }
        }
      } else {
        this.arrestProgress = 0;
        this.evadeProgress = 0;
        this.wantedLevel = 0;
      }
    }

    // Classic Pursuit Heat Escalation & Arrest Gauge
    if (this.mode === 'pursuit' && !this.attractMode) {
      const secs = this.elapsedMs / 1000;
      const targetLevel = secs >= 75 ? 4 : secs >= 45 ? 3 : secs >= 20 ? 2 : 1;
      if (targetLevel > this.wantedLevel) {
        this.wantedLevel = targetLevel;
        this.spawnPoliceUnit(targetLevel);
        this.showBanner(`¡REFUERZOS! NIVEL DE BÚSQUEDA ${targetLevel}`, '#FB7185');
        soundFX.sirenChirp();
      }

      this.sirenTimer -= dt;
      if (this.sirenTimer <= 0) {
        this.sirenTimer = closestPoliceDist < 240 ? 2.4 : 5.5;
        if (closestPoliceDist < 340) {
          soundFX.sirenChirp();
        }
      }

      if (closestPoliceDist < 62 && this.speed < 130) {
        this.arrestProgress = Math.min(100, this.arrestProgress + dt * 36);
        if (this.arrestProgress >= 100) {
          this.finishGame(false, '¡Detenido por la policía!');
          return true;
        }
      } else {
        this.arrestProgress = Math.max(0, this.arrestProgress - dt * 28);
      }
    }

    // Compute Race Position (1..4)
    if (this.mode === 'race' && !this.attractMode) {
      let rank = 1;
      for (const npc of this.npcs) {
        if (npc.kind === 'rival' && npc.totalProgress > this.playerTotalProgress) {
          rank++;
        }
      }
      this.position = rank;
    }

    return false;
  }

  update(rawDt: number, input: InputState) {
    const dt = Math.min(rawDt, 0.05);
    this.simTime += dt;

    for (const p of this.particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.kind === 'smoke') p.size += dt * 13;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);

    for (const f of this.floats) {
      f.t += dt;
      f.y -= dt * 36;
    }
    this.floats = this.floats.filter((f) => f.t < 0.95);

    for (const s of this.skids) s.alpha -= dt * 0.22;
    this.skids = this.skids.filter((s) => s.alpha > 0.02);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer / 0.85);
      if (step < this.lastBeepStep && step >= 1) {
        this.lastBeepStep = step;
        soundFX.countdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'active';
        soundFX.countdown(true);
        this.showBanner(
          this.mode === 'pursuit'
            ? '¡ESCAPA DE LA POLICÍA!'
            : this.mode === 'freeroam'
            ? '¡CIUDAD ABIERTA · CUIDADO CON LAS PATRULLAS!'
            : '¡ARRANCA!',
          this.mode === 'pursuit' ? '#FB7185' : '#22D3EE'
        );
      }
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'finished') {
      this.speed *= 0.94;
      this.updateCamera(dt);
      return;
    }

    if (this.crashTimer > 0) {
      this.crashTimer -= dt;
      this.speed *= 0.88;
      if (this.crashTimer <= 0) {
        const respawnPt = this.track.points[(this.nearestIdx + 3) % this.track.points.length];
        this.x = respawnPt.x;
        this.y = respawnPt.y;
        this.yaw = respawnPt.heading;
        this.vang = respawnPt.heading;
        this.speed = this.maxSpeed * 0.65;
        this.invulnTimer = 1.6 - this.custom.upgrades.chassis * 0.15;
      }
      this.updateCamera(dt);
      return;
    }

    this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (!this.attractMode) {
      this.elapsedMs += dt * 1000;
      this.currentLapMs += dt * 1000;
      if (this.mode === 'drift') {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        if (this.timeLeft <= 0) {
          this.finishGame(true, '¡Tiempo Completado!');
          return;
        }
      }
    }

    const targetSteer = this.attractMode
      ? this.getAttractSteer()
      : input.steerAxis !== undefined
      ? Math.max(-1, Math.min(1, input.steerAxis))
      : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 14);

    const wantsTurbo = !this.attractMode && input.turbo && this.turboCharge > 6;
    if (wantsTurbo && !this.turboActive) {
      soundFX.turbo();
    }
    this.turboActive = wantsTurbo;
    if (this.turboActive) {
      this.turboCharge = Math.max(0, this.turboCharge - this.turboRate * dt);
    }

    let targetSpd = this.maxSpeed;
    if (this.attractMode) targetSpd *= 0.72;
    if (Math.abs(this.steer) > 0.25) targetSpd *= 0.94;
    if (!this.attractMode && input.brake) targetSpd *= this.mode === 'freeroam' ? 0.35 : 0.62;
    if (this.turboActive) targetSpd *= this.turboPower;

    // Touch pedals: releasing the gas coasts, braking without gas stops the car hard
    let accelRate = this.accel;
    if (!this.attractMode && input.throttle !== undefined && !this.turboActive) {
      const gas = Math.max(0, Math.min(1, input.throttle));
      if (gas <= 0.01) {
        targetSpd = 0;
        accelRate = input.brake ? this.accel * 1.5 : this.accel * 0.22;
      } else {
        targetSpd *= gas;
      }
    }

    this.speed += (targetSpd - this.speed) * Math.min(1, dt * accelRate);

    if (Math.abs(this.angVel) > 0.01) {
      this.yaw = normalizeAngle(this.yaw + this.angVel * dt);
      this.angVel *= Math.exp(-7.5 * dt);
    }
    this.yaw = normalizeAngle(this.yaw + this.steer * this.yawRate * dt);

    const effectiveGrip = Math.abs(this.steer) > 0.2 ? this.slideGrip : this.grip;
    const align = 1 - Math.exp(-effectiveGrip * dt);
    const slipAngle = normalizeAngle(this.yaw - this.vang);
    this.vang = normalizeAngle(this.vang + slipAngle * align);
    if (Math.abs(this.steer) < 0.15) {
      this.yaw = normalizeAngle(this.yaw - slipAngle * align * 0.35);
    }

    this.x += Math.sin(this.vang) * this.speed * dt;
    this.y -= Math.cos(this.vang) * this.speed * dt;

    const absSlip = Math.abs(normalizeAngle(this.yaw - this.vang));
    if (absSlip > 0.21 && this.speed > 110) {
      this.driftTime += dt;
      this.calmTime = 0;
      this.driftMult = Math.min(3.5, 1 + this.driftTime * 0.65);
      const ptsRate = (this.turboActive ? 85 : 58) * this.driftMult;
      this.driftAccum += ptsRate * dt;
      this.turboCharge = Math.min(100, this.turboCharge + dt * 18);

      const rearX = this.x - Math.sin(this.yaw) * 14;
      const rearY = this.y + Math.cos(this.yaw) * 14;
      const axleX = Math.cos(this.yaw) * 8;
      const axleY = Math.sin(this.yaw) * 8;
      const skidCol =
        this.custom.neonColor !== 'none' && this.turboActive
          ? this.custom.neonColor
          : 'rgba(10, 14, 24, 0.72)';

      this.skids.push(
        { x: rearX - axleX, y: rearY - axleY, alpha: 0.78, color: skidCol },
        { x: rearX + axleX, y: rearY + axleY, alpha: 0.78, color: skidCol }
      );
      if (this.skids.length > 650) {
        this.skids.splice(0, this.skids.length - 650);
      }

      if (Math.random() < 0.6) {
        this.particles.push({
          x: rearX,
          y: rearY,
          vx: (Math.random() - 0.5) * 34,
          vy: (Math.random() - 0.5) * 34,
          t: 0,
          life: 0.62,
          color: this.turboActive ? '#67E8F9' : '#CBD5E1',
          size: 5.5,
          kind: 'smoke',
        });
      }

      if (!this.attractMode) {
        soundFX.driftTick(absSlip);
      }
    } else if (this.driftAccum > 0) {
      this.calmTime += dt;
      if (this.calmTime > 0.24) {
        this.bankDrift();
      }
    }

    if (this.mode === 'freeroam' && !this.attractMode) {
      const playerProxy = {
        x: this.x,
        y: this.y,
        yaw: this.yaw,
        vang: this.vang,
        speed: this.speed,
        angVel: this.angVel,
      };
      this.resolveFreeRoamVehicleVsBlocks(playerProxy, this.playerHalfW + 3, true);
      this.x = playerProxy.x;
      this.y = playerProxy.y;
      this.yaw = playerProxy.yaw;
      this.vang = playerProxy.vang;
      this.speed = playerProxy.speed;
      this.angVel = playerProxy.angVel;
    } else {
      const prevIdx = this.nearestIdx;
      const { idx, dist } = this.findNearestTrackIndex(this.x, this.y, this.nearestIdx);
      this.nearestIdx = idx;

      const totalPts = this.track.points.length;
      const forwardDelta = (idx - prevIdx + totalPts) % totalPts;
      if (forwardDelta > 0 && forwardDelta < 40) {
        this.playerTotalProgress += forwardDelta;
        if (!this.attractMode) {
          this.score += forwardDelta * 1.1;
        }
      }

      if (dist > this.track.roadWidth / 2 + 4) {
        this.handleBarrierHit(dist, idx);
      }
    }

    // Update NPCs (Traffic Cars, Trucks, Buses, Police, Rivals + Real OBB Collisions)
    if (this.updateNpcs(dt)) return;

    // Checkpoints & Lap completion in Race Mode
    if (!this.attractMode && this.mode === 'race') {
      const totalPts = this.track.points.length;
      const targetCpIdx = this.track.checkpointIndices[this.nextCheckpoint];
      const distToCp = Math.min(
        Math.abs(this.nearestIdx - targetCpIdx),
        totalPts - Math.abs(this.nearestIdx - targetCpIdx)
      );
      if (distToCp < 16) {
        if (this.nextCheckpoint === 0) {
          if (this.bestLapMs === null || this.currentLapMs < this.bestLapMs) {
            this.bestLapMs = this.currentLapMs;
          }
          if (this.currentLap >= this.track.laps) {
            const label =
              this.position === 1
                ? '¡Victoria en 1.º puesto!'
                : `¡Carrera terminada (${this.position}.º)!`;
            this.finishGame(true, label);
            return;
          } else {
            this.currentLap++;
            this.currentLapMs = 0;
            this.turboCharge = Math.min(100, this.turboCharge + 35);
            soundFX.lap();
            this.showBanner(`VUELTA ${this.currentLap} / ${this.track.laps}`, '#22D3EE');
          }
        } else {
          soundFX.checkpoint();
        }
        this.nextCheckpoint = (this.nextCheckpoint + 1) % this.track.checkpointIndices.length;
      }
    }

    // Coin pickup (respawn coins in Pursuit & Free Roam so player can refuel turbo)
    if (!this.attractMode) {
      for (const coin of this.coins) {
        if (coin.collected) continue;
        if (Math.hypot(coin.x - this.x, coin.y - this.y) < 25) {
          coin.collected = true;
          this.coinsPicked++;
          this.score += 35;
          this.turboCharge = Math.min(100, this.turboCharge + 10);
          soundFX.coin();
          this.spawnFloat(coin.x, coin.y - 14, '+35', '#F5B82E', 18);
          this.spawnBurst(coin.x, coin.y, '#F5B82E', 6, 120);
        }
      }
      if ((this.mode === 'pursuit' || this.mode === 'freeroam') && this.coins.every((c) => c.collected)) {
        for (const c of this.coins) c.collected = false;
      }
    }

    this.updateCamera(dt);

    if (!this.attractMode) {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }
  }

  private updateCamera(dt: number) {
    const lookAhead = this.attractMode ? 80 : 62 + (this.speed / this.maxSpeed) * 28;
    const targetX = this.x + Math.sin(this.vang) * lookAhead;
    const targetY = this.y - Math.cos(this.vang) * lookAhead;
    const smooth = Math.min(1, dt * 5.2);
    this.camX += (targetX - this.camX) * smooth;
    this.camY += (targetY - this.camY) * smooth;

    const targetZoom = this.attractMode ? 0.92 : this.turboActive ? 0.92 : 1.0;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 4);
  }

  private emitHud() {
    const b = this.mode === 'freeroam' ? this.track.cityGrid.bounds : this.track.bounds;
    const bw = Math.max(1, b.maxX - b.minX);
    const bh = Math.max(1, b.maxY - b.minY);
    const normX = (this.x - b.minX) / bw;
    const normY = (this.y - b.minY) / bh;
    const cdVal = Math.max(1, Math.ceil(this.countdownTimer / 0.85));

    const npcDots: MinimapNpcDot[] = this.npcs.map((n) => ({
      x: (n.x - b.minX) / bw,
      y: (n.y - b.minY) / bh,
      kind: n.kind,
      alerted: n.alerted,
    }));

    const policeCount = this.npcs.filter((n) => n.kind === 'police').length;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      countdownVal: cdVal,
      mode: this.mode,
      timeLeft: this.timeLeft,
      elapsedMs: this.elapsedMs,
      currentLap: this.currentLap,
      totalLaps: this.track.laps,
      currentLapMs: this.currentLapMs,
      bestLapMs: this.bestLapMs,
      position: this.position,
      totalRacers: this.totalRacers,
      wantedLevel: this.wantedLevel,
      wantedState: this.wantedState,
      evadeProgress: Math.round(this.evadeProgress),
      evadedCount: this.evadedCount,
      arrestProgress: Math.round(this.arrestProgress),
      policeCount,
      score: Math.round(this.score + this.driftAccum),
      driftCombo: Math.round(this.driftAccum),
      driftMultiplier: this.driftMult,
      isDrifting: this.driftAccum >= 15,
      coinsEarned: this.coinsPicked * 4 + this.driftBonusCoins,
      speedKmh: Math.round(this.speed * 0.58),
      turbo: Math.round(this.turboCharge),
      turboActive: this.turboActive,
      lives: this.lives,
      maxLives: this.maxLives + (this.mode === 'pursuit' || this.mode === 'freeroam' ? 1 : 0),
      bannerText: this.bannerText,
      bannerColor: this.bannerColor,
      playerNormPos: { x: normX, y: normY },
      npcDots,
      progressRatio: this.nearestIdx / this.track.points.length,
    });
  }

  getRenderState(): RenderState {
    const shakeMag = this.shakeTimer > 0 ? this.shakeStrength * (this.shakeTimer / 0.3) : 0;
    const npcs: NpcRenderCar[] = this.npcs.map((n) => ({
      x: n.x,
      y: n.y,
      yaw: n.yaw,
      steer: n.steer,
      speed: n.speed,
      carId: n.carId,
      custom: n.custom,
      kind: n.kind,
      vehicleKind: n.vehicleKind,
      alerted: n.alerted,
      label: n.label,
    }));

    return {
      time: this.simTime,
      camX: this.camX,
      camY: this.camY,
      camZoom: this.camZoom,
      shakeX: shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0,
      shakeY: shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0,
      carX: this.x,
      carY: this.y,
      carYaw: this.yaw,
      carSteer: this.steer,
      carSpeed: this.speed,
      turboActive: this.turboActive,
      isDrifting: !this.attractMode && this.driftAccum >= 10,
      driftPoints: this.driftAccum,
      driftMult: this.driftMult,
      crashTimer: this.crashTimer,
      invulnTimer: this.invulnTimer,
      arrestProgress: this.arrestProgress,
      wantedState: this.wantedState,
      evadeProgress: this.evadeProgress,
      carId: this.carId,
      custom: this.custom,
      mode: this.mode,
      nextCheckpointIdx: this.nextCheckpoint,
      coins: this.coins,
      skids: this.skids,
      particles: this.particles,
      floats: this.floats,
      npcs,
    };
  }
}
