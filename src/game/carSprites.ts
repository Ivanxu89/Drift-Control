import { CarBodyId, VinylStyle } from './types';

/**
 * Top-down vehicle sprites and world textures generated with Magnific.
 * Car bodies are painted white so they can be recoloured at runtime with a
 * multiply pass (garage paint + vinyl, NPC colours). Dark parts stay dark.
 */
const PLAYER_IDS: CarBodyId[] = ['relampago', 'neko', 'sombra', 'oni', 'vipera', 'raijin', 'kitsune', 'kaiju', 'titan'];
export type NpcSpriteId = 'police' | 'sedan' | 'van' | 'truck' | 'bus';
const NPC_IDS: NpcSpriteId[] = ['police', 'sedan', 'van', 'truck', 'bus'];
export type TextureId = 'asphalt' | 'sidewalk' | 'roof1' | 'roof2' | 'roof3' | 'roof4';
const TEXTURE_IDS: TextureId[] = ['asphalt', 'sidewalk', 'roof1', 'roof2', 'roof3', 'roof4'];

/** Cars whose sprite already includes a large rear wing. */
export const SPRITE_HAS_WING: Record<CarBodyId, boolean> = {
  relampago: true,
  sombra: false,
  vipera: false,
  kitsune: true,
  titan: true,
  neko: false,
  oni: false,
  raijin: true,
  kaiju: false,
};

const images = new Map<string, HTMLImageElement>();
const tintCache = new Map<string, HTMLCanvasElement>();

function loadPath(path: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = images.get(path);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = `${import.meta.env.BASE_URL}assets/${path}`;
    images.set(path, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadCarSprites() {
  PLAYER_IDS.forEach((id) => loadPath(`cars/${id}.png`));
  NPC_IDS.forEach((id) => loadPath(`npc/${id}.png`));
  TEXTURE_IDS.forEach((id) => loadPath(`world/${id}.jpg`));
}

export function getTexture(id: TextureId): HTMLImageElement | null {
  return loadPath(`world/${id}.jpg`);
}

function tint(
  key: string,
  img: HTMLImageElement,
  paint: string,
  vinyl: VinylStyle = 'none',
  vinylColor = '#ffffff'
): HTMLCanvasElement {
  const cached = tintCache.get(key);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const color = document.createElement('canvas');
  color.width = w;
  color.height = h;
  const cc = color.getContext('2d')!;
  cc.fillStyle = paint;
  cc.fillRect(0, 0, w, h);
  cc.fillStyle = vinylColor;
  if (vinyl === 'stripe') {
    cc.fillRect(w * 0.42, 0, w * 0.16, h);
  } else if (vinyl === 'twin') {
    cc.fillRect(w * 0.34, 0, w * 0.09, h);
    cc.fillRect(w * 0.57, 0, w * 0.09, h);
  } else if (vinyl === 'side') {
    cc.beginPath();
    cc.moveTo(0, h * 0.42);
    cc.lineTo(w * 0.3, h * 0.62);
    cc.lineTo(0, h * 0.86);
    cc.closePath();
    cc.moveTo(w, h * 0.42);
    cc.lineTo(w * 0.7, h * 0.62);
    cc.lineTo(w, h * 0.86);
    cc.closePath();
    cc.fill();
  }

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oc = out.getContext('2d')!;
  oc.drawImage(img, 0, 0);
  oc.globalCompositeOperation = 'multiply';
  oc.drawImage(color, 0, 0);
  // Bring back part of the clear-coat highlights that multiply flattened
  oc.globalCompositeOperation = 'screen';
  oc.globalAlpha = 0.22;
  oc.drawImage(img, 0, 0);
  // Restore the original alpha mask
  oc.globalAlpha = 1;
  oc.globalCompositeOperation = 'destination-in';
  oc.drawImage(img, 0, 0);
  oc.globalCompositeOperation = 'source-over';

  if (tintCache.size > 120) tintCache.clear();
  tintCache.set(key, out);
  return out;
}

/** Player / rival sports car, recoloured. Null while the image is still loading. */
export function getTintedCarSprite(
  id: CarBodyId,
  paint: string,
  vinyl: VinylStyle,
  vinylColor: string
): HTMLCanvasElement | null {
  const img = loadPath(`cars/${id}.png`);
  if (!img) return null;
  return tint(`car|${id}|${paint}|${vinyl}|${vinylColor}`, img, paint, vinyl, vinylColor);
}

/** Traffic / police / heavy vehicle sprite. Police keeps its own livery. */
export function getNpcSprite(id: NpcSpriteId, paint: string): HTMLCanvasElement | HTMLImageElement | null {
  const img = loadPath(`npc/${id}.png`);
  if (!img) return null;
  if (id === 'police') return img;
  return tint(`npc|${id}|${paint}`, img, paint);
}
