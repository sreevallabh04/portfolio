import React, { useEffect, useState } from 'react';
import { add, coach, edit, pretty, remove, routeOf, shift } from './hub';
import { Chart, Icon, Panel, Row, Stats, Top } from './parts';
import { ROUTINES, isRun, kmPerWeek, lifts, minutes, monday, moved, perWeek, planned, ran, series, setText, smooth, strength, weekday } from './stats';
import { clock, draw, facts, pace, read } from './track';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SAYS = { done: 'Done', missed: 'Missed', planned: '', rest: '' };
const look = (p) => (p.state === 'done' ? 'done' : p.state === 'missed' ? 'missed' : p.run ? 'run' : p.rest ? 'rest' : 'training');
export const long = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

/** Monday to Sunday at a glance. */
export const Week = ({ h, d }) => (
  <ol className="week">
    {Array.from({ length: 7 }, (_, i) => planned(h, shift(monday(d), i), d)).map((p) => (
      <li key={p.day} className={p.state} aria-current={p.day === d ? 'date' : undefined}>
        <span>{DAYS[weekday(p.day)]}</span><i><Icon of={look(p)} size={20} /></i><small>{p.name}</small><span className="only-heard">{SAYS[p.state]}</span>
      </li>
    ))}
  </ol>
);

export const Sets = ({ of }) => <ul className="sets">{of.map((e, i) => <li key={i}><span>{e.name}</span><small>{e.sets}</small></li>)}</ul>;

function Day({ p, d, act }) {
  const old = p.asked, change = (v) => act(() => {
    if (v === 'plan') return old && remove('plan_changes', old.id);
    return old ? edit('plan_changes', old.id, { value: v, made: new Date().toISOString() }) : add('plan_changes', { kind: 'day', day: p.day, value: v });
  }, 'Changed. Ballast rearranges the week when it’s next online.');
  return (
    <details className={`day ${p.state}`} name="day">
      <summary><i><Icon of={look(p)} size={20} /></i><span><strong>{p.name}</strong><small>{pretty(p.day, { weekday: 'long', day: 'numeric', month: 'short' })}</small></span><em>{p.day === d && p.state === 'planned' ? 'Today' : SAYS[p.state]}</em></summary>
      {p.why && <p className="why">{p.why}</p>}
      {p.exercises.length > 0 && <Sets of={p.exercises} />}
      {p.did && <a className="button" href={`#training/${p.did.id}`}>See what you did</a>}
      {p.day >= d && p.state !== 'done' && <label><span>Change this day</span>
        <select value={old?.value ?? 'plan'} onChange={(e) => change(e.target.value)}>
          <option value="plan">As planned</option>{Object.entries(ROUTINES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          {[...new Set([2, 3, 4, 5, 6, 8, 10, old?.value.startsWith('run ') && +old.value.slice(4)])].filter(Boolean).sort((a, b) => a - b).map((k) => <option key={k} value={`run ${k}`}>Run {k} km</option>)}
          <option value="rest">Rest</option>
        </select></label>}
    </details>
  );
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
  const f = track?.length > 1 ? facts(track) : null, slow = f && Math.max(...f.splits.map((s) => s.sec / s.km));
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
        {f && <Panel title="Route"><Route f={track} marks={f.marks} /></Panel>}
        {f?.splits.length > 0 && <Panel title="Splits"><table className="splits"><thead><tr><th>Km</th><th>Pace</th><th>Climb</th></tr></thead><tbody>
          {f.splits.map((s, i) => <tr key={i}><td>{s.km === 1 ? i + 1 : s.km.toFixed(2)}</td><td><i style={{ width: `${((s.sec / s.km) / slow) * 100}%` }}>{pace(s.sec, s.km)}</i></td><td>{Math.round(s.up)} m</td></tr>)}</tbody></table></Panel>}
        {!run && w.exercises.map((e, i) => <Panel key={i} title={e.name}>{e.note && <p>{e.note}</p>}<table><tbody>{e.sets.map((s, k) => <tr key={k}><td>{s.type === 'warmup' ? 'Warm-up' : `Set ${e.sets.slice(0, k + 1).filter((x) => x.type !== 'warmup').length}`}</td><td>{setText(s)}</td></tr>)}</tbody></table></Panel>)}
      </div>
    </>
  );
}

export function Training({ h, d, act, say, arg }) {
  const names = lifts(h.workouts), [lift, setLift] = useState(names.find((x) => x === 'Bench Press (Barbell)') ?? names[0] ?? ''), [n, setN] = useState(6);
  const one = arg && h.workouts.find((w) => w.id === arg); if (one) return <One key={one.id} w={one} say={say} />;
  const p = h.plan[0], from = monday(d), days = Array.from({ length: 14 }, (_, i) => planned(h, shift(from, i), d)), week = h.workouts.filter((w) => monday(w.started.slice(0, 10)) === from);
  const runs = h.workouts.filter((w) => ran(w).km > 0), km = (list) => list.reduce((k, w) => k + ran(w).km, 0), far = Math.max(0, ...runs.map((w) => ran(w).km));
  return (
    <>
      <Top title="Training" sub={p?.note || `${week.length} done this week.`} />
      {!p && <p className="hint">Connect Ballast in Setup, and the plan here shows every set and moves by itself when you miss a day.</p>}
      <div className="grid two">
        <Panel title="This week">{days.slice(0, 7).map((x) => <Day key={x.day} p={x} d={d} act={act} />)}</Panel>
        <Panel title="Next week">{days.slice(7).map((x) => <Day key={x.day} p={x} d={d} act={act} />)}</Panel>
        <Panel title="Running">
          <Stats of={[['This week', `${km(runs.filter((w) => week.includes(w))).toFixed(1)} km`], ['Last 4 weeks', `${km(runs.filter((w) => w.started.slice(0, 10) > shift(d, -28))).toFixed(1)} km`], ['Longest', far > 0 && `${far.toFixed(1)} km`]]} />
          <Chart name="Kilometres per week" bars points={kmPerWeek(h.workouts, d)} unit=" km" />
        </Panel>
        <Panel title="Workouts per week"><Chart name="Workouts per week" bars points={perWeek(h.workouts, d)} goal={5} /></Panel>
        <Panel title="Estimated one-rep max">{names.length > 0 && <select aria-label="Lift" value={lift} onChange={(e) => setLift(e.target.value)}>{names.map((x) => <option key={x}>{x}</option>)}</select>}<Chart name={`${lift} one-rep max`} points={strength(h.workouts, lift)} unit=" kg" /></Panel>
        <Panel title="Weight, 7-day average"><Chart name="Weight" points={smooth(series(h.measures, 'weight_kg'))} unit=" kg" /></Panel>
      </div>
      <h2 className="part">Activities</h2>
      <div className="grid two">
        {h.workouts.length === 0 && <Row>Your workouts and runs appear here.</Row>}
        {h.workouts.slice(0, n).map((w) => <Card key={w.id} w={w} />)}
      </div>
      {h.workouts.length > n && <button className="after" onClick={() => setN(n + 12)}>Show more</button>}
    </>
  );
}
