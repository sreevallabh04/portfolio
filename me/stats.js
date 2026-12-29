import { shift } from './hub';

export const HABITS = {
  train: ['Train', 'The planned lift or run', '10 squats, 10 push-ups, 10 bridges, twice'],
  protein: ['Protein', 'Hit the day’s target', 'One shake'],
  sleep: ['Sleep', 'Lights out by 22:45', 'Alarm set, teeth, lights off'],
  skin: ['Skin', 'Morning and night routine', 'Wash and moisturise once'],
  career: ['Career', 'One focused hour', '5 minutes, one line logged'],
};
export const SPLIT = ['Easy run', 'Lower A', 'Push', 'Pull', 'Lower B', 'Upper', 'Run'];
export const weekday = (d) => new Date(d).getUTCDay();
export const monday = (d) => shift(d, -((weekday(d) + 6) % 7));
export const sum = (list, k) => list.reduce((n, x) => n + Number(x[k]), 0);

// Same rule as Ballast: warm-ups and sets above 20 reps say nothing about a one-rep max.
const best = (sets) => Math.max(0, ...sets.filter((s) => s.type !== 'warmup' && s.kg > 0 && s.reps >= 1 && s.reps <= 20).map((s) => (s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30))));
export const lifts = (workouts) => {
  const n = {};
  workouts.forEach((w) => w.exercises.forEach((e) => best(e.sets) && (n[e.name] = (n[e.name] || 0) + 1)));
  return Object.keys(n).sort((a, b) => n[b] - n[a]);
};
export const strength = (workouts, lift) =>
  [...workouts].reverse().map((w) => ({ x: w.started.slice(0, 10), y: Math.round(best(w.exercises.filter((e) => e.name === lift).flatMap((e) => e.sets)) * 10) / 10 })).filter((p) => p.y);
export const perWeek = (workouts, d, n = 12) =>
  Array.from({ length: n }, (_, i) => shift(monday(d), (i - n + 1) * 7)).map((m) => ({ x: m, y: workouts.filter((w) => monday(w.started.slice(0, 10)) === m).length }));
export const series = (measures, kind) => measures.filter((m) => m.kind === kind).map((m) => ({ x: m.day, y: Number(m.value) })).reverse();
/** The average of the seven days up to each reading, which hides daily water swings. */
export const smooth = (pts) => pts.map((p) => { const w = pts.filter((q) => q.x <= p.x && q.x > shift(p.x, -7)); return { x: p.x, y: Math.round((sum(w, 'y') / w.length) * 10) / 10 }; });
export const setText = (s) => [s.kg != null && `${s.kg} kg`, s.reps != null && `x ${s.reps}`, s.km != null && `${s.km} km`, s.sec != null && `${Math.floor(s.sec / 60)}:${String(s.sec % 60).padStart(2, '0')}`].filter(Boolean).join(' ');
/** Days with more than half of that day’s habits ticked. */
const enough = (d) => (d < '2027-01-18' ? 2 : 3); // the plan starts with two or three habits
export const shown = (habits) => { const by = {}; habits.forEach((h) => (by[h.day] ||= new Set()).add(h.habit)); return Object.entries(by).filter(([d, s]) => s.size >= enough(d)).length; };
export const nextBirthday = (b, d) => { const at = (y) => { const [, m, dd] = b.split('-'); const t = `${y}-${m}-${dd}`; return m === '02' && dd === '29' && new Date(t).toISOString().slice(0, 10) !== t ? `${y}-02-28` : t; }; const y = +d.slice(0, 4); return at(y) < d ? at(y + 1) : at(y); };

const at = (x) => Date.parse(x);
export const ROUTINES = { lowerA: 'Lower A', push: 'Push', pull: 'Pull', lowerB: 'Lower B', upper: 'Upper' };
const called = (v) => ROUTINES[v] ?? (v.startsWith('run') ? `Run ${v.slice(4) || 3} km` : 'Rest');
export const isRun = (w) => w.exercises.some((e) => e.sets.some((s) => s.km > 0)) && !w.exercises.some((e) => e.sets.some((s) => s.reps > 0));
export const ran = (w) => { const s = w.exercises.flatMap((e) => e.sets).filter((x) => x.km > 0); return { km: sum(s, 'km'), sec: s.reduce((n, x) => n + (x.sec ?? 0), 0) }; };
export const minutes = (w) => Math.max(0, Math.round((Date.parse(`${w.ended}Z`) - Date.parse(`${w.started}Z`)) / 60000));
export const moved = (w) => Math.round(w.exercises.flatMap((e) => e.sets).reduce((n, s) => n + (s.type === 'warmup' ? 0 : (s.kg ?? 0) * (s.reps ?? 0)), 0));

/** One day of training: what Ballast worked out, what was asked for since then, and what is already done. */
export function planned(h, day, d) {
  const p = h.plan[0], known = p?.days.find((x) => x.day === day), title = known?.title ?? SPLIT[weekday(day)];
  const ask = h.asked.find((c) => c.kind === 'day' && c.day === day && (!p || at(c.made) > at(p.at)));
  const name = ask ? called(ask.value) : title, run = /run/i.test(name), rest = name === 'Rest';
  const mine = h.workouts.filter((w) => w.started.slice(0, 10) === day), did = mine.find((w) => (run ? isRun(w) : w.title === name)) ?? (rest ? mine[0] : undefined);
  const state = did || known?.state === 'done' ? 'done' : rest ? 'rest' : day < d ? 'missed' : 'planned';
  return { day, name, run, rest, state, did, why: ask ? 'You changed this day. Ballast rearranges the rest of the week the next time it’s online.' : known?.why ?? '', exercises: ask ? [] : known?.exercises ?? [], known: Boolean(known), asked: h.asked.find((c) => c.kind === 'day' && c.day === day) };
}
export const kmPerWeek = (workouts, d, n = 12) =>
  Array.from({ length: n }, (_, i) => shift(monday(d), (i - n + 1) * 7)).map((m) => ({ x: m, y: Math.round(workouts.filter((w) => monday(w.started.slice(0, 10)) === m).reduce((k, w) => k + ran(w).km, 0) * 10) / 10 }));
