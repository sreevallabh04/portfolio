import React, { useEffect, useState } from 'react';
import { add, coach, edit, pretty, remove, routeOf, shift } from './hub';
import { Body, spoken, worked } from './body';
import { Chart, Icon, Panel, Stats, Top } from './parts';
import { ROUTINES, bests, isRun, kmPerWeek, lifts, minutes, monday, moved, perWeek, planned, ran, series, setText, smooth, strength, weekday } from './stats';
import { clock, draw, facts, pace, read } from './track';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SAYS = { done: 'Done', missed: 'Missed', planned: '', rest: '' };
export const long = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

export const Sets = ({ of }) => <ul className="sets">{of.map((e, i) => <li key={i}><span>{e.name}</span><small>{e.sets}</small></li>)}</ul>;

function Day({ p, d, act }) {
  const old = p.asked, change = (v) => act(() => {
    if (v === 'plan') return old && remove('plan_changes', old.id);
    return old ? edit('plan_changes', old.id, { value: v, made: new Date().toISOString() }) : add('plan_changes', { kind: 'day', day: p.day, value: v });
  }, 'Changed. Ballast rearranges the week when it’s next online.');
  return (
    <Panel title={p.name} side={<span className={`chip ${p.state}`}>{SAYS[p.state] || (p.day === d ? 'Today' : pretty(p.day, { weekday: 'long', day: 'numeric', month: 'short' }))}</span>}>
      {p.why && <p className="why">{p.why}</p>}
      {p.exercises.length > 0 ? <Sets of={p.exercises} /> : p.rest ? <p className="none">Sleep, eat your protein, walk a little.</p> : !p.known && !p.did && <p className="none">Connect Ballast in Setup to see the sets and weights.</p>}
      {p.did && <a className="button mint" href={`#training/${p.did.id}`}>See what you did</a>}
      {p.day >= d && p.state !== 'done' && <label><span>Change this day</span>
        <select value={old?.value ?? 'plan'} onChange={(e) => change(e.target.value)}>
          <option value="plan">As planned</option>{Object.entries(ROUTINES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          {[...new Set([2, 3, 4, 5, 6, 8, 10, old?.value.startsWith('run ') && +old.value.slice(4)])].filter(Boolean).sort((a, b) => a - b).map((k) => <option key={k} value={`run ${k}`}>Run {k} km</option>)}
          <option value="rest">Rest</option>
        </select></label>}
    </Panel>
  );
}

const Tabs = ({ of, on, set, label }) => <div className="tabs" role="group" aria-label={label}>{of.map(([k, t]) => <button key={k} aria-pressed={k === on} onClick={() => set(k)}>{t}</button>)}</div>;

function Muscles({ h, d, p }) {
  const [span, setSpan] = useState('day'), back = { week: -7, month: -30 }[span];
  const lifts = back ? h.workouts.filter((w) => w.started.slice(0, 10) > shift(d, back)).flatMap((w) => w.exercises) : p.did?.exercises ?? p.exercises, sets = worked(lifts);
  const eased = span === 'month' ? Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v / 4])) : sets;
  return <Panel><Tabs label="Time" of={[['day', p.day === d ? 'Today' : 'This day'], ['week', 'Last 7 days'], ['month', 'Last 30']]} on={span} set={setSpan} /><div className="figure"><Body sets={eased} label={spoken(sets)} /></div><p className="under">{spoken(sets) || 'No lifting here.'}</p></Panel>;
}

function Records({ h }) {
  const [tab, setTab] = useState('best'), [n, setN] = useState(7), all = tab === 'best' ? bests(h.workouts) : h.workouts.map((w) => ({ name: w.title, text: isRun(w) ? `${ran(w).km.toFixed(2)} km` : `${w.exercises.reduce((k, e) => k + e.sets.length, 0)} sets`, day: w.started.slice(0, 10), id: w.id }));
  return <Panel><Tabs label="Records" of={[['best', 'Personal bests'], ['all', 'History']]} on={tab} set={(k) => { setTab(k); setN(7); }} />
    <ul className="lines">{all.slice(0, n).map((x, i) => <li key={x.id + x.name + i}><a href={`#training/${x.id}`}><span>{x.name}</span><b>{x.text}</b><small>{pretty(x.day)}</small></a></li>)}</ul>{all.length > n && <button className="quiet" onClick={() => setN(n + 15)}>Show more</button>}{all.length === 0 && <p className="none">Your workouts and runs appear here.</p>}</Panel>;
}

