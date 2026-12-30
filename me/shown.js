// The page Jarvis puts together, without the drawing: what is on it, where each mark and label goes, and how a number is written.
// Every number comes from make() in view.js. Nothing here works one out.
import { Unclear, clean, make, say } from './view.js';
import { worked } from './muscles.js';

export const isShown = (p) => Boolean(p?.view && typeof p.view === 'object' && Array.isArray(p.view.show) && p.view.show.length);
/** Everything on the page, or why it can't be drawn. The dashboard keeps older habits apart, and a page may cover them too. */
export function shown(view, h, d) {
  try { const v = clean(view, h); return { ...make(v, { ...h, habits: [...h.habits, ...(h.earlier ?? [])] }, d, { worked }), view: v }; } catch (e) { return { why: e instanceof Unclear ? e.message.replace('"lift:', '"') : 'This page can’t be drawn right now.' }; }
}

/* Words and numbers */
const way = (o) => { const f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }); return (day) => f.format(new Date(day)); };
export const short = way({ day: 'numeric', month: 'short' }), month = way({ month: 'short' }), full = way({ month: 'long', year: 'numeric' });
/** 5:32 for minutes. */
export const clock = (min) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const plain = (y, c) => (c.clock ? clock(y) : say(y, c.digits));
export const amount = (y, c) => (c.unit === '₹' ? `₹${plain(y, c)}` : `${plain(y, c)}${c.unit ? ` ${c.unit}` : ''}`);
/** A day, or the week or the month that began on it. */
export const spot = (x, by) => (by === 'week' ? `week of ${short(x)}` : by === 'month' ? full(x) : short(x));
/** What one point says: its value, when, and that it isn't over yet. */
export const point = (p, c) => [p.y === null ? 'Not logged' : amount(p.y, c), `${spot(p.x, c.by)}${p.part ? ', so far' : ''}`];
const UNITS = { '₹': 'rupees', h: 'hours', l: 'litres', min: 'minutes' };
/** The unit beside a chart's name: what one bar or point stands for. */
export const unitOf = (c) => {
  const u = UNITS[c.unit] ?? c.unit; if (c.by === 'day') return c.draws === 'bars' ? `${u} a day`.trim() : u;
  if (c.how === 'average a day') return `${u} a day, average of the ${c.by}`.trim();
  return c.how ? `${u}, ${c.how} of the ${c.by}` : `${u} a ${c.by}`.trim();
};
/** A sentence whose numbers stay beside their units when it breaks. */
export const kept = (s) => s.replace(/(\d) (?=(?:kg|kcal|km|min\/km|cm|g|h|l|sets?|of)\b)/g, '$1\u00a0');
export const target = (c) => `target ${amount(c.goal, c)}${c.less ? ' at most' : ''}`;
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

const NUM = /\d[\d,]*(?:\.\d+)?(?::\d\d)?/g, worth = (s) => { const [a, b] = s.split(':'); return b ? Number(a) * 60 + Number(b) : Number(a.replaceAll(',', '')); };
/** The way from one text to another while its numbers count: "101 kg" to "104 kg" goes by "103 kg". Other words are there at once. */
export function roll(a, b, k) {
  const x = a.match(NUM) ?? []; if (k >= 1 || !x.length || a.replace(NUM, '#') !== b.replace(NUM, '#')) return b; let i = 0;
  return b.replace(NUM, (t) => { const from = worth(x[i++]), v = from + (worth(t) - from) * k, n = (t.split('.')[1] ?? '').length; return t.includes(':') ? clock(v / 60) : v.toLocaleString('en-IN', { minimumFractionDigits: n, maximumFractionDigits: n }); });
}

/* The choices above the charts */
const SPANS = [[30, '30 days'], [90, '3 months'], [180, '6 months'], [365, '12 months']], STEPS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];
/** What can be changed, each with the view it leads to. A length nobody can pick here, such as "this month", comes first and is the one that's on. */
export function ways(page) {
  const { span, days, from, to, ...rest } = page.view, now = page.when.replace(/^in the last /, ''), by = page.view.by ?? page.blocks.find((b) => b.t === 'chart')?.by;
  const time = SPANS.map(([n, name]) => ({ name, on: name === now, view: { ...rest, days: n } }));
  return { time: time.some((x) => x.on) ? time : [{ name: cap(now), on: true, view: page.view }, ...time], by: by ? STEPS.map(([k, name]) => ({ name, on: k === by, view: { ...page.view, by: k } })) : [] };
}

