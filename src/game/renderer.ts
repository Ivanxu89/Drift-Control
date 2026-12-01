import { getCarEntry } from './catalog';
import { getNpcSprite, getTexture, getTintedCarSprite, NpcSpriteId, SPRITE_HAS_WING } from './carSprites';
import {
  Building25D,
  CarBodyId,
  CarCustomization,
  GameMode,
  NpcVehicleKind,
  TrackCoin,
  TrackData,
  TrackProp,
} from './types';

export interface SkidMark {
  x: number;
  y: number;
  alpha: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  color: string;
  size: number;
  kind: 'smoke' | 'spark' | 'flame';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  t: number;
}

export interface NpcRenderCar {
  x: number;
  y: number;
  yaw: number;
  steer: number;
  speed: number;
  carId: CarBodyId;
  custom: CarCustomization;
  kind: 'rival' | 'police' | 'traffic';
  vehicleKind?: NpcVehicleKind;
  alerted?: boolean;
  label?: string;
}

export interface RenderState {
  time: number;
  camX: number;
  camY: number;
  camZoom: number;
  shakeX: number;
  shakeY: number;
  carX: number;
  carY: number;
  carYaw: number;
  carSteer: number;
  carSpeed: number;
  turboActive: boolean;
  isDrifting: boolean;
  driftPoints: number;
  driftMult: number;
  crashTimer: number;
  invulnTimer: number;
  arrestProgress: number;
  wantedState?: 'calm' | 'chased' | 'evading';
  evadeProgress?: number;
  carId: CarBodyId;
  custom: CarCustomization;
  mode: GameMode;
  nextCheckpointIdx: number;
  coins: TrackCoin[];
  skids: SkidMark[];
  particles: Particle[];
  floats: FloatingText[];
  npcs: NpcRenderCar[];
}

// Cached procedural canvas patterns keyed by theme color
const patternCache = new Map<string, CanvasPattern | null>();
/** World units covered by one repeat of a texture pattern (1 = canvas pixels). */
const patternWorldScale = new WeakMap<CanvasPattern, number>();

/** Magnific texture blended over the track theme colour, cached as a repeating pattern. */
function cacheTexturePattern(
  ctx: CanvasRenderingContext2D,
  key: string,
  tex: HTMLImageElement,
  base: string,
  worldSize: number,
  strength: number
): CanvasPattern | null {
  const size = tex.naturalWidth;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.fillStyle = base;
  octx.fillRect(0, 0, size, size);
  octx.globalCompositeOperation = 'overlay';
  octx.globalAlpha = strength;
  octx.drawImage(tex, 0, 0);
  // Lift fine grain so dark themes still show the aggregate
  octx.globalCompositeOperation = 'screen';
  octx.globalAlpha = 0.3 * strength;
  octx.drawImage(tex, 0, 0);
  octx.globalCompositeOperation = 'source-over';
  octx.globalAlpha = 1;
  const pat = ctx.createPattern(off, 'repeat');
  if (pat) patternWorldScale.set(pat, worldSize / size);
  patternCache.set(key, pat);
  return pat;
}

function worldPatternMatrix(mat: DOMMatrix, pat: CanvasPattern): DOMMatrix {
  const k = patternWorldScale.get(pat);
  return k ? mat.scale(k, k) : mat;
}

function getSidewalkPattern(
  ctx: CanvasRenderingContext2D,
  base: string,
  seam: string
): CanvasPattern | null {
  const tex = getTexture('sidewalk');
  const key = `sw:${base}:${seam}:${tex ? 'tex' : 'proc'}`;
  if (patternCache.has(key)) return patternCache.get(key) ?? null;
  if (tex) return cacheTexturePattern(ctx, key, tex, base, 200, 0.9);

  const off = document.createElement('canvas');
  off.width = 64;
  off.height = 64;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = base;
  octx.fillRect(0, 0, 64, 64);

  // Subtle stone paver variation per 32x32 tile
  const shades = ['rgba(255,255,255,0.035)', 'rgba(0,0,0,0.05)', 'rgba(255,255,255,0.015)', 'rgba(0,0,0,0.025)'];
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      octx.fillStyle = shades[(ty * 2 + tx) % shades.length];
      octx.fillRect(tx * 32, ty * 32, 32, 32);
    }
  }

  // Micro concrete grain
  for (let i = 0; i < 90; i++) {
    const gx = (i * 37) % 64;
    const gy = (i * 53) % 64;
    octx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    octx.fillRect(gx, gy, 1.5, 1.5);
  }

  // Tile mortar seams
  octx.strokeStyle = seam;
  octx.lineWidth = 1.5;
  octx.beginPath();
  octx.moveTo(0, 0);
  octx.lineTo(64, 0);
  octx.moveTo(0, 32);
  octx.lineTo(64, 32);
  octx.moveTo(0, 0);
  octx.lineTo(0, 64);
  octx.moveTo(32, 0);
  octx.lineTo(32, 64);
  octx.stroke();

  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

