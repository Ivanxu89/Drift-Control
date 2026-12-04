import { CarCustomization } from './types';

/**
 * Body kit parts drawn around / on top of the car sprite, in car-local
 * coordinates (front of the car is -y). W and L are the drawn sprite size.
 */

function shade(hex: string, f: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `rgb(${r},${g},${b})`;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

const CARBON = '#111318';
const CARBON_EDGE = '#2A2F3A';

/** Parts that stick out of the body: fender flares and front aero. Draw BEFORE the sprite. */
export function drawBodyKitUnder(ctx: CanvasRenderingContext2D, custom: CarCustomization, W: number, L: number) {
  const hw = W / 2;
  const hl = L / 2;
  const wide = custom.widebody ?? 'stock';
  const aero = custom.frontAero ?? 'stock';

  if (wide !== 'stock') {
    const over = wide === 'overfender';
    const out = over ? 2.5 : 1.6;
    const len = over ? L * 0.3 : L * 0.27;
    const paint = custom.paintColor;
    [-L * 0.3, L * 0.29].forEach((wy) => {
      [-1, 1].forEach((side) => {
        const e = side * (hw - 1.8);
        const o = side * (hw + out);
        const y0 = wy - len / 2;
        const y1 = wy + len / 2;
        ctx.beginPath();
        ctx.moveTo(e, y0);
        if (over) {
          ctx.lineTo(o, y0 + len * 0.14);
          ctx.lineTo(o, y1 - len * 0.14);
        } else {
          ctx.quadraticCurveTo(o, y0 + len * 0.04, o, wy);
          ctx.quadraticCurveTo(o, y1 - len * 0.04, e, y1);
        }
        ctx.lineTo(e, y1);
        ctx.closePath();
        const g = ctx.createLinearGradient(e, 0, o, 0);
        g.addColorStop(0, shade(paint, -0.05));
        g.addColorStop(0.6, shade(paint, 0.08));
        g.addColorStop(1, shade(paint, -0.35));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 0.3;
        ctx.stroke();
        if (over) {
          // Riveted seam
          ctx.fillStyle = '#D5DCE4';
          const rx = side * (hw + out * 0.35);
          for (let k = 0; k < 5; k++) {
            ctx.beginPath();
            ctx.arc(rx, y0 + len * 0.16 + (k * len * 0.68) / 4, 0.28, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    });
  }

  if (aero === 'lip') {
    ctx.fillStyle = CARBON;
    rr(ctx, -hw * 0.86, -hl - 1.4, W * 0.86, 2.4, 1.1);
    ctx.fill();
    ctx.fillStyle = CARBON_EDGE;
    ctx.fillRect(-hw * 0.8, -hl - 1.3, W * 0.8, 0.35);
  } else if (aero === 'splitter') {
    ctx.fillStyle = CARBON;
    ctx.beginPath();
    ctx.moveTo(-hw - 1.2, -hl + 2.5);
    ctx.lineTo(-hw - 1.6, -hl - 2.4);
    ctx.lineTo(hw + 1.6, -hl - 2.4);
    ctx.lineTo(hw + 1.2, -hl + 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CARBON_EDGE;
    ctx.fillRect(-hw - 1.4, -hl - 2.4, W + 2.8, 0.45);
    // end plates
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(-hw - 1.7, -hl - 2.4, 0.6, 3.4);
    ctx.fillRect(hw + 1.1, -hl - 2.4, 0.6, 3.4);
  } else if (aero === 'canards') {
    ctx.fillStyle = CARBON;
    [-1, 1].forEach((side) => {
      for (let k = 0; k < 2; k++) {
        const y = -hl + 2.2 + k * 2.6;
        ctx.beginPath();
        ctx.moveTo(side * (hw - 1), y);
        ctx.lineTo(side * (hw + 2.6 - k * 0.6), y + 0.6);
        ctx.lineTo(side * (hw - 1), y + 1.5);
        ctx.closePath();
        ctx.fill();
      }
    });
    ctx.fillStyle = CARBON;
    rr(ctx, -hw * 0.7, -hl - 0.9, W * 0.7, 1.6, 0.8);
    ctx.fill();
  }
}

function petal(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.5, r * 0.32, a, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Intakes and stickers painted on the body. Draw AFTER the sprite. */
export function drawBodyKitOver(ctx: CanvasRenderingContext2D, custom: CarCustomization, W: number, L: number) {
  const hw = W / 2;
  const hl = L / 2;
  const intake = custom.intake ?? 'stock';
  const decal = custom.decal ?? 'none';
  const paint = custom.paintColor;

  // ---- Air intakes ----
  if (intake === 'scoop') {
    const sw = W * 0.34;
    const sy = -hl + L * 0.16;
    ctx.fillStyle = shade(paint, 0.12);
    rr(ctx, -sw / 2 - 0.6, sy - 0.6, sw + 1.2, 6.2, 1.6);
    ctx.fill();
    ctx.fillStyle = '#07080B';
    rr(ctx, -sw / 2, sy, sw, 2.2, 0.9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-sw / 2, sy + 2.6, sw, 0.35);
  } else if (intake === 'naca') {
    ctx.fillStyle = '#07080B';
    [-1, 1].forEach((side) => {
      const cx = side * W * 0.15;
      const y0 = -hl + L * 0.13;
      ctx.beginPath();
      ctx.moveTo(cx - 0.5, y0);
      ctx.lineTo(cx + 0.5, y0);
      ctx.quadraticCurveTo(cx + 1.6, y0 + 3.5, cx + 1.4, y0 + 5.2);
      ctx.lineTo(cx - 1.4, y0 + 5.2);
      ctx.quadraticCurveTo(cx - 1.6, y0 + 3.5, cx - 0.5, y0);
      ctx.closePath();
      ctx.fill();
    });
  } else if (intake === 'louvers') {
    ctx.fillStyle = '#07080B';
    [-1, 1].forEach((side) => {
      for (let k = 0; k < 4; k++) {
        const y = -hl + L * 0.22 + k * 1.5;
        ctx.save();
        ctx.translate(side * (hw - 2.6), y);
        ctx.rotate(side * -0.25);
        rr(ctx, -1.5, -0.35, 3, 0.75, 0.35);
        ctx.fill();
        ctx.restore();
      }
    });
  }

  // ---- JDM stickers ----
  if (decal === 'hinomaru') {
    const cy = -hl + L * 0.2;
    const r = W * 0.17;
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, cy, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  } else if (decal === 'wakaba') {
    const mark = (x: number, y: number, s: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.9);
      ctx.lineTo(-s * 0.6, s * 0.2);
      ctx.lineTo(-s * 0.6, -s * 0.9);
      ctx.lineTo(0, -s * 0.3);
      ctx.closePath();
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * 0.9);
      ctx.lineTo(s * 0.6, s * 0.2);
      ctx.lineTo(s * 0.6, -s * 0.9);
      ctx.lineTo(0, -s * 0.3);
      ctx.closePath();
      ctx.fillStyle = '#16A34A';
      ctx.fill();
      ctx.restore();
    };
    mark(-W * 0.24, -hl + 3.2, 2.2);
    mark(W * 0.24, hl - 3.4, 2.2);
  } else if (decal === 'banner') {
    // Windshield banner
    const by = -L * 0.17;
    ctx.fillStyle = custom.vinylColor === '#0F172A' ? '#F8FAFC' : '#0B0B10';
    rr(ctx, -W * 0.33, by - 1.3, W * 0.66, 2.6, 0.6);
    ctx.fill();
    ctx.fillStyle = custom.vinylColor === '#0F172A' ? '#0B0B10' : custom.vinylColor;
    ctx.font = `700 2.1px "Zen Kaku Gothic New", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ドリフト魂', 0, by + 0.1);
  } else if (decal === 'touge') {
    ctx.save();
    ctx.fillStyle = custom.vinylColor;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 0.35;
    ctx.font = `900 ${W * 0.42}px "Zen Kaku Gothic New", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('峠', 0, -hl + L * 0.2);
    ctx.fillText('峠', 0, -hl + L * 0.2);
    // small side kanji
    ctx.font = `700 2.4px "Zen Kaku Gothic New", sans-serif`;
    ctx.save();
    ctx.translate(-hw + 2.2, L * 0.05);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('走り屋', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(hw - 2.2, L * 0.05);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('走り屋', 0, 0);
    ctx.restore();
    ctx.restore();
  } else if (decal === 'sakura') {
    ctx.fillStyle = '#FBCFE8';
    ctx.strokeStyle = '#BE185D';
    ctx.lineWidth = 0.25;
    const pts: Array<[number, number, number]> = [
      [-0.34, 0.32, 1.9], [-0.3, 0.18, 1.3], [-0.36, 0.05, 1.0], [-0.28, 0.42, 1.1],
      [0.34, 0.3, 1.6], [0.31, 0.44, 1.1], [0.36, 0.16, 0.9],
      [-0.16, -0.36, 1.2], [0.18, -0.32, 1.0],
    ];
    pts.forEach(([fx, fy, r], i) => petal(ctx, fx * W, fy * L, r, i * 0.7));
    ctx.fillStyle = '#FDF2F8';
    pts.forEach(([fx, fy]) => {
      ctx.beginPath();
      ctx.arc(fx * W, fy * L, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (decal === 'katana') {
    ctx.fillStyle = custom.vinylColor;
    [-1, 1].forEach((side) => {
      for (let k = 0; k < 3; k++) {
        const y = -L * 0.05 + k * 2.1;
        ctx.beginPath();
        ctx.moveTo(side * (hw - 0.4), y);
        ctx.lineTo(side * (hw - 0.4), y + 0.9);
        ctx.lineTo(side * (hw - 5.5 + k * 0.6), y + 3.6 + k * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    });
    ctx.fillStyle = '#DC2626';
    ctx.font = `900 2.6px "Zen Kaku Gothic New", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('刀', 0, hl - 4.2);
  }
}