const summary = (w) => {
  if (isRun(w)) { const r = ran(w); return [['Distance', `${r.km.toFixed(2)} km`], ['Time', r.sec > 0 && clock(r.sec)], ['Pace', pace(r.sec, r.km)]]; }
  const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0), kg = moved(w);
  return [['Time', minutes(w) > 0 && long(minutes(w))], ['Volume', kg > 0 && `${kg.toLocaleString('en-IN')} kg`], ['Sets', sets]];
};
const Card = ({ w }) => (
  <a className="panel card" href={`#training/${w.id}`}>
    <div className="who"><i><Icon of={isRun(w) ? 'run' : 'training'} size={20} /></i><div><strong>{w.title}</strong><small>{pretty(w.started, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, {w.started.slice(11, 16)}</small></div></div>
    <Stats of={summary(w)} />
    {!isRun(w) && <small>{w.exercises.slice(0, 3).map((e) => `${e.sets.length} x ${e.name}`).join(', ')}{w.exercises.length > 3 && `, and ${w.exercises.length - 3} more`}</small>}
  </a>
);

const Route = ({ f, marks }) => {
  const w = 360, h = 230, { pieces, at } = draw(f, w, h), a = at(f[0]), z = at(f.at(-1));
  return (
    <figure className="route"><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="The shape of the route, north up">
      {pieces.map((p, i) => <polyline key={i} points={p} />)}
      {marks.map((m, i) => { const [x, y] = at(m); return <g key={i} className="mark"><circle cx={x} cy={y} r="9" /><text x={x} y={y + 4} textAnchor="middle">{i + 1}</text></g>; })}
      <circle className="end" cx={z[0]} cy={z[1]} r="6" /><circle className="start" cx={a[0]} cy={a[1]} r="6" />
    </svg><figcaption>Green is the start, white the finish. Numbers are kilometres.</figcaption></figure>
  );
};

function One({ w, say }) {
  const run = isRun(w), [track, setTrack] = useState(null), [talk, setTalk] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; if (run) routeOf(w.id).then((r) => on && setTrack(read(r))).catch((e) => on && say(e.message)); return () => { on = false; }; }, [w.id, run, say]);
  const parts = worked(w.exercises), f = track?.length > 1 ? facts(track) : null, slow = f && Math.max(...f.splits.map((s) => s.sec / s.km));
  const ask = async () => { setBusy(true); try { setTalk((await coach({ about: w.key })).answer); } catch (e) { say(e.message); } setBusy(false); };
  return (
    <>
      <a className="back" href="#training"><Icon of="back" />Training</a>
      <Top title={w.title} sub={`${pretty(w.started, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${w.started.slice(11, 16)}`} />
      <div className="grid two">
        <Panel>
          <Stats of={[...summary(w), ['Climbed', f?.up >= 1 && `${Math.round(f.up)} m`]]} />
          {w.note && <p>{w.note}</p>}
          {talk ? <p className="said">{talk}</p> : <button disabled={busy} onClick={ask}>{busy ? 'The coach is looking' : 'What does the coach say?'}</button>}
        </Panel>
        {!run && Object.keys(parts).length > 0 && <Panel><div className="figure"><Body sets={parts} /></div><p className="under">{spoken(parts)}</p></Panel>}
        {f && <Panel title="Route"><Route f={track} marks={f.marks} /></Panel>}
        {f?.splits.length > 0 && <Panel title="Splits"><table className="splits"><thead><tr><th>Km</th><th>Pace</th><th>Climb</th></tr></thead><tbody>
          {f.splits.map((s, i) => <tr key={i}><td>{s.km === 1 ? i + 1 : s.km.toFixed(2)}</td><td><i style={{ width: `${((s.sec / s.km) / slow) * 100}%` }}>{pace(s.sec, s.km)}</i></td><td>{Math.round(s.up)} m</td></tr>)}</tbody></table></Panel>}
        {!run && w.exercises.map((e, i) => <Panel key={i} title={e.name}>{e.note && <p>{e.note}</p>}<table><tbody>{e.sets.map((s, k) => <tr key={k}><td>{s.type === 'warmup' ? 'Warm-up' : `Set ${e.sets.slice(0, k + 1).filter((x) => x.type !== 'warmup').length}`}</td><td>{setText(s)}</td></tr>)}</tbody></table></Panel>)}
      </div>
    </>
  );
}

