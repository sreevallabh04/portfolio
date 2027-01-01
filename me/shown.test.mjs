// node --test me/shown.test.mjs. Every number here is made up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { amount, inOrder, isShown, kept, names, nearest, plot, point, roll, shown, spark, spot, target, ticks, unitOf, ways } from './shown.js';
import { between, glide, months, sizeOf, tall } from './sky.js';

const d = '2026-12-30', at = (n) => new Date(Date.parse(d) - n * 86400000).toISOString().slice(0, 10);
const lifted = (n, name, kg) => ({ id: `${n}${name}`, title: 'Push', started: `${at(n)}T07:00:00`, ended: `${at(n)}T08:00:00`, exercises: [{ name, sets: [{ type: 'normal', kg, reps: 1 }] }] });
const h = { workouts: [lifted(2, 'Row (Cable)', 60), lifted(9, 'Row (Cable)', 70), lifted(20, 'Row (Cable)', 50)], foods: [], measures: [{ day: at(1), kind: 'weight_kg', value: '80.5' }, { day: at(4), kind: 'weight_kg', value: '81' }], habits: [{ day: at(3), habit: 'skin' }], earlier: [{ day: at(250), habit: 'skin' }], money: [], studies: [], items: [], targets: { sleep_h: 7 } };
const chart = (o) => ({ t: 'chart', key: 'x', name: 'X', word: 'X', unit: 'kg', digits: 0, clock: false, draws: 'line', by: 'day', points: [], goal: null, less: false, marks: [], how: '', zero: false, empty: null, ...o });
const row = (n, y, step = 1) => Array.from({ length: n }, (_, i) => ({ x: at((n - 1 - i) * step), y: y(i) }));

test('a page is worked out from the live data, with the habits the dashboard keeps apart', () => {
  const p = shown({ show: ['lift:Row (Cable)'], days: 30 }, h, d); assert.match(p.say, /^Your estimated row \(cable\) max peaked at 70 kg/); assert.equal(p.hero.weeks.length, 26); assert.deepEqual(p.view, { show: ['lift:Row (Cable)'], days: 30 });
  const year = shown({ show: ['habits'], days: 365, by: 'month' }, h, d); assert.ok(year.blocks[0].points.some((x) => x.x < at(200) && x.y > 0));
});
test('a difference agrees with the two numbers beside it', () => {
  const by = (a, b) => shown({ show: ['lift:Row (Cable)'], days: 30 }, { ...h, workouts: [lifted(9, 'Row (Cable)', a), lifted(2, 'Row (Cable)', b)] }, d);
  const p = by(98.6, 93.3); assert.match(p.say, /peaked at 99 kg and is at 93 now/); assert.match(p.sub, /6 kg below it/); assert.match(by(93.3, 98.6).sub, /6 kg better/);
});
test('a new entry changes the numbers and leaves the order of the cards', () => {
  const a = shown({ show: ['weight'] }, h, d), b = shown({ show: ['weight'] }, { ...h, measures: [{ day: d, kind: 'weight_kg', value: '79.9' }, ...h.measures] }, d);
  assert.deepEqual(a.blocks.map((x) => x.t), b.blocks.map((x) => x.t)); assert.equal(b.blocks[0].marks.at(-1).say, '79.9');
});
test('what can’t be drawn says why, in words', () => {
  const { why } = shown({ show: ['lift:Moon walk'] }, h, d); assert.match(why, /"Moon walk"/); assert.doesNotMatch(why, /lift:/);
  assert.match(shown({ show: ['weight'] }, { ...h, measures: null }, d).why, /can’t be drawn/); assert.ok(shown({ show: [] }, h, d).why);
});
test('only a page with a view is a page of charts, also while the database has no such column', () => assert.deepEqual([{ view: { show: ['load'] } }, { view: null }, {}, { view: { show: [] } }, { view: 'load' }, undefined].map(isShown), [true, false, false, false, false, false]));
test('the list: pinned, then charts, then the rest', () => assert.deepEqual(inOrder([{ slug: 'a' }, { slug: 'b', view: { show: ['load'] } }, { slug: 'c', pinned: true }, { slug: 'd', pinned: false }, { slug: 'e', pinned: true, view: { show: ['load'] } }]).map((p) => p.slug), ['c', 'e', 'b', 'a', 'd']));