/* A chart */
/** Round numbers for the axis, about four of them, or three on a low chart. Minutes go by halves and quarters. */
export function ticks(lo, hi, minutes, n = 3) {
  const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), step = minutes && raw < 5 ? [0.25, 0.5, 1, 2, 5].find((s) => s >= raw) : [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw * 0.999), out = [];
  // A value that never changes gets a step on both sides, so its line runs through the middle.
  const flat = lo === hi ? step : 0, from = Math.floor(lo / step + 1e-6) * step - flat;
  for (let v = lo >= 0 ? Math.max(0, from) : from; ; v += step) { out.push(Math.round(v * 1000) / 1000); if (v >= hi + flat - step / 1e6) return out; }
}
/** The names under a chart: months for a long time, days for a short one, and never closer than they can be read. */
export function names(points, by, X, letter = 8, bars = false) {
  const n = points.length, last = n - 1, long = bars && by === 'week' ? n > 16 : n > 1 && (Date.parse(points[last].x) - Date.parse(points[0].x)) / 86400000 > 75, all = [];
  if (by === 'month') points.forEach((p, i) => all.push({ x: X(i), t: month(p.x) }));
  else if (long) points.forEach((p, i) => {
    const m = p.x.slice(0, 7); if (!i || m === points[i - 1].x.slice(0, 7)) return;
    const before = Date.parse(points[i - 1].x), first = Date.parse(`${m}-01`), k = (first - before) / (Date.parse(p.x) - before);
    all.push({ x: bars ? X(i) : X(i - 1) + (X(i) - X(i - 1)) * k, t: month(p.x) });
  });
  else {
    const wide = X(last) - X(0), fit = Math.max(1, Math.min(n - 1, Math.floor(wide / (letter * 10.5)), 6)), gap = Math.max(1, Math.ceil(last / fit));
    for (let i = last; i >= 0; i -= gap) all.unshift({ x: X(i), t: short(points[i].x) });
  }
  const out = []; for (const q of all.reverse()) if (!out.length || out.at(-1).x - q.x >= ((q.t.length + out.at(-1).t.length) / 2) * letter + 6) out.push(q);
  return out.reverse();
}
const r1 = (v) => Math.round(v * 10) / 10;
/** A chart's shape in a box of w by high: the axis, where each point is, the path to draw and where its few labels go. `letter` is how wide one is, at most, and `named` leaves a row for the name of the target line. */
export function plot(c, w, high, letter = 8, named = c.goal !== null) {
  const { points } = c, bars = c.draws === 'bars', n = points.length, ys = points.filter((p) => p.y !== null).map((p) => p.y).concat(c.goal ?? []);
  const big = 1 + (letter / 8 - 1) / 2, t = Math.round((named ? 48 : 28) * big), b = Math.round(32 * big), down = Math.round(24 * big);
  const axis = ticks(bars ? 0 : Math.min(...ys), Math.max(...ys, bars ? (c.digits ? 0.1 : 1) : -Infinity), c.clock, high - t - b < 130 ? 2 : 3), hi = axis.at(-1), write = (v) => (c.clock ? clock(v) : say(v, 3));
  // The side of a line that its label goes on: away from where the line comes from. A lowest point gets one more step under it when it needs that room.
  const under = (i) => { const by = [points[i - 1], points[i + 1]].filter(Boolean); return !bars && by.length > 0 && by.reduce((s, p) => s + p.y, 0) / by.length > points[i].y; }, step = axis[1] - axis[0];
  if (axis[0] >= step && c.marks.some((m) => under(points.findIndex((p) => p.x === m.x)) && ((m.y - axis[0]) / (hi - axis[0])) * (high - t - b) < down + 2)) axis.unshift(axis[0] - step);
  const lo = axis[0], l = Math.max(34, 14 + letter * Math.max(...axis.map((v) => write(v).length))), r = bars ? 6 : 18, wide = w - l - r, slot = wide / n, bw = Math.max(1.5, Math.min(24, slot > 6 ? slot - 3 : slot * 0.75));
  const first = Date.parse(points[0].x), all = Date.parse(points[n - 1].x) - first, X = (i) => r1(bars ? l + slot * (i + 0.5) : n === 1 ? l + wide / 2 : l + ((Date.parse(points[i].x) - first) / all) * wide), Y = (v) => r1(t + (1 - (v - lo) / (hi - lo || 1)) * (high - t - b)), floor = Y(lo);
  const at = points.map((p, i) => ({ x: X(i), y: p.y === null ? null : Y(p.y) })), line = bars ? '' : at.map((q, i) => `${i ? 'L' : 'M'}${q.x},${q.y}`).join('');
  const bar = ({ x, y }) => { const k = Math.min(4, bw / 2, floor - y); return `M${r1(x - bw / 2)},${floor}V${r1(y + k)}q0,${r1(-k)} ${r1(k)},${r1(-k)}h${r1(bw - 2 * k)}q${r1(k)},0 ${r1(k)},${r1(k)}V${floor}Z`; };
  // Each label sits on the side the line doesn't come from, and stays inside the box. Over the last bar it keeps off a higher one before it.
  const says = c.marks.map((m) => {
    const i = points.findIndex((p) => p.x === m.x), q = at[i], half = (m.say.length * letter) / 2, high = bars && i === n - 1 && i > 0 && at[i - 1].y !== null && at[i - 1].y < q.y, tx = Math.min(Math.max(q.x, l + half + 4, high ? at[i - 1].x + bw / 2 + half + 5 : 0), w - half - 2);
    // Over a bar it clears the taller ones beside it, and a thin stem says which bar it's about.
    const top = bars ? Math.min(...at.filter((z) => z.y !== null && Math.abs(z.x - tx) < half + bw / 2).map((z) => z.y)) : q.y;
    return { i, say: m.say, x: q.x, y: q.y, top, up: !under(i) || q.y + down + 2 > floor, tx };
  });
  if (says.length === 2 && says[0].up === says[1].up && Math.abs(says[0].tx - says[1].tx) < ((says[0].say.length + says[1].say.length) / 2) * letter + 6 && Math.abs(says[0].y - says[1].y) < 20) says[1].hide = true;
  // A label never lies on the target line: it steps over it, or under it.
  const mid = c.goal === null ? null : Y(c.goal), clear = (y, up) => Math.max(14, mid === null || Math.abs(y - 5 - mid) > 11 * big ? y : up ? mid - 8 : mid + 18 * big);
  return { l, r, t, b, w, high, floor, at, line, area: line && `${line}L${at[n - 1].x},${floor}L${at[0].x},${floor}Z`, bars: bars ? at.map((q) => (q.y === null || q.y >= floor ? '' : bar(q))) : [], axis: axis.filter((_, i) => (floor - t) / (axis.length - 1) > 20 * big || !((axis.length - 1 - i) % 2)).map((v) => ({ y: Y(v), t: write(v) })), names: names(points, c.by, X, letter, bars).map((q) => ({ t: q.t, x: Math.min(Math.max(q.x, l + (q.t.length * letter) / 2 - 8), w - (q.t.length * letter) / 2) })), goal: mid,
    says: says.map((s) => { const ty = Math.round(clear(s.up ? s.top - 13 : s.y + down, s.up)); return { ...s, ty, stem: bars && s.y - ty > 24 ? [s.y - 4, ty + 5] : null }; }) };
}
export const nearest = (xs, x) => xs.reduce((k, v, i) => (Math.abs(v - x) < Math.abs(xs[k] - x) ? i : k), 0);
/** The first chart as one small line, for a card: 0 to 1 on both sides, with nothing where nothing was logged. */
export function spark(page) {
  const c = page.blocks?.find((b) => b.t === 'chart' && !b.empty), list = c?.points.filter((p) => p.y !== null) ?? []; if (list.length < 2) return null;
  const ys = list.map((p) => p.y), lo = c.draws === 'bars' ? 0 : Math.min(...ys), hi = Math.max(...ys), a = Date.parse(list[0].x), z = Date.parse(list.at(-1).x);
  return list.map((p) => [(Date.parse(p.x) - a) / (z - a), hi === lo ? 0.5 : (p.y - lo) / (hi - lo)]);
}
/** The pages in the order of the list: pinned, then the ones made of charts, then the rest. Within each as they came. */
export const inOrder = (pages) => { const rank = (p) => (p.pinned ? 0 : isShown(p) ? 1 : 2); return pages.map((p, i) => [p, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]); };
