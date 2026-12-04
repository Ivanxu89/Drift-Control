import { parkingLayout } from './city';
import { TrackData, TrackPoint } from './types';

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

/** Terrain outside the town: forest, farmland or coast, with lakes, sea, beach and piers */
function drawOutsideTerrain(a: GroundArgs) {
  const { ctx, track, scale, toX, toY, time } = a;
  const grid = track.cityGrid;
  const o = grid.outside;
  const r = o.region;
  if (!visible(a, r.minX, r.minY, r.maxX, r.maxY, 0)) return;
  const cb = grid.cityBounds;
  const base = o.terrain === 'farmland' ? '#222B1B' : o.terrain === 'coast' ? '#26291F' : '#1A241C';
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.rect(toX(r.minX), toY(r.minY), (r.maxX - r.minX) * scale, (r.maxY - r.minY) * scale);
  const townInside = cb.minX > r.minX && cb.maxX < r.maxX && cb.minY > r.minY && cb.maxY < r.maxY;
  if (townInside) ctx.rect(toX(cb.minX), toY(cb.minY), (cb.maxX - cb.minX) * scale, (cb.maxY - cb.minY) * scale);
  ctx.fill('evenodd');
  if (grid.zone === 'ciudad') {
    // edge where the city ends: retaining wall
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(toX(r.minX) - 6 * scale, toY(r.minY), 12 * scale, (r.maxY - r.minY) * scale);
  }

  // Farmland patchwork
  for (const f of o.fields) {
    if (!visible(a, f.x - f.w, f.y - f.d, f.x + f.w, f.y + f.d)) continue;
    ctx.save();
    ctx.translate(toX(f.x), toY(f.y));
    ctx.rotate(f.angle);
    ctx.fillStyle = f.color;
    ctx.fillRect((-f.w / 2) * scale, (-f.d / 2) * scale, f.w * scale, f.d * scale);
    ctx.strokeStyle = f.stripe;
    ctx.lineWidth = 7 * scale;
    ctx.beginPath();
    for (let y = -f.d / 2 + 16; y < f.d / 2 - 8; y += 26) {
      ctx.moveTo((-f.w / 2 + 10) * scale, y * scale);
      ctx.lineTo((f.w / 2 - 10) * scale, y * scale);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3 * scale;
    ctx.strokeRect((-f.w / 2) * scale, (-f.d / 2) * scale, f.w * scale, f.d * scale);
    ctx.restore();
  }

  // Mountain contour rings
  ctx.lineWidth = 1.6 * scale;
  for (const pk of o.peaks) {
    if (!visible(a, pk.x - pk.rx, pk.y - pk.ry, pk.x + pk.rx, pk.y + pk.ry)) continue;
    for (let k = 1; k <= 6; k++) {
      const f = k / 6;
      ctx.strokeStyle = `rgba(163, 230, 53, ${0.05 + (1 - f) * 0.08})`;
      ctx.fillStyle = 'rgba(80, 100, 70, 0.06)';
      ctx.beginPath();
      ctx.ellipse(toX(pk.x), toY(pk.y), pk.rx * f * scale, pk.ry * f * scale, 0.2 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Lakes
  for (const l of o.lakes) {
    if (!visible(a, l.x - l.rx - 60, l.y - l.rx - 60, l.x + l.rx + 60, l.y + l.rx + 60)) continue;
    const cx = toX(l.x);
    const cy = toY(l.y);
    ctx.fillStyle = '#3B3A2C';
    ctx.beginPath();
    ctx.ellipse(cx, cy, (l.rx + 26) * scale, (l.ry + 26) * scale, l.rot, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, l.rx * scale);
    g.addColorStop(0, '#0C3448');
    g.addColorStop(1, '#0F2633');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, l.rx * scale, l.ry * scale, l.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 210, 240, 0.18)';
    ctx.lineWidth = 2 * scale;
    for (let k = 0; k < 3; k++) {
      const f = 0.35 + ((time * 0.08 + k / 3) % 1) * 0.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, l.rx * f * scale, l.ry * f * scale, l.rot, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Sea, beach and foam (coast)
  if (o.sea && o.beach) {
    const poly = (pts: Array<{ x: number; y: number }>) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(toX(p.x), toY(p.y)) : ctx.lineTo(toX(p.x), toY(p.y))));
      ctx.closePath();
    };
    ctx.fillStyle = '#6A5D41';
    poly(o.beach);
    ctx.fill();
    const sg = ctx.createLinearGradient(0, toY(r.maxY - 2800), 0, toY(r.maxY));
    sg.addColorStop(0, '#0E3346');
    sg.addColorStop(1, '#061823');
    ctx.fillStyle = sg;
    poly(o.sea);
    ctx.fill();
    // moving foam lines along the shore
    const shore = o.sea.slice(0, o.sea.length - 2);
    for (let k = 0; k < 3; k++) {
      const off = 10 + ((time * 14 + k * 22) % 66);
      ctx.strokeStyle = `rgba(226, 244, 255, ${0.35 - k * 0.1})`;
      ctx.lineWidth = (3 - k * 0.6) * scale;
      ctx.beginPath();
      let pen = false;
      for (const p of shore) {
        const sx = toX(p.x);
        const sy = toY(p.y + off + Math.sin(p.x / 90 + time * 1.6) * 6);
        if (sx < -200 || sx > a.width + 200) {
          pen = false;
          continue;
        }
        if (!pen) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
        pen = true;
      }
      ctx.stroke();
    }
  }
  // Piers
  for (const pr of o.piers) {
    if (!visible(a, pr.x - pr.w, pr.y - pr.d, pr.x + pr.w, pr.y + pr.d)) continue;
    const x0 = toX(pr.x - pr.w / 2);
    const y0 = toY(pr.y - pr.d / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x0 + 6 * scale, y0 + 6 * scale, pr.w * scale, pr.d * scale);
    ctx.fillStyle = '#5B4632';
    ctx.fillRect(x0, y0, pr.w * scale, pr.d * scale);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    for (let y = 0; y < pr.d; y += 14) {
      ctx.moveTo(x0, y0 + y * scale);
      ctx.lineTo(x0 + pr.w * scale, y0 + y * scale);
    }
    ctx.stroke();
  }
}

/** Trace an outside road, skipping the parts far off screen */
function traceRoad(a: GroundArgs, pts: TrackPoint[], off = 0, lateral = 0) {
  const { ctx, toX, toY } = a;
  const M = 420;
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const sx = toX(p.x + Math.cos(p.heading) * lateral);
    const sy = toY(p.y + Math.sin(p.heading) * lateral) + off;
    if (sx < -M || sx > a.width + M || sy < -M || sy > a.height + M) {
      pen = false;
      continue;
    }
    if (!pen) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
    pen = true;
  }
}

function drawOutsideRoads(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  const o = track.cityGrid.outside;
  const asphalt = a.asphalt ?? track.theme.road;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const vis = o.roads.filter((rd) => visible(a, rd.bbox.minX, rd.bbox.minY, rd.bbox.maxX, rd.bbox.maxY));

  // Pass 1: shoulders for every road (so crossings merge cleanly)
  for (const rd of vis) {
    const rw = rd.width * scale;
    traceRoad(a, rd.points, 3 * scale);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = rw + 34 * scale;
    ctx.stroke();
    traceRoad(a, rd.points);
    ctx.strokeStyle = rd.kind === 'country' ? '#4A4536' : rd.kind === 'coastal' ? '#575249' : '#4B4F47';
    ctx.lineWidth = rw + 26 * scale;
    ctx.stroke();
    if (rd.kind !== 'country') {
      // guardrail
      ctx.setLineDash([3 * scale, 9 * scale]);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = rw + 22 * scale;
      ctx.stroke();
      ctx.setLineDash([]);
      traceRoad(a, rd.points);
      ctx.strokeStyle = '#2B2F2A';
      ctx.lineWidth = rw + 14 * scale;
      ctx.stroke();
    }
  }
  // Pass 2: asphalt and edge lines
  for (const rd of vis) {
    const rw = rd.width * scale;
    traceRoad(a, rd.points);
    ctx.strokeStyle = asphalt;
    ctx.lineWidth = rw;
    ctx.stroke();
    traceRoad(a, rd.points);
    ctx.strokeStyle = 'rgba(241,245,249,0.72)';
    ctx.lineWidth = rw - 10 * scale;
    ctx.stroke();
    traceRoad(a, rd.points);
    ctx.strokeStyle = asphalt;
    ctx.lineWidth = rw - 14 * scale;
    ctx.stroke();
  }
  // Pass 3: centre markings
  for (const rd of vis) {
    if (rd.kind === 'mountain') {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 2 * scale;
      for (const off of [-3, 3]) {
        traceRoad(a, rd.points, 0, off);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = rd.kind === 'coastal' ? 'rgba(241,245,249,0.8)' : 'rgba(250, 230, 160, 0.75)';
      ctx.lineWidth = 2.4 * scale;
      ctx.setLineDash([22 * scale, 18 * scale]);
      traceRoad(a, rd.points);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // red/white kerbs + chevron signs on hairpins
  for (const rd of vis) {
    for (const h of rd.hairpins) {
      const p = rd.points[h];
      if (!visible(a, p.x - 200, p.y - 200, p.x + 200, p.y + 200)) continue;
      let turn = rd.points[Math.min(rd.points.length - 1, h + 10)].heading - rd.points[Math.max(0, h - 10)].heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const outer = turn > 0 ? -1 : 1;
      ctx.lineCap = 'butt';
      for (let i = h - 22; i < h + 22; i += 2) {
        const q = rd.points[Math.max(0, Math.min(rd.points.length - 1, i))];
        const ox = Math.cos(q.heading) * (rd.width / 2 - 3) * outer;
        const oy = Math.sin(q.heading) * (rd.width / 2 - 3) * outer;
        ctx.strokeStyle = (i >> 1) % 2 === 0 ? '#DC2626' : '#F1F5F9';
        ctx.lineWidth = 6 * scale;
        ctx.beginPath();
        ctx.moveTo(toX(q.x + ox - Math.sin(q.heading) * 5), toY(q.y + oy + Math.cos(q.heading) * 5));
        ctx.lineTo(toX(q.x + ox + Math.sin(q.heading) * 5), toY(q.y + oy - Math.cos(q.heading) * 5));
        ctx.stroke();
      }
      const bx = p.x + Math.cos(p.heading) * (rd.width / 2 + 26) * outer;
      const by = p.y + Math.sin(p.heading) * (rd.width / 2 + 26) * outer;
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

  // Village squares on top of the road ends
  for (const v of o.villages) {
    if (!visible(a, v.x - v.r, v.y - v.r, v.x + v.r, v.y + v.r)) continue;
    const cx = toX(v.x);
    const cy = toY(v.y);
    ctx.fillStyle = '#2E2A33';
    ctx.beginPath();
    ctx.arc(cx, cy, (v.r + 14) * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = a.asphalt ?? track.theme.road;
    ctx.beginPath();
    ctx.arc(cx, cy, v.r * scale, 0, Math.PI * 2);
    ctx.fill();
    // paving rings
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2 * scale;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (v.r * k) / 4 * scale + 40 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    // fountain
    ctx.fillStyle = '#9CA3AF';
    ctx.beginPath();
    ctx.arc(cx, cy, 32 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1D5A78';
    ctx.beginPath();
    ctx.arc(cx, cy, 25 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.7)';
    ctx.beginPath();
    ctx.arc(cx, cy, (6 + Math.sin(a.time * 4) * 1.5) * scale, 0, Math.PI * 2);
    ctx.fill();
    // name painted on the square
    ctx.fillStyle = 'rgba(253, 230, 138, 0.55)';
    ctx.font = `700 ${Math.max(9, 22 * scale)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(v.name.toUpperCase(), cx, cy + (v.r * 0.62) * scale);
  }
}

type FloraItem = { kind: 'pine' | 'rock' | 'palm'; x: number; y: number; r: number; v: number };
const floraCache = new WeakMap<object, Map<string, FloraItem[]>>();
const FLORA_CELL = 600;

function floraBuckets(o: TrackData['cityGrid']['outside']) {
  let m = floraCache.get(o);
  if (m) return m;
  m = new Map();
  const add = (it: FloraItem) => {
    const k = `${Math.floor(it.x / FLORA_CELL)},${Math.floor(it.y / FLORA_CELL)}`;
    let l = m!.get(k);
    if (!l) m!.set(k, (l = []));
    l.push(it);
  };
  o.rocks.forEach((r) => add({ kind: 'rock', x: r.x, y: r.y, r: r.r, v: 0 }));
  o.pines.forEach((p) => add({ kind: 'pine', x: p.x, y: p.y, r: p.r, v: p.shade }));
  o.palms.forEach((p) => add({ kind: 'palm', x: p.x, y: p.y, r: p.r, v: p.rot }));
  floraCache.set(o, m);
  return m;
}

function drawOutsideFlora(a: GroundArgs) {
  const { ctx, track, scale, toX, toY } = a;
  const o = track.cityGrid.outside;
  const buckets = floraBuckets(o);
  // world rect on screen
  const inv = (sx: number, sy: number) => {
    // invert toX/toY using two samples
    const wx0 = 0;
    const wy0 = 0;
    const x0 = toX(wx0);
    const y0 = toY(wy0);
    return [(sx - x0) / scale, (sy - y0) / scale];
  };
  const [minX, minY] = inv(-80, -80);
  const [maxX, maxY] = inv(a.width + 80, a.height + 80);
  const round = o.terrain === 'farmland';
  for (let cx = Math.floor(minX / FLORA_CELL); cx <= Math.floor(maxX / FLORA_CELL); cx++) {
    for (let cy = Math.floor(minY / FLORA_CELL); cy <= Math.floor(maxY / FLORA_CELL); cy++) {
      const list = buckets.get(`${cx},${cy}`);
      if (!list) continue;
      for (const it of list) {
        const sx = toX(it.x);
        const sy = toY(it.y);
        if (sx < -60 || sx > a.width + 60 || sy < -60 || sy > a.height + 60) continue;
        const r = it.r * scale;
        if (it.kind === 'rock') {
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath();
          ctx.ellipse(sx + 4 * scale, sy + 4 * scale, r, r * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5B5E58';
          ctx.beginPath();
          ctx.ellipse(sx, sy, r, r * 0.75, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.ellipse(sx - r * 0.3, sy - r * 0.25, r * 0.45, r * 0.3, 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (it.kind === 'palm') {
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath();
          ctx.ellipse(sx + r * 0.6, sy + r * 0.6, r, r * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.translate(sx, sy - 4 * scale);
          ctx.rotate(it.v);
          for (let k = 0; k < 7; k++) {
            ctx.rotate((Math.PI * 2) / 7);
            ctx.fillStyle = k % 2 === 0 ? '#2F6B3A' : '#3D8048';
            ctx.beginPath();
            ctx.ellipse(r * 0.55, 0, r * 0.62, r * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#6B4F2A';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath();
          ctx.ellipse(sx + r * 0.5, sy + r * 0.5, r, r * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          if (round) {
            ctx.fillStyle = it.v < 0.5 ? '#2C5A2E' : '#3A6B32';
            ctx.beginPath();
            ctx.arc(sx, sy - 3 * scale, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = it.v < 0.5 ? '#3C7440' : '#4E8540';
            ctx.beginPath();
            ctx.arc(sx - r * 0.25, sy - 3 * scale - r * 0.25, r * 0.55, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const dark = it.v < 0.5 ? '#163A22' : '#1B4429';
            const light = it.v < 0.5 ? '#25603A' : '#2F7044';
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
      }
    }
  }

  // Lighthouse with a sweeping beam
  if (o.lighthouse && visible(a, o.lighthouse.x - 900, o.lighthouse.y - 900, o.lighthouse.x + 900, o.lighthouse.y + 900, 0)) {
    const lx = toX(o.lighthouse.x);
    const ly = toY(o.lighthouse.y);
    const ang = a.time * 0.9;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createRadialGradient(lx, ly, 4, lx, ly, 820 * scale);
    beam.addColorStop(0, 'rgba(255, 244, 200, 0.45)');
    beam.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = beam;
    for (const off of [0, Math.PI]) {
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, 820 * scale, ang + off - 0.16, ang + off + 0.16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(lx + 10 * scale, ly + 10 * scale, 30 * scale, 22 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.arc(lx, ly, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 6 * scale;
    ctx.beginPath();
    ctx.arc(lx, ly, 17 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(lx, ly, 8 * scale, 0, Math.PI * 2);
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

/** Free-roam ground layer: terrain, outside roads, streets, roundabouts, open lots and scenery */
export function drawFreeRoamGround(a: GroundArgs) {
  drawOutsideTerrain(a);
  drawOutsideRoads(a);
  drawStreets(a);
  drawRoundabouts(a);
  drawZones(a);
  drawOutsideFlora(a);
}