export function Training({ h, d, act, say, arg }) {
  const names = lifts(h.workouts), [lift, setLift] = useState(names.find((x) => x === 'Bench Press (Barbell)') ?? names[0] ?? ''), [n, setN] = useState(6), asked = /^\d{4}-\d\d-\d\d$/.test(arg ?? '') ? arg : d, [day, setDay] = useState(asked);
  const one = arg && h.workouts.find((w) => w.id === arg); if (one) return <One key={one.id} w={one} say={say} />;
  const from = monday(day), days = Array.from({ length: 7 }, (_, i) => planned(h, shift(from, i), d)), p = days.find((x) => x.day === day), week = h.workouts.filter((w) => monday(w.started.slice(0, 10)) === from);
  const runs = h.workouts.filter((w) => ran(w).km > 0), km = (list) => list.reduce((k, w) => k + ran(w).km, 0), far = Math.max(0, ...runs.map((w) => ran(w).km)), kg = week.reduce((k, w) => k + moved(w), 0);
  return (
    <>
      <Top title="Training" sub={h.plan[0]?.note} />
      <section className="panel board"><header><h2>{from === monday(d) ? 'This week' : `Week of ${pretty(from)}`} <small>{days.filter((x) => x.state === 'done').length} of {days.filter((x) => !x.rest).length} done{kg > 0 && `, ${kg.toLocaleString('en-IN')} kg lifted`}</small></h2>
        <div className="step"><button className="round small" aria-label="Week before" onClick={() => setDay(shift(day, -7))}><Icon of="back" size={20} /></button><button className="round small" aria-label="Week after" onClick={() => setDay(shift(day, 7))}><Icon of="next" size={20} /></button></div></header>
        <ol>{days.map((x) => <li key={x.day}><button className={x.state} aria-current={x.day === day ? 'date' : undefined} onClick={() => setDay(x.day)}><span>{DAYS[weekday(x.day)]} {+x.day.slice(8)}{['done', 'missed'].includes(x.state) && <Icon of={x.state} size={16} />}</span><b>{x.name}</b><span className="only-heard">{SAYS[x.state]}</span></button></li>)}</ol></section>
      <div className="grid two"><Day p={p} d={d} act={act} /><div className="stacked"><Muscles h={h} d={d} p={p} /><Records h={h} /></div></div>
      <div className="grid two">
        <Panel title="Running">
          <Stats of={[['This week', `${km(runs.filter((w) => week.includes(w))).toFixed(1)} km`], ['Last 4 weeks', `${km(runs.filter((w) => w.started.slice(0, 10) > shift(d, -28))).toFixed(1)} km`], ['Longest', far > 0 && `${far.toFixed(1)} km`]]} />
          <Chart name="Kilometres per week" bars points={kmPerWeek(h.workouts, d)} unit=" km" />
        </Panel>
        <Panel title="Workouts per week"><Chart name="Workouts per week" bars points={perWeek(h.workouts, d)} goal={5} /></Panel>
        <Panel title="Estimated one-rep max">{names.length > 0 && <select aria-label="Lift" value={lift} onChange={(e) => setLift(e.target.value)}>{names.map((x) => <option key={x}>{x}</option>)}</select>}<Chart name={`${lift} one-rep max`} points={strength(h.workouts, lift)} unit=" kg" /></Panel>
        <Panel title="Weight, 7-day average"><Chart name="Weight" points={smooth(series(h.measures, 'weight_kg'))} unit=" kg" /></Panel>
      </div>
      <h2 className="part">Activities</h2>
      <div className="grid two">{h.workouts.slice(0, n).map((w) => <Card key={w.id} w={w} />)}</div>
      {h.workouts.length > n && <button className="after" onClick={() => setN(n + 12)}>Show more</button>}
    </>
  );
}
