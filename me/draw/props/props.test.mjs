// node --test me/draw/props/props.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { SIDES } from '../../muscles.js';
import { ALIASES, MOVES, PROPS } from './index.js';

const TONES = new Set(['mint', 'sky', 'gold', 'rose', 'ink', 'dim', 'deep', 'glow', 'none']), SHAPES = ['d', 'c', 'r', 'l', 'e', 'poly', 'g'], KEYS = new Set([...SHAPES, 'fill', 'line', 'w', 'o', 'part', 'from', 'to', 'turn', 'about']);
const COUNT = { d: null, c: [3, 3], r: [4, 5], l: [4, 4], e: [4, 4] }, NEED = { M: 2, L: 2, C: 6, Q: 4, A: 7, Z: 0 };
const number = (n) => typeof n === 'number' && Number.isFinite(n), leaves = (bits) => bits.flatMap((b) => (b.g ? leaves(b.g) : [b]));

const commands = (d) => [...d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)].map(([, c, n]) => [c, n.trim() ? n.trim().split(/[\s,]+/).map(Number) : []]);
/** Points along an arc, the way SVG draws it. */
function arc([x1, y1], [rx, ry, turn, large, sweep, x2, y2]) {
  const f = (turn * Math.PI) / 180, c = Math.cos(f), s = Math.sin(f), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, a = c * dx + s * dy, b = c * dy - s * dx, over = Math.sqrt(Math.max(1, (a * a) / (rx * rx) + (b * b) / (ry * ry))), RX = rx * over, RY = ry * over;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (RX * RX * RY * RY - RX * RX * b * b - RY * RY * a * a) / (RX * RX * b * b + RY * RY * a * a || 1))), cx = (k * RX * b) / RY, cy = (-k * RY * a) / RX;
  const from = Math.atan2((b - cy) / RY, (a - cx) / RX); let way = Math.atan2((-b - cy) / RY, (-a - cx) / RX) - from; if (sweep && way < 0) way += 2 * Math.PI; if (!sweep && way > 0) way -= 2 * Math.PI;
  return Array.from({ length: 17 }, (_, i) => { const t = from + (way * i) / 16, X = cx + RX * Math.cos(t), Y = cy + RY * Math.sin(t); return [c * X - s * Y + (x1 + x2) / 2, s * X + c * Y + (y1 + y2) / 2]; });
}
function points(b) {
  if (b.c) return [[b.c[0] - b.c[2], b.c[1] - b.c[2]], [b.c[0] + b.c[2], b.c[1] + b.c[2]]];
  if (b.e) return [[b.e[0] - b.e[2], b.e[1]], [b.e[0] + b.e[2], b.e[1]], [b.e[0], b.e[1] - b.e[3]], [b.e[0], b.e[1] + b.e[3]]];
  if (b.r) return [[b.r[0], b.r[1]], [b.r[0] + b.r[2], b.r[1]], [b.r[0], b.r[1] + b.r[3]], [b.r[0] + b.r[2], b.r[1] + b.r[3]]];
  if (b.l) return [b.l.slice(0, 2), b.l.slice(2)];
  if (b.poly) return b.poly;
  let at = [0, 0], first = at; const out = [];
  for (const [c, n] of commands(b.d)) for (let i = 0; i < Math.max(1, n.length); i += NEED[c] || 1) {
    const q = n.slice(i, i + NEED[c]), p = at;
    if (c === 'Z') { at = first; continue; } if (c === 'A') out.push(...arc(p, q)); if (c === 'C' || c === 'Q') for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; out.push(c === 'C' ? [0, 1].map((j) => u ** 3 * p[j] + 3 * u * u * t * q[j] + 3 * u * t * t * q[2 + j] + t ** 3 * q[4 + j]) : [0, 1].map((j) => u * u * p[j] + 2 * u * t * q[j] + t * t * q[2 + j])); }
    at = q.slice(-2); out.push(at); if (c === 'M' && i === 0) first = at;
  }
  return out;
}
/** Every point of a drawing, with the groups turned. */
const all = (bits, place = (p) => p) => bits.flatMap((b) => {
  if (!b.g) return points(b).map((p) => place(p)); const f = ((b.turn ?? 0) * Math.PI) / 180, [x, y] = b.about ?? [0, 0], c = Math.cos(f), s = Math.sin(f); return all(b.g, ([X, Y]) => place([x + (X - x) * c - (Y - y) * s, y + (X - x) * s + (Y - y) * c]));
});
function good(b, where) {
  const shape = SHAPES.filter((k) => b[k] !== undefined); assert.equal(shape.length, 1, `${where}: one shape, not ${shape}`); for (const k of Object.keys(b)) assert.ok(KEYS.has(k), `${where}: ${k}`);
  for (const k of ['fill', 'line']) if (b[k] !== undefined) assert.ok(TONES.has(b[k]), `${where}: ${k} ${b[k]}`);
  if (b.from !== undefined || b.to !== undefined) assert.ok(b.from >= 0 && b.to <= 1 && b.from < b.to, `${where}: grows from ${b.from} to ${b.to}`); if (b.part !== undefined) assert.match(b.part, /^[a-z][a-z0-9-]*$/);
  if (b.about) assert.ok(b.about.length === 2 && b.about.every(number), where);
  if (b.g) { assert.ok(b.g.length, `${where}: an empty group`); if (b.turn !== undefined) assert.ok(number(b.turn) && b.about, `${where}: turns about a point`); b.g.forEach((x, i) => good(x, `${where}.${i}`)); return; }
  assert.ok(b.fill || b.line, `${where}: neither fill nor line`); if (b.line) assert.ok(b.w >= 0.4 && b.w <= 14, `${where}: width ${b.w}`); if (b.o !== undefined) assert.ok(b.o > 0 && b.o <= 1 && !(b.fill && b.line), `${where}: opacity is for a fill or a line`);
  if (b.d) { const list = commands(b.d); assert.equal(list[0][0], 'M', where); for (const [c, n] of list) { assert.ok(c in NEED, `${where}: command ${c}`); assert.ok(NEED[c] ? n.length && n.length % NEED[c] === 0 && n.every(number) : !n.length, `${where}: ${c}${n}`); } }
  else if (b.poly) assert.ok(b.poly.length > 2 && b.poly.flat().every(number), where); else { const [lo, hi] = COUNT[shape[0]], v = b[shape[0]]; assert.ok(v.length >= lo && v.length <= hi && v.every(number), `${where}: ${shape[0]} ${v}`); }
}
/** What sticks out, and how far on each side. */
const outside = (list, [w, h], slack, where) => { const x = list.map((p) => p[0]), y = list.map((p) => p[1]), far = [-Math.min(...x), -Math.min(...y), Math.max(...x) - w, Math.max(...y) - h]; return far.some((n) => n > slack) ? [`${where}: ${['left', 'top', 'right', 'bottom'].flatMap((n, i) => (far[i] > slack ? [`${far[i].toFixed(1)} ${n}`] : [])).join(', ')}`] : []; };

