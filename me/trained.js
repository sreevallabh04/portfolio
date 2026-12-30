// What was trained on a day. Data in, plain objects out: nothing here draws, saves or asks the server.
import { worked } from './muscles.js';
import { best, isRun, minutes, monday, moved, oneRm, planned, ran, setText } from './stats';
import { shift } from './hub-days.js';
import { clock, pace } from './track.js';

export const long = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
export const kilos = (n) => `${Math.round(n).toLocaleString('en-IN')} kg`;
const dayOfIt = (w) => w.started.slice(0, 10), newest = (a, b) => b.started.localeCompare(a.started);

/** "2. Push - Tue" is Push. A name without such extras stays as it is. */
export const label = (title) => title.replace(/^\d+\.\s+/, '').replace(/\s+-\s+(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i, '').trim() || title;
/** Names an app gives by the time of day. They say nothing about which workout it was. */
const ANY = /^(early |late )?(morning|midday|lunch|afternoon|evening|night) workout\b/i;

const KINDS = [['weight', (s) => s.kg], ['one-rep max', oneRm], ['set volume', (s) => s.kg * s.reps]];
/**
 * The records of every workout, by its id, with the set that did it. The rules are Ballast's: the heaviest weight, the best estimated
 * one-rep max and the most kilos in one set. The first time with an exercise sets none.
 */
export function records(workouts) {
  const top = new Map(), out = {};
  for (const w of [...workouts].sort(newest).reverse()) {
    const by = new Map(), got = [];
    for (const e of w.exercises) for (const s of e.sets) if (oneRm(s)) by.set(e.name, [...(by.get(e.name) ?? []), s]);
    for (const [name, sets] of by) for (const [kind, of] of KINDS) {
      const set = sets.reduce((a, s) => (of(s) > of(a) ? s : a)), key = `${name}|${kind}`, was = top.get(key);
      if (was !== undefined && of(set) > was + 0.01) got.push({ name, kind, set });
      top.set(key, Math.max(was ?? 0, of(set)));
    }
    if (got.length) out[w.id] = got;
  }
  return out;
}

/** "60 kg x 8", or "12 reps" for a set without a weight. */
const said = (s) => (!s.kg && s.reps > 0 && !(s.km > 0) ? `${s.reps} ${s.reps === 1 ? 'rep' : 'reps'}` : setText(s));
const worth = (s) => [oneRm(s), (s.reps ?? 0) * (s.kg || 1), s.km ?? 0, s.sec ?? 0];
const more = (a, b) => { const x = worth(a), y = worth(b), i = x.findIndex((v, k) => Math.abs(v - y[k]) > 0.001); return i < 0 ? 0 : x[i] - y[i]; };
export const counted = (sets) => sets.filter((s) => s.type !== 'warmup');
/** The strongest working set, or undefined. */
export const bestSet = (sets) => counted(sets).reduce((a, s) => (!a || more(s, a) > 0 ? s : a), undefined);
const marked = (sets, got) => {
  const top = bestSet(sets), differ = counted(sets).some((s) => more(top, s) > 0); // three equal sets have no best one
  return sets.map((s) => ({ text: said(s), type: s.type ?? 'normal', best: differ && s === top, record: got.some((r) => r.set === s) }));
};

/** One workout, ready to show. `got` are its records. What wasn't recorded is 0 or empty. */
export function trained(w, got = []) {
  const run = isRun(w), { km, sec } = ran(w);
  return {
    id: w.id, key: w.key, name: label(w.title), day: dayOfIt(w), time: w.started.slice(11, 16), note: w.note ?? '', run, minutes: minutes(w), kg: moved(w),
    count: w.exercises.reduce((n, e) => n + counted(e.sets).length, 0), km, sec, records: got.length, muscles: run ? {} : worked(w.exercises),
    exercises: w.exercises.map((e) => { const mine = got.filter((r) => e.sets.includes(r.set)); return { name: e.name, note: e.note ?? '', records: mine.map((r) => r.kind), sets: marked(e.sets, mine) }; }),
  };
}

/** The last time before `w` that the same workout was done: the last run, or the same name, or else one that shares at least half of its exercises. */
export function before(workouts, w) {
  const old = workouts.filter((x) => x.started < w.started && isRun(x) === isRun(w)).sort(newest); if (isRun(w)) return old[0] ?? null;
  const names = (x) => new Set(x.exercises.map((e) => e.name)), mine = names(w), name = label(w.title).toLowerCase();
  const alike = (x) => { const n = names(x); return [...mine].filter((k) => n.has(k)).length / Math.max(mine.size, n.size, 1); };
  return (!ANY.test(name) && old.find((x) => label(x.title).toLowerCase() === name)) || old.find((x) => alike(x) >= 0.5) || null;
}

const signed = (n, unit) => `${n > 0 ? '+' : '−'}${Math.abs(Math.round(n * 100) / 100).toLocaleString('en-IN')}${unit}`;
const gap = (n, unit) => (Math.abs(n) < 0.005 ? 'Same' : signed(n, unit));
/** Two workouts side by side: [{name, was, now, change, up}]. `up` marks what got better. Time in the gym is neither better nor worse. */
export function compared(w, was) {
  const row = (name, a, b, show, change, up = false) => a > 0 && b > 0 && { name, was: show(a), now: show(b), change, up };
  if (isRun(w)) {
    const a = ran(was), b = ran(w), p = (r) => (r.km > 0 ? r.sec / r.km : 0), slower = Math.round(p(b)) - Math.round(p(a)), dist = Math.round((b.km - a.km) * 100) / 100;
    return [row('Distance', a.km, b.km, (v) => `${v.toFixed(2)} km`, gap(dist, ' km'), dist > 0), row('Time', a.sec, b.sec, clock, a.sec === b.sec ? 'Same' : `${b.sec > a.sec ? '+' : '−'}${clock(Math.abs(b.sec - a.sec))}`),
      row('Pace', p(a), p(b), (v) => pace(v, 1), slower ? `${Math.abs(slower)} s ${slower < 0 ? 'faster' : 'slower'}` : 'Same', slower < 0)].filter(Boolean);
  }
  const a = trained(was), b = trained(w), lifts = [];
  for (const name of new Set(w.exercises.map((e) => e.name))) {
    const [x, y] = [was, w].map((z) => bestSet(z.exercises.filter((e) => e.name === name).flatMap((e) => e.sets))); if (!x?.reps || !y?.reps) continue;
    const kg = (y.kg ?? 0) - (x.kg ?? 0), reps = y.reps - x.reps;
    lifts.push({ name, was: said(x), now: said(y), change: [kg && signed(kg, ' kg'), reps && signed(reps, Math.abs(reps) === 1 ? ' rep' : ' reps')].filter(Boolean).join(', ') || 'Same', up: more(y, x) > 0 });
  }
  return [row('Volume', a.kg, b.kg, kilos, gap(b.kg - a.kg, ' kg'), b.kg > a.kg), row('Sets', a.count, b.count, String, gap(b.count - a.count, '')), row('Duration', a.minutes, b.minutes, long, gap(b.minutes - a.minutes, ' min')), ...lifts].filter(Boolean);
}

/**
 * One day: what was done, newest first, and what was planned. A day is only missed when Ballast says so. Any other day in the past without
 * a workout is 'empty', because it may still be on the phone. `left` means that today's plan is still to do although something else was done.
 */
export function dayOf(h, day, d) {
  const plan = planned(h, day, d), did = h.workouts.filter((w) => dayOfIt(w) === day).sort(newest), said = h.plan[0]?.days.find((x) => x.day === day)?.state;
  const state = did.length ? 'done' : plan.rest && (plan.known || day >= d) ? 'rest' : day >= d ? plan.state : said === 'done' || said === 'missed' ? said : 'empty';
  return { day, state, did, plan, left: day === d && did.length > 0 && plan.known && plan.state === 'planned' && !plan.rest && !did.some((w) => isRun(w) === plan.run) };
}
/** The seven days around a day, with a short name for each, and what they add up to. `of` is how many were planned, 0 when that isn't known. */
export function weekOf(h, day, d) {
  const days = Array.from({ length: 7 }, (_, i) => dayOf(h, shift(monday(day), i), d)).map((x) => ({ ...x, name: x.did.length ? x.did.map((w) => label(w.title)).join(', ') : x.state === 'empty' ? '' : x.plan.name, run: x.did.length ? x.did.every(isRun) : x.plan.run }));
  const all = days.flatMap((x) => x.did);
  return { days, done: days.filter((x) => x.did.length).length, of: days.some((x) => x.plan.known) || days[6].day >= d ? days.filter((x) => x.did.length || !['rest', 'empty'].includes(x.state)).length : 0, kg: all.reduce((n, w) => n + moved(w), 0), km: all.reduce((n, w) => n + ran(w).km, 0) };
}

const CHARTS = [['Estimated one-rep max', ' kg', (s) => best(s)], ['Kilometres', ' km', (s) => s.reduce((n, x) => n + (x.km ?? 0), 0)], ['Most reps in a set', '', (s) => Math.max(0, ...s.map((x) => x.reps ?? 0))], ['Minutes', ' min', (s) => s.reduce((n, x) => n + (x.sec ?? 0), 0) / 60]];
/** Everything about one exercise: every time it was done, newest first, the best set ever, and the one line that says most about it. Null when it was never done. */
export function pastOf(workouts, name, marks = {}) {
  const list = workouts.filter((w) => w.exercises.some((e) => e.name === name)).sort(newest); if (!list.length) return null;
  const sets = (w) => w.exercises.filter((e) => e.name === name).flatMap((e) => e.sets), all = list.map((w) => ({ w, of: counted(sets(w)) }));
  const [title, unit, value] = CHARTS.find(([, , f]) => all.some((x) => f(x.of) > 0)) ?? CHARTS[2];
  const top = bestSet(all.flatMap((x) => x.of)), from = all.find((x) => x.of.includes(top));
  return {
    name, first: dayOfIt(list.at(-1)), top: top && { text: said(top), day: dayOfIt(from.w), id: from.w.id }, max: best(all.flatMap((x) => x.of)),
    chart: { title, unit, points: all.map((x) => ({ x: dayOfIt(x.w), y: Math.round(value(x.of) * 10) / 10 })).filter((p) => p.y > 0).reverse() },
    times: list.map((w) => ({ id: w.id, day: dayOfIt(w), name: label(w.title), sets: marked(sets(w), (marks[w.id] ?? []).filter((r) => r.name === name)) })),
  };
}