test('numbers and days in words', () => {
  const kg = chart(), pace = chart({ unit: 'min/km', clock: true, digits: 2 }), money = chart({ unit: '₹', by: 'week', draws: 'bars' });
  assert.deepEqual([amount(124500, kg), amount(5.53, pace), amount(1200, money), amount(3, chart({ unit: '' }))], ['1,24,500 kg', '5:32 min/km', '₹1,200', '3']);
  assert.deepEqual([spot('2026-12-21', 'day'), spot('2026-12-21', 'week'), spot('2026-12-01', 'month')], ['21 Dec', 'week of 21 Dec', 'December 2026']);
  assert.deepEqual(point({ x: '2026-12-28', y: 957, part: true }, money), ['₹957', 'week of 28 Dec, so far']); assert.deepEqual(point({ x: '2026-12-21', y: null }, kg), ['Not logged', '21 Dec']);
  assert.deepEqual([unitOf(kg), unitOf(chart({ draws: 'bars' })), unitOf(money), unitOf(chart({ by: 'week', how: 'best' })), unitOf(chart({ unit: 'h', by: 'month', how: 'average a day' })), unitOf(chart({ unit: '', draws: 'bars' }))], ['kg', 'kg a day', 'rupees a week', 'kg, best of the week', 'hours a day, average of the month', 'a day']);
  assert.equal(target(chart({ goal: 2250, unit: 'kcal', less: true })), 'target 2,250 kcal at most'); assert.equal(kept('It is at 101 kg, 12 of 29 days.'), 'It is at 101\u00a0kg, 12\u00a0of 29 days.');
});
test('a number counts to its new value and ends on it exactly', () => {
  assert.equal(roll('101 kg', '111 kg', 0), '101 kg'); assert.equal(roll('101 kg', '111 kg', 0.5), '106 kg'); assert.equal(roll('101 kg', '111 kg', 1), '111 kg'); assert.equal(roll('₹1,000', '₹3,000', 0.5), '₹2,000');
  assert.equal(roll('5:50 min/km', '6:10 min/km', 0.5), '6:00 min/km'); assert.equal(roll('80.0 kg', '81.0 kg', 0.25), '80.3 kg'); assert.equal(roll('2 days', 'Nothing yet', 0.2), 'Nothing yet');
});
test('the choices: the one that’s on, and what each leads to', () => {
  const page = (view) => ways(shown(view, h, d)), on = (l) => l.filter((x) => x.on).map((x) => x.name);
  const a = page({ show: ['lift:Row (Cable)'] }); assert.deepEqual([on(a.time), on(a.by)], [['6 months'], ['Day']]);
  const b = page({ show: ['weight'], span: 'month', by: 'week' }); assert.deepEqual(b.time.map((x) => x.name), ['This month', '30 days', '3 months', '6 months', '12 months']); assert.deepEqual(on(b.time), ['This month']);
  assert.deepEqual(b.time[2].view, { show: ['weight'], by: 'week', days: 90 }); assert.deepEqual(b.by[2].view, { show: ['weight'], span: 'month', by: 'month' });
  assert.deepEqual(page({ show: ['muscles'] }).by, []);
});

