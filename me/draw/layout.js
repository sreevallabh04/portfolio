// Where everything in a scene goes. The AI only says what there is: the places, the sizes and the lines are worked out here, for a wide screen and for a tall one.
// Every label is measured before it's put down, tries its other sides when something is in the way, and what still doesn't fit is told and not hidden.
import { PROPS, MOVES } from './all.js';
import { fill, known, over, place, told, values } from './scene.js';
import { has } from './sums.js';
import { lines, wide } from './type.js';
import { plot } from '../shown.js';
import { SIDES } from '../muscles.js';
import { clean as cleanView, make } from '../view.js';

const r1 = (v) => Math.round(v * 10) / 10, mid = (a, b, k = 0.5) => a + (b - a) * k, keep = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), sum = (l) => l.reduce((a, b) => a + b, 0);
/** The part of the screen a drawing has to itself: under the title, over the sliders, the sentence and the buttons. */
export function frame(w, h, dials = 0, more = 0) { const up = w < 700 || h > w * 1.15, m = up ? 16 : 40; return { up, x0: m, x1: w - m, y0: up ? 92 : Math.min(84, h * 0.13), y1: h - (up ? 104 + more + (dials ? Math.ceil(dials / 2) * 62 : 0) : dials > 2 ? 146 : dials ? 122 : 92) }; }