test('there are enough, and each has what the page needs', () => {
  assert.ok(Object.keys(PROPS).length >= 90); for (const n of ['coin', 'coins', 'tree', 'money-tree', 'phone', 'robot', 'database', 'document', 'magnifier', 'brain', 'runner', 'barbell', 'shoe', 'egg', 'house']) assert.ok(PROPS[n], n);
  for (const [name, p] of Object.entries(PROPS)) { assert.match(name, /^[a-z][a-z0-9-]*$/); assert.ok(p.box.length === 2 && p.box.every((n) => n >= 60 && n <= 230), `${name}: box ${p.box}`); assert.ok(p.tags.length && p.tags.every((t) => /^[a-z]+$/.test(t)), `${name}: tags`); assert.ok(Object.keys(p.anchors).length, `${name}: anchors`); }
});
test('every bit of every drawing is one the page can draw', () => { const many = []; for (const [name, p] of Object.entries(PROPS)) { p.bits.forEach((b, i) => good(b, `${name}.${i}`)); const n = leaves(p.bits).length; if (n < 6 || n > 60) many.push(`${name}: ${n} bits`); } assert.deepEqual(many, []); });
test('nothing sticks out of its box', () => { assert.deepEqual(Object.entries(PROPS).flatMap(([name, p]) => [...outside(all(p.bits), p.box, 1, name), ...outside(Object.values(p.anchors), p.box, 0, `${name} anchor`)]), []); });
test('a drawing that grows begins small and ends whole', () => { for (const [name, p] of Object.entries(PROPS)) { const f = (bits) => bits.flatMap((b) => [...(b.from === undefined ? [] : [b]), ...(b.g ? f(b.g) : [])]), g = f(p.bits); if (p.stages) assert.ok(g.length && Math.min(...g.map((b) => b.from)) < 0.35 && Math.max(...g.map((b) => b.to)) > 0.85, name); else assert.equal(g.length, 0, `${name} grows, so it needs stages`); } });
test('other words lead to a drawing or a movement', () => { for (const [word, name] of Object.entries(ALIASES)) { assert.equal(word, word.toLowerCase()); assert.ok(PROPS[name] || MOVES[name], `${word}: ${name}`); assert.ok(!PROPS[word] && !MOVES[word], `${word} is a name itself`); } for (const [w, n] of [['cellphone', 'phone'], ['idea', 'bulb'], ['compound interest', 'money-tree'], ['smartwatch', 'watch'], ['search', 'magnifier'], ['bench press', 'bench']]) assert.equal(ALIASES[w], n); });

