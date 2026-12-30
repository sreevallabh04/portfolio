// node --test me/trained.test.mjs
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// The page's own code, loaded the way Vite does. Its cache stays out of node_modules.
const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', appType: 'custom', cacheDir: path.join(os.tmpdir(), 'hq-test'), css: { postcss: { plugins: [] } }, resolve: { extensions: ['.jsx', '.js', '.json'] }, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null } });
after(() => vite.close());
const load = (f) => vite.ssrLoadModule(`/me/${f}`), T = await load('trained.js'), S = await load('stats.js');
globalThis.window = { location: { hash: '#training' }, matchMedia: () => ({ matches: true }) };
const { createElement } = await import('react'), { renderToStaticMarkup } = await import('react-dom/server'), page = await load('training.jsx');

const set = (kg, reps, type = 'normal') => ({ kg, reps, type }), D = '2027-01-12';
const lift = (id, day, title, exercises, time = '07:00', end = '07:50') => ({ id, key: id, title, started: `${day}T${time}:00`, ended: `${day}T${end}:00`, note: '', exercises: Object.entries(exercises).map(([name, sets]) => ({ name, note: '', sets })) });
const run = (id, day, km, sec, time = '07:00') => ({ ...lift(id, day, 'Morning run', { Running: [{ km, sec, type: 'normal' }] }, time), id });
const plan = (...days) => [{ at: '2027-01-11T00:00:00Z', note: 'Week 2', days: days.map(([day, title, state = 'planned', exercises = []]) => ({ day, title, state, why: '', exercises })) }];
const hub = (workouts, days = plan(), more = {}) => ({ workouts: [...workouts].sort((a, b) => b.started.localeCompare(a.started)), plan: days, asked: [], measures: [], at: 1, ...more });
const html = (h, d = D, hash = '#training') => { window.location.hash = hash; return renderToStaticMarkup(createElement(page.Training, { h, d, act: () => {}, say: () => {}, arg: hash.split('/')[1] })); };
/** What can be read, without what is only for a screen reader or only for the eye. */
const text = (s) => s.replace(/<span class="only-heard"[^>]*>.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, '’').replace(/\s+/g, ' ');
const top = (s) => text(s.split('did-week')[0]), order = (s, ...words) => { let at = -1; for (const w of words) { const i = s.indexOf(w, at + 1); assert.ok(i > at, `${w} is missing or too early in: ${s.slice(0, 400)}`); at = i; } };

const push = lift('b', D, '2. Push - Tue', { 'Bench Press (Barbell)': [set(40, 5, 'warmup'), set(62.5, 8), set(60, 8)], 'Hanging Knee Raise': [{ reps: 12 }, { reps: 10 }] }), old = lift('a', '2027-01-05', 'Push', { 'Bench Press (Barbell)': [set(60, 8), set(60, 7)] });

