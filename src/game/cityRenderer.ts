import { parkingLayout } from './city';
import { TrackData } from './types';

type Proj = (w: number) => number;

interface GroundArgs {
  ctx: CanvasRenderingContext2D;
  track: TrackData;
  scale: number;
  toX: Proj;
  toY: Proj;
  width: number;
  height: number;
  asphalt: CanvasPattern | null;
  time: number;
}

const visible = (a: GroundArgs, x0: number, y0: number, x1: number, y1: number, m = 120) =>
  !(a.toX(x1) < -m || a.toX(x0) > a.width + m || a.toY(y1) < -m || a.toY(y0) > a.height + m);

/** Mountain terrain: dark forest ground with topographic contour rings */
function drawMountainTerrain(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  const m = track.cityGrid.mountain;
  const r = m.region;
  if (!visible(a, r.minX, r.minY, r.maxX, r.maxY, 0)) return;
  const x0 = toX(r.minX);
  const y0 = toY(r.minY);
  const w = (r.maxX - r.minX) * scale;
  const h = (r.maxY - r.minY) * scale;
  const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
  g.addColorStop(0, '#1A241C');
  g.addColorStop(0.5, '#1F2B20');
  g.addColorStop(1, '#151D17');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);
  // edge where the city ends: retaining wall
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x0 - 6 * scale, y0, 12 * scale, h);

  ctx.lineWidth = 1.6 * scale;
  for (const pk of m.peaks) {
    if (!visible(a, pk.x - pk.rx, pk.y - pk.ry, pk.x + pk.rx, pk.y + pk.ry)) continue;
    for (let k = 1; k <= 6; k++) {
      const f = k / 6;
      ctx.strokeStyle = `rgba(163, 230, 53, ${0.05 + (1 - f) * 0.08})`;
      ctx.fillStyle = `rgba(80, 100, 70, ${0.06})`;
      ctx.beginPath();
      ctx.ellipse(toX(pk.x), toY(pk.y), pk.rx * f * scale, pk.ry * f * scale, 0.2 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function traceMountain(a: GroundArgs, off = 0) {
  const { ctx, track, toX, toY } = a;
  const pts = track.cityGrid.mountain.points;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const sx = toX(pts[i].x);
    const sy = toY(pts[i].y) + off;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
}

function drawMountainRoad(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  const m = track.cityGrid.mountain;
  const r = m.region;
  if (!visible(a, r.minX - 200, r.minY, r.maxX, r.maxY, 0)) return;
  const rw = m.width * scale;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // gravel shoulder + guardrail
  traceMountain(a, 3 * scale);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = rw + 34 * scale;
  ctx.stroke();
  traceMountain(a);
  ctx.strokeStyle = '#4B4F47';
  ctx.lineWidth = rw + 26 * scale;
  ctx.stroke();
  ctx.setLineDash([3 * scale, 9 * scale]);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = rw + 22 * scale;
  ctx.stroke();
  ctx.setLineDash([]);
  traceMountain(a);
  ctx.strokeStyle = '#2B2F2A';
  ctx.lineWidth = rw + 14 * scale;
  ctx.stroke();

  // asphalt
  traceMountain(a);
  ctx.strokeStyle = a.asphalt ?? track.theme.road;
  ctx.lineWidth = rw;
  ctx.stroke();

  // white edge lines
  traceMountain(a);
  ctx.strokeStyle = 'rgba(241,245,249,0.75)';
  ctx.lineWidth = rw - 10 * scale;
  ctx.stroke();
  traceMountain(a);
  ctx.strokeStyle = a.asphalt ?? track.theme.road;
  ctx.lineWidth = rw - 14 * scale;
  ctx.stroke();

  // double yellow centre line
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 2 * scale;
  for (const o of [-3, 3]) {
    const pts = m.points;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const sx = toX(p.x + Math.cos(p.heading) * o);
      const sy = toY(p.y + Math.sin(p.heading) * o);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  // red/white kerbs + chevron signs on hairpins
  for (const h of m.hairpins) {
    const p = m.points[h];
    if (!visible(a, p.x - 200, p.y - 200, p.x + 200, p.y + 200)) continue;
    let turn = m.points[Math.min(m.points.length - 1, h + 10)].heading - m.points[Math.max(0, h - 10)].heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const outer = turn > 0 ? -1 : 1; // outside of the bend
    ctx.lineCap = 'butt';
    for (let i = h - 22; i < h + 22; i += 2) {
      const q = m.points[Math.max(0, Math.min(m.points.length - 1, i))];
      const ox = Math.cos(q.heading) * (m.width / 2 - 3) * outer;
      const oy = Math.sin(q.heading) * (m.width / 2 - 3) * outer;
      ctx.strokeStyle = (i >> 1) % 2 === 0 ? '#DC2626' : '#F1F5F9';
      ctx.lineWidth = 6 * scale;
      ctx.beginPath();
      ctx.moveTo(toX(q.x + ox - Math.sin(q.heading) * 5), toY(q.y + oy + Math.cos(q.heading) * 5));
      ctx.lineTo(toX(q.x + ox + Math.sin(q.heading) * 5), toY(q.y + oy - Math.cos(q.heading) * 5));
      ctx.stroke();
    }
    // chevron board
    const bx = p.x + Math.cos(p.heading) * (m.width / 2 + 26) * outer;
    const by = p.y + Math.sin(p.heading) * (m.width / 2 + 26) * outer;
    ctx.save();
    ctx.translate(toX(bx), toY(by));
    ctx.rotate(p.heading + Math.PI / 2);
    ctx.fillStyle = '#111827';
    ctx.fillRect(-22 * scale, -7 * scale, 44 * scale, 14 * scale);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.4 * scale;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      const dir = turn > 0 ? 1 : -1;
      ctx.moveTo((k * 8 - 3 * dir) * scale, -5 * scale);
      ctx.lineTo((k * 8 + 3 * dir) * scale, 0);
      ctx.lineTo((k * 8 - 3 * dir) * scale, 5 * scale);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineCap = 'round';
  }
}

function drawMountainFlora(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  const m = track.cityGrid.mountain;
  for (const rk of m.rocks) {
    const sx = toX(rk.x);
    const sy = toY(rk.y);
    if (sx < -60 || sx > a.width + 60 || sy < -60 || sy > a.height + 60) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(sx + 4 * scale, sy + 4 * scale, rk.r * scale, rk.r * 0.7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5B5E58';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rk.r * scale, rk.r * 0.75 * scale, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.ellipse(sx - rk.r * 0.3 * scale, sy - rk.r * 0.25 * scale, rk.r * 0.45 * scale, rk.r * 0.3 * scale, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const pn of m.pines) {
    const sx = toX(pn.x);
    const sy = toY(pn.y);
    if (sx < -60 || sx > a.width + 60 || sy < -60 || sy > a.height + 60) continue;
    const r = pn.r * scale;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.5, sy + r * 0.5, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    const dark = pn.shade < 0.5 ? '#163A22' : '#1B4429';
    const light = pn.shade < 0.5 ? '#25603A' : '#2F7044';
    // star-shaped pine crown seen from above
    ctx.fillStyle = dark;
    ctx.beginPath();
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2;
      const rr = k % 2 === 0 ? r : r * 0.62;
      const px = sx + Math.cos(ang) * rr;
      const py = sy - 3 * scale + Math.sin(ang) * rr;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(sx - r * 0.15, sy - 3 * scale - r * 0.15, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStreets(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  const grid = track.cityGrid;
  const coords = grid.streetCoords;
  const widths = grid.streetWidths;
  const n = coords.length;
  const minC = coords[0] - widths[0] / 2;
  const maxC = coords[n - 1] + widths[n - 1] / 2;
  const xStart = toX(minC);
  const xEnd = toX(maxC);
  const yStart = toY(minC);
  const yEnd = toY(maxC);
  ctx.lineCap = 'butt';

  const pass = (style: string | CanvasPattern, extra: number, dy = 0) => {
    ctx.strokeStyle = style;
    for (let i = 0; i < n; i++) {
      const w = widths[i] * scale + extra * scale;
      const c = coords[i];
      ctx.lineWidth = w;
      ctx.beginPath();
      const sy = toY(c);
      if (sy > -w && sy < a.height + w) {
        ctx.moveTo(xStart, sy + dy * scale);
        ctx.lineTo(xEnd, sy + dy * scale);
      }
      const sx = toX(c);
      if (sx > -w && sx < a.width + w) {
        ctx.moveTo(sx, yStart);
        ctx.lineTo(sx, yEnd);
      }
      ctx.stroke();
    }
  };
  pass('#0D1117', 12, 2);
  pass(track.theme.edgeLine, 2);
  pass(a.asphalt ?? track.theme.road, -4);

  // Lane markings per street type, between intersections
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n; j++) {
      const kind = grid.streetKinds[j];
      const c = coords[j];
      const segA = coords[i] + widths[i] * 0.56;
      const segB = coords[i + 1] - widths[i + 1] * 0.56;
      // horizontal street j between columns i and i+1, and vertical street j between rows i and i+1
      for (const horiz of [true, false]) {
        const x0 = horiz ? segA : c;
        const x1 = horiz ? segB : c;
        const y0 = horiz ? c : segA;
        const y1 = horiz ? c : segB;
        if (!visible(a, Math.min(x0, x1) - 20, Math.min(y0, y1) - 20, Math.max(x0, x1) + 20, Math.max(y0, y1) + 20)) continue;
        if (kind === 'boulevard') {
          // planted median with kerbs
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#C9B26A';
          ctx.lineWidth = 16 * scale;
          ctx.beginPath();
          ctx.moveTo(toX(x0), toY(y0));
          ctx.lineTo(toX(x1), toY(y1));
          ctx.stroke();
          ctx.strokeStyle = '#2F5E34';
          ctx.lineWidth = 12 * scale;
          ctx.stroke();
          ctx.lineCap = 'butt';
          // lane dashes either side of the median
          ctx.setLineDash([14 * scale, 16 * scale]);
          ctx.strokeStyle = track.theme.line;
          ctx.lineWidth = 2 * scale;
          for (const o of [-46, 46]) {
            ctx.beginPath();
            ctx.moveTo(toX(x0 + (horiz ? 0 : o)), toY(y0 + (horiz ? o : 0)));
            ctx.lineTo(toX(x1 + (horiz ? 0 : o)), toY(y1 + (horiz ? o : 0)));
            ctx.stroke();
          }
          ctx.setLineDash([]);
        } else {
          ctx.setLineDash(kind === 'avenue' ? [16 * scale, 18 * scale] : [8 * scale, 12 * scale]);
          ctx.strokeStyle = track.theme.line;
          ctx.lineWidth = (kind === 'avenue' ? 2.2 : 1.6) * scale;
          ctx.beginPath();
          ctx.moveTo(toX(x0), toY(y0));
          ctx.lineTo(toX(x1), toY(y1));
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
  }
}

function drawRoundabouts(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  for (const rb of track.cityGrid.roundabouts) {
    if (!visible(a, rb.x - rb.ringR, rb.y - rb.ringR, rb.x + rb.ringR, rb.y + rb.ringR)) continue;
    const cx = toX(rb.x);
    const cy = toY(rb.y);
    const R = rb.ringR * scale;
    const r = rb.r * scale;
    ctx.fillStyle = '#0D1117';
    ctx.beginPath();
    ctx.arc(cx, cy + 2 * scale, R + 6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = track.theme.edgeLine;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 1 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = a.asphalt ?? track.theme.road;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 2 * scale, 0, Math.PI * 2);
    ctx.fill();
    // dashed lane ring
    ctx.setLineDash([12 * scale, 14 * scale]);
    ctx.strokeStyle = track.theme.line;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, (rb.r + rb.ringR) * 0.5 * scale + 4 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // circulation arrows (counter-clockwise on screen)
    ctx.fillStyle = 'rgba(241,245,249,0.55)';
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const ar = (rb.r + rb.ringR) * 0.5 * scale - 14 * scale;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * ar, cy + Math.sin(ang) * ar);
      ctx.rotate(ang - Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -7 * scale);
      ctx.lineTo(6 * scale, 4 * scale);
      ctx.lineTo(-6 * scale, 4 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // island
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(cx + 3 * scale, cy + 4 * scale, r + 4 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5 * scale;
    ctx.setLineDash([9 * scale, 9 * scale]);
    ctx.strokeStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineDashOffset = 9 * scale;
    ctx.strokeStyle = '#F1F5F9';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.fillStyle = '#2E5A33';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2 * scale, 0, Math.PI * 2);
    ctx.fill();
    if (rb.style === 'fountain') {
      ctx.fillStyle = '#9CA3AF';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      const wg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.55);
      wg.addColorStop(0, '#BAE6FD');
      wg.addColorStop(1, '#0369A1');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(a.time * 3)})`;
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.2 + 0.25 * ((a.time * 0.6) % 1)), 0, Math.PI * 2);
      ctx.stroke();
    } else if (rb.style === 'neon') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = track.theme.neonPrimary;
      ctx.shadowColor = track.theme.neonPrimary;
      ctx.shadowBlur = 14 * scale;
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = track.theme.neonSecondary;
      ctx.shadowColor = track.theme.neonSecondary;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      const flowers = ['#F472B6', '#FDE047', '#F8FAFC', '#FB7185'];
      for (let k = 0; k < 14; k++) {
        const ang = k * 2.4;
        const fr = r * (0.2 + ((k * 37) % 10) / 16);
        ctx.fillStyle = flowers[k % 4];
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * fr, cy + Math.sin(ang) * fr, 2.6 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawZones(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  for (const z of track.cityGrid.zones) {
    if (!visible(a, z.x - z.w / 2, z.y - z.d / 2, z.x + z.w / 2, z.y + z.d / 2)) continue;
    const x0 = toX(z.x - z.w / 2);
    const y0 = toY(z.y - z.d / 2);
    const w = z.w * scale;
    const h = z.d * scale;
    const cx = toX(z.x);
    const cy = toY(z.y);
    if (z.kind === 'park') {
      ctx.fillStyle = '#C9B26A';
      ctx.fillRect(x0 - 3 * scale, y0 - 3 * scale, w + 6 * scale, h + 6 * scale);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.7);
      g.addColorStop(0, '#2F6B35');
      g.addColorStop(1, '#22502A');
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, w, h);
      // grass speckles
      ctx.fillStyle = 'rgba(163, 230, 53, 0.07)';
      for (let k = 0; k < 40; k++) {
        const fx = ((k * 73 + z.seed * 997) % 100) / 100;
        const fy = ((k * 41 + z.seed * 613) % 100) / 100;
        ctx.fillRect(x0 + fx * w, y0 + fy * h, 6 * scale, 3 * scale);
      }
      // footpaths
      ctx.fillStyle = '#B9A77A';
      ctx.fillRect(cx - 14 * scale, y0, 28 * scale, h);
      ctx.fillRect(x0, cy - 14 * scale, w, 28 * scale);
      // pond
      ctx.fillStyle = '#9CA3AF';
      ctx.beginPath();
      ctx.arc(cx, cy, 42 * scale, 0, Math.PI * 2);
      ctx.fill();
      const pg = ctx.createRadialGradient(cx - 8 * scale, cy - 8 * scale, 0, cx, cy, 38 * scale);
      pg.addColorStop(0, '#38BDF8');
      pg.addColorStop(1, '#075985');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(cx, cy, 37 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.2 + 0.15 * Math.sin(a.time * 2 + z.seed * 10)})`;
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, (14 + 18 * ((a.time * 0.4 + z.seed) % 1)) * scale, 0, Math.PI * 2);
      ctx.stroke();
    } else if (z.kind === 'parking') {
      ctx.fillStyle = '#0D1117';
      ctx.fillRect(x0 - 3 * scale, y0 - 3 * scale, w + 6 * scale, h + 6 * scale);
      ctx.fillStyle = a.asphalt ?? '#1E242C';
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(10, 14, 22, 0.35)';
      ctx.fillRect(x0, y0, w, h);
      const lay = parkingLayout(z);
      ctx.strokeStyle = 'rgba(241,245,249,0.6)';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      for (const row of lay.rows) {
        const top = row.y - lay.stallD / 2;
        const bot = row.y + lay.stallD / 2;
        for (let k = 0; k <= lay.cols.length; k++) {
          const lx = lay.cols[0] - lay.stallW / 2 + k * lay.stallW;
          ctx.moveTo(toX(lx), toY(top));
          ctx.lineTo(toX(lx), toY(bot));
        }
        const inner = row.facing === 0 ? bot : top;
        ctx.moveTo(toX(lay.cols[0] - lay.stallW / 2), toY(inner));
        ctx.lineTo(toX(lay.cols[lay.cols.length - 1] + lay.stallW / 2), toY(inner));
      }
      ctx.stroke();
      // big P
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(cx - 16 * scale, cy - 16 * scale, 32 * scale, 32 * scale);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 ${24 * scale}px 'Chakra Petch', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', cx, cy + 1 * scale);
      // driving arrows in the aisle
      ctx.fillStyle = 'rgba(241,245,249,0.35)';
      for (const dx of [-0.3, 0.3]) {
        const ax = cx + w * dx;
        ctx.beginPath();
        ctx.moveTo(ax + (dx > 0 ? 10 : -10) * scale, cy);
        ctx.lineTo(ax, cy - 7 * scale);
        ctx.lineTo(ax, cy + 7 * scale);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // plaza: light paving with a circular mosaic and a neon kiosk
      ctx.fillStyle = '#8B8578';
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1 * scale;
      ctx.beginPath();
      for (let gx = 0; gx <= z.w; gx += 26) {
        ctx.moveTo(x0 + gx * scale, y0);
        ctx.lineTo(x0 + gx * scale, y0 + h);
      }
      for (let gy = 0; gy <= z.d; gy += 26) {
        ctx.moveTo(x0, y0 + gy * scale);
        ctx.lineTo(x0 + w, y0 + gy * scale);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 6 * scale;
      for (const rr of [60, 92]) {
        ctx.beginPath();
        ctx.arc(cx, cy, rr * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(cx, cy, 22 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = track.theme.neonSecondary;
      ctx.shadowColor = track.theme.neonSecondary;
      ctx.shadowBlur = 12 * scale;
      ctx.lineWidth = 2.5 * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, 17 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Free-roam ground layer: terrain, streets, roundabouts, open lots and the mountain pass */
export function drawFreeRoamGround(a: GroundArgs) {
  drawMountainTerrain(a);
  drawStreets(a);
  drawRoundabouts(a);
  drawZones(a);
  drawMountainRoad(a);
  drawMountainFlora(a);
}
