import { pretty, shift } from './hub';
import { pace } from './track';

export const HABITS = {
  train: ['Train', 'The planned lift or run', '10 squats, 10 push-ups, 10 bridges, twice'],
  protein: ['Protein', 'Hit the day’s target', 'One shake'],
  sleep: ['Sleep', 'Lights out by 22:45', 'Alarm set, teeth, lights off'],
  skin: ['Skin', 'Morning and night routine', 'Wash and moisturise once'],
  career: ['Career', 'One focused hour', '5 minutes, one line logged'],
};
/** The week of the 2027 plan from Sunday on, for days Ballast hasn't sent. Upper is on every other Sunday, from 10 January to 22 August. */
export const SPLIT = ['Upper', 'Lower A', 'Push', 'Easy run', 'Lower B', 'Pull', 'Long run'];
export const weekday = (d) => new Date(d).getUTCDay();
const STARTS = { Pull: '12:00', Upper: '10:00' }; // the other lifts start at 7:00
export const usual = (d) => (weekday(d) || (d >= '2027-01-10' && d <= '2027-08-22' && ((Date.parse(d) - Date.parse('2027-01-10')) / 86400000) % 14 === 0) ? SPLIT[weekday(d)] : 'Rest');
export const monday = (d) => shift(d, -((weekday(d) + 6) % 7));
export const sum = (list, k) => list.reduce((n, x) => n + Number(x[k]), 0);

// Same rules as Ballast, so both show the same numbers: the share of a one-rep max for each number of reps, and warm-ups and sets above 20 reps say nothing about it.
const SHARE = [1, 0.97, 0.94, 0.92, 0.89, 0.86, 0.83, 0.81, 0.78, 0.75, 0.73, 0.71, 0.7, 0.68, 0.67, 0.65, 0.64, 0.63, 0.61, 0.6];
export const oneRm = (s) => (s.type !== 'warmup' && s.kg > 0 && s.reps >= 1 && s.reps <= 20 ? s.kg / SHARE[s.reps - 1] : 0);
export const best = (sets) => Math.max(0, ...sets.map(oneRm));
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
  const p = h.plan[0], known = p?.days.find((x) => x.day === day), title = known?.title ?? usual(day);
  const ask = h.asked.find((c) => c.kind === 'day' && c.day === day && (!p || at(c.made) > at(p.at)));
  const name = ask ? called(ask.value) : title, run = /run/i.test(name), rest = name === 'Rest';
  const mine = h.workouts.filter((w) => w.started.slice(0, 10) === day), did = mine.find((w) => (run ? isRun(w) : w.title === name)) ?? (rest ? mine[0] : undefined);
  const state = did || known?.state === 'done' ? 'done' : rest ? 'rest' : day < d ? 'missed' : 'planned';
  return { day, name, run, rest, state, did, why: ask ? 'You changed this day. Ballast rearranges the rest of the week the next time it’s online.' : known?.why ?? '', exercises: ask ? [] : known?.exercises ?? [], known: Boolean(known), asked: h.asked.find((c) => c.kind === 'day' && c.day === day) };
}
/** A step of a goal that was dropped or reached is no longer something to do. */
export const stillOn = (h, i) => i.status !== 'open' || !i.goal || h.goals.some((g) => g.id === i.goal && g.status === 'open');
/** How far a goal is, from 0 to 1, by its number or its steps. Null when a bar would be wrong: on the way down to a number, or past it. */
export function reach(h, g) {
  const now = Number(g.current ?? 0), to = Number(g.target), steps = h.items.filter((i) => i.goal === g.id && i.status !== 'dropped');
  if (g.target != null) return to > 0 && now <= to ? now / to : null;
  return steps.length ? steps.filter((i) => i.status === 'done').length / steps.length : 0;
}
/** "3 of 21.1 km", or both numbers by name when the goal is lower than where it stands. */
export const standing = (g) => (Number(g.current ?? 0) > Number(g.target) ? `Now ${Number(g.current)}, goal ${Number(g.target)} ${g.unit}` : `${Number(g.current ?? 0)} of ${Number(g.target)} ${g.unit}`).trim();
/** Everything on one day, in order: tasks, the workout and birthdays. Today also carries what is overdue. */
export function agenda(h, day, d) {
  const t = planned(h, day, d), goal = (i) => h.goals.find((g) => g.id === i.goal)?.title;
  const list = h.items.filter((i) => i.area === 'task' && i.due && i.status !== 'dropped' && stillOn(h, i) && (i.due === day || (day === d && i.due < d && i.status === 'open')))
    .map((i) => ({ key: i.id, id: i.id, title: i.title, time: i.starts?.slice(0, 5) ?? '', done: i.status === 'done', late: i.due < day, sub: i.due < day ? `Since ${pretty(i.due)}` : goal(i) }));
  if (!t.rest || t.did) list.push({ key: 'train', train: true, title: t.did?.title ?? t.name, time: t.did?.started.slice(11, 16) ?? (t.run ? '' : STARTS[t.name] ?? '07:00'), done: t.state === 'done', missed: t.state === 'missed', href: t.did ? `#training/${t.did.id}` : `#training/${day}` });
  h.people.forEach((p) => p.birthday && nextBirthday(p.birthday, day) === day && list.push({ key: p.id, title: `${p.name}’s birthday`, time: '', mark: true }));
  return list.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}
/** The best set of every lift, newest records first, and the longest and fastest runs. */
export function bests(workouts) {
  const top = {};
  for (const w of workouts) for (const e of w.exercises) for (const s of e.sets) { const m = best([s]); if (m && (!top[e.name] || m > top[e.name].m)) top[e.name] = { name: e.name, m, text: `${s.kg} kg x ${s.reps}`, day: w.started.slice(0, 10), id: w.id }; }
  const lift = Object.values(top).sort((a, b) => b.day.localeCompare(a.day)), runs = workouts.map((w) => ({ w, ...ran(w) })).filter((r) => r.km > 0), far = [...runs].sort((a, b) => b.km - a.km)[0], quick = runs.filter((r) => r.km >= 1 && r.sec > 0).sort((a, b) => a.sec / a.km - b.sec / b.km)[0];
  return [far && { name: 'Longest run', text: `${far.km.toFixed(2)} km`, day: far.w.started.slice(0, 10), id: far.w.id }, quick && { name: 'Fastest run', text: pace(quick.sec, quick.km), day: quick.w.started.slice(0, 10), id: quick.w.id }, ...lift].filter(Boolean);
}
export const kmPerWeek = (workouts, d, n = 12) =>
  Array.from({ length: n }, (_, i) => shift(monday(d), (i - n + 1) * 7)).map((m) => ({ x: m, y: Math.round(workouts.filter((w) => monday(w.started.slice(0, 10)) === m).reduce((k, w) => k + ran(w).km, 0) * 10) / 10 }));
