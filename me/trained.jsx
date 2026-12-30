import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Body, spoken, worked } from './body';
import { coach, pretty, routeOf, shift } from './hub';
import { Chart, Icon, Panel, Stats, Top } from './parts';
import { weekday } from './stats';
import { clock, draw, facts, pace, read } from './track';
import { before, compared, kilos, long, pastOf, trained } from './trained.js';
import './trained.css';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL = { weekday: 'long', day: 'numeric', month: 'long' };
/** "Today, Tuesday 12 January". The year only when it's another one. */
export const dayWords = (day, d) => {
  const near = { [d]: 'Today, ', [shift(d, -1)]: 'Yesterday, ', [shift(d, 1)]: 'Tomorrow, ' }[day] ?? '';
  return near + pretty(day, { ...FULL, ...(day.slice(0, 4) !== d.slice(0, 4) && !near && { year: 'numeric' }) });
};
export const pastHref = (name, day) => `#training/${encodeURIComponent(name)}${day ? `/${day}` : ''}`;
export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A number that counts up when it first shows, and on from the old one when it changes. Half a second, and a screen reader gets the real one at once. */
export function Count({ to, show }) {
  const ref = useRef(null), was = useRef(0);
  useLayoutEffect(() => {
    const el = ref.current, from = was.current, say = (v) => { el.textContent = show(v); }; was.current = to;
    if (from === to || still() || document.hidden) return undefined;
    el.style.minWidth = `${el.offsetWidth}px`; // the real number is in place now, so nothing moves while it counts
    let next; const start = performance.now(), step = (t) => { const k = Math.min(1, Math.max(0, (t - start) / 500)); say(k < 1 ? from + (to - from) * (1 - (1 - k) ** 4) : to); if (k < 1) next = requestAnimationFrame(step); else el.style.minWidth = ''; };
    step(start); next = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(next); el.style.minWidth = ''; say(to); };
  }, [to]); // eslint-disable-line react-hooks/exhaustive-deps
  return <><span className="count" aria-hidden="true" ref={ref}>{show(to)}</span><span className="only-heard">{show(to)}</span></>;
}
const stat = (name, value, show, gold) => value > 0 && [name, <Count key={name} to={value} show={show} />, gold];
const Numbers = ({ of }) => <dl className="stats">{of.filter(Boolean).map(([name, value, gold]) => <div key={name} className={gold ? 'gold' : undefined}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;

function Ask({ about, say, children }) {
  const [talk, setTalk] = useState(''), [busy, setBusy] = useState(false);
  const ask = async () => { setBusy(true); try { setTalk((await coach({ about })).answer); } catch (e) { say(e.message); } setBusy(false); };
  return <><div className="did-sum">{children}{!talk && <button className="quiet" disabled={busy} onClick={ask}>{busy ? 'The coach is looking' : 'What does the coach say?'}</button>}</div>{talk && <p className="said">{talk}</p>}</>;
}

const TYPES = { warmup: 'Warm-up', dropset: 'Drop set', failure: 'To failure' };
export const Chips = ({ sets }) => <span className="did-sets">{sets.map((s, i) => <span key={i} className={['chip', s.record ? 'record' : s.best ? 'best' : '', s.type === 'warmup' ? 'warm' : ''].filter(Boolean).join(' ')}>{TYPES[s.type] && <small>{TYPES[s.type]}</small>}{s.text || 'Done'}{(s.record || s.best) && <span className="only-heard">{s.record ? ', new record' : ', best set'}</span>}</span>)}</span>;
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);

const Lifts = ({ t, back }) => {
  const sets = t.exercises.flatMap((e) => e.sets), gold = sets.some((s) => s.record), best = sets.some((s) => s.best && !s.record);
  return (
    <Panel>
      <ul className="did-lifts">{t.exercises.map((e, i) => (
        <li key={i} style={{ '--i': i }}><a href={pastHref(e.name, back)}>
          <span className="did-name"><b>{e.name}</b><Icon of="next" size={16} /></span><Chips sets={e.sets} />
          {e.records.length > 0 && <small className="gold">New record: {and(e.records)}</small>}{e.note && <small>{e.note}</small>}
        </a></li>))}</ul>
      {(gold || best) && <p className="hint did-key">{best && <span><i className="best" />Best set</span>}{gold && <span><i className="record" />New record</span>}</p>}
    </Panel>
  );
};

const Route = ({ f, marks }) => {
  const w = 360, h = 230, { pieces, at } = draw(f, w, h), a = at(f[0]), z = at(f.at(-1));
  return (
    <figure className="route did-route"><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="The shape of the route, north up">
      {pieces.map((p, i) => <polyline key={i} points={p} pathLength="1" />)}
      {marks.map((m, i) => { const [x, y] = at(m); return <g key={i} className="mark"><circle cx={x} cy={y} r="9" /><text x={x} y={y + 4} textAnchor="middle">{i + 1}</text></g>; })}
      <circle className="end" cx={z[0]} cy={z[1]} r="6" /><circle className="start" cx={a[0]} cy={a[1]} r="6" />
    </svg><figcaption>Green is the start, white the finish. Numbers are kilometres.</figcaption></figure>
  );
};
const Splits = ({ of }) => {
  const slow = Math.max(...of.map((s) => s.sec / s.km));
  return <Panel title="Splits"><table className="splits"><thead><tr><th>Km</th><th>Pace</th><th>Climb</th></tr></thead><tbody>
    {of.map((s, i) => <tr key={i} style={{ '--i': i }}><td>{s.km === 1 ? i + 1 : s.km.toFixed(2)}</td><td><i style={{ width: `${((s.sec / s.km) / slow) * 100}%` }}>{pace(s.sec, s.km)}</i></td><td>{Math.round(s.up)} m</td></tr>)}</tbody></table></Panel>;
};

/** One finished workout or run. `lead` is the one the page opens with. `back` is the day an exercise's page goes back to. */
export function Session({ w, got, d, lead, back, at, say, children }) {
  const t = trained(w, got), [track, setTrack] = useState(null), have = track?.length > 0, Name = lead ? 'h1' : 'h2';
  // A route can arrive after its run, so it's looked for again with every refresh until it's there.
  useEffect(() => { if (!t.run || have) return undefined; let on = true; routeOf(w.id).then((r) => on && setTrack(read(r))).catch((e) => on && say(e.message)); return () => { on = false; }; }, [w.id, t.run, have, at, say]);
  const f = track?.length > 1 ? facts(track) : null;
  return (
    <article className="did">
      <header className="top"><div><p className="did-when">{dayWords(t.day, d)}, {t.time}</p><Name className={lead ? undefined : 'big'}>{t.name}</Name></div>{children}</header>
      <Panel><Ask about={w.key} say={say}><Numbers of={t.run
        ? [stat('Distance', t.km, (v) => `${v.toFixed(2)} km`), stat('Time', t.sec, clock), t.km > 0 && stat('Pace', t.sec / t.km, (v) => pace(v, 1)), f && stat('Climbed', Math.round(f.up), (v) => `${Math.round(v)} m`)]
        : [stat('Duration', t.minutes, (v) => long(Math.round(v))), stat('Volume', t.kg, kilos), stat('Sets', t.count, (v) => String(Math.round(v))), stat(t.records === 1 ? 'Record' : 'Records', t.records, (v) => String(Math.round(v)), true)]} /></Ask>
        {t.note && <p>{t.note}</p>}</Panel>
      {t.run ? <div className="grid two">
        <Panel title="Route">{f ? <Route f={track} marks={f.marks} /> : <p className="none">{track ? 'No route was saved for this run, so there are no splits.' : 'Looking for the route'}</p>}</Panel>
        {f?.splits.length > 0 && <Splits of={f.splits} />}
      </div> : <div className={spoken(t.muscles) ? 'did-two' : 'did-one'}>
        {spoken(t.muscles) && <Panel><div className="figure"><Body sets={t.muscles} /></div><p className="under">{spoken(t.muscles)}</p></Panel>}
        <Lifts t={t} back={back} />
      </div>}
    </article>
  );
}

const Sets = ({ of }) => <ul className="sets">{of.map((e, i) => <li key={i}><span>{e.name}</span><small>{e.sets}</small></li>)}</ul>;
/** A day without a workout: the plan, a rest day, or nothing. `more` is what can be done about it. */
export function Ahead({ x, d, lead, more, children }) {
  const { day, state, plan } = x, Name = lead ? 'h1' : 'h2', parts = worked(plan.exercises), show = ['planned', 'missed'].includes(state) || x.left;
  const when = x.left ? 'Still planned today' : state === 'planned' ? (day === d ? `Planned for today, ${pretty(day, FULL)}` : `Planned for ${dayWords(day, d).replace('Tomorrow, ', 'tomorrow, ')}`) : dayWords(day, d);
  const line = state === 'rest' ? 'Sleep, eat your protein, walk a little.' : state === 'done' && !x.left ? 'Ballast says this is done. The workout itself hasn’t arrived yet.' : state === 'empty' ? (plan.known ? `${plan.name} was planned.` : 'If you trained, open Ballast once so it can send the workout.') : !plan.known && !plan.run && 'Connect Ballast in Setup to see the sets and weights.';
  return (
    <article className="did">
      <header className="top"><div><p className="did-when">{when}</p><Name className={lead ? undefined : 'big'}>{state === 'rest' ? 'Rest day' : state === 'empty' ? 'Nothing logged' : plan.name}</Name></div>{state === 'missed' && <span className="chip missed">Missed</span>}{children}</header>
      <div className={show && spoken(parts) ? 'did-two' : 'did-one'}>
        {show && spoken(parts) && <Panel><div className="figure did-plan"><Body sets={parts} label={`Planned: ${spoken(parts)}`} /></div><p className="under">Will work: {spoken(parts).toLowerCase()}</p></Panel>}
        <Panel>{plan.why && <p className="why">{plan.why}</p>}{show && plan.exercises.length > 0 && <Sets of={plan.exercises} />}{line && <p className="none">{line}</p>}{more}</Panel>
      </div>
    </article>
  );
}

const SAYS = { done: 'Done', missed: 'Missed', planned: 'Planned', rest: '', empty: 'Nothing logged' };
/** Seven days. The one that shows above is marked. */
export const Strip = ({ week, day, d, note, pick }) => (
  <section className="panel board did-week"><header><h2>{week.days.some((x) => x.day === d) ? 'This week' : `Week of ${pretty(week.days[0].day)}`} <small>{week.of ? `${week.done} of ${week.of} done` : `${week.done} ${week.done === 1 ? 'day' : 'days'} trained`}{week.kg > 0 && `, ${kilos(week.kg)} lifted`}{week.km > 0 && `, ${week.km.toFixed(1)} km run`}</small></h2>
    <div className="step"><button className="round small" aria-label="Week before" onClick={() => pick(shift(day, -7))}><Icon of="back" size={20} /></button><button className="round small" aria-label="Week after" onClick={() => pick(shift(day, 7))}><Icon of="next" size={20} /></button></div></header>
    <ol>{week.days.map((x) => <li key={x.day}><button className={x.state} aria-current={x.day === day ? 'date' : undefined} onClick={() => pick(x.day)}>
      <span>{x.day === d ? 'Today' : `${DAYS[weekday(x.day)]} ${+x.day.slice(8)}`}{['done', 'missed'].includes(x.state) && <Icon of={x.state} size={16} />}</span><b>{x.name}</b><span className="only-heard">{SAYS[x.state]}</span></button></li>)}</ol>
    {note && <p className="none">{note}</p>}</section>
);

/** This workout next to the last one like it: what changed, and in one line what didn't. */
export function Compared({ h, w }) {
  const was = before(h.workouts, w); if (!was) return null;
  const rows = compared(w, was), other = rows.filter((r) => r.change !== 'Same'), same = rows.filter((r) => r.change === 'Same').map((r) => r.name); if (!rows.length) return null;
  return <Panel title={`${trained(w).name}, compared with ${pretty(was.started)}`} side={<a className="button quiet" href={`#training/${was.id}`}>Open that one</a>}>
    {other.length > 0 && <ul className="sets did-then">{other.map((r) => <li key={r.name}><span>{r.name}<small>{r.was} then, {r.now} now</small></span><b className={r.up ? 'up' : undefined}>{r.change}</b></li>)}</ul>}
    {same.length > 0 && <p className="none">{other.length ? 'The same as then' : 'Everything is the same as then'}: {and(same)}.</p>}</Panel>;
}

/** Every time an exercise was done. Opened by its name: #training/Bench%20Press%20(Barbell). */
export function Past({ h, d, name, marks, back }) {
  const p = pastOf(h.workouts, name, marks), [n, setN] = useState(10), year = { day: 'numeric', month: 'short', year: 'numeric' };
  return (
    <>
      <a className="back" href={`#training${back ? `/${back}` : ''}`}><Icon of="back" />Training</a>
      <Top title={name} sub={p.times.length === 1 ? `Once, on ${pretty(p.first, year)}` : `${p.times.length} times since ${pretty(p.first, year)}`} />
      <div className="grid two">
        <Panel title={p.chart.title}><Stats of={[['Best set', p.top?.text], ['Estimated one-rep max', p.max > 0 && `${Math.round(p.max * 10) / 10} kg`]]} /><Chart name={`${name}, ${p.chart.title.toLowerCase()}`} points={p.chart.points} unit={p.chart.unit} /></Panel>
        <Panel title="Every time"><ul className="did-lifts">{p.times.slice(0, n).map((x) => <li key={x.id}><a href={`#training/${x.id}`}><span className="did-name"><b>{x.day === d ? 'Today' : pretty(x.day, { weekday: 'short', ...year })}</b><small>{x.name}</small></span><Chips sets={x.sets} /></a></li>)}</ul>
          {p.times.length > n && <button className="quiet" onClick={() => setN(n + 20)}>Show more</button>}</Panel>
      </div>
    </>
  );
}