test('names lose the number and the weekday, and nothing else', () => {
  assert.deepEqual(['2. Push - Tue', 'Lower A', 'Pull A - Wednesday', 'Evening workout', '1. '].map(T.label), ['Push', 'Lower A', 'Pull A', 'Evening workout', '1. ']);
});
test('a workout has the numbers Ballast shows, without warm-ups', () => {
  const t = T.trained(push, T.records([old, push]).b);
  assert.deepEqual([t.name, t.time, t.minutes, t.kg, t.count, t.run], ['Push', '07:00', 50, 980, 4, false]);
  assert.deepEqual(t.exercises[0].sets.map((s) => [s.text, s.type, s.best, s.record]), [['40 kg x 5', 'warmup', false, false], ['62.5 kg x 8', 'normal', true, true], ['60 kg x 8', 'normal', false, false]]);
  assert.deepEqual(t.exercises[1].sets.map((s) => [s.text, s.best]), [['12 reps', true], ['10 reps', false]]);
  assert.equal(t.muscles.chest, 2);
});
test('records go by weight, one-rep max and set volume, and a first time sets none', () => {
  const r = T.records([push, old]); // in any order
  assert.equal(r.a, undefined); assert.deepEqual(r.b.map((x) => x.kind), ['weight', 'one-rep max', 'set volume']);
  const lighter = lift('c', '2027-01-19', 'Push', { 'Bench Press (Barbell)': [set(50, 12), set(100, 2, 'warmup'), set(30, 25)] });
  assert.deepEqual(T.records([old, push, lighter]).c.map((x) => [x.kind, x.set.reps]), [['set volume', 12]]);
  assert.equal(T.records([old, { ...old, id: 'x', started: '2027-01-06T07:00:00' }]).x, undefined); // as good as before is no record
});
test('equal sets have no best one', () => {
  assert.ok(T.trained(lift('x', D, 'Pull', { 'Pull Up': [set(10, 6), set(10, 6)] })).exercises[0].sets.every((s) => !s.best));
});
test('the same workout is found by its name, or else by its exercises', () => {
  const sets = { 'Bench Press (Barbell)': [set(60, 8)], 'Triceps Pushdown': [set(20, 10)] }, any = lift('e', '2027-01-08', 'Evening workout', sets), other = lift('f', '2027-01-10', 'Evening workout', { 'Squat (Barbell)': [set(80, 5)] }), morning = lift('g', '2027-01-11', 'Morning workout ☀️', sets);
  assert.equal(T.before([old, any, other, push], push).id, 'a');
  assert.equal(T.before([old, any, other, morning], morning).id, 'e');
  assert.equal(T.before([other], morning), null);
  assert.equal(T.before([run('r', '2027-01-06', 3, 1200), old], run('s', D, 3, 1200)).id, 'r');
});
test('a comparison says what got better', () => {
  const by = Object.fromEntries(T.compared(push, old).map((r) => [r.name, [r.was, r.now, r.change, r.up]]));
  assert.deepEqual(by['Bench Press (Barbell)'], ['60 kg x 8', '62.5 kg x 8', '+2.5 kg', true]);
  assert.deepEqual(by.Volume, ['900 kg', '980 kg', '+80 kg', true]); assert.deepEqual(by.Duration.slice(2), ['Same', false]);
  assert.deepEqual(T.compared(run('s', D, 3.5, 1365), run('r', '2027-01-06', 3, 1200)).map((r) => [r.name, r.change, r.up]), [['Distance', '+0.5 km', true], ['Time', '+2:45', false], ['Pace', '10 s faster', true]]);
});
test('only Ballast can say that a day was missed', () => {
  const h = hub([], plan(['2027-01-08', 'Pull', 'missed'], ['2027-01-11', 'Lower A'], [D, 'Push'], ['2027-01-13', 'Rest']));
  assert.deepEqual(['2027-01-08', '2027-01-11', D, '2027-01-13', '2026-11-03', '2027-01-20'].map((x) => T.dayOf(h, x, D).state), ['missed', 'empty', 'planned', 'rest', 'empty', 'planned']);
});
test('a week starts on Monday and adds up', () => {
  const w = T.weekOf(hub([push, run('r', '2027-01-11', 3, 1200)]), '2027-01-17', D);
  assert.deepEqual([w.days[0].day, w.days.length, w.done, w.kg, w.km], ['2027-01-11', 7, 2, 980, 3]); assert.deepEqual(w.days.slice(0, 2).map((x) => x.name), ['Morning run', 'Push']);
});
test('the week without Ballast is the one of the 2027 plan', () => {
  assert.deepEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-17', '2027-01-24', '2027-08-22', '2027-09-05'].map(S.usual), ['Lower A', 'Push', 'Easy run', 'Lower B', 'Pull', 'Long run', 'Upper', 'Rest', 'Upper', 'Upper', 'Rest']);
  const at = (day) => S.agenda({ ...hub([]), items: [], goals: [], people: [] }, day, '2027-01-04')[0]?.time; assert.deepEqual(['2027-01-05', '2027-01-08', '2027-01-10'].map(at), ['07:00', '12:00', '10:00']);
});
test('one-rep maxes are Ballast’s', () => {
  assert.equal(S.oneRm(set(100, 1)), 100); assert.equal(Math.round(S.oneRm(set(80, 5)) * 10) / 10, 89.9); assert.equal(S.oneRm(set(80, 21)), 0); assert.equal(S.oneRm(set(80, 5, 'warmup')), 0);
});