test('the axis has round numbers around the data', () => {
  assert.deepEqual(ticks(91, 114), [90, 100, 110, 120]); assert.deepEqual(ticks(0, 32000), [0, 20000, 40000]); assert.deepEqual(ticks(5.6, 6.4, true), [5.5, 6, 6.5]); assert.deepEqual(ticks(80, 80), [79.5, 80, 80.5]); assert.deepEqual(ticks(0, 0.3), [0, 0.1, 0.2, 0.3]);
});
test('a line goes through every point, and names only its best and its latest', () => {
  const points = [[40, 90], [30, 114], [10, 100], [0, 104]].map(([n, y]) => ({ x: at(n), y })), g = plot(chart({ points, marks: [{ x: points[1].x, y: 114, say: '114' }, { x: d, y: 104, say: '104' }] }), 700, 260);
  assert.equal(g.line.match(/[ML]/g).length, 4); assert.deepEqual(g.says.map((s) => s.say), ['114', '104']); assert.ok(g.says[0].ty < g.at[1].y); assert.ok(g.at.every((q) => q.x >= g.l && q.x <= 700 - g.r && q.y >= g.t && q.y <= g.floor));
});
test('a lowest point gets its label under it, with room, and never on the target line', () => {
  const points = [10, 7.5, 10.3].map((y, i) => ({ x: at(20 - i * 9), y })), g = plot(chart({ points, clock: true, unit: 'min/km', marks: [{ x: points[1].x, y: 7.5, say: '7:30' }] }), 360, 220);
  assert.ok(g.says[0].ty > g.at[1].y + 12 && g.says[0].ty < g.floor); assert.match(g.axis[0].t, /^\d+:\d\d$/);
  const low = plot(chart({ points, clock: true, unit: 'min/km', marks: [{ x: points[1].x, y: 7.5, say: '7:30' }] }), 560, 168, 11.5); low.axis.reduce((p, q) => { assert.ok(p.y - q.y > 24, 'numbers on the axis have room'); return q; });
  const on = plot(chart({ draws: 'bars', points: row(30, () => 148), goal: 160, marks: [{ x: d, y: 148, say: '148' }] }), 700, 260); assert.ok(on.says[0].ty < on.goal);
});
test('bars start at nothing, and a day that wasn’t logged has none', () => {
  const g = plot(chart({ draws: 'bars', points: [{ x: at(2), y: 50 }, { x: at(1), y: null }, { x: d, y: 0 }] }), 360, 220); assert.equal(g.axis[0].t, '0'); assert.ok(g.bars[0]); assert.deepEqual(g.bars.slice(1), ['', '']); assert.equal(g.at[1].y, null);
});
test('a label over a low bar clears the high ones beside it and has a stem', () => {
  const points = row(26, (i) => (i === 25 ? 5 : 30), 7), g = plot(chart({ draws: 'bars', by: 'week', points, marks: [{ x: d, y: 21655, say: '21,655' }] }), 330, 220); assert.ok(g.says[0].ty < g.at[24].y && g.says[0].stem);
});
test('a short label on the last bar keeps off the high one before it', () => {
  const g = plot(chart({ draws: 'bars', by: 'week', points: row(12, (i) => (i === 11 ? 9 : 48), 7), marks: [{ x: d, y: 9, say: '957' }] }), 310, 220), s = g.says[0], slot = g.at[11].x - g.at[10].x; assert.equal(s.stem, null); assert.ok(s.tx - 12 > g.at[10].x + (slot - 3) / 2 + 2);
});
test('labels stay inside, at every width, for every way to draw', () => {
  for (const w of [250, 290, 330, 560, 1180]) for (const [n, step, by] of [[1, 1, 'day'], [2, 11, 'day'], [30, 1, 'day'], [60, 1, 'day'], [12, 7, 'week'], [52, 7, 'week']]) for (const draws of ['line', 'bars']) {
    const points = row(n, (i) => 20000 + ((i * 7919) % 5000), step), g = plot(chart({ draws, by, points, goal: 24000, marks: [{ x: d, y: points.at(-1).y, say: '24,500' }] }), w, 220);
    for (const s of g.says) assert.ok(s.tx - s.say.length * 4 >= 0 && s.tx + s.say.length * 4 <= w && s.ty >= 14 && s.ty <= 220, `${w} ${n} ${draws}`);
    g.names.reduce((a, b) => { assert.ok(b.x - a.x >= ((a.t.length + b.t.length) / 2) * 7, `${w} ${n} ${draws}: ${a.t} ${b.t}`); return b; }); assert.ok(g.names.length && g.names.at(-1).x + g.names.at(-1).t.length * 4 <= w + 1);
  }
});
test('the names under a chart', () => {
  const X = (p) => (i) => (Date.parse(p[i].x) - Date.parse(p[0].x)) / 86400000 * 4, a = row(180, () => 1), b = row(30, () => 1), c = [{ x: '2026-11-01', y: 1 }, { x: '2026-12-01', y: 1 }];
  assert.deepEqual(names(a, 'day', X(a)).map((q) => q.t), ['Aug', 'Sept', 'Oct', 'Nov', 'Dec']); assert.equal(names(b, 'day', (i) => i * 20).at(-1).t, '30 Dec'); assert.deepEqual(names(c, 'month', (i) => i * 100).map((q) => q.t), ['Nov', 'Dec']);
});
test('pointing finds the nearest', () => assert.deepEqual([nearest([10, 20, 40], 0), nearest([10, 20, 40], 31), nearest([10, 20, 40], 99)], [0, 2, 2]));
test('the small line on a card', () => {
  assert.deepEqual(spark({ blocks: [chart({ points: [{ x: at(2), y: 10 }, { x: at(1), y: null }, { x: d, y: 20 }] })] }), [[0, 0], [1, 1]]); assert.equal(spark({ blocks: [chart({ points: [{ x: d, y: 1 }] })] }), null); assert.equal(spark({ why: 'x' }), null);
});

