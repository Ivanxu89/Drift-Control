import { CarBodyId, VinylStyle } from './types';

/**
 * Top-down car sprites generated with Magnific (white paint, black glass/carbon).
 * The white body is recoloured at runtime with a multiply pass so paint and vinyl
 * customisation from the garage still apply. Dark parts (glass, wing) stay dark.
 */
const SPRITE_IDS: CarBodyId[] = ['relampago', 'sombra', 'vipera', 'kitsune', 'titan'];

/** Cars whose sprite already includes a large rear wing. */
export const SPRITE_HAS_WING: Record<CarBodyId, boolean> = {
  relampago: true,
  sombra: false,
  vipera: false,
  kitsune: true,
  titan: true,
};

const images = new Map<CarBodyId, HTMLImageElement>();
const tintCache = new Map<string, HTMLCanvasElement>();

function load(id: CarBodyId): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = images.get(id);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = `${import.meta.env.BASE_URL}assets/cars/${id}.png`;
    images.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadCarSprites() {
  SPRITE_IDS.forEach((id) => load(id));
}

/** Returns a recoloured sprite canvas, or null while the image is still loading. */
export function getTintedCarSprite(
  id: CarBodyId,
  paint: string,
  vinyl: VinylStyle,
  vinylColor: string
): HTMLCanvasElement | null {
  const img = load(id);
  if (!img) return null;
  const key = `${id}|${paint}|${vinyl}|${vinylColor}`;
  const cached = tintCache.get(key);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;

  // Colour layer: paint + vinyl decals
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

  if (tintCache.size > 60) tintCache.clear();
  tintCache.set(key, out);
  return out;
}
