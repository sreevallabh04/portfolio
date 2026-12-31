// node --test me/draw/layout.test.mjs. Every number here is made up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MOVES, PROPS } from './all.js';
import { along, frame, layout, spread } from './layout.js';
import { FORMS, READY, apply, clean, simple, simpler } from './scene.js';
import { lines, wide } from './type.js';

const SCREENS = [[1333, 800], [390, 844], [1440, 900], [800, 1333], [360, 740]], scene = (id) => clean({ ...READY.find((r) => r.id === id).scene, done: true }), numbers = (l) => { for (const i of l.items) for (const [k, v] of Object.entries(i)) { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${i.t} ${i.key}: ${k} is ${v}`); if (typeof v === 'string') assert.doesNotMatch(v, /NaN|undefined|Infinity/, `${i.t} ${i.key}: ${k}`); } };
const fits = (s, at, what) => { for (const [w, h] of SCREENS) { const l = layout(s, { w, h, at }); assert.deepEqual([l.clipped, l.overlaps], [[], []], `${what} at ${w} by ${h}`); numbers(l); } };
test('every ready drawing fits on every screen: no label cut off, and none on another', () => { for (const r of READY) fits(scene(r.id), {}, r.id); });
test('and with every slider at either end', () => { for (const r of READY) { const s = scene(r.id); for (const d of s.dials) for (const v of [d.min, d.max, d.min + (d.max - d.min) * 0.33]) fits(s, { [d.id]: v }, `${r.id}, ${d.id} ${v}`); } });
test('every ready drawing in the other forms still draws, whatever comes out', () => { for (const r of READY) for (const form of FORMS) for (const [w, h] of SCREENS.slice(0, 2)) numbers(layout({ ...scene(r.id), form }, { w, h })); });
test('a plain drawing fits, with any number of points', () => { const P = ['Pick the berries', 'Dry them in the sun', 'Roast', 'Grind it just before you brew', 'Brew', 'Pour', 'Drink']; for (const f of ['flow', 'cycle', 'road', 'map', 'layers']) for (let n = 2; n <= 7; n++) fits(simple('How coffee is made', f, P.slice(0, n)), {}, `${f} of ${n}`); });
test('fewer parts fit as well', () => { for (const r of READY) fits(simpler(scene(r.id)), {}, `simpler ${r.id}`); });
test('nothing at all, and only strange things, don’t break it', () => { for (const [w, h] of [...SCREENS, [200, 200], [3000, 400]]) for (const form of FORMS) { numbers(layout({ v: 1, title: '', form, dials: [], sums: [], steps: [], parts: [], links: [] }, { w, h })); numbers(layout(clean({ form, parts: [{ id: 'a', is: 'label', label: 'x' }, { id: 'b', is: 'number', value: 'nothing' }, { id: 'c', is: 'curve', sum: 'x' }, { id: 'd', is: 'particles' }, { id: 'e', is: 'callout', to: 'x' }, { id: 'f', is: 'thing', of: 'no-such-thing' }], links: [{ from: 'a', to: 'zz' }, { from: 'a', to: 'f' }] }), { w, h })); } });

test('what is there keeps its name when something is added or changed, so it glides', () => {
  const s = scene('rag'), keys = (x) => layout(x, { w: 1333, h: 800 }).items.map((i) => `${i.t} ${i.key}`), a = keys(s), b = keys(apply(s, { put: { id: 'check', is: 'node', label: 'You check it', of: 'magnifier' } })); for (const k of a) assert.ok(b.includes(k), k); assert.ok(b.length > a.length);
  const m = scene('compound'), at = (years) => layout(m, { w: 1333, h: 800, at: { years } }).items.filter((i) => i.t === 'curve').map((i) => i.d.match(/[ML]/g).length); assert.deepEqual(at(5), at(25)); assert.deepEqual(keys(m).filter((k) => k.startsWith('pic')), ['pic tree']);
});
test('a slider moves what it’s about', () => {
  const m = scene('compound'), at = (o) => layout(m, { w: 1333, h: 800, at: o }), tree = (l) => l.items.find((i) => i.t === 'pic').g, dot = (l) => l.items.find((i) => i.key === 'line').x, big = (l) => l.items.find((i) => i.key === 'total:n').lines[0];
  assert.ok(tree(at({ years: 5 })) < tree(at({ years: 20 }))); assert.equal(tree(at({ years: 0 })), 0); assert.equal(tree(at({ years: 40 })), 1); assert.ok(tree(at({ monthly: 10000 })) > tree(at({})), 'more money, bigger tree'); assert.ok(dot(at({ years: 5 })) < dot(at({ years: 20 }))); assert.equal(big(at({ years: 20 })), '₹50 lakh'); assert.equal(big(at({ monthly: 10000 })), '₹99.9 lakh');
});
test('a close look knows where to look', () => { const s = scene('compound'), b = layout(apply(s, { focus: 'y10' }), { w: 1333, h: 800 }).focus, t = layout(apply(s, { focus: 'y15' }), { w: 1333, h: 800 }).focus; assert.ok(b.w > 0 && t.x > b.x); assert.equal(layout(s, { w: 1333, h: 800 }).focus, null); });
test('in a comparison the better one is marked: more screen, but less weight', () => { const l = layout(scene('phones'), { w: 1333, h: 800 }), dim = (k) => l.items.find((i) => i.key === k).dim; assert.deepEqual([dim('screen:bar0'), dim('screen:bar1'), dim('weight:bar0'), dim('weight:bar1')], [1, 0, 0, 1]); });
test('things are as big as their numbers: an amount by its area, a length by its length', () => {
  const size = (unit) => { const l = layout(clean({ form: 'scale', parts: [{ id: 'a', is: 'thing', of: 'coins', value: 1, unit }, { id: 'b', is: 'thing', of: 'coins', value: 4, unit }] }), { w: 1333, h: 800 }).items.filter((i) => i.t === 'pic').map((i) => i.w); return size.round(l[1] / l[0]); }; size.round = (n) => Math.round(n * 100) / 100; assert.equal(size('kg'), 2); assert.equal(size('m'), 4);
});
test('the owner’s days as a chart, and nothing made up when there are none', () => {
  const d = '2026-12-30', at = (n) => new Date(Date.parse(d) - n * 86400000).toISOString().slice(0, 10), h = { workouts: [], foods: [], measures: Array.from({ length: 40 }, (_, i) => ({ day: at(i), kind: 'sleep_h', value: String(6 + (i % 5) * 0.4) })), habits: [], money: [], studies: [], items: [], targets: { sleep_h: 7 } }, s = clean({ form: 'chart', parts: [{ id: 's', is: 'series', data: 'sleep', days: 30 }, { id: 'n', is: 'number', value: { data: 'sleep', take: 'avg', days: 30 }, label: 'a night' }], done: true });
  for (const [w, y] of SCREENS) { const l = layout(s, { w, h: y, data: { h, d } }); assert.ok(l.items.some((i) => i.t === 'plot')); assert.deepEqual([l.clipped, l.overlaps], [[], []], `${w}`); } const none = layout(s, { w: 1333, h: 800 }); assert.ok(!none.items.some((i) => i.t === 'plot')); assert.ok(none.items.some((i) => i.lines?.[0] === '–'));
});

test('texts are measured, and break evenly', () => { assert.ok(wide('Your documents', 17, 600) > 120 && wide('Your documents', 17, 600) < 132); assert.deepEqual(lines('Meaning as numbers', 17, 600, 100, 2), ['Meaning as', 'numbers']); assert.equal(lines('Incomprehensibilities', 17, 600, 60, 2), null); assert.deepEqual(lines('', 17, 600, 60), ['']); });
test('spreading keeps the order and the distance', () => { assert.deepEqual(spread([10, 11, 12], 10, 0, 100).map(Math.round), [1, 11, 21]); const l = spread([50, 50, 50, 50], 40, 0, 100); assert.ok(l.every((v) => v >= -0.01 && v <= 100.01)); assert.deepEqual(spread([], 5, 0, 1), []); });
test('small things', () => { assert.deepEqual(along([[0, 0], [1, 0], [2, 0], [3, 0]], 0.5).slice(0, 2), [1.5, 0]); assert.equal(frame(390, 844).up, true); assert.equal(frame(1333, 800).up, false); assert.ok(Object.keys(PROPS).length > 60 && Object.keys(MOVES).length >= 10); });
test('it’s quick enough to follow a finger', () => { const s = scene('compound'); layout(s, { w: 1333, h: 800 }); const t0 = performance.now(); for (let i = 0; i < 100; i++) layout(s, { w: 1333, h: 800, at: { years: i / 4 } }); assert.ok((performance.now() - t0) / 100 < 12, `${(performance.now() - t0) / 100} ms`); });