/** Up to the next round number: whole ones for a short time, fives for a long one. */
const round5 = (v, span) => { const k = span >= 12 ? 5 : span >= 5 ? 1 : span / 10 || 1; return Math.ceil(v / k - 1e-9) * k; };
const cut = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const join = (a, b) => (a ? { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x), h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y) } : { ...b });
/** Values in order that are at least `gap` apart and stay between lo and hi, as near to where they want to be as they can. */
export function spread(want, gap, lo, hi) {
  const n = want.length, i = want.map((_, k) => k).sort((a, b) => want[a] - want[b]), g = n > 1 ? Math.min(gap, (hi - lo) / (n - 1)) : 0, out = i.map((k) => keep(want[k], lo, hi)); for (let r = 0; r < 60; r++) { let moved = 0; for (let k = 1; k < n; k++) { const d = g - (out[k] - out[k - 1]); if (d > 0.01) { out[k - 1] -= d / 2; out[k] += d / 2; moved = 1; } } if (out[0] < lo) out[0] = lo; if (out[n - 1] > hi) out[n - 1] = hi; if (!moved) break; }
  for (let k = 1; k < n; k++) out[k] = Math.max(out[k], out[k - 1] + g); for (let k = n - 1; k >= 0; k--) out[k] = Math.min(out[k], k === n - 1 ? hi : out[k + 1] - g);
  const back = []; i.forEach((k, j) => { back[k] = out[j]; }); return back;
}
/** A point of a curve with four points, and which way it goes there. */
export const along = ([a, b, c, d], t) => { const m = 1 - t, f = (k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k], g = (k) => 3 * m * m * (b[k] - a[k]) + 6 * m * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]); return [f(0), f(1), g(0), g(1)]; };
const bez = (c) => `M${c[0].map(r1).join()}C${c.slice(1).map((p) => p.map(r1).join()).join(' ')}`;
/** Every curve that can change its shape has the same number of points in every shape, so that it can glide. */
const poly = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])},${r1(p[1])}`).join('');

/** What all the ways to draw have in common: putting a picture down, a line between two, and words that keep out of each other's way. */
function kit(s, { w, h, at = {}, data }) {
  const vals = values(s, at, data), long = s.dials.filter((d) => s.dials.length > 1 && wide(d.label, 13) + wide(told(s, vals, d.id), 13, 600) + 10 > (w - 54) / 2).length, F = frame(w, h, s.dials.length, long ? 18 * Math.min(2, Math.ceil(s.dials.length / 2)) : 0), A = { ...F, w: F.x1 - F.x0, h: F.y1 - F.y0, cx: (F.x0 + F.x1) / 2, cy: (F.y0 + F.y1) / 2 }, up = F.up, u = up ? keep(Math.min(w / 390, h / 844), 0.9, 1.7) : keep(Math.min(w / 1333, h / 800), 0.72, 1.35);
  const items = [], boxes = new Map(), solid = [], later = [], spots = new Map(), time = s.dials.find((d) => d.time), byId = new Map(s.parts.map((p) => [p.id, p])); let far = null;
  // How far ahead time goes: a little further than where the slider began, so that what is asked about fills the picture. Pulled further, it goes along.
  const base = (d) => d.base ?? (typeof d.value === 'number' ? d.value : vals[d.id]), began = time ? Math.min(time.max, Math.max(round5(time.min + (base(time) - time.min) * 1.2, time.max - time.min), time.min + time.step)) : 0, until = time ? Math.min(time.max, Math.max(began, time.min + (vals[time.id] - time.min) * 1.06)) : 0;
  const size = { name: Math.max(15, Math.round(17 * u)), small: Math.max(13, Math.round(14 * u)), key: Math.round((up ? 40 : 60) * u) };
  const text = (t) => fill(t, vals, s), kin = (...k) => s.parts.filter((p) => k.includes(p.is)), used = new Set();
  const own = (id, box, o = {}) => { if (!id) return; used.add(id); boxes.set(id, o.only ? box : join(boxes.get(id), box)); };
  /** What a value came to at the end of the time it began with: what 1 means for something that grows. So more money is a bigger tree, whichever slider made it. */
  const most = () => (far ??= time ? values(s, { ...Object.fromEntries(s.dials.map((d) => [d.id, base(d)])), [time.id]: began }, data) : vals);
  const value = (ref) => (typeof ref === 'number' ? ref : typeof ref === 'string' && has(vals, ref) ? vals[ref] : NaN), peak = (ref) => (typeof ref === 'number' ? ref : has(most(), ref) ? most()[ref] : NaN);
  /** How far something has grown, 0 to 1. An amount is shown by how large a thing is and not by how high, so twice as much isn't four times as big. */
  const grown = (ref, top) => { if (ref === undefined) return 1; if (typeof ref === 'number') return ref; const v = value(ref), p = top ?? peak(ref); return p > 0 && v >= 0 ? keep((v / p) ** 0.42, 0, 1) : 0; };

  const pic = (p, cx, cy, bw, bh, o = {}) => {
    const name = o.of ?? (p.of === 'coin' && p.grow !== undefined ? 'coins' : has(PROPS, p.of) ? p.of : known(p.of)), q = has(PROPS, name) ? PROPS[name] : null, key = o.key ?? p.id; let box;
    if (q) { const k = Math.min(bw / q.box[0], bh / q.box[1]), pw = q.box[0] * k, ph = q.box[1] * k; box = { x: cx - pw / 2, y: o.foot ? cy - ph : cy - ph / 2, w: pw, h: ph }; items.push({ t: 'pic', key, id: p.id, of: name, k, x: r1(box.x), y: r1(box.y), w: pw, h: ph, g: o.g ?? 1, tone: p.tone, dim: o.dim ?? 0, motion: p.motion, still: o.still }); spots.set(p.id, { box, q, k }); }
    // No drawing of that name: a small light, so that the words have something to belong to.
    else { const r = Math.min(bw, bh) * (o.orb ?? 0.26); box = { x: cx - r, y: (o.foot ? cy - 2 * r : cy - r), w: 2 * r, h: 2 * r }; items.push({ t: 'orb', key, id: p.id, x: r1(cx), y: r1(box.y + r), r: r1(r), tone: p.tone ?? ['mint', 'sky', 'gold', 'rose'][s.parts.indexOf(byId.get(p.id)) % 4] ?? 'mint', dim: o.dim ?? 0, motion: p.motion }); spots.set(p.id, { box }); }
    if (!o.ghost) solid.push({ id: p.id, w0: 5, box: { x: box.x + box.w * 0.08, y: box.y + box.h * 0.04, w: box.w * 0.84, h: box.h * 0.92 } }); own(p.id, box, { only: o.key === undefined && !boxes.has(p.id) }); return box;
  };
  /** Words at a place. Lines are given, and y is the foot of the first. */
  const write = (id, key, l, x, y, o = {}) => {
    const sz = o.size ?? size.name, wt = o.weight ?? 600, lh = sz * 1.18, tw = Math.max(...l.map((t) => wide(t, sz, wt))), align = o.align ?? 'middle', bx = align === 'start' ? x : align === 'end' ? x - tw : x - tw / 2;
    const box = { x: bx, y: y - sz * 0.82, w: tw, h: lh * (l.length - 1) + sz * 1.08 }; items.push({ t: 'txt', key, id, x: r1(x), y: r1(y), lines: l, size: sz, weight: wt, align, tone: o.tone ?? 'ink', count: o.count, box, ...(o.ends && { ends: o.ends, step: o.step }), soft: o.soft, decor: o.decor, halo: o.halo }); if (id) own(id, box); return box;
  };
  /** Words that find their own side. They're put down after everything else, so that they know what is in the way. */
  const say = (p, box, sides, o = {}) => { const t = o.text ?? text(p.label), sub = o.sub ?? ''; if (t || sub) later.push({ p, box, sides, o, t, sub }); used.add(p.id); };
  const GAP = { below: 6, above: 8 };
  const options = (j) => {
    const { box, o, t, sub } = j, sz = o.size ?? size.name, wt = o.weight ?? 600, ss = o.subSize ?? size.small, out = [], gap = o.gap ?? 10, X = box.x + box.w / 2, Y = box.y + box.h / 2;
    for (const [i, side] of j.sides.entries()) for (const most of [2, 3]) {
      const level = ['left', 'right'].includes(side), room = level ? (side === 'left' ? box.x - gap - A.x0 : A.x1 - box.x - box.w - gap) : Math.max(2 * Math.min(X - A.x0, A.x1 - X), Math.min(o.width ?? 0, 130 * u)), slant = side.length === 2, wd = Math.max(56, Math.min(o.width ?? 210 * u, slant ? 1e4 : Math.max(room, 70)));
      const l = t ? lines(t, sz, wt, wd, most) : [], sl = sub ? lines(sub, ss, 400, Math.max(wd, 90), 2) : []; if (!l || !sl) continue; const lh = sz * 1.18, sh = ss * 1.25, tw = Math.max(0, ...l.map((x) => wide(x, sz, wt)), ...sl.map((x) => wide(x, ss, 400))), th = l.length * lh + sl.length * sh;
      const put = { below: [X, box.y + box.h + GAP.below, 'middle'], above: [X, box.y - GAP.above - th, 'middle'], right: [box.x + box.w + gap, Y - th / 2, 'start'], left: [box.x - gap, Y - th / 2, 'end'], nw: [box.x + box.w * 0.3, box.y - 6 - th, 'end'], ne: [box.x + box.w * 0.7, box.y - 6 - th, 'start'], sw: [box.x + box.w * 0.3, box.y + box.h + 6, 'end'], se: [box.x + box.w * 0.7, box.y + box.h + 6, 'start'], NW: [box.x + box.w * 0.3, box.y - 52 * u - th, 'end'], NE: [box.x + box.w * 0.7, box.y - 52 * u - th, 'start'], in: [X, Y - th / 2, 'middle'] }[side];
      // A word at the edge moves in a little rather than out of the picture.
      let [x, y, align] = put; const bx = () => (align === 'start' ? x : align === 'end' ? x - tw : x - tw / 2); if (bx() < A.x0) x += A.x0 - bx(); if (bx() + tw > A.x1) x -= bx() + tw - A.x1;
      if (level && bx() < box.x + box.w - 4 && bx() + tw > box.x + 4) continue; // moved in, it would lie on what it names
      out.push({ x, y, align, l, sl, sz, ss, lh, sh, wt, box: { x: bx(), y, w: tw, h: th }, cost: i * 260 + (most > 2 ? 160 : 0) }); if (l.length < 3 && l.length <= 2 && most === 2) break;
    }
    return out;
  };
  const settle = () => {
    const done = later.map(() => null), cost = (q, k) => { const b = q.box, big = { x: b.x - 4, y: b.y - 2, w: b.w + 8, h: b.h + 4 }; let n = q.cost; for (const o of solid) if (!(later[k].o.over && o.id === later[k].p.id)) n += cut(big, o.box) * o.w0; done.forEach((d, i) => { if (d && i !== k) n += cut(big, d.box) * 14; }); for (const f of fixed) n += cut(big, f) * 12; n += (b.w * b.h - cut(b, { x: A.x0 - 1, y: A.y0 - 14, w: A.w + 2, h: A.h + 18 })) * 20; return n; }, fixed = items.filter((i) => i.t === 'txt').map((i) => i.box);
    for (let round = 0; round < 3; round++) later.forEach((j, k) => { let best = null, least = Infinity; for (const q of options(j)) { const n = cost(q, k); if (n < least) { least = n; best = q; } } done[k] = best; });
    // Two that still touch: one of them moves up or down by as much as it takes.
    const touch = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0; done.forEach((q, k) => { if (!q) return; const others = [...fixed, ...done.filter((d, i) => d && i !== k).map((d) => d.box)], hits = others.filter((b) => touch(q.box, b)); if (!hits.length) return; const ys = hits.flatMap((b) => [b.y - q.box.h - 3, b.y + b.h + 3]).filter((y) => y >= A.y0 - 14 && y + q.box.h <= A.y1 + 6 && !others.some((b) => touch({ ...q.box, y }, b))).sort((a, b) => Math.abs(a - q.box.y) - Math.abs(b - q.box.y)); if (ys.length) done[k] = { ...q, y: q.y + ys[0] - q.box.y, box: { ...q.box, y: ys[0] } }; });
    later.forEach((j, k) => { const q = done[k]; if (!q) { lost.push(j.p.id ?? j.p.key); return; } if (q.l.length) write(j.p.id, `${j.o.key ?? j.p.key ?? j.p.id}:name`, q.l, q.x, q.y + q.sz * 0.86, { ends: j.ends, step: j.step, size: q.sz, weight: q.wt, align: q.align, tone: j.o.tone ?? (j.p.tone === 'dim' ? 'soft' : 'ink'), soft: j.o.soft }); if (q.sl.length) write(j.p.id, `${j.o.key ?? j.p.id}:sub`, q.sl, q.x, q.y + q.l.length * q.lh + q.ss * 0.9, { size: q.ss, weight: 400, align: q.align, tone: j.o.subTone ?? 'soft', count: j.o.count }); });
  }, lost = [];
  /** A line between two things, from edge to edge. */
  const link = (l, o = {}) => {
    const a = o.a ?? spots.get(l.from)?.box ?? boxes.get(l.from), b = o.b ?? spots.get(l.to)?.box ?? boxes.get(l.to); if (!a || !b) return null; let c = o.c;
    if (!c) {
      const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2, dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, edge = (q, sx, sy) => 1 / Math.hypot(sx / (q.w / 2 + 10), sy / (q.h / 2 + 10)), k = o.bend ?? 0, nx = -dy / d, ny = dx / d;
      // The line leaves a little to the side it bends to, so that it meets both ends in its own direction.
      const lean = (px, py, sg) => { const vx = (dx / d) * sg + nx * k * 1.5, vy = (dy / d) * sg + ny * k * 1.5, m = Math.hypot(vx, vy) || 1; return [vx / m, vy / m]; }, va = lean(0, 0, 1), vb = lean(0, 0, -1), ta = Math.min(edge(a, ...va), d * 0.45), tb = Math.min(edge(b, ...vb), d * 0.45);
      const p0 = [ax + va[0] * ta, ay + va[1] * ta], p3 = [bx + vb[0] * tb, by + vb[1] * tb], q = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) * 0.36; c = [p0, [p0[0] + va[0] * q, p0[1] + va[1] * q], [p3[0] + vb[0] * q, p3[1] + vb[1] * q], p3];
    }
    const e = [0, 0, c[3][0] - c[2][0], c[3][1] - c[2][1]], steps = [byId.get(l.from)?.step ?? -1, byId.get(l.to)?.step ?? -1]; items.push({ t: 'link', key: `${l.from}>${l.to}`, id: null, ends: [l.from, l.to], step: l.step ?? Math.max(...steps), c, d: bez(c), tip: [r1(c[3][0]), r1(c[3][1]), r1((Math.atan2(e[3], e[2]) * 180) / Math.PI)], tone: o.tone ?? l.tone ?? 'mint', flow: l.flow ?? false, thin: o.thin, dash: o.dash });
    for (let i = 0; i < 14; i++) { const [x, y] = along(c, i / 14); // from where it leaves, so that no name stands on its beginning
      solid.push({ w0: 9, box: { x: x - 6, y: y - 6, w: 12, h: 12 } }); } solid.push({ w0: 8, box: around(c[3][0], c[3][1], 12) });
    if (l.label) { const [x, y] = along(c, 0.5); later.push({ p: { id: null, key: `${l.from}>${l.to}` }, ends: [l.from, l.to], step: l.step ?? Math.max(...steps), box: { x: x - 3, y: y - 3, w: 6, h: 6 }, sides: o.sides ?? ['above', 'below', 'right', 'left', 'nw', 'se'], o: { size: size.small, weight: 400, tone: 'soft', width: 150 * u, gap: 12 }, t: text(l.label), sub: '' }); } return c;
  };
  const decor = (o) => items.push({ id: null, ...o, decor: true });
  /** A big number, with what it is under it. */
  const number = (p, x, y, align = 'start', sz = size.key) => { const v = value(typeof p.value === 'object' ? p.id : p.value), unit = told(s, { [p.id]: 1 }, p.id), t = has(vals, p.id) ? told(s, vals, p.id) : typeof p.value === 'string' && has(vals, p.value) ? told(s, vals, p.value) : '–'; let q = sz; const room = align === 'middle' ? A.w : align === 'start' ? A.x1 - x : x - A.x0; while (wide(t, q, 300) > room && q > 18) q -= 2; const b = write(p.id, `${p.id}:n`, [t], x, y, { size: q, weight: 300, align, tone: p.tone ?? 'ink', count: Number.isFinite(v) && unit ? { v } : undefined }); const l = p.label && lines(text(p.label), size.name, 400, Math.max(180 * u, b.w), 2); if (l) write(p.id, `${p.id}:name`, l, x, y + q * 0.27 + size.name * 1.2, { size: size.name, weight: 400, align, tone: 'soft' }); return b; };
  return { s, w, h, A, up, u, until, vals, data, size, items, boxes, solid, spots, time, used, lost, text, kin, value, peak, grown, most, pic, write, say, settle, link, decor, number, own, byId };
}
const anchor = (c, id, to) => { const q = c.spots.get(id), a = q?.q?.anchors, key = a && (has(a, to) ? to : Object.keys(a).find((k) => k.split('-').some((x) => x === to) || to.split('-').includes(k))); return key ? [q.box.x + a[key][0] * q.k, q.box.y + a[key][1] * q.k] : null; };
const around = (x, y, r) => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r });

/* One step after another */
function flow(c) {
  const { A, up, u, s } = c, some = c.kin('node', 'thing', 'layer', 'milestone', 'branch', 'column'), nodes = some.length ? some : c.kin('callout', 'muscle', 'label'), n = nodes.length; if (!n) return; const at = new Map(nodes.map((p, i) => [p.id, i])), fwd = s.links.filter((l) => at.has(l.from) && at.has(l.to) && at.get(l.from) < at.get(l.to));
  const rank = []; nodes.forEach((p, i) => { const from = fwd.filter((l) => l.to === p.id).map((l) => rank[at.get(l.from)]); rank[i] = from.length ? Math.max(...from) + 1 : i && (!s.done || !fwd.length) ? rank[i - 1] + 1 : 0; }); const cols = Math.max(...rank) + 1, chain = new Set(rank).size === n, name = (p, box, sides, width) => c.say(p, box, sides, { width, sub: p.value !== undefined ? told(s, c.vals, p.id) : '' });
  const box = []; let row = () => 0;
  if (up) {
    // On a tall screen it winds down, with the words on the side that's free.
    const list = [...Array(cols)].map((_, r) => nodes.filter((_p, i) => rank[i] === r)), rh = A.h / cols, sz = Math.min(rh * (cols > 4 ? 0.7 : 0.66), A.w * 0.42);
    list.forEach((l, r) => l.forEach((p, k) => { const one = l.length === 1, left = r % 2 === 0, x = one ? mid(A.x0, A.x1, left ? 0.24 : 0.76) : mid(A.x0, A.x1, (k + 0.5) / l.length), y = A.y0 + rh * (r + 0.5) - (one ? 0 : rh * 0.12); box[at.get(p.id)] = c.pic(p, x, y, one ? sz : Math.min(sz * 0.8, (A.w / l.length) * 0.7), one ? sz : sz * 0.72); name(p, box[at.get(p.id)], one ? (left ? ['right', 'above', 'below'] : ['left', 'above', 'below']) : r < cols - 1 ? ['above', 'below'] : ['below'], one ? A.w * 0.46 : A.w / l.length - 12); }));
  } else if (chain && n > 5) {
    const top = Math.ceil(n / 2), rh = A.h / 2, cw = A.w / top, sz = Math.min(cw * 0.6, rh * 0.66); row = (i) => (i < top ? 0 : 1);
    nodes.forEach((p, i) => { const r = row(i), k = r ? n - 1 - i + (2 * top - n) * 0.5 : i, x = A.x0 + cw * (k + 0.5), y = A.y0 + rh * (r + 0.43) + (k % 2 ? 10 : -10) * u; box[i] = c.pic(p, x, y, sz, sz); name(p, box[i], ['below', 'above', 'right', 'left'], cw - 24); });
  } else {
    const list = [...Array(cols)].map((_, r) => nodes.filter((_p, i) => rank[i] === r)), cw = A.w / cols, tallest = Math.max(...list.map((l) => l.length)), rh = A.h / tallest, sz = Math.min(cw * 0.66, rh * 0.62, 250 * u);
    list.forEach((l, r) => l.forEach((p, k) => { const last = r === cols - 1 && l.length === 1, y = l.length === 1 ? A.y0 + A.h * 0.46 + (cols > 2 ? (r % 2 ? 1 : -1) * A.h * 0.075 : 0) : A.y0 + (A.h / l.length) * (k + 0.45), z = sz * (last && tallest === 1 ? 1.14 : 1); box[at.get(p.id)] = c.pic(p, A.x0 + cw * (r + 0.5), y, z, z); name(p, box[at.get(p.id)], ['below', 'above', 'right', 'left'], cw - 20); }));
  }
  const all = s.links.length || !s.done ? s.links : nodes.slice(1).map((p, i) => ({ from: nodes[i].id, to: p.id, flow: true }));
  for (const l of all) { const i = at.get(l.from), j = at.get(l.to); if (i === undefined || j === undefined) continue; const back = j < i, jump = Math.abs(rank[j] - rank[i]) > 1; const down = up && rank[j] === rank[i] + 1 && box[j].y > box[i].y + box[i].h + 12, a = box[i], b = box[j], y0 = a.y + a.h + 6, y1 = b.y - 8, my = (y0 + y1) / 2; c.link(l, { ...(down && cols === n && { c: [[a.x + a.w / 2, y0], [a.x + a.w / 2, my + (y1 - y0) * 0.7], [b.x + b.w / 2, my - (y1 - y0) * 0.7], [b.x + b.w / 2, y1]] }), bend: up ? (rank[i] % 2 ? -0.24 : 0.24) : back || jump ? 0.42 : row(i) !== row(j) ? -0.3 : (i % 2 ? 0.16 : -0.16), tone: l.tone ?? c.byId.get(l.from)?.tone }); }
}

/* Round and round */
function cycle(c) {
  const { A, up, u, s } = c, nodes = c.kin('node', 'milestone', 'branch', 'layer', 'column'), n = nodes.length, core = c.kin('thing', 'number')[0]; if (!n) return flow(c);
  // Around in the order the arrows go.
  const order = [nodes[0]]; while (order.length < n) { const l = s.links.find((x) => x.from === order.at(-1).id && nodes.some((p) => p.id === x.to) && !order.some((p) => p.id === x.to)); order.push(l ? c.byId.get(l.to) : nodes.find((p) => !order.includes(p))); }
  const sz = up ? Math.min(A.w * 0.25, A.h * 0.17) : Math.min(A.h * 0.29, 170 * u), rx = up ? A.w / 2 - sz * 0.62 : Math.min(A.w * 0.33, A.h * 0.62), ry = up ? Math.min(A.h / 2 - sz * 0.7, rx * 1.35) : A.h / 2 - sz * 0.56 - 12 * u, cx = A.cx, cy = A.cy - (up ? 0 : 12 * u), ang = (i) => -Math.PI / 2 + (i / n) * 2 * Math.PI;
  c.decor({ t: 'ring', key: 'ring', x: cx, y: cy, rx: r1(rx), ry: r1(ry) });
  if (core?.is === 'number') c.number(core, cx, cy + 10, 'middle'); else if (core) { const z = up ? rx * 1.05 : Math.min(ry * 1.15, rx * 1.1), b = c.pic(core, cx, cy - 8, z, z * 0.92, { g: c.grown(core.grow) }); if (core.label) c.say(core, b, ['below', 'above', 'in'], { width: rx * 1.1, size: c.size.name }); }
  order.forEach((p, i) => { const a = ang(i), x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a), b = c.pic(p, x, y, sz, sz), side = Math.cos(a); c.say(p, b, up || Math.abs(side) < 0.3 ? ['below', side < 0 ? 'left' : 'right', 'above'] : [side > 0 ? 'right' : 'left', 'below', 'above'], { width: up ? A.w * 0.32 : A.w * 0.16, sub: p.value !== undefined ? told(s, c.vals, p.id) : '' }); });
  const all = s.links.length || !s.done ? s.links : order.map((p, i) => ({ from: p.id, to: order[(i + 1) % n].id, flow: true }));
  for (const l of all) {
    const i = order.findIndex((p) => p.id === l.from), j = order.findIndex((p) => p.id === l.to); if (i < 0 || j < 0) { c.link(l, { bend: 0.15 }); continue; } if ((i + 1) % n !== j || n < 3) { c.link(l, { bend: 0.28 }); continue; }
    // Along the ring: from beside one to beside the next.
    const gap = (k) => { const q = ang(k), t = Math.hypot(rx * Math.sin(q), ry * Math.cos(q)); return ((sz * 0.56 + 8) / t); }, under = (q, down) => (up && (down ? Math.cos(q) > 0.3 : Math.cos(q) < -0.3) ? 27 / Math.hypot(rx * Math.sin(q), ry * Math.cos(q)) : 0), a0 = ang(i) + gap(i) + under(ang(i), true), a1 = ang(i + 1) - gap(j) - under(ang(i + 1), false), // on a phone the names are below, so there the arrows keep off
       k = (4 / 3) * Math.tan((a1 - a0) / 4), P = (a, m = 0) => [cx + rx * (Math.cos(a) - m * Math.sin(a)), cy + ry * (Math.sin(a) + m * Math.cos(a))]; if (a1 - a0 > 0.12) c.link(l, { c: [P(a0), P(a0, k), P(a1, -k), P(a1)], tone: c.byId.get(l.from)?.tone, sides: ['above', 'below', 'right', 'left'] });
  }
}

/* The way to something */
/** Where the road is from left (0) to right (1): in wide bends that get smaller. */
const BENDS = [[0, 0.5], [0.2, 0.27], [0.45, 0.46], [0.72, 0.8], [1, 0.66]], bend = (t) => { let i = 0; while (i < BENDS.length - 2 && t > BENDS[i + 1][0]) i++; const slope = (k) => (k <= 0 || k >= BENDS.length - 1 ? 0 : (BENDS[k + 1][1] - BENDS[k - 1][1]) / (BENDS[k + 1][0] - BENDS[k - 1][0])), [a, x] = BENDS[i], [b, y] = BENDS[i + 1], d = b - a, q = (t - a) / d, q2 = q * q, q3 = q2 * q; return (2 * q3 - 3 * q2 + 1) * x + (q3 - 2 * q2 + q) * d * slope(i) + (3 * q2 - 2 * q3) * y + (q3 - q2) * d * slope(i + 1); };
function road(c) {
  const { A, up, u, s } = c, stops = c.kin('milestone', 'node'), n = Math.max(2, stops.length), hz = up ? A.y0 + A.h * 0.09 : A.y0 + A.h * 0.2, foot = A.y1 + (up ? 0 : 26), H = foot - hz;
  // Things get smaller with the distance, and so do the bends.
  const near = (t) => (up ? 1 - 0.52 * t : 1 - 0.62 * t), at = (raw) => { const t = Math.min(1, raw), z = 1 - (1 - t) ** (up ? 1.12 : 1.5), y = foot - H * z, x = up ? A.cx + Math.sin(t * Math.PI * 2.6 + 0.5) * A.w * 0.23 * (1 - 0.55 * t) : A.x0 + A.w * bend(t); return [x, y]; };
  const K = 44, half = (t) => (up ? 30 : 74) * u * near(t) ** 1.9, pts = [...Array(K + 1)].map((_, i) => { const t = -0.05 + (1.05 * i) / K, [x, y] = at(Math.max(0, t)), low = t < 0 ? (-t / 0.05) * (c.h - foot + 90) : 0, [x1, y1] = at(Math.max(0, t - 0.012)), [x2, y2] = at(Math.max(0, t) + 0.012), dx = x2 - x1, dy = (y2 - y1) * 1.9, d = Math.hypot(dx, dy) || 1, k = half(Math.max(0, t)); return { t, c: [x, y + low], l: [x + (dy / d) * k, y + low - (dx / d) * k * 0.5], r: [x - (dy / d) * k, y + low + (dx / d) * k * 0.5] }; });
  c.decor({ t: 'hills', key: 'hills', y: r1(hz + 6), x0: 0, x1: c.w, k: up ? 0.6 : 1 });
  c.decor({ t: 'road', key: 'road', d: `${poly(pts.map((p) => p.l))}${poly([...pts].reverse().map((p) => p.r)).replace('M', 'L')}Z`, l: poly(pts.map((p) => p.l)), r: poly(pts.map((p) => p.r)), mid: poly(pts.map((p) => p.c)) });
  const first = up ? 0.07 : 0.05, last = up ? 0.96 : 0.965, T = stops.map((_, i) => first + (last - first) * (n < 2 ? 0 : i / (n - 1)) ** (up ? 1 : 0.94)); c.items.push({ t: 'trail', key: 'trail', id: null, d: poly(pts.filter((p) => p.t >= 0).map((p) => p.c)), stops: stops.map((p, i) => [p.id, T[i]]) });
  for (const p of pts) c.solid.push({ w0: 6, box: { x: p.r[0], y: p.c[1] - 7, w: Math.max(4, p.l[0] - p.r[0]), h: 14 } });
  stops.forEach((p, i) => {
    const t = T[i], [x, y] = at(t), k = near(t), left = up ? x > A.cx : at(Math.min(1, t + 0.06))[0] > x, side = left ? -1 : 1, sx = x + side * (half(t) + 16 * k * u), z = Math.max(13, c.size.name * (0.62 + 0.5 * k)), end = i === stops.length - 1; let b;
    if (p.of && (has(PROPS, p.of) || known(p.of))) { const q = (up ? 112 : 190) * u * Math.max(0.55, k); b = c.pic(p, p.here ? x : end ? x + 4 : sx + side * q * 0.36, y + 8 * k, q * (end ? 1.15 : 1), q * (end ? 1.15 : 1), { foot: true }); } else { const hh = (up ? 46 : 92) * u * k; b = { x: sx - (side < 0 ? 27 : 4) * k * u, y: y - hh - 10 * k, w: 31 * k * u, h: hh + 14 * k }; c.items.push({ t: 'post', key: p.id, id: p.id, x: r1(sx), y: r1(y + 4 * k), h: r1(hh), k: r1(k * u), side, done: Boolean(p.done), tone: p.tone ?? (p.done ? 'mint' : end ? 'gold' : 'ink') }); c.solid.push({ id: p.id, w0: 2, box: b }); c.own(p.id, b); }
    if (p.here) { c.items.push({ t: 'here', key: `${p.id}:here`, id: p.id, x: r1(x), y: r1(y), r: r1(half(t) * 0.62) }); }
    c.say(p, { ...b, h: Math.min(b.h, 60) }, left ? ['left', 'nw', 'above', 'right', 'sw', 'ne', 'below', 'se'] : ['right', 'ne', 'above', 'left', 'se', 'nw', 'below', 'sw'], { size: Math.round(z), weight: 600, sub: c.text(p.when), subSize: Math.round(Math.max(13, c.size.small * (0.7 + 0.35 * k))), width: up ? A.w * 0.4 : 190 * u, gap: 8, subTone: p.here ? 'mint' : 'soft' });
  });
}

/* Side by side */
const lead = (v) => { const m = typeof v === 'string' && v.match(/^\D{0,2}(\d[\d,]*(?:\.\d+)?)/); return m ? Number(m[1].replace(/,/g, '')) : NaN; };
function compare(c) {
  const { A, up, u, s } = c, cols = c.kin('column', 'node', 'thing').slice(0, 3), rows = c.kin('row'), n = cols.length; if (n < 2) return flow(c); const two = n === 2, big = Math.max(...cols.map((p) => (typeof p.size === 'number' ? p.size : 1))), top = Math.max(...cols.map((p) => (typeof p.grow === 'string' ? c.peak(p.grow) : 0)));
  const cell = (r, k) => { const v = r.values?.[k], ref = typeof v === 'string' && has(c.vals, v) ? v : null, num = typeof v === 'number' ? v : ref ? c.vals[ref] : lead(v), t = v === undefined || v === '' ? '' : ref ? told(s, c.vals, ref) : typeof v === 'number' ? told({ ...s, parts: [...s.parts, { id: 'this-one', is: 'number', value: v, unit: r.unit }] }, { 'this-one': v }, 'this-one') : c.text(v); return { num, t, ref }; };
  const heads = up ? A.h * (rows.length ? (two ? 0.34 : 0.26) : 0.6) : two ? A.h - 56 : A.h * (rows.length ? 0.5 : 0.8), pw = up ? (A.w / n) * 0.8 : two ? A.w * (rows.length ? 0.25 : 0.4) : (A.w * (rows.length ? 0.84 : 1) / n) * 0.74, lx = !two && !up && rows.length ? A.x0 + A.w * 0.16 : A.x0, cw = (A.x1 - lx) / n, X = (k) => (two && !up && rows.length ? (k ? A.x1 - pw / 2 : A.x0 + pw / 2) : lx + cw * (k + 0.5));
  const ground = up || !two ? A.y0 + heads - 26 : A.y1 - 40;
  cols.forEach((p, k) => {
    const f = (typeof p.size === 'number' ? p.size : 1) / big, name = has(PROPS, p.of) ? p.of : known(p.of), staged = PROPS[name]?.stages, g = typeof p.grow === 'string' ? c.grown(p.grow, top) : p.grow ?? 1, z = staged || p.grow === undefined ? 1 : 0.4 + 0.6 * g;
    c.decor({ t: 'stand', key: `stand${k}`, x: r1(X(k)), y: r1(ground + 4), rx: r1(pw * 0.5), id: null, of: p.id }); const b = c.pic(p, X(k), ground + 4, pw * f * z, (heads - (up ? 40 : 30)) * f * z, { foot: true, g });
    c.say(p, { x: X(k) - pw / 2, y: ground - 10, w: pw, h: 22 }, ['below'], { width: up ? A.w / n - 8 : Math.max(pw, 190 * u) }); c.solid.push({ w0: 1, box: b });
  });
  if (!rows.length) return undefined;
  if (two) {
    // The two pull against each other: every bar starts in the middle.
    const x0 = up ? A.x0 : A.x0 + pw + 46 * u, x1 = up ? A.x1 : A.x1 - pw - 46 * u, mx = (x0 + x1) / 2, y0 = up ? A.y0 + heads + 34 : A.y0 + 6, room = A.y1 - y0, rh = Math.min(up ? 78 : 104 * u, room / rows.length), off = up ? 0 : (room - rh * rows.length) / 2, vz = Math.round((up ? 17 : 23) * u), hw = (x1 - x0) / 2 - 10;
    rows.forEach((r, i) => {
      const q = [cell(r, 0), cell(r, 1)], m = Math.max(...q.map((x) => x.num)), good = r.better === 'none' || q.some((x) => !Number.isFinite(x.num)) || q[0].num === q[1].num ? -1 : (q[0].num > q[1].num) === (r.better === 'high') ? 0 : 1, y = y0 + off + rh * i + vz, lw = wide(c.text(r.label), c.size.small, 400) / 2 + 12;
      c.write(r.id, `${r.id}:name`, [c.text(r.label)], mx, y, { size: c.size.small, weight: 400, tone: 'soft' });
      q.forEach((x, k) => {
        const side = k ? 1 : -1, l = x.t && lines(x.t, vz, 600, Math.max(60, (x1 - x0) / 2 - lw), 1); let fit = l, z = vz; if (x.t && !l) { z = Math.max(13, Math.round(vz * 0.72)); fit = lines(x.t, z, 600, Math.max(60, (x1 - x0) / 2 - lw), 2) ?? [x.t]; }
        if (x.t) c.write(r.id, `${r.id}:${k}`, fit, k ? x1 : x0, y - (fit.length > 1 ? z * 0.5 : 0), { size: z, weight: good === k ? 600 : 400, align: k ? 'end' : 'start', tone: good === k ? cols[k].tone ?? 'mint' : 'ink' });
        if (q.every((z2) => Number.isFinite(z2.num)) && m > 0) c.items.push({ t: 'bar', key: `${r.id}:bar${k}`, id: r.id, x: r1(mx + side * 5), y: r1(y + vz * 0.62), w: r1(hw), k: Math.max(0.01, x.num / m), side, thick: up ? 7 : 9 * u, tone: cols[k].tone ?? (k ? 'mint' : 'sky'), dim: good === -1 || good === k ? 0 : 1 });
      });
    });
  } else {
    const y0 = A.y0 + heads + (up ? 34 : 26), rh = Math.min(up ? 84 : 70 * u, (A.y1 - y0) / rows.length), vz = Math.round((up ? 15 : 20) * u);
    rows.forEach((r, i) => {
      const q = cols.map((_, k) => cell(r, k)), nums = q.map((x) => x.num), all = nums.every(Number.isFinite), m = Math.max(...nums), want = r.better === 'high' ? m : Math.min(...nums), y = y0 + rh * i + vz; if (up) c.write(r.id, `${r.id}:name`, [c.text(r.label)], A.x0, y - 4, { size: c.size.small, weight: 400, tone: 'soft', align: 'start' }); else c.write(r.id, `${r.id}:name`, lines(c.text(r.label), c.size.name, 400, A.w * 0.15, 2) ?? [c.text(r.label)], A.x0, y, { size: c.size.name, weight: 400, tone: 'soft', align: 'start' });
      q.forEach((x, k) => { const good = all && r.better !== 'none' && x.num === want, bw = cw * 0.74, bx = X(k) - bw / 2, ty = y + (up ? vz * 1.25 : 0), l = lines(x.t, vz, 600, bw + 14, 1) ?? lines(x.t, Math.round(vz * 0.78), 600, bw + 14, 2) ?? [x.t]; if (x.t) c.write(r.id, `${r.id}:${k}`, l, bx, ty, { size: l.length > 1 || wide(l[0], vz, 600) > bw + 14 ? Math.round(vz * 0.78) : vz, weight: good ? 600 : 400, align: 'start', tone: good ? cols[k].tone ?? 'mint' : 'ink' }); if (all && m > 0) c.items.push({ t: 'bar', key: `${r.id}:bar${k}`, id: r.id, x: r1(bx), y: r1(ty + vz * 0.6 + (l.length > 1 ? vz : 0)), w: r1(bw), k: Math.max(0.01, x.num / m), side: 1, thick: up ? 5 : 7 * u, tone: cols[k].tone ?? ['sky', 'mint', 'gold'][k], dim: good || r.better === 'none' ? 0 : 1 }); });
    });
  }
  return undefined;
}

/* Around one thought */
function map(c) {
  const { A, up, u, s } = c, core = c.kin('node', 'thing', 'number')[0] ?? s.parts.find((p) => p.is === 'branch' && !c.byId.has(p.under)), all = s.parts.filter((p) => p !== core && ['branch', 'node', 'thing', 'label'].includes(p.is)), up1 = (p) => (p.under && c.byId.has(p.under) ? p.under : s.links.find((l) => l.to === p.id)?.from ?? core?.id), first = all.filter((p) => up1(p) === core?.id), kids = (p) => all.filter((x) => up1(x) === p.id).slice(0, 5); if (!core) return;
  const TONE = ['mint', 'sky', 'gold', 'rose'], arm = (from, to, key, id, tone, lv) => c.items.push({ t: 'arm', key, id, c: [from, [mid(from[0], to[0], 0.5), from[1]], [mid(from[0], to[0], 0.45), to[1]], to], d: bez([from, [mid(from[0], to[0], 0.5), from[1]], [mid(from[0], to[0], 0.45), to[1]], to]), tone, level: lv });
  const th = c.size.small * 1.75;
  if (up) {
    const z = Math.min(A.w * 0.36, A.h * 0.2), top = A.y0 + z + 30, b = c.pic(core, A.cx, A.y0 + z / 2, z, z), tx = A.x0 + 16, need = first.map((p) => 1.9 + kids(p).length), unit = Math.min(th * 1.05, (A.y1 - top) / Math.max(1, sum(need))); if (core.is !== 'number') c.say(core, b, ['right', 'left', 'below'], { size: Math.round(c.size.name * 1.15), width: A.w * 0.32 }); let y = top;
    first.forEach((p, i) => { const tone = p.tone ?? TONE[i % 4], iz = Math.min(50 * u, unit * 2.1), cy = y + unit, bx = tx + 26 + iz / 2; c.items.push({ t: 'arm', key: `${core.id}>${p.id}`, id: p.id, d: `M${r1(A.cx - z * 0.5)},${r1(A.y0 + z * 0.62)}C${r1(A.x0 + 2)},${r1(A.y0 + z * 0.62)} ${r1(A.x0 + 2)},${r1(A.y0 + z * 0.8)} ${r1(A.x0 + 2)},${r1(top)}L${r1(A.x0 + 2)},${r1(cy - 14)}Q${r1(A.x0 + 2)},${r1(cy)} ${r1(bx - iz / 2 - 4)},${r1(cy)}`, tone, level: 1 }); c.pic({ ...p, tone }, bx, cy, iz, iz, { orb: 0.2 }); const l = lines(c.text(p.label), c.size.name, 600, A.x1 - bx - iz / 2 - 12, 1) ?? lines(c.text(p.label), c.size.small, 600, A.x1 - bx - iz / 2 - 12, 1) ?? [c.text(p.label)]; c.write(p.id, `${p.id}:name`, l, bx + iz / 2 + 10, cy + 5, { align: 'start' });
      kids(p).forEach((q, k) => { const ky = cy + unit * (k + 1.25); arm([bx, cy + iz / 2], [bx + iz / 2 + 4, ky], `${p.id}>${q.id}`, q.id, tone, 2); c.write(q.id, `${q.id}:name`, lines(c.text(q.label), c.size.small, 400, A.x1 - bx - iz / 2 - 14, 1) ?? [c.text(q.label)], bx + iz / 2 + 12, ky + 5, { size: c.size.small, weight: 400, align: 'start', tone: 'soft' }); }); y += unit * (1.9 + kids(p).length); });
    return;
  }
  const z = Math.min(A.h * 0.42, 250 * u), right = [], left = []; let a = 0, b2 = 0; const need = (p) => Math.max(2.3, kids(p).length + 0.9), half = sum(first.map(need)) / 2; for (const p of first) { if (a < half - 0.01 && a <= b2 + half) { right.push(p); a += need(p); } else { left.push(p); b2 += need(p); } }
  const b = core.is === 'number' ? c.number(core, A.cx, A.cy, 'middle') : c.pic(core, A.cx, A.cy - 14, z, z); if (core.is !== 'number') c.say(core, b, ['below', 'above'], { size: Math.round(c.size.name * 1.3), width: 260 * u });
  [right, left].forEach((list, sideNo) => {
    const dir = sideNo ? -1 : 1, tot = sum(list.map(need)), unit = Math.min(th * 2.1, (A.h * 0.94) / Math.max(1, tot)); let y = A.cy - (tot * unit) / 2; const iz = Math.min(118 * u, unit * 2.1);
    list.forEach((p, i) => {
      const cy = y + (need(p) * unit) / 2, off = (cy - A.cy) / (A.h / 2), bx = A.cx + dir * A.w * (0.25 - 0.06 * off * off), tone = p.tone ?? TONE[(i + (sideNo ? right.length : 0)) % 4], own = kids(p); y += need(p) * unit;
      arm([A.cx + dir * z * 0.42, A.cy - 14 + off * z * 0.3], [bx - dir * (iz / 2 + 3), cy], `${core.id}>${p.id}`, p.id, tone, 1); const q = c.pic({ ...p, tone }, bx, cy - (own.length ? 8 : 0), iz, iz, { orb: 0.16 });
      if (!own.length) c.say(p, q, [dir > 0 ? 'right' : 'left', 'below', 'above'], { width: 200 * u, size: Math.round(c.size.name * 1.1) }); else c.say(p, q, ['below', 'above'], { width: 180 * u });
      own.forEach((k, m) => { const ky = cy + (m - (own.length - 1) / 2) * unit, kx = bx + dir * (iz / 2 + 74 * u), room = (dir > 0 ? A.x1 - kx : kx - A.x0) - 10; arm([bx + dir * (iz / 2 + 2), cy - 8], [kx, ky], `${p.id}>${k.id}`, k.id, tone, 2); c.write(k.id, `${k.id}:name`, lines(c.text(k.label), c.size.small, 400, room, 1) ?? [c.text(k.label)], kx + dir * 9, ky + 5, { size: c.size.small, weight: 400, align: dir > 0 ? 'start' : 'end' }); });
    });
  });
}

/* What something is made of */
function parts(c) {
  const { A, up, u } = c, core = c.kin('thing', 'column', 'node', 'move')[0], calls = c.kin('callout', 'label'); if (!core) return flow(c);
  const z = up ? [A.w * 0.8, A.h * (calls.length > 4 ? 0.46 : 0.54)] : [A.w * 0.46, A.h * 0.84], b = core.is === 'move' ? figure(c, core, A.cx, A.cy, ...z) : c.pic(core, A.cx, A.cy - (up ? 0 : 8), ...z, { g: c.grown(core.grow) }), X = b.x + b.w / 2, Y = b.y + b.h / 2;
  const to = calls.map((p, i) => anchor(c, core.id, p.to ?? p.id) ?? (() => { const a = -Math.PI / 2 + ((i + 0.5) / calls.length) * 2 * Math.PI; return [X + Math.cos(a) * b.w * 0.36, Y + Math.sin(a) * b.h * 0.36]; })());
  if (core.label && core.is !== 'move') c.say(core, b, ['below', 'above'], { size: Math.round(c.size.name * 1.2), tone: 'soft', weight: 400, width: A.w * 0.5 });
  if (up) {
    const by = calls.map((_, i) => i).sort((i, j) => to[i][1] - to[j][1]), half = Math.ceil(calls.length / 2);
    [by.slice(0, half), by.slice(half)].forEach((set, low) => {
      const per = set.length > 3 ? 2 : 3, rowsOf = []; for (let i = 0; i < set.length; i += per) rowsOf.push(set.slice(i, i + per)); rowsOf.forEach((row, k) => { const ord = [...row].sort((i, j) => to[i][0] - to[j][0]), cw = A.w / ord.length, y = low ? b.y + b.h + 44 + k * 46 : b.y - 30 - k * 46; ord.forEach((i, m) => { const x = A.x0 + cw * (m + 0.5), l = lines(c.text(calls[i].label), c.size.small, 600, cw - 10, 2) ?? [c.text(calls[i].label)]; c.write(calls[i].id, `${calls[i].id}:name`, l, x, low ? y : y - (l.length - 1) * c.size.small * 1.18, { size: c.size.small }); c.items.push({ t: 'lead', key: `${calls[i].id}:lead`, id: calls[i].id, d: poly([to[i], [x, low ? y - 16 : y + 7]]), x: r1(to[i][0]), y: r1(to[i][1]), tone: calls[i].tone ?? 'mint' }); c.own(calls[i].id, around(...to[i], 14)); }); });
    }); return;
  }
  const side = calls.map((_, i) => (to[i][0] < X ? 0 : 1)); for (let r = 0; r < 12; r++) { const L = side.filter((x) => !x).length, R = side.length - L; if (Math.abs(L - R) < 2) break; const from = L > R ? 0 : 1, pick = side.map((x, i) => i).filter((i) => side[i] === from).sort((i, j) => Math.abs(to[i][0] - X) - Math.abs(to[j][0] - X))[0]; side[pick] = 1 - from; }
  for (const k of [0, 1]) {
    const set = calls.map((_, i) => i).filter((i) => side[i] === k), dir = k ? 1 : -1, x = X + dir * (Math.max(b.w / 2, A.w * 0.17) + 64 * u), ys = spread(set.map((i) => to[i][1]), 62 * u, A.y0 + 16, A.y1 - 30), room = (k ? A.x1 - x : x - A.x0) - 8;
    set.forEach((i, m) => { const p = calls[i], y = ys[m], l = lines(c.text(p.label), c.size.name, 600, room, 2) ?? [c.text(p.label)]; c.write(p.id, `${p.id}:name`, l, x + dir * 10, y + 6 - (l.length - 1) * c.size.name * 0.6, { align: k ? 'start' : 'end' }); c.items.push({ t: 'lead', key: `${p.id}:lead`, id: p.id, d: poly([to[i], [x - dir * 34 * u, y], [x + dir * 2, y]]), x: r1(to[i][0]), y: r1(to[i][1]), tone: p.tone ?? 'mint' }); c.own(p.id, around(...to[i], 16)); });
  }
}

/* The body */
// Where each muscle is, in the box of 520 by 1100 of the figure: on the left of the picture and on the right.
const ON = {
  front: { abductors: [[166, 506], [354, 506]], adductors: [[242, 582], [274, 594]], biceps: [[130, 338], [390, 338]], calves: [[206, 846], [310, 846]], chest: [[206, 266], [314, 266]], core: [[234, 458], [282, 454]], forearms: [[90, 462], [430, 458]], 'front-delts': [[146, 234], [374, 234]], 'hip-flexors': [[210, 542], [310, 546]], obliques: [[190, 442], [330, 442]], quads: [[170, 602], [342, 590]], 'side-delts': [[110, 250], [406, 246]], tibialis: [[166, 866], [354, 866]], traps: [[194, 182], [330, 186]] },
  back: { calves: [[178, 830], [342, 830]], glutes: [[206, 514], [310, 514]], hamstrings: [[186, 642], [330, 642]], lats: [[190, 302], [310, 306]], 'lower-back': [[242, 430], [278, 430]], 'rear-delts': [[142, 230], [378, 230]], traps: [[226, 182], [290, 182]], triceps: [[126, 306], [390, 306]], 'upper-back': [[230, 250], [286, 250]] },
}, BACK = Object.keys(ON.back);
/** A movement: two poses of one figure, that the page swings between. */
function figure(c, p, cx, cy, bw, bh) { const m = has(MOVES, p.of) ? MOVES[p.of] : null; if (!m) return c.pic(p, cx, cy, bw, bh); const k = Math.min(bw / m.box[0], bh / m.box[1]), box = { x: cx - (m.box[0] * k) / 2, y: cy - (m.box[1] * k) / 2, w: m.box[0] * k, h: m.box[1] * k }; c.items.push({ t: 'move', key: p.id, id: p.id, of: p.of, k, x: r1(box.x), y: r1(box.y), w: box.w, h: box.h, tone: p.tone }); c.solid.push({ id: p.id, w0: 2, box: { x: box.x + box.w * 0.1, y: box.y, w: box.w * 0.8, h: box.h } }); c.spots.set(p.id, { box, q: m, k }); c.own(p.id, box); return box; }
function body(c) {
  const { A, up, u } = c, mus = c.kin('muscle'), move = c.kin('move')[0], back = (p) => BACK.includes(p.name), views = !mus.length ? ['front', 'back'] : ['front', 'back'].filter((v) => mus.some((p) => (v === 'back') === back(p))), one = views.length === 1;
  const perView = Math.max(0, ...views.map((v) => mus.filter((p) => (v === 'back') === back(p)).length)), pair = one && perView > 3, rowsN = pair ? Math.ceil(perView / 2) : perView, foot = rowsN * 40 * u + 18, fh = up ? Math.min(A.h - (move ? A.h * 0.27 : 4) - foot, A.w * (one ? 1.3 : 0.98)) : A.h * 1.02, fw = (fh * 520) / 1100, side = 176 * u, y = up ? A.y0 + (move ? A.h * 0.26 : 4) : A.y1 - fh + 6;
  if (move) { const q = up ? [A.w * 0.62, A.h * 0.25, A.cx, A.y0 + A.h * 0.125] : [A.w * 0.27, A.h * 0.8, A.x0 + A.w * 0.125, A.cy + 6], b = figure(c, move, q[2], q[3], q[0], q[1]); if (move.label) c.say(move, b, up ? ['right', 'left', 'below'] : ['below', 'above'], { tone: 'soft', weight: 400, width: 160 * u }); }
  const span = up ? A.w : A.w * (move ? 0.63 : 1), x0 = A.x1 - span, cx = (i) => (up ? A.x0 + (A.w * (i + 0.5)) / views.length : one ? (move ? x0 + span * 0.4 : A.cx - 60 * u) : A.x1 - Math.max(side + fw * 0.9, move ? 0 : span / 2) + (i ? 1 : -1) * fw * 0.45);
  views.forEach((v, i) => {
    const x = cx(i) - fw / 2; c.items.push({ t: 'body', key: `body-${v}`, id: null, view: v, x: r1(x), y: r1(y), w: fw, h: fh, decor: true }); c.solid.push({ w0: 3, box: { x: x + fw * 0.2, y, w: fw * 0.6, h: fh } });
    const set = mus.filter((p) => (v === 'back') === back(p)), dir = one ? 1 : i ? 1 : -1, k = fh / 1100, spot = (p) => { const q = ON[v][p.name] ?? ON.front[p.name] ?? ON.back[p.name], [mx, my] = dir > 0 ? q[1] : q[0]; return [x + mx * k, y + my * k]; };
    for (const p of mus) if (SIDES[v].includes(p.name)) c.items.push({ t: 'lit', key: `${p.id}-${v}`, id: p.id, view: v, name: p.name, level: p.level, x: r1(x), y: r1(y), w: fw, h: fh, tone: p.tone ?? 'mint' });
    if (up) { const y0 = y + fh + 22, gap = Math.min(42 * u, (A.y1 - y0 + 6) / Math.max(1, rowsN)), cw = A.w / (pair ? 2 : views.length); set.forEach((p, m) => { const lx = pair ? A.x0 + 6 + cw * (m % 2) : cx(i) - cw / 2 + 14, ty = y0 + gap * (pair ? Math.floor(m / 2) : m), l = lines(c.text(p.label) || p.name.replace('-', ' '), c.size.small, 600, cw - 18, 1) ?? [c.text(p.label)]; c.write(p.id, `${p.id}:name`, l, lx, ty, { size: c.size.small, align: 'start' }); c.items.push({ t: 'bar', key: `${p.id}:bar`, id: p.id, x: r1(lx), y: r1(ty + 10), w: r1(Math.min(cw - 34, 210 * u)), k: p.level, side: 1, thick: 4, tone: p.tone ?? 'mint', dim: 0 }); c.own(p.id, around(...spot(p), 26)); }); return; }
    const lx = cx(i) + dir * (fw * 0.43 + 40 * u), ys = spread(set.map((p) => spot(p)[1]), 64 * u, A.y0 + 20, A.y1 - 24);
    set.forEach((p, m) => { const q = spot(p), ty = ys[m], l = lines(c.text(p.label) || p.name.replace('-', ' '), c.size.name, 600, Math.max(80, (dir > 0 ? A.x1 - lx : lx - A.x0 - (move ? A.w * 0.24 : 0)) - 10), 2) ?? [c.text(p.label)], tone = p.tone ?? 'mint'; c.write(p.id, `${p.id}:name`, l, lx + dir * 8, ty + 1, { align: dir > 0 ? 'start' : 'end' }); c.items.push({ t: 'lead', key: `${p.id}:lead`, id: p.id, d: poly([q, [lx - dir * 26 * u, ty - 5], [lx, ty - 5]]), x: r1(q[0]), y: r1(q[1]), tone }); c.items.push({ t: 'bar', key: `${p.id}:bar`, id: p.id, x: r1(lx + dir * 9), y: r1(ty + 14 + (l.length - 1) * c.size.name * 1.18), w: r1(92 * u), k: p.level, side: dir, thick: 5 * u, tone, dim: 0 }); c.own(p.id, around(...q, 34)); });
  });
}

/* What time does */
const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
function grow(c) {
  const { A, up, u, s, time } = c, curves = c.kin('curve').filter((p) => s.sums.some((x) => x.id === p.sum) || s.dials.some((d) => d.id === p.sum)), thing = c.kin('thing', 'column', 'node')[0], big = c.kin('number')[0], marks = s.parts.filter((p) => p.when !== undefined && ['label', 'number', 'milestone'].includes(p.is) && p !== big); if (!time) { const g = c.kin('thing', 'node', 'column'); return g.length > 1 || !g.length ? (g.length ? scale(c) : flow(c)) : parts(c); }
  const has2 = Boolean(thing) && curves.length > 0, tw = up ? A.w * 0.66 : has2 ? A.w * 0.36 : A.w * 0.6, ground = A.y1 - 30, plotTop = up && has2 ? A.y0 + A.h * 0.56 : A.y0 + (up ? 100 : 34), x0 = A.x0 + (up ? 4 : 10), x1 = up ? A.x1 - 26 : !has2 ? A.x1 - 12 : A.x1 - tw - 34 * u, now = c.vals[time.id], end = c.until, X = (t) => mid(x0, x1, (t - time.min) / (end - time.min || 1));
  const dials = Object.fromEntries(s.dials.map((d) => [d.id, c.vals[d.id]])), ids = curves.map((p) => p.sum), run = (ts) => over(s, dials, c.data, time.id, ts, ids), K = 36, all = run([...Array(K + 1)].map((_, i) => mid(time.min, end, i / K))), done = run([...Array(K + 1)].map((_, i) => mid(time.min, now, i / K))), sane = (v) => (Number.isFinite(v) ? v : 0), top = Math.max(1e-9, ...all.flat().map(sane)), Y = (v) => ground - (Math.max(0, sane(v)) / top) * (ground - plotTop);
  c.decor({ t: 'ground', key: 'ground', x0: r1(up ? x0 : 0), x1: r1(up ? x1 : c.w), y: r1(ground) });
  for (let x = x0; x < x1; x += 24) c.solid.push({ w0: 14, box: { x, y: ground - 3, w: 24, h: 7 } }); // no word lies on the ground
  const step = NICE.find((k) => (end - time.min) / k <= (up ? 4 : 7)) ?? end, nowT = told(s, c.vals, time.id), nw = wide(nowT, c.size.small, 600) / 2 + 14; if (curves.length || !thing) { for (let t = Math.ceil(time.min / step) * step; t <= end + 1e-9; t += step) if (Math.abs(X(t) - X(now)) > nw + wide(String(t), c.size.small, 400) / 2) c.write(null, `tick${t}`, [String(t)], X(t), ground + 22, { size: c.size.small, weight: 400, tone: 'soft', decor: true }); c.items.push({ t: 'now', key: 'now', id: null, x: r1(X(now)), y0: r1(Math.min(Y(Math.max(0, ...curves.map((p) => c.vals[p.sum] ?? 0))), ground - 16)), y1: r1(ground), decor: true }); c.write(null, 'now:t', [nowT], keep(X(now), x0 + nw - 14, x1 - nw + 14), ground + 22, { size: c.size.small, weight: 600, decor: true }); }
  curves.forEach((p, i) => { const tone = p.tone ?? ['gold', 'sky', 'mint', 'rose'][i % 4], a = all.map((v, k) => [mid(x0, x1, k / K), Y(v[i])]), d = done.map((v, k) => [mid(x0, X(now), k / K), Y(v[i])]), e = d.at(-1); c.items.push({ t: 'curve', key: p.id, id: p.id, rest: poly(a), d: poly(d), area: `${poly(d)}L${r1(e[0])},${r1(ground)}L${r1(x0)},${r1(ground)}Z`, x: r1(e[0]), y: r1(e[1]), tone }); a.forEach((q, k) => { if (k % 2) c.solid.push({ w0: 16, box: { x: q[0] - 8, y: q[1] - 8, w: 16, h: 16 } }); }); c.own(p.id, { x: e[0] - 60, y: e[1] - 50, w: 120, h: 100 }); c.spots.set(p.id, { box: around(...e, 8) }); if (p.label) c.say(p, around(...e, 9), X(now) > (x0 + x1) / 2 ? ['nw', 'left', 'se', 'sw', 'ne', 'right', 'NW', 'below'] : ['ne', 'right', 'NE', 'se', 'nw', 'below'], { width: 170 * u, sub: big && big.value === p.sum ? '' : told(s, c.vals, p.sum), subTone: tone }); });
  if (thing) { const cx = up ? (has2 ? A.x1 - tw / 2 + 6 : A.cx) : has2 ? A.x1 - tw / 2 : A.x0 + A.w * 0.62, foot = up && has2 ? A.y0 + A.h * 0.47 : ground + 4, room = up ? (has2 ? A.h * 0.44 : A.h * 0.6) : A.h * 0.9, name = has(PROPS, thing.of) ? thing.of : known(thing.of), g = c.grown(thing.grow ?? curves[0]?.sum), z = PROPS[name]?.stages ? 1 : 0.35 + 0.65 * g; if (up && has2) c.decor({ t: 'stand', key: 'stand', x: r1(cx), y: r1(foot), rx: r1(tw * 0.42) }); const b = c.pic(thing, cx, foot, tw * z, room * z, { foot: true, g }); if (thing.label) c.say(thing, { ...b, y: b.y + b.h * (1 - Math.max(0.3, g)), h: b.h * Math.max(0.3, g) }, ['above', 'left', 'right'], { width: tw }); }
  if (big) { const y = A.y0 + (up ? 44 : 66) * u; c.number(big, A.x0, y); }
  const li = curves.reduce((a, _, i) => (sane(all.at(-1)[i]) > sane(all.at(-1)[a]) ? i : a), 0), lead1 = curves[li] ?? null;
  for (const p of marks) { const t = Number(String(p.when).match(/\d+(?:\.\d+)?/)?.[0] ?? NaN); if (!Number.isFinite(t) || !lead1) continue; if (t > end) continue; const v = run([t])[0][li], x = X(keep(t, time.min, end)), y = Y(v); c.items.push({ t: 'mark', key: p.id, id: p.id, x: r1(x), y: r1(y), y1: r1(ground), tone: p.tone ?? lead1.tone ?? 'gold' }); c.say(p, around(x, y, 8), ['nw', 'above', 'left', 'ne', 'NW', 'NE', 'se'], { width: 170 * u, text: p.is === 'number' ? told(s, c.vals, p.id) : c.text(p.label), sub: p.is === 'number' ? c.text(p.label) : '' }); c.own(p.id, around(x, y, 60)); }
  if (lead1) c.point = (t) => { const v = run([t])[0][li]; return around(X(keep(t, time.min, end)), Y(v), 90 * u); };
  return undefined;
}

/* The owner's own days */
function chart(c) {
  const { A, up, u } = c, all = c.kin('series').slice(0, 3), nums = c.kin('number'), n = all.length; if (!n) return nums.length ? undefined : flow(c); const strip = nums.length ? (up ? 74 : 92) * u : 0, bh = (A.h - strip) / n;
  nums.slice(0, up ? 2 : 4).forEach((p, i) => c.number(p, A.x0 + (A.w / Math.max(up ? 2 : 3, Math.min(4, nums.length))) * i, A.y0 + (up ? 30 : 40) * u, 'start', Math.round((up ? 28 : 42) * u)));
  all.forEach((p, i) => {
    let q = null; try { if (c.data?.h) q = make(cleanView({ show: [p.data], days: p.days, ...(p.by && { by: p.by }), ...(p.draw && { draw: { [p.data]: p.draw } }) }, c.data.h), c.data.h, c.data.d, c.data.worked ? { worked: c.data.worked } : {}).blocks.find((b) => b.t === 'chart'); } catch { /* nothing by that name */ }
    const y0 = A.y0 + strip + bh * i, tone = p.tone ?? ['mint', 'sky', 'gold'][i], name = c.text(p.label) || q?.word || p.data.replace(/^lift:/, '');
    if (!q || q.empty) { c.write(p.id, `${p.id}:name`, [name], A.x0, y0 + 26, { align: 'start' }); c.write(p.id, `${p.id}:none`, lines(q ? 'Nothing logged in that time' : c.data?.h ? 'Nothing by that name' : 'Getting your numbers', c.size.small, 400, A.w, 2) ?? [''], A.x0, y0 + 50, { align: 'start', size: c.size.small, weight: 400, tone: 'soft' }); return; }
    const top = 34, g = plot(q, A.w, Math.max(120, bh - top - 8), c.size.small * 0.62), dy = y0 + top; c.write(p.id, `${p.id}:name`, [name], A.x0, y0 + 20, { align: 'start' }); c.write(p.id, `${p.id}:sub`, lines([{ '₹': 'rupees', h: 'hours', l: 'litres', min: 'minutes' }[q.unit] ?? q.unit, q.when].filter(Boolean).join(', '), c.size.small, 400, A.w - wide(name, c.size.name, 600) - 30, 1) ?? [''], A.x0 + wide(name, c.size.name, 600) + 14, y0 + 20, { align: 'start', size: c.size.small, weight: 400, tone: 'soft' });
    c.items.push({ t: 'plot', key: p.id, id: p.id, x: A.x0, y: r1(dy), g, w: A.w, tone, on: q.points.map((x) => q.marks.some((m) => m.x === x.x)) }); g.axis.forEach((v) => c.write(p.id, `${p.id}:y${v.t}`, [v.t], A.x0 + g.l - 10, dy + v.y + 5, { size: c.size.small, weight: 400, tone: 'soft', align: 'end', soft: true })); g.names.forEach((m) => c.write(p.id, `${p.id}:x${m.t}`, [m.t], A.x0 + m.x, dy + g.high - 6, { size: c.size.small, weight: 400, tone: 'soft', soft: true }));
    for (const m of g.says) if (!m.hide) c.write(p.id, `${p.id}:m${m.i}`, [m.say], A.x0 + m.tx, dy + m.ty, { size: Math.round(c.size.name * 1.1), tone }); c.own(p.id, { x: A.x0, y: y0, w: A.w, h: bh });
  }); return undefined;
}

/* One on top of the other, or one behind the other */
function layers(c) {
  const { A, up, u, s } = c, all = c.kin('layer', 'node', 'branch'), n = all.length; if (!n) return flow(c); if (all.filter((p) => p.count > 1).length > 1) return network(c, all);
  const sw = up ? A.w * 0.5 : Math.min(A.w * 0.4, 430 * u), dy = sw * (n > 4 ? 0.2 : 0.23), thick = Math.min(24 * u, (A.h / n) * 0.18), gap = Math.min((A.h - dy * 1.1 - thick) / Math.max(1, n - 0.6), 170 * u), cx = up ? A.x0 + sw / 2 + 2 : A.x0 + A.w * 0.39, h = gap * (n - 1), y0 = A.cy + h / 2 - thick / 2 + (all.at(-1).of ? 22 * u : 0), lx = up ? A.x0 + sw + 26 : cx + sw / 2 + 80 * u, TONE = ['sky', 'mint', 'gold', 'rose'];
  // The first one is the one everything stands on.
  all.forEach((p, i) => { const y = y0 - gap * i, tone = p.tone ?? TONE[i % 4]; c.items.push({ t: 'slab', key: p.id, id: p.id, x: r1(cx), y: r1(y), w: r1(sw / 2), h: r1(dy / 2), thick: r1(thick), tone }); c.own(p.id, { x: cx - sw / 2, y: y - dy / 2, w: sw, h: dy + thick }); c.spots.set(p.id, { box: { x: cx - sw / 2, y: y - dy / 2, w: sw, h: dy + thick } });
    if (p.of && has(PROPS, p.of)) { const z = Math.min(gap - dy * 0.3 - thick - 4, 120 * u, sw * 0.34); if (z > 22) c.pic(p, cx, y + dy * 0.2, z * 1.5, z, { foot: true, key: `${p.id}:pic`, ghost: true }); }
    const l = lines(c.text(p.label), c.size.name, 600, A.x1 - lx - 6, 2) ?? [c.text(p.label)], ty = y + 2; c.items.push({ t: 'lead', key: `${p.id}:lead`, id: p.id, d: poly([[cx + sw / 2 - 4, y], [lx - 8, y]]), x: r1(cx + sw / 2 - 4), y: r1(y), tone }); c.write(p.id, `${p.id}:name`, l, lx, ty + 4 - (l.length - 1) * c.size.name * 0.5, { align: 'start' }); if (p.value !== undefined) c.write(p.id, `${p.id}:sub`, [told(s, c.vals, p.id)], lx, ty + 4 + c.size.name * (0.7 + l.length * 0.55), { align: 'start', size: c.size.small, weight: 400, tone: 'soft' }); });
  for (const l of s.links) c.link(l, { bend: 0.2 }); return undefined;
}
function network(c, all) {
  const { A, up, u, s } = c, n = all.length, pics = all.some((p) => p.of && has(PROPS, p.of)), pw = pics && !up ? A.w * 0.19 : 0, x0 = A.x0 + pw + (up ? 14 : 40 * u), x1 = A.x1 - (up ? 18 : 70 * u), X = (i) => (n < 2 ? A.cx : mid(x0, x1, i / (n - 1))), most = Math.max(...all.map((p) => p.count ?? 1)), under = up ? 42 : 36 * u, foot = A.y1 - (up ? 112 : 100 * u), head = A.y0 + (up && pics ? A.h * 0.2 : 6), step = Math.min((foot - head) / most, up ? 58 * u : 78 * u), cy = (head + foot) / 2, r = Math.min(step * 0.3, up ? 12 * u : 19 * u), dots = all.map((p, i) => [...Array(p.count ?? 1)].map((_, k) => [r1(X(i)), r1(cy + (k - ((p.count ?? 1) - 1) / 2) * step)]));
  all.forEach((p, i) => {
    const d = dots[i], tone = p.tone ?? ['ink', 'sky', 'mint', 'gold'][i % 4], box = { x: X(i) - r - 6, y: d[0][1] - r - 6, w: 2 * r + 12, h: d.at(-1)[1] - d[0][1] + 2 * r + 12 }; if (i) c.items.push({ t: 'web', key: `${all[i - 1].id}~${p.id}`, id: p.id, a: dots[i - 1], b: d, d: dots[i - 1].flatMap((q) => d.map((z) => `M${q[0]},${q[1]}L${z[0]},${z[1]}`)).join(''), tone });
    c.items.push({ t: 'cells', key: p.id, id: p.id, at: d, r: r1(r), tone, last: i === n - 1 }); c.spots.set(p.id, { box }); c.own(p.id, box); c.solid.push({ w0: 2, box });
    if (p.of && has(PROPS, p.of) && !i) { const z = up ? A.h * 0.17 : pw * 0.86; c.pic(p, up ? A.x0 + z * 0.55 : A.x0 + z / 2, up ? A.y0 + z / 2 : cy, z, z, { key: `${p.id}:pic` }); c.spots.set(p.id, { box }); }
    c.say(p, { x: X(i) - 4, y: foot + 2, w: 8, h: 4 }, ['below'], { width: up ? A.w / n - 4 : (A.w - pw) / n - 10, size: up ? c.size.small : c.size.name });
  });
  for (const l of s.links) { const i = all.findIndex((p) => p.id === l.from), j = all.findIndex((p) => p.id === l.to); if (j === i + 1) continue; if (i < 0 || j < 0) { c.link(l, {}); continue; } const a = [X(i), foot + under], b = [X(j), foot + under], low = foot + under + (up ? 40 : 44 * u), out = (X(j) - X(i)) * 0.12; c.link(l, { c: [a, [a[0] + out, low], [b[0] - out, low], b], tone: l.tone ?? (j < i ? 'rose' : 'mint'), sides: ['below', 'above'] }); }
}

/* As big as it is */
function scale(c) {
  const { A, up, u, s } = c, all = c.kin('thing', 'node', 'column', 'layer').slice(0, 8), n = all.length; if (!n) return flow(c); const LONG = ['m', 'cm', 'mm', 'km', 'ft', 'inches', 'inch', 'in', 'metres', 'light years'], v = all.map((p) => (p.value !== undefined ? c.value(typeof p.value === 'object' ? p.id : p.value) : typeof p.grow === 'string' ? c.value(p.grow) : NaN)), some = v.some((x) => x > 0), top = Math.max(...v.filter((x) => x > 0), 1e-9), long = all.some((p) => LONG.includes(p.unit)), f = v.map((x, i) => (some ? (x > 0 ? (long ? x / top : Math.sqrt(x / top)) : 0.05) : typeof all[i].size === 'number' ? all[i].size / Math.max(...all.map((p) => (typeof p.size === 'number' ? p.size : 1))) : 1));
  const per = up && n > 2 ? (n > 4 ? 3 : 2) : n, rowsOf = []; for (let i = 0; i < n; i += per) rowsOf.push(all.slice(i, i + per)); const rh = A.h / rowsOf.length;
  const shape = all.map((p) => { const q = PROPS[has(PROPS, p.of) ? p.of : known(p.of)]; return q ? q.box[0] / q.box[1] : 1; }), H = (rh - (up ? 78 : 96 * u)) * 0.96, gap = (up ? 14 : 34) * u;
  // One size for all of them: as large as the fullest row allows.
  const k = Math.min(...rowsOf.map((row, r) => { const from = r * per, w = sum(row.map((_, i) => Math.max(shape[from + i] * H * f[from + i], 0))); return Math.min(1, (A.w - gap * (row.length - 1)) / w); }));
  rowsOf.forEach((row, r) => {
    const from = r * per, ws = row.map((_, i) => shape[from + i] * H * f[from + i] * k), need = row.map((_, i) => Math.max(ws[i], (up ? 84 : 96) * u)), left = Math.max(0, A.w - sum(need)), g = Math.min(left / row.length, 90 * u), y = up ? A.y0 + rh * (r + 1) - 46 : Math.min(A.y1 - 58 * u, A.cy + (Math.max(...row.map((_, i) => H * f[from + i] * k * Math.min(1, (shape[from + i] * H * f[from + i] * k) / Math.max(1, ws[i])))) + 50 * u) / 2); let x = A.cx - (sum(need) + g * (row.length - 1)) / 2; c.decor({ t: 'ground', key: `ground${r}`, x0: up ? A.x0 : 0, x1: up ? A.x1 : c.w, y: r1(y) });
    row.forEach((p, i) => { const j = from + i, b = c.pic(p, x + need[i] / 2, y + 2, Math.max(8, ws[i]), Math.max(8, H * f[j] * k), { foot: true, orb: 0.5, g: PROPS[p.of]?.stages && some ? f[j] : 1 }); const t = p.value !== undefined ? (has(c.vals, p.id) ? told(s, c.vals, p.id) : typeof p.value === 'string' && has(c.vals, p.value) ? told(s, c.vals, p.value) : '') : ''; if (t) c.write(p.id, `${p.id}:n`, [t], x + need[i] / 2, b.y - 14, { size: Math.round((up ? 18 : 24) * u * (0.8 + 0.2 * f[j])), weight: 400, tone: p.tone ?? 'mint', count: { v: v[j] } }); c.say(p, { x: x + need[i] / 2 - 4, y: y - 4, w: 8, h: 12 }, ['below'], { width: need[i] + g * 0.8 }); x += need[i] + g; });
  }); if (some && !long) c.byArea = true; return undefined;
}

/* A place, as it was described */
function scene(c) {
  const { A, up, s } = c, gw = A.w / 16, gh = A.h / 9, k = up ? Math.min(gw * 1.6, gh * 1.05) : Math.min(gw, gh * 1.05), P = ([x, y]) => [A.x0 + x * gw, A.y0 + y * gh], ground = s.ground ?? null, depth = (p) => p.depth ?? 0; if (ground !== null) c.decor({ t: 'land', key: 'land', y: r1(A.y0 + ground * gh), w: c.w, h: c.h });
  const all = c.kin('thing', 'node', 'column', 'layer', 'milestone', 'branch', 'move'), wild = all.filter((p) => !p.at); all.sort((a, b) => depth(b) - depth(a)); const free = wild.map((_, i) => [((i + 0.5) / wild.length) * 16, 4.5]);
  for (const p of all) { const at = p.at ?? free[wild.indexOf(p)], z = (Array.isArray(p.size) ? Math.max(...p.size) : p.size ?? 3) * k, [x, y] = P(at); if (p.of === 'sea') { const left = x < A.cx, top = ground === null ? y : A.y0 + ground * gh, reach = z * (up ? 0.62 : 0.56), end = left ? x + reach : x - reach, box = { x: left ? Math.max(0, x - reach) : end, y: top - 8, w: Math.abs(end - (left ? Math.max(0, x - reach) : Math.min(c.w, x + reach))), h: 60 * c.u }; c.items.push({ t: 'water', key: p.id, id: p.id, x: r1(end), y: r1(top), w: c.w, h: c.h - top + 60, left, tone: 'sky' }); c.spots.set(p.id, { box }); c.own(p.id, box); if (p.label) c.write(p.id, `${p.id}:name`, [c.text(p.label)], keep(box.x + box.w / 2, A.x0 + 60, A.x1 - 60), top + 46 * c.u); continue; }
    if (p.is === 'move') { figure(c, p, x, y, z, z); if (p.label) c.say(p, c.boxes.get(p.id), ['below', 'above', 'right', 'left']); continue; } const q = PROPS[has(PROPS, p.of) ? p.of : known(p.of)], ph = q ? z * Math.min(1, q.box[1] / q.box[0]) : z * 0.5, pw = q ? z * Math.min(1, q.box[0] / q.box[1]) : z * 0.5, foot = y + ph / 2, land = ground === null ? null : A.y0 + ground * gh, down = land !== null && Math.abs(foot - land) < gh * 1.05, cx = keep(x, Math.min(A.cx, pw / 2 + (p.depth ? 0 : 6)), Math.max(A.cx, c.w - pw / 2 - (p.depth ? 0 : 6)));
    const b = c.pic(p, cx, down ? land + 3 : keep(y, A.y0 + ph / 2 - 30, Math.max(A.y0, A.y1 + 26 - ph / 2)), z, z, { foot: down, g: c.grown(p.grow), dim: depth(p) * 0.22 }); if (p.label || p.value !== undefined) c.say(p, b, ['below', 'above', 'right', 'left'], { width: Math.max(130, Math.min(b.w, 260)), sub: p.value !== undefined ? told(s, c.vals, p.id) : '', over: false }); }
  for (const l of s.links) c.link(l, { bend: 0.2, tone: c.byId.get(l.from)?.tone });
}

/** What a way of drawing has no place for: a number, a note, a shape or a moving light. It goes where there is room. */
function rest(c) {
  const { A, up, u, s } = c, gw = A.w / 16, gh = A.h / 9, P = ([x, y]) => [A.x0 + x * gw, A.y0 + y * gh], left = s.parts.filter((p) => !c.used.has(p.id)); let row = 0;
  for (const p of left) {
    const by = p.by && (c.spots.get(p.by)?.box ?? c.boxes.get(p.by));
    if (p.is === 'particles') { const box = (id) => c.spots.get(id)?.box ?? c.boxes.get(id), a = box(p.from), b = box(p.to), o = box(p.around); if (a || b || o) c.items.push({ t: 'dust', key: p.id, id: p.id, kind: p.kind, a: a && [a.x + a.w / 2, a.y + a.h / 2], b: b && [b.x + b.w / 2, b.y + b.h * (p.kind === 'coin' ? 0.94 : 0.5), b.w, b.h], o, tone: p.tone }); }
    else if (p.is === 'shape' || p.is === 'path') { const [x, y] = P(p.at ?? [8, 4.5]), z = Array.isArray(p.size) ? [p.size[0] * gw, p.size[1] * gh] : [(p.size ?? 2) * gw, (p.size ?? 2) * gw]; c.items.push({ t: p.is, key: p.id, id: p.id, x: r1(x), y: r1(y), w: r1(z[0]), h: r1(z[1]), of: p.of, d: p.d, turn: p.turn ?? 0, sides: p.sides, arc: p.arc, to: p.to && P(p.to), fill: p.fill, tone: p.tone ?? 'mint' }); const b = { x: x - z[0] / 2, y: y - z[1] / 2, w: z[0], h: z[1] }; c.own(p.id, b); if (p.label) c.say(p, b, ['below', 'above', 'right', 'left']); }
    else if (p.is === 'number') { const b = by ?? null; if (b) c.say(p, b, ['right', 'left', 'above', 'below'], { text: told(s, c.vals, has(c.vals, p.id) ? p.id : p.value), size: Math.round(c.size.name * 1.5), weight: 400, tone: p.tone ?? 'ink', sub: c.text(p.label) }); else { const at = p.at ? P(p.at) : [A.x1, A.y0 + (up ? 30 : 44) * u + row * (up ? 70 : 100) * u]; row += p.at ? 0 : 1; c.number(p, at[0], at[1], p.at ? 'middle' : 'end', Math.round(c.size.key * 0.72)); } }
    else if (['thing', 'node', 'move'].includes(p.is)) { const z = Math.min(A.w, A.h) * 0.2, at = p.at ? P(p.at) : [A.x1 - z * 0.6, A.y1 - z * (0.6 + row)]; row += p.at ? 0 : 1; const b = p.is === 'move' ? figure(c, p, ...at, z * 1.4, z * 1.4) : c.pic(p, ...at, z, z, { g: c.grown(p.grow) }); if (p.label) c.say(p, b, ['below', 'left', 'above', 'right']); }
    else if (p.label) { const at = p.at ? P(p.at) : null, b = by ?? (at ? around(...at, 4) : { x: A.x0, y: A.y1 - 30 - 34 * row, w: 4, h: 4 }); row += by || at ? 0 : 1; c.say(p, b, by ? ['right', 'left', 'above', 'below', 'ne', 'nw'] : at ? ['in', 'below', 'above'] : ['ne', 'right'], { weight: 400, tone: p.tone ?? 'ink', width: 230 * u }); }
  }
}

const FORM = { flow, cycle, road, compare, map, parts, body, grow, chart, layers, scale, scene };
/**
 * Everything to draw, placed: { items, boxes, clipped, overlaps, vals }. `at` are the sliders where they stand now, `data` the owner's rows.
 * boxes: where each part is, for a close look at it. clipped and overlaps: labels that are cut off or lie on each other, as [id] and [id, id]. Both should be empty.
 */
export function layout(s, o) {
  const c = kit(s, o); (FORM[s.form] ?? flow)(c); if (!['layers', 'cycle', 'scene', 'flow', 'grow', 'compare', 'body', 'road', 'chart', 'scale'].includes(s.form) || (s.form === 'grow' && !c.time)) for (const l of s.links) if (!c.items.some((i) => i.key === `${l.from}>${l.to}`)) c.link(l, { bend: 0.15 });
  rest(c); c.settle(); const words = c.items.filter((i) => i.t === 'txt'), clipped = [...c.lost, ...words.filter(({ box: b }) => b.x < -1 || b.y < -1 || b.x + b.w > c.w + 1 || b.y + b.h > c.h + 1).map((i) => i.id ?? i.key)], overlaps = [];
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i].box, b = words[j].box; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 3) overlaps.push([words[i].key, words[j].key]); }
  const f = s.focus && place(s, s.focus); return { items: c.items, boxes: c.boxes, clipped, overlaps, vals: c.vals, frame: c.A, size: c.size, byArea: Boolean(c.byArea), focus: f ? (f.time !== undefined ? c.point?.(f.time) ?? null : c.boxes.get(f.part.id) ?? null) : null };
}