function getAsphaltPattern(ctx: CanvasRenderingContext2D, base: string): CanvasPattern | null {
  const tex = getTexture('asphalt');
  const key = `asp:${base}:${tex ? 'tex' : 'proc'}`;
  if (patternCache.has(key)) return patternCache.get(key) ?? null;
  if (tex) return cacheTexturePattern(ctx, key, tex, base, 170, 1);

  const off = document.createElement('canvas');
  off.width = 64;
  off.height = 64;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = base;
  octx.fillRect(0, 0, 64, 64);

  for (let i = 0; i < 180; i++) {
    const gx = (i * 29 + 7) % 64;
    const gy = (i * 47 + 13) % 64;
    octx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
    octx.fillRect(gx, gy, 1.5, 1.5);
  }

  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

/** World length (in game units) each NPC sprite is drawn at; matches engine hitboxes. */
const NPC_SPRITE_LENGTH: Record<NpcSpriteId, number> = {
  police: 44,
  sedan: 41,
  van: 39,
  truck: 70,
  bus: 80,
};

function drawNpcSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement | HTMLImageElement,
  opts: {
    x: number;
    y: number;
    yaw: number;
    scale: number;
    length: number;
    isPolice?: boolean;
    alerted?: boolean;
    sirenTime?: number;
    headlights?: boolean;
  }
) {
  const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
  const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
  const l = opts.length;
  const w = l * (sw / sh);

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.scale, opts.scale);
  ctx.rotate(opts.yaw);

  // Headlight cones
  if (opts.headlights !== false) {
    const beam = ctx.createLinearGradient(0, -l / 2, 0, -l / 2 - 90);
    beam.addColorStop(0, 'rgba(255, 246, 204, 0.22)');
    beam.addColorStop(1, 'rgba(255, 246, 204, 0)');
    ctx.fillStyle = beam;
    [-w * 0.3, w * 0.3].forEach((hx) => {
      ctx.beginPath();
      ctx.moveTo(hx - 2.5, -l / 2);
      ctx.lineTo(hx - 20, -l / 2 - 90);
      ctx.lineTo(hx + 20, -l / 2 - 90);
      ctx.lineTo(hx + 2.5, -l / 2);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Soft contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRectPath(ctx, -w / 2 + 2.5, -l / 2 + 3.5, w, l, Math.min(w, l) * 0.22);
  ctx.fill();

  ctx.drawImage(sprite, -w / 2, -l / 2, w, l);

  // Tail lights
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = opts.headlights === false ? 0.35 : 1;
  ctx.fillStyle = 'rgba(255, 40, 70, 0.6)';
  ctx.fillRect(-w * 0.42, l / 2 - 2, w * 0.16, 1.2);
  ctx.fillRect(w * 0.26, l / 2 - 2, w * 0.16, 1.2);
  ctx.restore();

  if (opts.isPolice) {
    drawPoliceLightbar(ctx, w * 0.55, l * 0.1, opts.alerted, opts.sirenTime);
  }
  ctx.restore();
}

function drawPoliceLightbar(
  ctx: CanvasRenderingContext2D,
  barW: number,
  y: number,
  alerted?: boolean,
  sirenTime?: number
) {
  const sirenActive = alerted !== false;
  const st = sirenTime ?? 0;
  const redOn = sirenActive && Math.floor(st * 10) % 2 === 0;
  const blueOn = sirenActive && !redOn;

  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, -barW / 2, y - 1.8, barW, 3.6, 1.2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = redOn ? '#EF4444' : '#7F1D1D';
  if (redOn) {
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = 14;
  }
  ctx.fillRect(-barW * 0.46, y - 1.3, barW * 0.42, 2.6);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = blueOn ? '#3B82F6' : '#1E3A8A';
  if (blueOn) {
    ctx.shadowColor = '#3B82F6';
    ctx.shadowBlur = 14;
  }
  ctx.fillRect(barW * 0.04, y - 1.3, barW * 0.42, 2.6);
  ctx.restore();

  if (sirenActive) {
    const pulseCol = redOn ? 'rgba(239, 68, 68, 0.22)' : 'rgba(59, 130, 246, 0.24)';
    const pool = ctx.createRadialGradient(0, y, 2, 0, y, 44);
    pool.addColorStop(0, pulseCol);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, y, 44, 0, Math.PI * 2);
    ctx.fill();
  }
}

function defineCarBodyPath(ctx: CanvasRenderingContext2D, id: CarBodyId, w: number, l: number) {
  const hw = w / 2;
  const hl = l / 2;
  ctx.beginPath();
  if (id === 'sombra') {
    // Nimble widebody compact hatch
    ctx.moveTo(-hw * 0.78, -hl * 0.98);
    ctx.quadraticCurveTo(0, -hl * 1.07, hw * 0.78, -hl * 0.98);
    ctx.quadraticCurveTo(hw * 1.02, -hl * 0.6, hw * 0.98, -hl * 0.25);
    ctx.lineTo(hw * 0.96, hl * 0.35);
    ctx.quadraticCurveTo(hw * 1.02, hl * 0.85, hw * 0.76, hl);
    ctx.lineTo(-hw * 0.76, hl);
    ctx.quadraticCurveTo(-hw * 1.02, hl * 0.85, -hw * 0.96, hl * 0.35);
    ctx.lineTo(-hw * 0.98, -hl * 0.25);
    ctx.quadraticCurveTo(-hw * 1.02, -hl * 0.6, -hw * 0.78, -hl * 0.98);
    ctx.closePath();
  } else if (id === 'vipera') {
    // Sculpted Viper-style long-hood muscle coupe (inspired by reference car)
    ctx.moveTo(-hw * 0.74, -hl * 0.96);
    ctx.quadraticCurveTo(0, -hl * 1.08, hw * 0.74, -hl * 0.96);
    ctx.quadraticCurveTo(hw * 1.02, -hl * 0.56, hw * 0.96, -hl * 0.2);
    ctx.lineTo(hw * 0.92, hl * 0.18);
    ctx.quadraticCurveTo(hw * 1.06, hl * 0.62, hw * 0.88, hl * 0.98);
    ctx.quadraticCurveTo(0, hl * 1.04, -hw * 0.88, hl * 0.98);
    ctx.quadraticCurveTo(-hw * 1.06, hl * 0.62, -hw * 0.92, hl * 0.18);
    ctx.lineTo(-hw * 0.96, -hl * 0.2);
    ctx.quadraticCurveTo(-hw * 1.02, -hl * 0.56, -hw * 0.74, -hl * 0.96);
    ctx.closePath();
  } else if (id === 'kitsune') {
    // Sharp JDM wedge drift coupe
    ctx.moveTo(-hw * 0.68, -hl * 1.0);
    ctx.quadraticCurveTo(0, -hl * 1.08, hw * 0.68, -hl * 1.0);
    ctx.lineTo(hw * 0.98, -hl * 0.45);
    ctx.lineTo(hw * 0.94, hl * 0.32);
    ctx.quadraticCurveTo(hw * 1.02, hl * 0.75, hw * 0.82, hl);
    ctx.lineTo(-hw * 0.82, hl);
    ctx.quadraticCurveTo(-hw * 1.02, hl * 0.75, -hw * 0.94, hl * 0.32);
    ctx.lineTo(-hw * 0.98, -hl * 0.45);
    ctx.closePath();
  } else if (id === 'titan') {
    // Exotic mid-engine hypercar
    ctx.moveTo(-hw * 0.62, -hl * 1.02);
    ctx.quadraticCurveTo(0, -hl * 1.12, hw * 0.62, -hl * 1.02);
    ctx.quadraticCurveTo(hw * 1.02, -hl * 0.48, hw * 0.94, -hl * 0.1);
    ctx.lineTo(hw * 0.88, hl * 0.16);
    ctx.quadraticCurveTo(hw * 1.08, hl * 0.64, hw * 0.84, hl);
    ctx.lineTo(-hw * 0.84, hl);
    ctx.quadraticCurveTo(-hw * 1.08, hl * 0.64, -hw * 0.88, hl * 0.16);
    ctx.lineTo(-hw * 0.94, -hl * 0.1);
    ctx.quadraticCurveTo(-hw * 1.02, -hl * 0.48, -hw * 0.62, -hl * 1.02);
    ctx.closePath();
  } else {
    // Relampago GT sculpted coupe
    ctx.moveTo(-hw * 0.74, -hl * 0.98);
    ctx.quadraticCurveTo(0, -hl * 1.08, hw * 0.74, -hl * 0.98);
    ctx.quadraticCurveTo(hw * 1.02, -hl * 0.52, hw * 0.96, -hl * 0.12);
    ctx.lineTo(hw * 0.94, hl * 0.32);
    ctx.quadraticCurveTo(hw * 1.02, hl * 0.8, hw * 0.76, hl);
    ctx.quadraticCurveTo(0, hl * 1.03, -hw * 0.76, hl);
    ctx.quadraticCurveTo(-hw * 1.02, hl * 0.8, -hw * 0.94, hl * 0.32);
    ctx.lineTo(-hw * 0.96, -hl * 0.12);
    ctx.quadraticCurveTo(-hw * 1.02, -hl * 0.52, -hw * 0.74, -hl * 0.98);
    ctx.closePath();
  }
}

export function drawCar25D(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    yaw: number;
    scale: number;
    carId: CarBodyId;
    custom: CarCustomization;
    steer?: number;
    turboActive?: boolean;
    headlights?: boolean;
    wheelSpin?: number;
    alpha?: number;
    isPolice?: boolean;
    alerted?: boolean;
    sirenTime?: number;
  }
) {
  const entry = getCarEntry(opts.carId);
  const w = entry.width;
  const l = entry.length;
  const hw = w / 2;
  const hl = l / 2;
  const steer = opts.steer ?? 0;
  const s = opts.scale;
  const custom = opts.custom;

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(s, s);
  ctx.rotate(opts.yaw);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  // Soft realistic headlight cones on night asphalt
  if (opts.headlights) {
    const beamGrad = ctx.createLinearGradient(0, -hl, 0, -hl - 115);
    beamGrad.addColorStop(0, 'rgba(255, 246, 204, 0.28)');
    beamGrad.addColorStop(0.5, 'rgba(255, 246, 204, 0.10)');
    beamGrad.addColorStop(1, 'rgba(255, 246, 204, 0)');
    ctx.fillStyle = beamGrad;
    [-hw * 0.56, hw * 0.56].forEach((hx) => {
      ctx.beginPath();
      ctx.moveTo(hx - 2.8, -hl + 1);
      ctx.lineTo(hx - 24, -hl - 115);
      ctx.lineTo(hx + 24, -hl - 115);
      ctx.lineTo(hx + 2.8, -hl + 1);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Underglow Neon
  if (custom.neonColor && custom.neonColor !== 'none') {
    ctx.save();
    ctx.shadowColor = custom.neonColor;
    ctx.shadowBlur = 16;
    ctx.fillStyle = custom.neonColor;
    ctx.globalAlpha = (opts.alpha ?? 1) * 0.36;
    roundRectPath(ctx, -hw - 1.5, -hl - 1, w + 3, l + 2, 8);
    ctx.fill();
    ctx.restore();
  }

  // Semi-realistic multi-pass ambient + directional cast shadow (matching reference car & GTA2)
  ctx.save();
  ctx.translate(4.2, 5.5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  defineCarBodyPath(ctx, opts.carId, w + 1.5, l + 1.5);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(1.5, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  defineCarBodyPath(ctx, opts.carId, w + 0.6, l + 0.6);
  ctx.fill();
  ctx.restore();

  // Turbo twin exhaust flames
  if (opts.turboActive) {
    const flicker = 13 + Math.sin((opts.wheelSpin ?? 0) * 35) * 4;
    [-hw * 0.44, hw * 0.44].forEach((ex) => {
      const fGrad = ctx.createLinearGradient(ex, hl, ex, hl + flicker);
      fGrad.addColorStop(0, '#FFFFFF');
      fGrad.addColorStop(0.35, '#22D3EE');
      fGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(ex - 2.8, hl - 1);
      ctx.lineTo(ex, hl + flicker);
      ctx.lineTo(ex + 2.8, hl - 1);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Magnific-generated sprite body (recoloured with paint + vinyl)
  const sprite = getTintedCarSprite(opts.carId, custom.paintColor, custom.vinyl, custom.vinylColor);
  if (sprite) {
    const drawL = l * 1.12;
    const drawW = drawL * (sprite.width / sprite.height);
    // Front wheels peek out when steering
    if (Math.abs(steer) > 0.05) {
      ctx.fillStyle = '#07080C';
      [-1, 1].forEach((dir) => {
        ctx.save();
        ctx.translate(dir * (drawW / 2 - 1.6), -drawL * 0.3);
        ctx.rotate(steer * 0.35);
        roundRectPath(ctx, -1.6, -4.6, 3.2, 9.2, 1.4);
        ctx.fill();
        ctx.restore();
      });
    }
    ctx.drawImage(sprite, -drawW / 2, -drawL / 2, drawW, drawL);

    // Extra GT wing on sprites that ship without one
    if (custom.spoiler === 'gt' && !SPRITE_HAS_WING[opts.carId]) {
      ctx.fillStyle = '#0B0B0F';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.54, drawL / 2 - 4);
      ctx.quadraticCurveTo(0, drawL / 2 - 2.6, drawW * 0.54, drawL / 2 - 4);
      ctx.lineTo(drawW * 0.54, drawL / 2 + 0.8);
      ctx.quadraticCurveTo(0, drawL / 2 + 2, -drawW * 0.54, drawL / 2 + 0.8);
      ctx.closePath();
      ctx.fill();
    }

    // Lit tail lights & headlight glints
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = opts.turboActive ? 'rgba(255,60,90,0.95)' : 'rgba(255,40,70,0.7)';
    ctx.fillRect(-drawW * 0.4, drawL / 2 - 2.2, drawW * 0.18, 1.3);
    ctx.fillRect(drawW * 0.22, drawL / 2 - 2.2, drawW * 0.18, 1.3);
    if (opts.headlights) {
      ctx.fillStyle = 'rgba(220,250,255,0.85)';
      ctx.fillRect(-drawW * 0.36, -drawL / 2 + 1.4, drawW * 0.16, 1.2);
      ctx.fillRect(drawW * 0.2, -drawL / 2 + 1.4, drawW * 0.16, 1.2);
    }
    ctx.restore();

    if (opts.isPolice) {
      drawPoliceLightbar(ctx, drawW * 0.62, -drawL * 0.06, opts.alerted, opts.sirenTime);
    }
    ctx.restore();
    return;
  }

  // Steerable Tires (tucked neatly inside fender arches)
  const wheelCoords: Array<[number, number, number]> = [
    [-hw + 0.4, -hl * 0.56, steer * 0.35],
    [hw - 0.4, -hl * 0.56, steer * 0.35],
    [-hw + 0.2, hl * 0.56, 0],
    [hw - 0.2, hl * 0.56, 0],
  ];
  const rimTint =
    custom.rims === 'turbo' ? '#22D3EE' : custom.rims === 'spokes' ? '#F5B82E' : '#94A3B8';

  for (const [wx, wy, wrot] of wheelCoords) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wrot);
    ctx.fillStyle = '#0B0E14';
    roundRectPath(ctx, -2.5, -5.2, 5, 10.4, 1.8);
    ctx.fill();
    ctx.fillStyle = rimTint;
    ctx.fillRect(wx < 0 ? -2.2 : 0.9, -2.8, 1.3, 5.6);
    ctx.restore();
  }

  // Sculpted Metallic / Clearcoat Body Fill (Semi-Realistic Shading)
  ctx.save();
  defineCarBodyPath(ctx, opts.carId, w, l);
  const bodyGrad = ctx.createLinearGradient(-hw, -hl, hw, hl * 0.8);
  bodyGrad.addColorStop(0, shadeHex(custom.paintColor, 1.15));
  bodyGrad.addColorStop(0.35, custom.paintColor);
  bodyGrad.addColorStop(0.75, shadeHex(custom.paintColor, 0.82));
  bodyGrad.addColorStop(1, shadeHex(custom.paintColor, 0.58));
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.clip();

  // Soft fender contour shadows along left & right edges for 3D curvature
  const sideAO = ctx.createLinearGradient(-hw, 0, hw, 0);
  sideAO.addColorStop(0, 'rgba(0,0,0,0.28)');
  sideAO.addColorStop(0.16, 'rgba(255,255,255,0.14)');
  sideAO.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sideAO.addColorStop(0.84, 'rgba(255,255,255,0.08)');
  sideAO.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = sideAO;
  ctx.fillRect(-hw - 2, -hl - 2, w + 4, l + 4);

  // Vinyl decals
  if (custom.vinyl === 'stripe') {
    ctx.fillStyle = custom.vinylColor;
    ctx.fillRect(-2.4, -hl - 4, 4.8, l + 8);
  } else if (custom.vinyl === 'twin') {
    ctx.fillStyle = custom.vinylColor;
    ctx.fillRect(-4.2, -hl - 4, 2.5, l + 8);
    ctx.fillRect(1.7, -hl - 4, 2.5, l + 8);
  } else if (custom.vinyl === 'side') {
    ctx.fillStyle = custom.vinylColor;
    ctx.beginPath();
    ctx.moveTo(-hw - 2, -hl * 0.12);
    ctx.lineTo(-hw * 0.34, hl * 0.32);
    ctx.lineTo(-hw - 2, hl * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hw + 2, -hl * 0.12);
    ctx.lineTo(hw * 0.34, hl * 0.32);
    ctx.lineTo(hw + 2, hl * 0.82);
    ctx.closePath();
    ctx.fill();
  }

  // Sculpted Hood Crease & Louver Vents (like image_f5a8f5a2.png!)
  if (opts.carId === 'vipera' || opts.carId === 'relampago' || opts.carId === 'kitsune') {
    ctx.fillStyle = '#0D131D';
    const ventCount = opts.carId === 'vipera' ? 3 : 2;
    for (let v = 0; v < ventCount; v++) {
      const vy = -hl * 0.74 + v * 3.4;
      const vxOff = hw * 0.36 + v * 0.5;
      roundRectPath(ctx, -vxOff - 3.2, vy, 3.6, 2.0, 0.8);
      ctx.fill();
      roundRectPath(ctx, vxOff - 0.4, vy, 3.6, 2.0, 0.8);
      ctx.fill();
    }
  } else if (opts.carId === 'titan') {
    ctx.fillStyle = '#0D131D';
    ctx.beginPath();
    ctx.moveTo(-3.8, -hl * 0.82);
    ctx.lineTo(3.8, -hl * 0.82);
    ctx.lineTo(2.4, -hl * 0.48);
    ctx.lineTo(-2.4, -hl * 0.48);
    ctx.closePath();
    ctx.fill();
  }

  // Glossy Curved Clearcoat Reflection on Hood (like image_f5a8f5a2.png)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-hw * 0.48, -hl * 0.88);
  ctx.quadraticCurveTo(0, -hl * 0.62, hw * 0.32, -hl * 0.46);
  ctx.quadraticCurveTo(-hw * 0.08, -hl * 0.48, -hw * 0.44, -hl * 0.65);
  ctx.closePath();
  ctx.fill();

  // Subtle hood & door seam lines
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.65, -hl * 0.34);
  ctx.lineTo(-hw * 0.48, -hl * 0.82);
  ctx.moveTo(hw * 0.65, -hl * 0.34);
  ctx.lineTo(hw * 0.48, -hl * 0.82);
  ctx.stroke();

  ctx.restore();

  // Crisp subtle edge rim (semi-realistic, NOT thick comic ink)
  defineCarBodyPath(ctx, opts.carId, w, l);
  ctx.strokeStyle = 'rgba(6, 10, 18, 0.75)';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Aerodynamic Side Mirrors
  ctx.fillStyle = shadeHex(custom.paintColor, 0.92);
  ctx.strokeStyle = 'rgba(6, 10, 18, 0.7)';
  ctx.lineWidth = 0.7;
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.ellipse(dir * (hw + 1.5), -hl * 0.24, 2.2, 1.2, dir * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Wrap-around Dark Windshield & Rear Glass Hatch
  const cabTop = opts.carId === 'vipera' ? -hl * 0.24 : opts.carId === 'titan' ? -hl * 0.46 : -hl * 0.36;
  const cabBot = opts.carId === 'sombra' ? hl * 0.72 : hl * 0.64;
  const cabW = w * 0.68;

  // Rear glass hatch + windshield base
  ctx.fillStyle = '#090D14';
  roundRectPath(ctx, -cabW / 2, cabTop, cabW, cabBot - cabTop, 4.5);
  ctx.fill();

  // Subtle cockpit seats silhouette inside front windshield
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  roundRectPath(ctx, -cabW * 0.34, cabTop + 2.5, cabW * 0.24, 3.4, 1);
  ctx.fill();
  roundRectPath(ctx, cabW * 0.1, cabTop + 2.5, cabW * 0.24, 3.4, 1);
  ctx.fill();

  // Glass reflection on windshield & rear hatch
  ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-cabW * 0.42, cabTop + 1.5);
  ctx.quadraticCurveTo(0, cabTop + 0.5, cabW * 0.35, cabTop + 2);
  ctx.lineTo(cabW * 0.15, cabTop + 5.5);
  ctx.lineTo(-cabW * 0.44, cabTop + 4.5);
  ctx.closePath();
  ctx.fill();

  // Rear hatch specular reflection
  ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
  ctx.beginPath();
  ctx.moveTo(-cabW * 0.34, cabBot - 6.5);
  ctx.lineTo(cabW * 0.34, cabBot - 6.5);
  ctx.lineTo(cabW * 0.2, cabBot - 1.5);
  ctx.lineTo(-cabW * 0.2, cabBot - 1.5);
  ctx.closePath();
  ctx.fill();

  // Painted Roof Panel (sculpted & glossy like image_f5a8f5a2.png)
  const roofTop = cabTop + (opts.carId === 'titan' ? 7 : 6);
  const roofBot = cabBot - (opts.carId === 'sombra' ? 4.5 : 7);
  const roofH = Math.max(7, roofBot - roofTop);
  const roofGrad = ctx.createLinearGradient(-cabW * 0.4, roofTop, cabW * 0.4, roofBot);
  roofGrad.addColorStop(0, shadeHex(custom.paintColor, 1.18));
  roofGrad.addColorStop(0.5, custom.paintColor);
  roofGrad.addColorStop(1, shadeHex(custom.paintColor, 0.78));
  ctx.fillStyle = roofGrad;
  roundRectPath(ctx, -cabW * 0.42, roofTop, cabW * 0.84, roofH, 3);
  ctx.fill();

  // Roof specular gloss arc
  ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
  roundRectPath(ctx, -cabW * 0.28, roofTop + 1.2, cabW * 0.32, roofH * 0.72, 2);
  ctx.fill();

  // Projector Headlights & Tail Lights
  ctx.fillStyle = '#FEFCE8';
  ctx.fillRect(-hw * 0.68, -hl + 0.8, 4.2, 2.2);
  ctx.fillRect(hw * 0.68 - 4.2, -hl + 0.8, 4.2, 2.2);

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-hw * 0.68, hl - 2.6, 4.8, 2.0);
  ctx.fillRect(hw * 0.68 - 4.8, hl - 2.6, 4.8, 2.0);

  // Spoilers (GT wing closely modeled after image_f5a8f5a2.png!)
  if (custom.spoiler === 'lip') {
    ctx.fillStyle = '#111827';
    roundRectPath(ctx, -hw * 0.78, hl - 4.0, w * 0.78, 3.2, 1.2);
    ctx.fill();
  } else if (custom.spoiler === 'gt') {
    // Wing uprights
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-hw * 0.48, hl - 4.2, 2.2, 4.2);
    ctx.fillRect(hw * 0.48 - 2.2, hl - 4.2, 2.2, 4.2);

    // Wide sculpted carbon wing blade
    const wingGrad = ctx.createLinearGradient(0, hl - 2.5, 0, hl + 3.2);
    wingGrad.addColorStop(0, '#27272A');
    wingGrad.addColorStop(0.5, '#18181B');
    wingGrad.addColorStop(1, '#09090B');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-hw * 1.04, hl - 2.4);
    ctx.quadraticCurveTo(0, hl - 0.8, hw * 1.04, hl - 2.4);
    ctx.lineTo(hw * 1.04, hl + 2.6);
    ctx.quadraticCurveTo(0, hl + 3.8, -hw * 1.04, hl + 2.6);
    ctx.closePath();
    ctx.fill();

    // Endplates
    ctx.fillStyle = '#18181B';
    ctx.strokeStyle = custom.neonColor !== 'none' ? custom.neonColor : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.8;
    ctx.fillRect(-hw * 1.08, hl - 3.2, 2.2, 6.4);
    ctx.strokeRect(-hw * 1.08, hl - 3.2, 2.2, 6.4);
    ctx.fillRect(hw * 1.08 - 2.2, hl - 3.2, 2.2, 6.4);
    ctx.strokeRect(hw * 1.08 - 2.2, hl - 3.2, 2.2, 6.4);
  }

  // Police Cruiser White Roof Panel & Flashing Red/Blue Lightbar
  if (opts.isPolice) {
    ctx.fillStyle = '#F8FAFC';
    roundRectPath(ctx, -cabW * 0.36, roofTop + 0.5, cabW * 0.72, Math.max(5, roofH - 1), 2.5);
    ctx.fill();

    const sirenActive = opts.alerted !== false;
    const st = opts.sirenTime ?? 0;
    const redOn = sirenActive && Math.floor(st * 10) % 2 === 0;
    const blueOn = sirenActive && !redOn;
    const lightY = roofTop + roofH * 0.25;

    // Lightbar housing
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, -cabW * 0.44, lightY - 1.8, cabW * 0.88, 3.6, 1.2);
    ctx.fill();

    // Red left & Blue right LEDs (flashing when alerted, dim when patrolling)
    ctx.save();
    ctx.fillStyle = redOn ? '#EF4444' : '#7F1D1D';
    if (redOn) {
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 14;
    }
    ctx.fillRect(-cabW * 0.4, lightY - 1.3, cabW * 0.36, 2.6);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = blueOn ? '#3B82F6' : '#1E3A8A';
    if (blueOn) {
      ctx.shadowColor = '#3B82F6';
      ctx.shadowBlur = 14;
    }
    ctx.fillRect(cabW * 0.04, lightY - 1.3, cabW * 0.36, 2.6);
    ctx.restore();

    // Ambient emergency light pool on surrounding asphalt when chasing
    if (sirenActive) {
      const pulseCol = redOn ? 'rgba(239, 68, 68, 0.22)' : 'rgba(59, 130, 246, 0.24)';
      const sirenPool = ctx.createRadialGradient(0, lightY, 2, 0, lightY, 44);
      sirenPool.addColorStop(0, pulseCol);
      sirenPool.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sirenPool;
      ctx.beginPath();
      ctx.arc(0, lightY, 44, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawTruck25D(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    yaw: number;
    scale: number;
    paintColor: string;
    cargoColor?: string;
    steer?: number;
    headlights?: boolean;
  }
) {
  const w = 28;
  const l = 68;
  const hw = w / 2;
  const hl = l / 2;
  const steer = opts.steer ?? 0;

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.scale, opts.scale);
  ctx.rotate(opts.yaw);

  if (opts.headlights) {
    const beamGrad = ctx.createLinearGradient(0, -hl, 0, -hl - 105);
    beamGrad.addColorStop(0, 'rgba(255, 246, 204, 0.24)');
    beamGrad.addColorStop(1, 'rgba(255, 246, 204, 0)');
    ctx.fillStyle = beamGrad;
    [-hw * 0.62, hw * 0.62].forEach((hx) => {
      ctx.beginPath();
      ctx.moveTo(hx - 3, -hl + 1);
      ctx.lineTo(hx - 22, -hl - 105);
      ctx.lineTo(hx + 22, -hl - 105);
      ctx.lineTo(hx + 3, -hl + 1);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Heavy ground cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRectPath(ctx, -hw + 4, -hl + 5.5, w + 1, l + 1, 4);
  ctx.fill();

  // Heavy tires (6 wheels)
  const wheelCoords: Array<[number, number, number]> = [
    [-hw - 0.2, -hl * 0.64, steer * 0.3],
    [hw + 0.2, -hl * 0.64, steer * 0.3],
    [-hw - 0.2, hl * 0.22, 0],
    [hw + 0.2, hl * 0.22, 0],
    [-hw - 0.2, hl * 0.68, 0],
    [hw + 0.2, hl * 0.68, 0],
  ];
  for (const [wx, wy, wrot] of wheelCoords) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wrot);
    ctx.fillStyle = '#0B0E14';
    roundRectPath(ctx, -2.5, -5.5, 5, 11, 1.5);
    ctx.fill();
    ctx.restore();
  }

  // Painted Cab Section (front)
  const cabLen = 20;
  const cabGrad = ctx.createLinearGradient(-hw, -hl, hw, -hl + cabLen);
  cabGrad.addColorStop(0, shadeHex(opts.paintColor, 1.15));
  cabGrad.addColorStop(0.5, opts.paintColor);
  cabGrad.addColorStop(1, shadeHex(opts.paintColor, 0.72));
  ctx.fillStyle = cabGrad;
  roundRectPath(ctx, -hw * 0.92, -hl, w * 0.92, cabLen, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,10,18,0.85)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Cab Windshield
  ctx.fillStyle = '#0A0E16';
  roundRectPath(ctx, -hw * 0.78, -hl + 4.5, w * 0.78, 6.5, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(203, 213, 225, 0.24)';
  ctx.fillRect(-hw * 0.66, -hl + 5.5, w * 0.46, 2.2);

  // Cab Side Mirrors
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-hw - 2.2, -hl + 6, 2.5, 4);
  ctx.fillRect(hw - 0.3, -hl + 6, 2.5, 4);

  // Cargo Box Trailer (rear)
  const boxTop = -hl + cabLen - 1;
  const boxLen = l - cabLen + 1;
  const cargoBase = opts.cargoColor ?? '#D6D9E0';
  const boxGrad = ctx.createLinearGradient(-hw, boxTop, hw, boxTop);
  boxGrad.addColorStop(0, shadeHex(cargoBase, 0.86));
  boxGrad.addColorStop(0.25, shadeHex(cargoBase, 1.05));
  boxGrad.addColorStop(0.75, cargoBase);
  boxGrad.addColorStop(1, shadeHex(cargoBase, 0.74));
  ctx.fillStyle = boxGrad;
  roundRectPath(ctx, -hw, boxTop, w, boxLen, 2.2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 10, 18, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Corrugated roof ribs on trailer
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.lineWidth = 1;
  for (let y = boxTop + 7; y < hl - 4; y += 7) {
    ctx.beginPath();
    ctx.moveTo(-hw + 2, y);
    ctx.lineTo(hw - 2, y);
    ctx.stroke();
  }

  // Headlights & Tail Lights
  ctx.fillStyle = '#FEFCE8';
  ctx.fillRect(-hw * 0.76, -hl + 0.8, 4.5, 2.2);
  ctx.fillRect(hw * 0.76 - 4.5, -hl + 0.8, 4.5, 2.2);

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-hw * 0.82, hl - 2.4, 4.5, 1.8);
  ctx.fillRect(hw * 0.82 - 4.5, hl - 2.4, 4.5, 1.8);

  ctx.restore();
}

export function drawBus25D(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    yaw: number;
    scale: number;
    paintColor: string;
    stripeColor?: string;
    steer?: number;
    headlights?: boolean;
  }
) {
  const w = 28;
  const l = 78;
  const hw = w / 2;
  const hl = l / 2;
  const steer = opts.steer ?? 0;

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.scale, opts.scale);
  ctx.rotate(opts.yaw);

  if (opts.headlights) {
    const beamGrad = ctx.createLinearGradient(0, -hl, 0, -hl - 110);
    beamGrad.addColorStop(0, 'rgba(255, 246, 204, 0.25)');
    beamGrad.addColorStop(1, 'rgba(255, 246, 204, 0)');
    ctx.fillStyle = beamGrad;
    [-hw * 0.62, hw * 0.62].forEach((hx) => {
      ctx.beginPath();
      ctx.moveTo(hx - 3, -hl + 1);
      ctx.lineTo(hx - 23, -hl - 110);
      ctx.lineTo(hx + 23, -hl - 110);
      ctx.lineTo(hx + 3, -hl + 1);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Heavy Bus Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  roundRectPath(ctx, -hw + 4.5, -hl + 6, w + 1, l + 1, 5);
  ctx.fill();

  // Bus Wheels
  const wheelCoords: Array<[number, number, number]> = [
    [-hw, -hl * 0.62, steer * 0.28],
    [hw, -hl * 0.62, steer * 0.28],
    [-hw, hl * 0.56, 0],
    [hw, hl * 0.56, 0],
  ];
  for (const [wx, wy, wrot] of wheelCoords) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wrot);
    ctx.fillStyle = '#0B0E14';
    roundRectPath(ctx, -2.5, -5.8, 5, 11.6, 1.5);
    ctx.fill();
    ctx.restore();
  }

  // Transit Bus Body
  const bodyGrad = ctx.createLinearGradient(-hw, 0, hw, 0);
  bodyGrad.addColorStop(0, shadeHex(opts.paintColor, 0.85));
  bodyGrad.addColorStop(0.28, shadeHex(opts.paintColor, 1.12));
  bodyGrad.addColorStop(0.75, opts.paintColor);
  bodyGrad.addColorStop(1, shadeHex(opts.paintColor, 0.72));
  ctx.fillStyle = bodyGrad;
  roundRectPath(ctx, -hw, -hl, w, l, 4.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 10, 18, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Transit Livery Stripe along roof center
  ctx.fillStyle = opts.stripeColor ?? '#F5B82E';
  ctx.fillRect(-3.2, -hl + 10, 6.4, l - 14);

  // Panoramic Front & Rear Glass
  ctx.fillStyle = '#090D14';
  roundRectPath(ctx, -hw * 0.84, -hl + 2.2, w * 0.84, 7.5, 2.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(203, 213, 225, 0.25)';
  ctx.fillRect(-hw * 0.7, -hl + 3.2, w * 0.52, 2.4);

  ctx.fillStyle = '#090D14';
  roundRectPath(ctx, -hw * 0.78, hl - 6.5, w * 0.78, 4.5, 1.5);
  ctx.fill();

  // Side window strips
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-hw + 0.8, -hl + 12, 2.2, l - 22);
  ctx.fillRect(hw - 3.0, -hl + 12, 2.2, l - 22);

  // Rooftop AC Units & Escape Hatches
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.9;
  roundRectPath(ctx, -7.5, -18, 15, 12, 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, -7.5, 8, 15, 12, 2);
  ctx.fill();
  ctx.stroke();

  // Headlights & Brake Lights
  ctx.fillStyle = '#FEFCE8';
  ctx.fillRect(-hw * 0.78, -hl + 0.6, 4.5, 2.0);
  ctx.fillRect(hw * 0.78 - 4.5, -hl + 0.6, 4.5, 2.0);

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-hw * 0.78, hl - 2.2, 4.5, 1.8);
  ctx.fillRect(hw * 0.78 - 4.5, hl - 2.2, 4.5, 1.8);

  ctx.restore();
}

export function renderWorld25D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  track: TrackData,
  state: RenderState
) {
  const baseScale = Math.min(width, height) / 560;
  const scale = Math.max(0.74, Math.min(1.48, baseScale * 1.18)) * state.camZoom;

  const toX = (wx: number) => width / 2 + (wx - state.camX) * scale + state.shakeX;
  const toY = (wy: number) => height * 0.56 + (wy - state.camY) * scale + state.shakeY;

  // 1. Concrete Paver Sidewalk City Floor (world-locked pattern like GTA 2!)
  const swPattern = getSidewalkPattern(ctx, track.theme.sidewalk, track.theme.sidewalkSeam);
  if (swPattern) {
    const mat = new DOMMatrix()
      .translate(width / 2 + state.shakeX, height * 0.56 + state.shakeY)
      .scale(scale, scale)
      .translate(-state.camX, -state.camY);
    swPattern.setTransform(worldPatternMatrix(mat, swPattern));
    ctx.fillStyle = swPattern;
  } else {
    ctx.fillStyle = track.theme.sidewalk;
  }
  ctx.fillRect(0, 0, width, height);

  const isFreeRoam = state.mode === 'freeroam';
  const grid = track.cityGrid;

  const aspPattern = getAsphaltPattern(ctx, track.theme.road);
  if (aspPattern) {
    const mat = new DOMMatrix()
      .translate(width / 2 + state.shakeX, height * 0.56 + state.shakeY)
      .scale(scale, scale)
      .translate(-state.camX, -state.camY);
    aspPattern.setTransform(worldPatternMatrix(mat, aspPattern));
  }

  if (isFreeRoam) {
    const sw = grid.streetWidth * scale;
    const minC = grid.streetCoords[0] - grid.streetWidth / 2;
    const maxC = grid.streetCoords[grid.streetCoords.length - 1] + grid.streetWidth / 2;
    const xStart = toX(minC);
    const xEnd = toX(maxC);
    const yStart = toY(minC);
    const yEnd = toY(maxC);

    ctx.lineCap = 'butt';

    // Outer dark curb shadow under all avenues
    ctx.strokeStyle = '#0D1117';
    ctx.lineWidth = sw + 12 * scale;
    ctx.beginPath();
    for (const coord of grid.streetCoords) {
      const sy = toY(coord);
      if (sy > -200 && sy < height + 200) {
        ctx.moveTo(xStart, sy + 2 * scale);
        ctx.lineTo(xEnd, sy + 2 * scale);
      }
      const sx = toX(coord);
      if (sx > -200 && sx < width + 200) {
        ctx.moveTo(sx, yStart);
        ctx.lineTo(sx, yEnd);
      }
    }
    ctx.stroke();

    // Yellow urban edge curb lines
    ctx.strokeStyle = track.theme.edgeLine;
    ctx.lineWidth = sw + 2 * scale;
    ctx.beginPath();
    for (const coord of grid.streetCoords) {
      const sy = toY(coord);
      if (sy > -200 && sy < height + 200) {
        ctx.moveTo(xStart, sy);
        ctx.lineTo(xEnd, sy);
      }
      const sx = toX(coord);
      if (sx > -200 && sx < width + 200) {
        ctx.moveTo(sx, yStart);
        ctx.lineTo(sx, yEnd);
      }
    }
    ctx.stroke();

    // Textured Asphalt on all avenues
    ctx.strokeStyle = aspPattern ?? track.theme.road;
    ctx.lineWidth = sw - 4 * scale;
    ctx.beginPath();
    for (const coord of grid.streetCoords) {
      const sy = toY(coord);
      if (sy > -200 && sy < height + 200) {
        ctx.moveTo(xStart, sy);
        ctx.lineTo(xEnd, sy);
      }
      const sx = toX(coord);
      if (sx > -200 && sx < width + 200) {
        ctx.moveTo(sx, yStart);
        ctx.lineTo(sx, yEnd);
      }
    }
    ctx.stroke();

    // Dashed Center Lane Dividers (between intersections)
    ctx.setLineDash([16 * scale, 18 * scale]);
    ctx.strokeStyle = track.theme.line;
    ctx.lineWidth = 2.2 * scale;
    const halfInt = grid.streetWidth * 0.56;
    ctx.beginPath();
    for (let i = 0; i < grid.streetCoords.length - 1; i++) {
      const a = grid.streetCoords[i] + halfInt;
      const b = grid.streetCoords[i + 1] - halfInt;
      for (const coord of grid.streetCoords) {
        const sy = toY(coord);
        if (sy > -100 && sy < height + 100) {
          ctx.moveTo(toX(a), sy);
          ctx.lineTo(toX(b), sy);
        }
        const sx = toX(coord);
        if (sx > -100 && sx < width + 100) {
          ctx.moveTo(sx, toY(a));
          ctx.lineTo(sx, toY(b));
        }
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const pts = track.points;
    const roadW = track.roadWidth * scale;

    // 2. Branching Urban Side Streets (drawn under main circuit)
    ctx.lineCap = 'butt';
    for (const st of track.sideStreets) {
      const sx1 = toX(st.x1);
      const sy1 = toY(st.y1);
      const sx2 = toX(st.x2);
      const sy2 = toY(st.y2);
      if (
        Math.max(sx1, sx2) < -180 ||
        Math.min(sx1, sx2) > width + 180 ||
        Math.max(sy1, sy2) < -180 ||
        Math.min(sy1, sy2) > height + 180
      ) {
        continue;
      }

      const sw = st.width * scale;
      ctx.strokeStyle = '#11161C';
      ctx.lineWidth = sw + 6 * scale;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();

      ctx.strokeStyle = track.theme.edgeLine;
      ctx.lineWidth = sw + 2 * scale;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();

      ctx.strokeStyle = aspPattern ?? track.theme.road;
      ctx.lineWidth = sw - 3 * scale;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();

      ctx.setLineDash([12 * scale, 14 * scale]);
      ctx.strokeStyle = track.theme.line;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Main Closed-Loop Urban Boulevard
    const traceClosedTrack = (offsetY = 0) => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const sx = toX(pts[i].x);
        const sy = toY(pts[i].y) + offsetY;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    traceClosedTrack(2.5 * scale);
    ctx.strokeStyle = '#0D1117';
    ctx.lineWidth = roadW + 14 * scale;
    ctx.stroke();

    traceClosedTrack();
    ctx.strokeStyle = track.theme.curbB;
    ctx.lineWidth = roadW + 10 * scale;
    ctx.stroke();

    ctx.setLineDash([14 * scale, 14 * scale]);
    ctx.strokeStyle = track.theme.curbA;
    ctx.lineWidth = roadW + 10 * scale;
    ctx.stroke();
    ctx.setLineDash([]);

    traceClosedTrack();
    ctx.strokeStyle = track.theme.edgeLine;
    ctx.lineWidth = roadW + 2 * scale;
    ctx.stroke();

    traceClosedTrack();
    ctx.strokeStyle = aspPattern ?? track.theme.road;
    ctx.lineWidth = roadW - 4 * scale;
    ctx.stroke();

    traceClosedTrack();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = roadW * 0.56;
    ctx.stroke();

    traceClosedTrack();
    ctx.setLineDash([16 * scale, 18 * scale]);
    ctx.strokeStyle = track.theme.line;
    ctx.lineWidth = 2.2 * scale;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 4. Weathered Zebra Crosswalks & Road Stencils (SLOW / STOP / DRIFT)
  const activeCrosswalks = isFreeRoam ? grid.crosswalks : track.crosswalks;
  for (const cw of activeCrosswalks) {
    const cx = toX(cw.x);
    const cy = toY(cw.y);
    if (cx < -160 || cx > width + 160 || cy < -160 || cy > height + 160) continue;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(cw.angle);

    const rw = cw.width * scale * 0.86;
    const stripeCount = 7;
    const step = rw / stripeCount;
    ctx.fillStyle = 'rgba(226, 226, 214, 0.34)';
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillRect(-rw / 2 + i * step + step * 0.18, -10 * scale, step * 0.58, 20 * scale);
    }

    if (cw.stencil) {
      ctx.fillStyle = 'rgba(226, 226, 214, 0.36)';
      ctx.font = `800 ${Math.round(14 * scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cw.stencil, rw * 0.25, -24 * scale);
    }
    ctx.restore();
  }

  if (!isFreeRoam) {
    const pts = track.points;
    const roadW = track.roadWidth * scale;
    // Checkered Start/Finish Line at point 0
    const startPt = pts[0];
    ctx.save();
    ctx.translate(toX(startPt.x), toY(startPt.y));
    ctx.rotate(startPt.heading);
    const tiles = 10;
    const tileW = (track.roadWidth * scale) / tiles;
    for (let c = 0; c < tiles; c++) {
      for (let r = 0; r < 2; r++) {
        ctx.fillStyle = (c + r) % 2 === 0 ? '#E2E8F0' : '#0F172A';
        ctx.fillRect(-roadW / 2 + c * tileW, (r - 1) * tileW * 0.72, tileW, tileW * 0.72);
      }
    }
    ctx.restore();

    // Active Checkpoint Chevron in Race Mode
    if (state.mode === 'race') {
      const cpIdx = track.checkpointIndices[state.nextCheckpointIdx];
      const cp = pts[cpIdx];
      const cpx = toX(cp.x);
      const cpy = toY(cp.y);
      if (cpx > -120 && cpx < width + 120 && cpy > -120 && cpy < height + 120) {
        ctx.save();
        ctx.translate(cpx, cpy);
        ctx.rotate(cp.heading);
        const pulse = 0.55 + 0.35 * Math.sin(state.time * 6);
        ctx.strokeStyle = track.theme.neonPrimary;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 4 * scale;
        ctx.beginPath();
        ctx.moveTo(-roadW * 0.34, 8 * scale);
        ctx.lineTo(0, -10 * scale);
        ctx.lineTo(roadW * 0.34, 8 * scale);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 5. Warm Streetlamp & Neon Light Pools on Sidewalks/Asphalt
  // Night grade on the ground so lamp pools and neon reflections pop
  ctx.fillStyle = 'rgba(12, 8, 32, 0.22)';
  ctx.fillRect(0, 0, width, height);

  const activeLamps = isFreeRoam ? grid.lamps : track.lamps;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lamp of activeLamps) {
    const lx = toX(lamp.x);
    const ly = toY(lamp.y);
    if (lx < -150 || lx > width + 150 || ly < -150 || ly > height + 150) continue;
    const rad = 90 * scale;
    const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, rad);
    grad.addColorStop(0, lamp.color + '40');
    grad.addColorStop(0.45, lamp.color + '18');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, rad, 0, Math.PI * 2);
    ctx.fill();

    // Wet-asphalt reflection streak stretched toward the camera
    const streak = ctx.createLinearGradient(lx, ly, lx, ly + 110 * scale);
    streak.addColorStop(0, lamp.color + '16');
    streak.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = streak;
    ctx.beginPath();
    ctx.ellipse(lx, ly + 40 * scale, 12 * scale, 48 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 6. Tire Skidmarks
  for (const sk of state.skids) {
    const sx = toX(sk.x);
    const sy = toY(sk.y);
    if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;
    ctx.globalAlpha = Math.max(0, Math.min(0.65, sk.alpha));
    ctx.fillStyle = sk.color;
    ctx.fillRect(sx - 2 * scale, sy - 2 * scale, 4 * scale, 4 * scale);
  }
  ctx.globalAlpha = 1;

  // 7. Parked Side-Street Cars (atmospheric urban life)
  const activeParked = isFreeRoam ? grid.parkedCars : track.parkedCars;
  for (const pc of activeParked) {
    const px = toX(pc.x);
    const py = toY(pc.y);
    if (px < -80 || px > width + 80 || py < -80 || py > height + 80) continue;
    const parkedId: NpcSpriteId = pc.carId === 'sombra' || pc.carId === 'kitsune' ? 'van' : 'sedan';
    const parkedSprite = getNpcSprite(parkedId, pc.color);
    if (parkedSprite) {
      drawNpcSprite(ctx, parkedSprite, {
        x: px,
        y: py,
        yaw: pc.angle,
        scale: scale * 0.92,
        length: NPC_SPRITE_LENGTH[parkedId],
        headlights: false,
      });
      continue;
    }
    drawCar25D(ctx, {
      x: px,
      y: py,
      yaw: pc.angle,
      scale: scale * 0.92,
      carId: pc.carId,
      custom: {
        paintColor: pc.color,
        vinyl: 'none',
        vinylColor: '#F8FAFC',
        neonColor: 'none',
        spoiler: 'stock',
        rims: 'classic',
        upgrades: { engine: 0, tires: 0, turbo: 0, chassis: 0 },
      },
      headlights: false,
    });
  }

  // 8. Sidewalk Pedestrians (tiny top-down pedestrians with shadows, like GTA 2!)
  const activePeds = isFreeRoam ? grid.pedestrians : track.pedestrians;
  for (const ped of activePeds) {
    const offset = Math.sin(state.time * ped.speed + ped.phase) * ped.range;
    const wx = ped.baseX + Math.cos(ped.axisAngle) * offset;
    const wy = ped.baseY + Math.sin(ped.axisAngle) * offset;
    const px = toX(wx);
    const py = toY(wy);
    if (px < -40 || px > width + 40 || py < -40 || py > height + 40) continue;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(px + 3 * scale, py + 3.5 * scale, 4.5 * scale, 3 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ped.shirtColor;
    ctx.beginPath();
    ctx.ellipse(px, py, 4.2 * scale, 2.8 * scale, ped.axisAngle, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#D9B391';
    ctx.beginPath();
    ctx.arc(px, py, 2.1 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9. Collectible Coins
  for (const coin of state.coins) {
    if (coin.collected) continue;
    const cx = toX(coin.x);
    const cy = toY(coin.y);
    if (cx < -40 || cx > width + 40 || cy < -40 || cy > height + 40) continue;
    const bob = Math.sin(state.time * 5 + coin.idx * 0.4) * 2.5 * scale;
    const r = 8.5 * scale;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5 * scale, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.ellipse(cx, cy - bob + 2.5 * scale, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F5B82E';
    ctx.beginPath();
    ctx.ellipse(cx, cy - bob, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.ellipse(cx, cy - bob, r * 0.62, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 10. NPC Vehicles (Cars, Trucks, Buses, Rivals, Police Cruisers + Vision Cones)
  for (const npc of state.npcs) {
    const nx = toX(npc.x);
    const ny = toY(npc.y);
    if (nx < -140 || nx > width + 140 || ny < -140 || ny > height + 140) continue;

    // Faint translucent police vision cone in Free Roam so LoS detection is clear and fair
    if (isFreeRoam && npc.kind === 'police') {
      const coneLen = 290 * scale;
      const coneHalfAng = npc.alerted ? 0.68 : 0.52;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(npc.yaw);
      const coneGrad = ctx.createLinearGradient(0, -18 * scale, 0, -coneLen);
      if (npc.alerted) {
        coneGrad.addColorStop(0, 'rgba(251, 113, 133, 0.24)');
        coneGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
      } else {
        coneGrad.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
        coneGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      }
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, -16 * scale);
      ctx.lineTo(-Math.sin(coneHalfAng) * coneLen, -Math.cos(coneHalfAng) * coneLen);
      ctx.lineTo(Math.sin(coneHalfAng) * coneLen, -Math.cos(coneHalfAng) * coneLen);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const npcSpriteId: NpcSpriteId | null =
      npc.kind === 'police'
        ? 'police'
        : npc.vehicleKind === 'truck'
        ? 'truck'
        : npc.vehicleKind === 'bus'
        ? 'bus'
        : npc.kind === 'traffic'
        ? npc.carId === 'sombra' || npc.carId === 'kitsune'
          ? 'van'
          : 'sedan'
        : null;
    const npcSprite = npcSpriteId ? getNpcSprite(npcSpriteId, npc.custom.paintColor) : null;

    if (npcSprite && npcSpriteId) {
      drawNpcSprite(ctx, npcSprite, {
        x: nx,
        y: ny,
        yaw: npc.yaw,
        scale,
        length: NPC_SPRITE_LENGTH[npcSpriteId],
        isPolice: npc.kind === 'police',
        alerted: npc.alerted,
        sirenTime: state.time,
      });
    } else if (npc.vehicleKind === 'truck') {
      drawTruck25D(ctx, {
        x: nx,
        y: ny,
        yaw: npc.yaw,
        scale,
        paintColor: npc.custom.paintColor,
        cargoColor: npc.custom.vinylColor,
        steer: npc.steer,
        headlights: true,
      });
    } else if (npc.vehicleKind === 'bus') {
      drawBus25D(ctx, {
        x: nx,
        y: ny,
        yaw: npc.yaw,
        scale,
        paintColor: npc.custom.paintColor,
        stripeColor: npc.custom.vinylColor,
        steer: npc.steer,
        headlights: true,
      });
    } else {
      drawCar25D(ctx, {
        x: nx,
        y: ny,
        yaw: npc.yaw,
        scale,
        carId: npc.carId,
        custom: npc.custom,
        steer: npc.steer,
        headlights: true,
        wheelSpin: state.time * (npc.speed * 0.05),
        isPolice: npc.kind === 'police',
        alerted: npc.alerted,
        sirenTime: state.time,
      });
    }

    if (npc.kind === 'rival' && npc.label) {
      ctx.font = `700 ${Math.round(11 * scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(6, 10, 20, 0.9)';
      ctx.strokeText(npc.label, nx, ny - 26 * scale);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(npc.label, nx, ny - 26 * scale);
    }
  }

  // 11. Player Car
  const blinkSkip = state.crashTimer > 0 && Math.floor(state.crashTimer * 14) % 2 === 1;
  if (!blinkSkip) {
    const carAlpha = state.invulnTimer > 0 && Math.floor(state.invulnTimer * 10) % 2 === 1 ? 0.5 : 1;
    drawCar25D(ctx, {
      x: toX(state.carX),
      y: toY(state.carY),
      yaw: state.carYaw,
      scale,
      carId: state.carId,
      custom: state.custom,
      steer: state.carSteer,
      turboActive: state.turboActive,
      headlights: true,
      wheelSpin: state.time * (state.carSpeed * 0.05),
      alpha: carAlpha,
    });
  }

  // 11. Smoke, Sparks & Turbo Particles
  for (const p of state.particles) {
    const px = toX(p.x);
    const py = toY(p.y);
    if (px < -30 || px > width + 30 || py < -30 || py > height + 30) continue;
    const ratio = 1 - p.t / p.life;
    ctx.globalAlpha = Math.max(0, ratio * (p.kind === 'smoke' ? 0.42 : 0.95));
    ctx.fillStyle = p.color;
    if (p.kind === 'smoke') {
      ctx.beginPath();
      ctx.arc(px, py, p.size * scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(px - (p.size * scale) / 2, py - (p.size * scale) / 2, p.size * scale, p.size * scale);
    }
  }
  ctx.globalAlpha = 1;

  // 12. Sidewalk District Props
  const activeProps = isFreeRoam ? grid.props : track.props;
  for (const prop of activeProps) {
    const px = toX(prop.x);
    const py = toY(prop.y);
    if (px < -80 || px > width + 80 || py < -80 || py > height + 80) continue;
    drawTrackProp(ctx, px, py, scale, prop);
  }

  // 13. Overhead Traffic Signal Wires & Glowing Signal Boxes (above cars, below tall roofs!)
  const activeSignals = isFreeRoam ? grid.overheadSignals : track.overheadSignals;
  for (const sig of activeSignals) {
    const x1 = toX(sig.x1);
    const y1 = toY(sig.y1);
    const x2 = toX(sig.x2);
    const y2 = toY(sig.y2);
    if (
      Math.max(x1, x2) < -100 ||
      Math.min(x1, x2) > width + 100 ||
      Math.max(y1, y2) < -100 ||
      Math.min(y1, y2) > height + 100
    ) {
      continue;
    }

    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(x1 + 8 * scale, y1 + 12 * scale);
    ctx.lineTo(x2 + 8 * scale, y2 + 12 * scale);
    ctx.stroke();

    ctx.strokeStyle = '#0B0F17';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#05080F';
    ctx.lineWidth = 1.4;
    ctx.fillRect(mx - 6 * scale, my - 4 * scale, 12 * scale, 8 * scale);
    ctx.strokeRect(mx - 6 * scale, my - 4 * scale, 12 * scale, 8 * scale);

    ctx.save();
    ctx.shadowColor = sig.lightColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = sig.lightColor;
    ctx.beginPath();
    ctx.arc(mx, my, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 14. 2.5D Extruded Brick & Concrete City Buildings
  const activeBuildings = isFreeRoam ? grid.buildings : track.buildings;
  const visibleBuildings: Array<{ b: Building25D; sx: number; sy: number; dist: number }> = [];
  const margin = 280;
  for (const b of activeBuildings) {
    const sx = toX(b.x);
    const sy = toY(b.y);
    if (sx < -margin || sx > width + margin || sy < -margin || sy > height + margin) continue;
    const dist = Math.hypot(b.x - state.camX, b.y - state.camY);
    visibleBuildings.push({ b, sx, sy, dist });
  }
  visibleBuildings.sort((a, b) => b.dist - a.dist);

  for (const item of visibleBuildings) {
    drawBuilding25D(ctx, item.b, track, width, height, scale, toX, toY, state.time);
  }

  // 15. Nighttime Atmospheric Vignette (+ red/blue siren pulse when chased or pinned)
  const vig = ctx.createRadialGradient(width / 2, height * 0.55, Math.min(width, height) * 0.35, width / 2, height * 0.55, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  if (state.arrestProgress > 15 || state.wantedState === 'chased') {
    const alpha = state.arrestProgress > 15 ? 0.42 : 0.22;
    const sirenEdge =
      Math.floor(state.time * 10) % 2 === 0
        ? `rgba(220, 38, 38, ${alpha})`
        : `rgba(37, 99, 235, ${alpha})`;
    vig.addColorStop(1, sirenEdge);
  } else {
    vig.addColorStop(1, 'rgba(4,7,14,0.48)');
  }
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 16. Floating Drift / Coin Score Popups
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const fl of state.floats) {
    const fx = toX(fl.x);
    const fy = toY(fl.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, 2.2 * (1 - fl.t)));
    ctx.font = `800 ${Math.round(fl.size * scale)}px "Barlow Condensed", sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6, 10, 20, 0.9)';
    ctx.strokeText(fl.text, fx, fy);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fx, fy);
  }
  ctx.globalAlpha = 1;

  if (state.isDrifting && state.driftPoints >= 10 && state.crashTimer <= 0) {
    const cx = toX(state.carX);
    const cy = toY(state.carY) - 42 * scale;
    const pulse = 1 + 0.05 * Math.sin(state.time * 16);
    ctx.font = `800 ${Math.round(22 * scale * pulse)}px "Barlow Condensed", sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6, 10, 20, 0.92)';
    const label = `DERRAPE +${Math.round(state.driftPoints)}`;
    ctx.strokeText(label, cx, cy);
    ctx.fillStyle = '#F5B82E';
    ctx.fillText(label, cx, cy);

    if (state.driftMult > 1.1) {
      ctx.font = `700 ${Math.round(14 * scale)}px "Barlow Condensed", sans-serif`;
      const multStr = `×${state.driftMult.toFixed(1)}`;
      ctx.strokeText(multStr, cx, cy + 16 * scale);
      ctx.fillStyle = '#22D3EE';
      ctx.fillText(multStr, cx, cy + 16 * scale);
    }
  }
}

function drawTrackProp(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  prop: TrackProp
) {
  ctx.save();
  ctx.translate(px, py);
  if (prop.kind === 'containers') {
    ctx.rotate(prop.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-13 * scale, -5 * scale, 29 * scale, 16 * scale);
    ctx.fillStyle = prop.color;
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 1.4 * scale;
    ctx.fillRect(-14 * scale, -8 * scale, 28 * scale, 14 * scale);
    ctx.strokeRect(-14 * scale, -8 * scale, 28 * scale, 14 * scale);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    for (let k = -10; k <= 10; k += 5) {
      ctx.beginPath();
      ctx.moveTo(k * scale, -7 * scale);
      ctx.lineTo(k * scale, 5 * scale);
      ctx.stroke();
    }
  } else if (prop.kind === 'stalls') {
    ctx.rotate(prop.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-10 * scale, -5 * scale, 23 * scale, 15 * scale);
    ctx.fillStyle = prop.variant < 0.5 ? '#B91C1C' : '#047857';
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 1.3 * scale;
    ctx.fillRect(-11 * scale, -8 * scale, 22 * scale, 13 * scale);
    ctx.strokeRect(-11 * scale, -8 * scale, 22 * scale, 13 * scale);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-9 * scale, -6 * scale, 18 * scale, 4 * scale);
  } else if (prop.kind === 'towers') {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(3.5 * scale, 3.5 * scale, 8 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = prop.color;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.arc(0, -6 * scale, 6.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(4.5 * scale, 4.5 * scale, 11 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1F4D2A';
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.arc(0, -2.5 * scale, 9.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2E6F3E';
    ctx.beginPath();
    ctx.arc(-2 * scale, -4.5 * scale, 6.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBuilding25D(
  ctx: CanvasRenderingContext2D,
  b: Building25D,
  track: TrackData,
  viewW: number,
  viewH: number,
  scale: number,
  toX: (wx: number) => number,
  toY: (wy: number) => number,
  time: number
) {
  const pal = track.theme.buildingPalettes[b.paletteIdx % track.theme.buildingPalettes.length];
  const bx = toX(b.x);
  const by = toY(b.y);
  const hw = (b.w * scale) / 2;
  const hd = (b.d * scale) / 2;

  const x0 = bx - hw;
  const x1 = bx + hw;
  const y0 = by - hd;
  const y1 = by + hd;

  // True 2.5D perspective extrusion (matches GTA2 camera overhang)
  const normX = (bx - viewW / 2) / Math.max(300, viewW);
  const normY = (by - viewH * 0.56) / Math.max(300, viewH);
  const extrudeAmt = b.height * scale * 0.27;
  const offX = normX * extrudeAmt * 1.22;
  const offY = normY * extrudeAmt * 0.95 - extrudeAmt * 0.44;

  const rx0 = x0 + offX;
  const rx1 = x1 + offX;
  const ry0 = y0 + offY;
  const ry1 = y1 + offY;

  // Cast building shadow onto sidewalk
  ctx.fillStyle = 'rgba(4, 7, 14, 0.46)';
  ctx.fillRect(x0 + 10 * scale, y0 + 10 * scale, b.w * scale, b.d * scale);

  const drawFace = (
    ax: number,
    ay: number,
    bxp: number,
    byp: number,
    cxp: number,
    cyp: number,
    dxp: number,
    dyp: number,
    shade: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bxp, byp);
    ctx.lineTo(cxp, cyp);
    ctx.lineTo(dxp, dyp);
    ctx.closePath();
    ctx.fillStyle = shadeHex(pal.wall, shade);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };

  if (offY < 0) {
    drawFace(x0, y1, x1, y1, rx1, ry1, rx0, ry1, 1.0);
    drawFacadeWindows(ctx, x0, y1, x1, y1, rx0, ry1, rx1, ry1, b.windowRows, b.windowCols, pal.window, b.seed, pal.brick);
  } else {
    drawFace(x0, y0, x1, y0, rx1, ry0, rx0, ry0, 0.84);
    drawFacadeWindows(ctx, x0, y0, x1, y0, rx0, ry0, rx1, ry0, b.windowRows, b.windowCols, pal.window, b.seed, pal.brick);
  }

  if (offX > 0) {
    drawFace(x0, y0, x0, y1, rx0, ry1, rx0, ry0, 0.76);
    drawFacadeWindows(ctx, x0, y0, x0, y1, rx0, ry0, rx0, ry1, b.windowRows, Math.max(2, b.windowCols - 1), pal.window, b.seed + 0.3, pal.brick);
  } else {
    drawFace(x1, y0, x1, y1, rx1, ry1, rx1, ry0, 0.76);
    drawFacadeWindows(ctx, x1, y0, x1, y1, rx1, ry0, rx1, ry1, b.windowRows, Math.max(2, b.windowCols - 1), pal.window, b.seed + 0.5, pal.brick);
  }

  // Rooftop surface + cornice bevel
  ctx.fillStyle = pal.roof;
  ctx.strokeStyle = '#0A0D14';
  ctx.lineWidth = 1.8;
  ctx.fillRect(rx0, ry0, b.w * scale, b.d * scale);
  ctx.strokeRect(rx0, ry0, b.w * scale, b.d * scale);

  const rw = b.w * scale;
  const rd = b.d * scale;
  const roofTex = getTexture((['roof1', 'roof2', 'roof3', 'roof4'] as const)[Math.abs(Math.floor(b.seed * 997)) % 4]);
  if (roofTex) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx0, ry0, rw, rd);
    ctx.clip();
    // Keep the texture's proportions: tile it across long roofs instead of stretching
    const tile = Math.max(rw, rd) > Math.min(rw, rd) * 1.6 ? Math.min(rw, rd) : Math.max(rw, rd);
    for (let ty = ry0; ty < ry0 + rd; ty += tile) {
      for (let tx = rx0; tx < rx0 + rw; tx += tile) {
        ctx.drawImage(roofTex, tx, ty, tile, tile);
      }
    }
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = pal.roof;
    ctx.fillRect(rx0, ry0, rw, rd);
    ctx.globalCompositeOperation = 'source-over';
    // Sky light falloff so tall roofs read as closer to the camera
    const sheen = ctx.createLinearGradient(rx0, ry0, rx0 + rw, ry0 + rd);
    sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = sheen;
    ctx.fillRect(rx0, ry0, rw, rd);
    ctx.restore();
    ctx.strokeStyle = '#0A0D14';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(rx0, ry0, rw, rd);
  }

  const inset = 6 * scale;
  if (!roofTex) {
  ctx.fillStyle = shadeHex(pal.roof, 0.86);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.1;
  ctx.fillRect(rx0 + inset, ry0 + inset, b.w * scale - inset * 2, b.d * scale - inset * 2);
  ctx.strokeRect(rx0 + inset, ry0 + inset, b.w * scale - inset * 2, b.d * scale - inset * 2);

  }

  // Rooftop details
  if (b.roofFeature === 'helipad' && rw > 55 && !roofTex) {
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rx0 + rw / 2, ry0 + rd / 2, Math.min(rw, rd) * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.font = `800 ${Math.round(13 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', rx0 + rw / 2, ry0 + rd / 2);
  } else if ((b.roofFeature === 'ac' || b.roofFeature === 'vents') && !roofTex) {
    ctx.fillStyle = shadeHex(pal.roof, 1.35);
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 1.2;
    ctx.fillRect(rx0 + rw * 0.22, ry0 + rd * 0.24, rw * 0.22, rd * 0.2);
    ctx.strokeRect(rx0 + rw * 0.22, ry0 + rd * 0.24, rw * 0.22, rd * 0.2);
    ctx.fillRect(rx0 + rw * 0.56, ry0 + rd * 0.54, rw * 0.2, rd * 0.22);
    ctx.strokeRect(rx0 + rw * 0.56, ry0 + rd * 0.54, rw * 0.2, rd * 0.22);
  }

  // Glowing Neon Wall/Roof Sign
  if (b.hasNeonSign) {
    const flicker = Math.sin(time * 7 + b.seed * 20) > -0.88 ? 1 : 0.45;
    const signW = Math.min(rw * 0.82, 68 * scale);
    const signH = 16 * scale;
    const sx = rx0 + rw / 2 - signW / 2;
    const sy = ry1 - signH / 2 - 3 * scale;

    ctx.save();
    ctx.globalAlpha = flicker;
    ctx.fillStyle = '#080C16';
    ctx.strokeStyle = b.neonColor;
    ctx.lineWidth = 1.8;
    ctx.shadowColor = b.neonColor;
    ctx.shadowBlur = 12;
    roundRectPath(ctx, sx, sy, signW, signH, 3 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 6;
    ctx.fillStyle = b.neonColor;
    ctx.font = `800 ${Math.round(9.5 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.neonText, sx + signW / 2, sy + signH / 2 + 0.5);
    ctx.restore();
  }
}

function drawFacadeWindows(
  ctx: CanvasRenderingContext2D,
  bx0: number,
  by0: number,
  bx1: number,
  by1: number,
  tx0: number,
  ty0: number,
  tx1: number,
  ty1: number,
  rows: number,
  cols: number,
  winColor: string,
  seed: number,
  isBrick?: boolean
) {
  const lerpPt = (u: number, v: number) => ({
    x: (1 - v) * ((1 - u) * bx0 + u * bx1) + v * ((1 - u) * tx0 + u * tx1),
    y: (1 - v) * ((1 - u) * by0 + u * by1) + v * ((1 - u) * ty0 + u * ty1),
  });

  // Optional horizontal brick courses / floor ledges
  if (isBrick) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1;
    for (let r = 1; r <= rows; r++) {
      const v = r / (rows + 0.3);
      const a = lerpPt(0, v);
      const b = lerpPt(1, v);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Architectural recessed windows with dark stone frame + sill
  for (let r = 0; r < rows; r++) {
    const v0 = (r + 0.24) / (rows + 0.25);
    const v1 = (r + 0.72) / (rows + 0.25);
    for (let c = 0; c < cols; c++) {
      const u0 = (c + 0.22) / (cols + 0.15);
      const u1 = (c + 0.78) / (cols + 0.15);

      const p1 = lerpPt(u0, v0);
      const p2 = lerpPt(u1, v0);
      const p3 = lerpPt(u1, v1);
      const p4 = lerpPt(u0, v1);

      const lit = ((r * 7 + c * 13 + Math.floor(seed * 100)) % 4) !== 0;

      ctx.fillStyle = lit ? winColor : '#151A22';
      ctx.globalAlpha = lit ? 0.65 : 0.85;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();

      // Window frame outline
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#1E1E24';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