test('the light: every week against the best one', () => {
  const L = tall([{ x: at(0), y: 50 }, { x: at(7), y: null }, { x: at(14), y: 100 }]); assert.equal(L.length, 26); assert.deepEqual(L.slice(-3), [0.5, 0, 1]); assert.deepEqual(tall([]), Array(26).fill(0)); assert.ok(Math.abs(between(L, 25.5 / 26) - 1) < 1e-9);
  assert.deepEqual(months([{ x: '2026-11-23' }, { x: '2026-11-30' }, { x: '2026-12-07' }, { x: '2026-12-14' }]), [{ at: 0.625, name: 'Dec' }]);
});
test('it glides to a new shape and arrives', () => { let now = [0, 1]; const want = [1, 0.5], one = glide(now, want, 33); assert.ok(one[0] > 0 && one[0] < 0.2); for (let i = 0; i < 120; i++) now = glide(now, want, 33); assert.deepEqual(now, want); });
test('it’s drawn small on a large screen, and sharp on a small one', () => { const [w, z] = sizeOf(1333, 500, 1.5); assert.ok(w * z <= 351000 && w * z > 340000); assert.deepEqual(sizeOf(300, 200, 2), [600, 400]); assert.ok(sizeOf(1333, 500, 1.5, 0.5)[0] < w); });
test('an estimate is never told as a weight that was lifted', () => {
  const sets = [{ type: 'warmup', kg: 120, reps: 1 }, { type: 'normal', kg: 100, reps: 3 }, { type: 'normal', kg: 90, reps: 8 }], own = { ...h, workouts: [{ ...lifted(5, 'Bench Press (Barbell)', 60), exercises: [{ name: 'Bench Press (Barbell)', sets }] }, lifted(9, 'Row (Cable)', 70)] };
  const all = (p) => `${p.say} ${p.sub ?? p.subs ?? ''}`, list = shown({ show: ['records'], days: 30 }, own, d), one = shown({ show: ['lift:Bench Press (Barbell)'], days: 30 }, own, d);
  assert.match(list.say, /^Your highest estimated one-rep max is \d+ kg, on Bench Press \(Barbell\)\. The heaviest set was 100 kg for 3\./); assert.match(all(one), /The heaviest set was 100 kg for 3, on 25 Dec\./);
});

test('on the first days of a month a page shows the weeks before, and says so', async () => {
  const v = await import('./view.js'), set = (day, kg) => ({ id: day, title: 'Push', started: `${day}T07:00:00`, ended: `${day}T08:00:00`, exercises: [{ name: 'Bench Press (Barbell)', sets: [{ kg, reps: 5, type: 'normal' }] }] });
  const log = { workouts: [set('2026-12-29', 90), set('2026-12-18', 92.5), set('2026-07-06', 80)], foods: [], measures: [], habits: [], money: [], studies: [], items: [], targets: {} }, page = (d, x) => v.make(v.clean({ show: ['bench press'], ...x }, log), log, d, {});
  const one = page('2027-01-01', { span: 'month' }); assert.match(one.sub, /^Nothing is logged this month yet, so these are the last 31 days\. /); assert.match(one.say, /estimated bench press max/); assert.match(one.when, /31 days/); assert.match(page('2027-01-01', { show: ['bench press', 'sleep'], span: 'month' }).sub, /^Nothing is logged this month yet/, 'with a second thing beside it as well');
  assert.match(page('2027-01-09', { span: 'month' }).say, /^Nothing to show for bench press this month/, 'later in the month an empty month is the answer'); assert.doesNotMatch(page('2026-12-30', { span: 'month' }).sub, /Nothing is logged/);
  // Six months in months are never fewer than 180 days, and a log that began halfway isn't compared with the time before.
  const months = v.make(v.clean({ show: ['workouts'], days: 180, by: 'month' }, log), log, '2027-01-01', {}); assert.match(months.say, /^You trained 3 times in the last 6 months/); assert.equal(months.blocks.find((b) => b.t === 'chart').points.length, 7);
  const late = { ...log, workouts: [...log.workouts, set('2025-09-08', 40)] }; assert.doesNotMatch(v.answer(v.make(v.clean({ show: ['workouts'], days: 120, by: 'month' }, late), late, '2027-01-01', {})), /than in the same time before/);
});
