import React, { useEffect, useMemo, useState } from 'react';
import { add, edit, pretty, remove, shift } from './hub';
import { Body, spoken, worked } from './body';
import { Chart, Icon, Panel, Stats } from './parts';
import { ROUTINES, bests, isRun, kmPerWeek, lifts, minutes, moved, perWeek, ran, series, smooth, strength } from './stats';
import { clock, pace } from './track';
import { counted, dayOf, kilos, long, records, weekOf } from './trained.js';
import { Ahead, Compared, Past, Session, Strip, still } from './trained';

function Change({ p, act }) {
  const old = p.asked, change = (v) => act(() => {
    if (v === 'plan') return old && remove('plan_changes', old.id);
    return old ? edit('plan_changes', old.id, { value: v, made: new Date().toISOString() }) : add('plan_changes', { kind: 'day', day: p.day, value: v });
  }, 'Changed. Ballast rearranges the week when it’s next online.');
  return (
    <label><span>Change this day</span>
      <select value={old?.value ?? 'plan'} onChange={(e) => change(e.target.value)}>
        <option value="plan">As planned</option>{Object.entries(ROUTINES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        {[...new Set([2, 3, 4, 5, 6, 8, 10, old?.value.startsWith('run ') && +old.value.slice(4)])].filter(Boolean).sort((a, b) => a - b).map((k) => <option key={k} value={`run ${k}`}>Run {k} km</option>)}
        <option value="rest">Rest</option>
      </select></label>
  );
}

const Tabs = ({ of, on, set, label }) => <div className="tabs" role="group" aria-label={label}>{of.map(([k, t]) => <button key={k} aria-pressed={k === on} onClick={() => set(k)}>{t}</button>)}</div>;

function Muscles({ h, d }) {
  const [span, setSpan] = useState('week'), back = { week: -7, month: -30 }[span];
  const sets = worked(h.workouts.filter((w) => w.started.slice(0, 10) > shift(d, back)).flatMap((w) => w.exercises));
  const eased = span === 'month' ? Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v / 4])) : sets;
  return <Panel><Tabs label="Time" of={[['week', 'Last 7 days'], ['month', 'Last 30']]} on={span} set={setSpan} /><div className="figure"><Body sets={eased} label={spoken(sets)} /></div><p className="under">{spoken(sets) || 'No lifting here.'}</p></Panel>;
}

function Records({ h }) {
  const [tab, setTab] = useState('best'), [n, setN] = useState(7), all = tab === 'best' ? bests(h.workouts) : h.workouts.map((w) => ({ name: w.title, text: isRun(w) ? `${ran(w).km.toFixed(2)} km` : `${w.exercises.reduce((k, e) => k + counted(e.sets).length, 0)} sets`, day: w.started.slice(0, 10), id: w.id }));
  return <Panel><Tabs label="Records" of={[['best', 'Personal bests'], ['all', 'History']]} on={tab} set={(k) => { setTab(k); setN(7); }} />
    <ul className="lines">{all.slice(0, n).map((x, i) => <li key={x.id + x.name + i}><a href={`#training/${x.id}`}><span>{x.name}</span><b>{x.text}</b><small>{pretty(x.day)}</small></a></li>)}</ul>{all.length > n && <button className="quiet" onClick={() => setN(n + 15)}>Show more</button>}{all.length === 0 && <p className="none">Your workouts and runs appear here.</p>}</Panel>;
}