test('a movement stays in its box, in every moment', () => { const spin = (bits, t) => bits.map((b) => (b.g ? { ...b, turn: t.shift(), g: spin(b.g, t) } : b)); assert.deepEqual(Object.entries(MOVES).flatMap(([name, m]) => m.frames.flatMap((f, i) => outside(all(spin(m.poses[0], [...f])), m.box, 1, `${name} ${i}`)).concat(m.anchors.flatMap((a) => outside(Object.values(a), m.box, 0, `${name} anchor`)))), []); });
const groups = (bits) => bits.flatMap((b) => (b.g ? [b, ...groups(b.g)] : [])), still = (bits) => bits.map((b) => (b.g ? { ...b, turn: 0, g: still(b.g) } : b));
test('a movement has two poses with the same bits, and only the turns differ', () => {
  assert.deepEqual(Object.keys(MOVES).sort(), ['bench', 'curl', 'deadlift', 'lunge', 'plank', 'press', 'pullup', 'row', 'run', 'squat']);
  for (const [name, m] of Object.entries(MOVES)) {
    assert.equal(m.poses.length, 2); m.poses.forEach((p, k) => { p.forEach((b, i) => good(b, `${name} ${k}.${i}`)); }); assert.ok(leaves(m.poses[0]).length <= 90, `${name}: ${leaves(m.poses[0]).length} bits`);
    assert.deepEqual(still(m.poses[0]), still(m.poses[1])); assert.notDeepEqual(m.poses[0], m.poses[1]);
    const n = groups(m.poses[0]).length; for (const f of m.frames) assert.ok(f.length === n && f.every(number), name); assert.deepEqual(groups(m.poses[0]).map((g) => g.turn), m.frames[0]); assert.deepEqual(groups(m.poses[1]).map((g) => g.turn), m.frames[m.loop ? m.frames.length / 2 : m.frames.length - 1]);
    // No limb goes the long way round between two moments
    m.frames.forEach((f, k) => { const g = m.frames[k + 1] ?? (m.loop ? m.frames[0] : f); f.forEach((t, i) => assert.ok(Math.abs(t - g[i]) < 75, `${name}: ${t} to ${g[i]}`)); });
  }
});
test('the muscles that work are lit on the figure', () => { const known = new Set([...SIDES.front, ...SIDES.back]); for (const [name, m] of Object.entries(MOVES)) { const seen = new Set(leaves(m.poses[0]).filter((b) => b.fill === 'mint').map((b) => b.part)); assert.ok(m.works.length); for (const w of m.works) { assert.ok(known.has(w), `${name}: ${w}`); if (w !== 'adductors' && !(name === 'pullup' && w === 'biceps')) assert.ok(seen.has(w), `${name}: ${w} can't be seen`); } } });
test('the technique is right', () => {
  const at = (m) => MOVES[m].anchors, middle = (a) => a.foot[0] + 5.7;
  for (const m of ['squat', 'deadlift', 'press']) for (const a of at(m)) assert.ok(Math.abs(a.bar[0] - middle(a)) < 7, `${m}: the bar stays over the middle of the foot`);
  assert.ok(at('squat')[1].hip[1] >= at('squat')[1].knee[1], 'a squat goes to parallel or below'); assert.ok(at('squat')[1].knee[0] > at('squat')[1].foot[0], 'knees go forward');
  const [low] = at('deadlift'); assert.ok(low.hip[1] < low.knee[1] && low.hip[1] > low.shoulder[1], 'the hips start between the knees and the shoulders'); assert.ok(low.shoulder[0] >= low.bar[0], 'the shoulders start over the bar');
  const [chest, up] = at('bench'); assert.ok(chest.bar[0] - chest.shoulder[0] > 12 && Math.abs(up.bar[0] - up.shoulder[0]) < 5, 'the bar goes from the lower chest to over the shoulders');
  const [, deep] = at('lunge'); assert.ok(Math.abs(deep.knee[0] - deep.foot[0]) < 9 && Math.abs(deep.knee[1] - deep.hip[1]) < 8, 'the front shin is upright and the thigh level');
  const [, line] = at('plank'), slope = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]); assert.ok(Math.abs(slope(line.shoulder, line.hip) - slope(line.hip, line.knee)) < 0.05, 'a plank is one straight line');
});
test('it stays small', () => { const files = fs.readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.js')), text = files.map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join(''), kb = gzipSync(text).length / 1024; assert.ok(kb < 120, `${kb.toFixed(0)} KB zipped`); assert.ok(!/<[a-z]|url\(|https?:/i.test(text), 'no markup and no addresses'); });