test('a lifting day opens with the workout, its map, every set and the records', () => {
  const s = html(hub([old, push], plan([D, 'Push', 'done'])));
  order(top(s), 'Today, Tuesday 12 January, 07:00', 'Push', '50 min', '980 kg', 'Chest 2 sets', 'Bench Press (Barbell)', 'Warm-up 40 kg x 5', '62.5 kg x 8', 'New record: weight, one-rep max and set volume', 'Hanging Knee Raise', '12 reps');
  assert.match(s, /front-chest\.webp/); order(text(s), 'This week', 'Push, compared with 5 Jan', '+2.5 kg'); assert.equal(s.match(/<h1/g).length, 1);
});
test('a run shows distance, time and pace, and no body map', () => {
  const s = html(hub([run('r', D, 3.4, 1421)], plan([D, 'Run 3 km', 'done'])));
  order(top(s), 'Morning run', '3.40 km', '23:41', '6:58 /km', 'Looking for the route'); assert.doesNotMatch(s.split('did-week')[0], /class="body"/);
});
test('two on one day are both there, newest first', () => {
  order(top(html(hub([run('r', D, 3, 1200, '06:30'), push]))), 'Push', 'Bench Press (Barbell)', 'Morning run', '3.00 km');
  order(top(html(hub([push, { ...run('r', D, 3, 1200), started: `${D}T18:00:00`, ended: `${D}T18:20:00` }]))), 'Morning run', 'Push');
});
test('before training there is the plan, marked as a plan', () => {
  const s = html(hub([old], plan([D, 'Push', 'planned', [{ name: 'Bench Press (Barbell)', sets: '3 x 6-8 at 60 kg' }]])));
  order(top(s), 'Planned for today, Tuesday 12 January', 'Push', 'Will work: chest 3 sets', '3 x 6-8 at 60 kg', 'Change this day'); assert.match(s, /figure did-plan/); assert.doesNotMatch(top(s), /Volume/);
});
test('a rest day says so and shows the last workout', () => {
  order(top(html(hub([old], plan([D, 'Rest'])))), 'Today, Tuesday 12 January', 'Rest day', 'Your last workout', 'Tuesday 5 January, 07:00', 'Push', 'Bench Press (Barbell)');
});
test('a run in the morning leaves the lift of today on the page', () => {
  order(top(html(hub([run('r', D, 3, 1200)], plan([D, 'Push', 'planned', [{ name: 'Bench Press (Barbell)', sets: '3 x 6-8 at 60 kg' }]])))), 'Morning run', 'Still planned today', 'Push', '3 x 6-8');
});
test('another day has the same layout and a way back', () => {
  const h = hub([old, push]), s = html(h, D, '#training/2027-01-05'); order(top(s), 'Tuesday 5 January, 07:00', 'Push', 'Back to today', 'Bench Press (Barbell)');
  order(top(html(h, D, '#training/2027-01-07')), 'Thursday 7 January', 'Nothing logged', 'Back to today'); assert.match(s, /#training\/Bench%20Press%20\(Barbell\)\/2027-01-05/);
});
test('an exercise opens by its name, with everything it ever had', () => {
  const h = hub([old, push]), s = html(h, D, '#training/Bench%20Press%20(Barbell)/2027-01-05');
  order(text(s), 'Bench Press (Barbell)', '2 times since 5 Jan 2027', 'Estimated one-rep max', '77.2 kg', 'Every time', 'Today', '62.5 kg x 8', '5 Jan 2027'); assert.match(s, /class="back" href="#training\/2027-01-05"/);
  assert.match(text(html(h, D, '#training/Nothing%20like%20it')), /Push/); assert.match(text(html(h, D, '#training/%E0%A4%A')), /Push/);
});
test('a hub with nothing in it still opens', () => {
  const s = html(hub([], [])); order(top(s), 'Planned for today, Tuesday 12 January', 'Push', 'Connect Ballast in Setup'); assert.match(text(html(hub([], []), '2027-01-17')), /Rest day/);
});
test('what wasn’t recorded is left out', () => {
  const s = top(html(hub([lift('x', D, 'Pull', { 'Pull Up': [{ reps: 8 }], 'Sled Push (Duration)': [{ km: 0.2, sec: 0 }] }, '07:00', '07:00')])));
  assert.doesNotMatch(s, /Duration \d|Volume|NaN|undefined|null|0:00/); assert.match(s, /8 reps/); assert.match(s, /0\.2 km/);
});