const summary = (w) => {
  if (isRun(w)) { const r = ran(w); return [['Distance', `${r.km.toFixed(2)} km`], ['Time', r.sec > 0 && clock(r.sec)], ['Pace', pace(r.sec, r.km)]]; }
  const sets = w.exercises.reduce((n, e) => n + counted(e.sets).length, 0), kg = moved(w);
  return [['Time', minutes(w) > 0 && long(minutes(w))], ['Volume', kg > 0 && kilos(kg)], ['Sets', sets]];
};
const Card = ({ w }) => (
  <a className="panel card" href={`#training/${w.id}`}>
    <div className="who"><i><Icon of={isRun(w) ? 'run' : 'training'} size={20} /></i><div><strong>{w.title}</strong><small>{pretty(w.started, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, {w.started.slice(11, 16)}</small></div></div>
    <Stats of={summary(w)} />
    {!isRun(w) && <small>{w.exercises.slice(0, 3).map((e) => `${counted(e.sets).length} x ${e.name}`).join(', ')}{w.exercises.length > 3 && `, and ${w.exercises.length - 3} more`}</small>}
  </a>
);

const DAY = /^\d{4}-\d\d-\d\d$/;
/** What the address asks for after #training/: a day, a workout's id, or the name of an exercise with the day to go back to. */
const asked = () => { const [, a, b] = window.location.hash.split('/'); let name = a ?? ''; try { name = decodeURIComponent(name); } catch { /* not a name */ } return { name, day: DAY.test(a) ? a : null, back: DAY.test(b) ? b : null }; };

const useRecords = (workouts) => useMemo(() => records(workouts), [workouts]);

export function Training(props) {
  const { h, d, say, arg } = props, marks = useRecords(h.workouts), { name, back } = asked(), one = arg && h.workouts.find((w) => w.id === arg);
  if (one) {
    const day = one.started.slice(0, 10);
    return <><a className="back" href={`#training${day === d ? '' : `/${day}`}`}><Icon of="back" />Training</a><Session key={one.id} w={one} got={marks[one.id]} d={d} lead back={day} at={h.at} say={say} /><Compared h={h} w={one} /></>;
  }
  if (arg && h.workouts.some((w) => w.exercises.some((e) => e.name === name))) return <Past h={h} d={d} name={name} marks={marks} back={back} />;
  return <Days {...props} marks={marks} />;
}

function Days({ h, d, act, say, marks }) {
  // No day chosen means today, also after midnight. The address keeps the chosen one, for the way back from an exercise.
  const [chosen, setChosen] = useState(() => asked().day), day = chosen ?? d, x = dayOf(h, day, d), week = weekOf(h, day, d), before = h.workouts.find((w) => w.started.slice(0, 10) < d);
  useEffect(() => { const f = () => setChosen(asked().day); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const pick = (to) => { const same = to === d; setChosen(same ? null : to); window.history.replaceState(null, '', same ? '#training' : `#training/${to}`); window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' }); };
  const names = lifts(h.workouts), [lift, setLift] = useState(names.find((n) => n === 'Bench Press (Barbell)') ?? names[0] ?? ''), [n, setN] = useState(6);
  const runs = h.workouts.filter((w) => ran(w).km > 0), km = (list) => list.reduce((k, w) => k + ran(w).km, 0), far = Math.max(0, ...runs.map((w) => ran(w).km));
  const home = day !== d && <button onClick={() => pick(d)}>Back to today</button>, more = day >= d && x.state !== 'done' && <Change p={x.plan} act={act} />, all = { d, at: h.at, say };
  return (
    <>
      <p className="only-heard" role="status">{x.did.length > 0 && `${x.did.length} logged ${day === d ? 'today' : `on ${pretty(day)}`}`}</p>
      {x.did.map((w, i) => <Session key={w.id} w={w} got={marks[w.id]} lead={!i} back={chosen} {...all}>{!i && home}</Session>)}
      {(!x.did.length || x.left) && <Ahead key={day + x.state} x={x} d={d} lead={!x.did.length} more={x.left ? <Change p={x.plan} act={act} /> : more}>{!x.did.length && home}</Ahead>}
      {day === d && x.state === 'rest' && before && <><h2 className="part">Your last workout</h2><Session key={before.id} w={before} got={marks[before.id]} back={null} {...all} /></>}
      <Strip week={week} day={day} d={d} note={h.plan[0]?.note} pick={pick} />
      <div className="grid two">{x.did.map((w) => <Compared key={w.id} h={h} w={w} />)}<Muscles h={h} d={d} /><Records h={h} /></div>
      <div className="grid two">
        <Panel title="Running">
          <Stats of={[['This week', `${week.km.toFixed(1)} km`], ['Last 4 weeks', `${km(runs.filter((w) => w.started.slice(0, 10) > shift(d, -28))).toFixed(1)} km`], ['Longest', far > 0 && `${far.toFixed(1)} km`]]} />
          <Chart name="Kilometres per week" bars points={kmPerWeek(h.workouts, d)} unit=" km" />
        </Panel>
        <Panel title="Workouts per week"><Chart name="Workouts per week" bars points={perWeek(h.workouts, d)} goal={5} /></Panel>
        <Panel title="Estimated one-rep max">{names.length > 0 && <select aria-label="Lift" value={lift} onChange={(e) => setLift(e.target.value)}>{names.map((k) => <option key={k}>{k}</option>)}</select>}<Chart name={`${lift} one-rep max`} points={strength(h.workouts, lift)} unit=" kg" /></Panel>
        <Panel title="Weight, 7-day average"><Chart name="Weight" points={smooth(series(h.measures, 'weight_kg'))} unit=" kg" /></Panel>
      </div>
      <h2 className="part">Activities</h2>
      <div className="grid two">{h.workouts.slice(0, n).map((w) => <Card key={w.id} w={w} />)}</div>
      {h.workouts.length > n && <button className="after" onClick={() => setN(n + 12)}>Show more</button>}
    </>
  );
}
