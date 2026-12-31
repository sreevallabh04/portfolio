// Pencils for the illustrations: helpers that give plain bits. Only used while making them, never in the page.

export const r1 = (n) => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? 0 : v; };
const DEG = Math.PI / 180;
export const at = (cx, cy, r, deg) => [cx + r * Math.cos(deg * DEG), cy + r * Math.sin(deg * DEG)];
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));

/* Paths. Written with any command, kept as absolute M L C Q A Z with one decimal. */
const NEED = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
export function parse(d) {
  const out = []; let x = 0, y = 0, sx = 0, sy = 0, px = null, last = '';
  for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const C = c.toUpperCase(), rel = c !== C; let n;
    if (C === 'A') { n = []; const re = /\s*,?\s*([+-]?(?:\d+\.?\d*|\.\d+))/y; let i = 0, k = 0; while (i < rest.length) { if (k % 7 === 3 || k % 7 === 4) { const m = /\s*,?\s*([01])/y; m.lastIndex = i; const g = m.exec(rest); if (!g) break; n.push(+g[1]); i = m.lastIndex; } else { re.lastIndex = i; const g = re.exec(rest); if (!g) break; n.push(+g[1]); i = re.lastIndex; } k++; } }
    else n = (rest.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/g) ?? []).map(Number);
    const need = NEED[C]; if (need === undefined) throw Error(`path command ${c} in ${d}`);
    if (!need) { out.push(['Z']); x = sx; y = sy; last = 'Z'; continue; }
    if (!n.length || n.length % need) throw Error(`numbers after ${c} in ${d}`);
    for (let i = 0; i < n.length; i += need) {
      const a = n.slice(i, i + need), ox = rel ? x : 0, oy = rel ? y : 0; let k = C === 'M' && i ? 'L' : C;
      if (k === 'H') out.push(['L', x = a[0] + ox, y]); else if (k === 'V') out.push(['L', x, y = a[0] + oy]);
      else if (k === 'A') { out.push(['A', a[0], a[1], a[2], a[3], a[4], x = a[5] + ox, y = a[6] + oy]); }
      else {
        let p = a.map((v, j) => v + (j % 2 ? oy : ox));
        if (k === 'S') { p = [...(last === 'C' ? [2 * x - px[0], 2 * y - px[1]] : [x, y]), ...p]; k = 'C'; }
        if (k === 'T') { p = [...(last === 'Q' ? [2 * x - px[0], 2 * y - px[1]] : [x, y]), ...p]; k = 'Q'; }
        out.push([k, ...p]); if (k === 'C') px = [p[2], p[3]]; if (k === 'Q') px = [p[0], p[1]];
        [x, y] = p.slice(-2); if (k === 'M') { sx = x; sy = y; }
      }
      last = k;
    }
  }
  return out;
}
export const str = (cmds) => cmds.map(([c, ...n]) => c + n.map(r1).join(' ')).join('');
export const norm = (d) => str(parse(d));
/** Moves every point of a path. `flip` when it mirrors, `s` when it also scales. */
export const mapPath = (d, f, { flip = false, s = 1, turn = 0 } = {}) => str(parse(d).map(([c, ...n]) => {
  if (c === 'Z') return ['Z'];
  if (c === 'A') return ['A', n[0] * s, n[1] * s, flip ? -n[2] : n[2] + turn, n[3], flip ? 1 - n[4] : n[4], ...f(n[5], n[6])];
  const o = []; for (let i = 0; i < n.length; i += 2) o.push(...f(n[i], n[i + 1])); return [c, ...o];
}));
export const mirror = (d, cx) => mapPath(d, (x, y) => [2 * cx - x, y], { flip: true });
export const move = (d, dx, dy, s = 1, turn = 0) => { const c = Math.cos(turn * DEG) * s, q = Math.sin(turn * DEG) * s; return mapPath(d, (x, y) => [dx + x * c - y * q, dy + x * q + y * c], { s, turn }); };
/** A soft curve through points. `t` is how round (0 straight, 1 usual). A point [x, y, 1] is a corner. */
export function curve(pts, closed = false, t = 1) {
  const n = pts.length, P = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), k = t / 6, out = [['M', pts[0][0], pts[0][1]]];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), e = P(i + 2);
    out.push(['C', ...(b[2] ? b.slice(0, 2) : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k]), ...(c[2] ? c.slice(0, 2) : [c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k]), c[0], c[1]]);
  }
  if (closed) out.push(['Z']); return str(out);
}
export const arc = (cx, cy, r, a, b, ry = r) => { const p = at(0, 0, 1, a), q = at(0, 0, 1, b); return str([['M', cx + p[0] * r, cy + p[1] * ry], ['A', r, ry, 0, Math.abs(b - a) > 180 ? 1 : 0, b > a ? 1 : 0, cx + q[0] * r, cy + q[1] * ry]]); };
/** Many short lines as one path: [[x1,y1,x2,y2],…] */
export const dashes = (list) => list.map(([a, b, c, d]) => `M${r1(a)} ${r1(b)}L${r1(c)} ${r1(d)}`).join('');
/** Many small rounds as one path. */
export const dotsPath = (list) => list.map(([x, y, r]) => `M${r1(x - r)} ${r1(y)}A${r1(r)} ${r1(r)} 0 1 1 ${r1(x + r)} ${r1(y)}A${r1(r)} ${r1(r)} 0 1 1 ${r1(x - r)} ${r1(y)}Z`).join('');
/** Many small round-cornered boxes as one path: [[x,y,w,h,r],…] */
export const boxesPath = (list) => list.map(([x, y, w, h, r = 0]) => norm(r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`)).join('');

/* Bits. A shape is a path string, or {c}|{r}|{e}|{l}|{poly}. */
const shape = (s) => (typeof s === 'string' ? { d: norm(s) } : Array.isArray(s) ? { d: curve(s, true) } : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Array.isArray(v) ? v.map((n) => (Array.isArray(n) ? n.map(r1) : r1(n))) : v])));
/** W: the one set of line widths. outline, detail, fine. */
export const W = { out: 1.8, mid: 1.3, fine: 0.9 };
/** A solid thing: covers what's behind it, with a lit edge. */
export const solid = (s, line = 'ink', more = {}) => ({ ...shape(s), fill: 'deep', line, w: W.out, ...more });
/** Covers what's behind it, without an edge. */
export const cover = (s, more = {}) => ({ ...shape(s), fill: 'deep', ...more });
export const tint = (s, fill, o = 0.14, more = {}) => ({ ...shape(s), fill, o, ...more });
export const full = (s, fill, more = {}) => ({ ...shape(s), fill, ...more });
export const line = (s, c = 'ink', w = W.mid, more = {}) => ({ ...shape(s), line: c, w, ...more });
export const faint = (s, c = 'ink', o = 0.4, w = W.fine, more = {}) => ({ ...shape(s), line: c, w, o, ...more });
export const group = (bits, more = {}) => ({ g: bits.flat(), ...more });
export const part = (name, ...bits) => bits.flat().map((b) => ({ ...b, part: name }));
export const grow = (from, to, ...bits) => bits.flat().map((b) => ({ ...b, from, to }));
/** Bits moved, scaled or mirrored as plain numbers, not as a group. */
export function shift(bits, dx = 0, dy = 0, s = 1) {
  return bits.map((b) => {
    const o = { ...b };
    if (b.d) o.d = move(b.d, dx, dy, s);
    if (b.c) o.c = [r1(b.c[0] * s + dx), r1(b.c[1] * s + dy), r1(b.c[2] * s)];
    if (b.e) o.e = [r1(b.e[0] * s + dx), r1(b.e[1] * s + dy), r1(b.e[2] * s), r1(b.e[3] * s)];
    if (b.r) o.r = [r1(b.r[0] * s + dx), r1(b.r[1] * s + dy), ...b.r.slice(2).map((v) => r1(v * s))];
    if (b.l) o.l = [r1(b.l[0] * s + dx), r1(b.l[1] * s + dy), r1(b.l[2] * s + dx), r1(b.l[3] * s + dy)];
    if (b.poly) o.poly = b.poly.map(([x, y]) => [r1(x * s + dx), r1(y * s + dy)]);
    if (b.about) o.about = [r1(b.about[0] * s + dx), r1(b.about[1] * s + dy)];
    if (b.g) o.g = shift(b.g, dx, dy, s);
    if (b.w && s !== 1) o.w = Math.round(b.w * Math.max(0.6, Math.sqrt(s)) * 100) / 100;
    return o;
  });
}

/** The way of a path as points, one list for each piece of it. */
function trail(d) {
  const all = []; let p = [0, 0], first = p, now;
  for (const [c, ...n] of parse(d)) {
    if (c === 'M') { p = first = n; all.push(now = [p]); continue; } const a = p;
    if (c === 'Z') { now.push(first); p = first; } else if (c === 'L') now.push(p = n);
    else if (c === 'A') { // through its middle point
      const [rx, ry, , big, way, x, y] = n, dx = (a[0] - x) / 2, dy = (a[1] - y) / 2, k = Math.max(1, Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2)), X = rx * k, Y = ry * k, s = (big === way ? -1 : 1) * Math.sqrt(Math.max(0, (X * X * Y * Y - X * X * dy * dy - Y * Y * dx * dx) / (X * X * dy * dy + Y * Y * dx * dx))), cx = (s * X * dy) / Y, cy = (-s * Y * dx) / X, f = Math.atan2((dy - cy) / Y, (dx - cx) / X);
      let t = Math.atan2((-dy - cy) / Y, (-dx - cx) / X) - f; if (way && t < 0) t += 2 * Math.PI; if (!way && t > 0) t -= 2 * Math.PI; const m = Math.max(3, Math.ceil(Math.abs(t) / 0.17)); for (let i = 1; i <= m; i++) now.push([cx + X * Math.cos(f + (t * i) / m) + (a[0] + x) / 2, cy + Y * Math.sin(f + (t * i) / m) + (a[1] + y) / 2]); p = [x, y];
    } else { p = n.slice(-2); for (let i = 1; i <= 11; i++) { const t = i / 11, u = 1 - t; now.push([0, 1].map((j) => (c === 'C' ? u ** 3 * a[j] + 3 * u * u * t * n[j] + 3 * u * t * t * n[2 + j] + t ** 3 * n[4 + j] : u * u * a[j] + 2 * u * t * n[j] + t * t * n[2 + j]))); } }
  }
  return all;
}
/** A line with a thickness, as a real outline with round ends: it keeps its shape at any size, which a wide stroke doesn't. */
export function tube(d, w) {
  const h = w / 2; return trail(d).map((q) => {
    const p = q.filter((v, i) => !i || Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) > 0.05), n = p.length, dir = range(n - 1, (i) => { const x = p[i + 1][0] - p[i][0], y = p[i + 1][1] - p[i][1], m = Math.hypot(x, y); return [x / m, y / m]; });
    const side = (s) => p.map(([x, y], i) => { const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)], c = [a[0] + b[0], a[1] + b[1]], m = Math.hypot(...c) || 1, k = Math.min(1.8, 2 / m) * h * s; return [x - (c[1] / m) * k, y + (c[0] / m) * k]; });
    const l = side(-1), r = side(1).reverse(); return str([['M', ...l[0]], ...l.slice(1).map((v) => ['L', ...v]), ['A', h, h, 0, 0, 1, ...r[0]], ...r.slice(1).map((v) => ['L', ...v]), ['A', h, h, 0, 0, 1, ...l[0]], ['Z']]);
  }).join('');
}
/** Three wide strokes on top of each other (edge, inside, colour) become an outline with a fill. */
export function pipes(bits) {
  const out = []; for (let i = 0; i < bits.length; i++) {
    const a = bits[i], b = bits[i + 1], c = bits[i + 2]; if (a.g) { out.push({ ...a, g: pipes(a.g) }); continue; }
    if (!(a.d && a.line && a.line !== 'deep' && !a.o && a.w >= 4.6 && b?.d === a.d && b.line === 'deep')) { out.push(a); continue; }
    const t = Math.min(W.out, (a.w - b.w) / 2), d = tube(a.d, b.w + t), tinted = c?.d === a.d && c.line && c.o, own = a.part && { part: a.part };
    if (/M.*M/.test(a.d)) out.push(line(d, a.line, t * 2, own || {}), cover(d, own || {})); else out.push(solid(d, a.line, { w: t, ...own })); if (tinted) out.push(tint(d, c.line, c.o, own || {})); i += tinted ? 2 : 1;
  } return out;
}
