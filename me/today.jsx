import React, { useEffect, useRef, useState } from 'react';
import { Body, worked } from './body';
import { add, addAll, edit, nowIs, pretty, put, remove, shift } from './hub';
import { Form, Icon, Meter, Panel, Row } from './parts';
import { flip, forCoach, tasks } from './say';
import { HABITS, agenda, nextBirthday, planned, shown, sum, weekday } from './stats';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const setCount = (list) => list.reduce((n, e) => n + (Array.isArray(e.sets) ? e.sets.length : [...e.sets.matchAll(/(\d+) x /g)].reduce((k, m) => k + +m[1], 0)), 0);

/** Type the day in one sentence. What isn't a task goes to the coach. */
function Say({ d, now, act, tell }) {
  const [line, setLine] = useState(''), [flips, setFlips] = useState([]), [last, setLast] = useState(null), [force, setForce] = useState(null);
  const talk = force ?? forCoach(line), list = line.trim() && !talk ? tasks(line, d, now).map((t, i) => (flips.includes(i) && t.time ? flip(t) : t)) : [];
  const change = (v) => { setLine(v); setFlips([]); setForce(null); setLast(null); };
  const go = async (e) => {
    e.preventDefault(); if (!line.trim()) return;
    if (talk) { tell(line.trim()); return; }
    if (list.length && await act(async () => setLast(await addAll('items', list.map((t) => ({ area: 'task', title: t.title.slice(0, 300), due: t.day, starts: t.time })))))) { setLine(''); setFlips([]); }
  };
  const undo = () => act(() => Promise.all(last.map((id) => remove('items', id)))).then(() => setLast(null));
  return (
    <div className="say">
      <form onSubmit={go}><input aria-label="Type your day in one sentence, or tell the coach anything" placeholder="Type your day in one sentence" value={line} onChange={(e) => change(e.target.value)} autoComplete="off" maxLength={4000} enterKeyHint="done" />
        <button className="white" disabled={!line.trim()}>{talk && line.trim() ? 'Ask coach' : 'Add'}</button></form>
      {line.trim() && <div className="heard">
        {list.map((t, i) => <p key={i}><b>{t.title}</b><span className="chip">{t.day === d ? 'Today' : pretty(t.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          {t.time && (t.sure ? <span className="chip">{t.time}</span> : <button type="button" className="chip" onClick={() => setFlips([...flips, i])}>{t.time}? Tap to change</button>)}</p>)}
        <button type="button" className="link" onClick={() => setForce(!talk)}>{talk ? 'Add it as a task instead' : 'Send it to the coach instead'}</button></div>}
      {last && !line && <p role="status">Added {last.length} {last.length === 1 ? 'thing' : 'things'}. <button type="button" className="link" onClick={undo}>Undo</button></p>}
    </div>
  );
}

export const Entry = ({ x, act }) => {
  const inner = <><i className="tick">{x.done && <Icon of="done" size={16} />}</i><span><b>{x.title}</b>{x.sub && <small>{x.sub}</small>}</span><time>{x.missed ? 'Missed' : x.time}</time></>;
  if (x.train) return <a className={`entry${x.done ? ' done' : ''}`} href={x.href}>{inner}</a>;
  if (x.mark) return <div className="entry mark">{inner}</div>;
  return <button className={`entry${x.done ? ' done' : ''}`} aria-pressed={x.done} onClick={() => act(() => edit('items', x.id, x.done ? { status: 'open', done_at: null } : { status: 'done', done_at: new Date().toISOString() }))}>{inner}</button>;
};

const Glass = ({ now, goal, set }) => (
  <Panel title="Water" kind="half">
    <div className="water"><div className="glass" role="img" aria-label={`${now} of ${goal} ml`}><i style={{ height: `${Math.min(100, (now / goal) * 100)}%` }} /></div>
      <div><strong className="big">{(now / 1000).toFixed(now % 1000 && now % 100 ? 2 : 1)}</strong><small>of {goal / 1000} litres</small></div></div>
    <div className="step"><button className="round small" aria-label="Take away 250 ml" disabled={!now} onClick={() => set(Math.max(0, now - 250))}>−</button><button className="round small" aria-label="Add 250 ml" onClick={() => set(now + 250)}>+</button><small>250 ml</small></div>
  </Panel>
);

/** A timer that survives closing the page. Finishing it ticks the career habit. */
function Focus({ day, act, done }) {
  const read = () => { try { return JSON.parse(localStorage.getItem('focus')); } catch { return null; } };
  const [run, setRun] = useState(read), [, beat] = useState(0), over = useRef(false), left = run ? Math.max(0, run.until - Date.now()) : 0, part = run ? 1 - left / (run.min * 60000) : 0;
  const stop = () => { localStorage.removeItem('focus'); setRun(null); };
  const start = (min) => { const r = { min, until: Date.now() + min * 60000, day }; localStorage.setItem('focus', JSON.stringify(r)); over.current = false; setRun(r); };
  useEffect(() => { if (!run) return undefined; const t = setInterval(() => beat((n) => n + 1), 1000); return () => clearInterval(t); }, [run]);
  useEffect(() => { if (!run || left || over.current) return; over.current = true; const { min, day: on } = run; stop(); act(() => put('habits', { day: on, habit: 'career', level: min >= 50 ? 'full' : 'minimum' }, 'day,habit'), `${min} minutes done. Career ticked.`); });
  const sec = Math.ceil(left / 1000);
  return (
    <Panel title="Focus" kind="half">
      <div className="ring" role="timer" aria-label={run ? `${Math.ceil(sec / 60)} minutes left` : 'Not running'}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle className="on" cx="50" cy="50" r="44" pathLength="100" strokeDasharray={`${run ? part * 100 : done ? 100 : 0} 100`} /></svg>
        <strong>{run ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : done ? 'Done' : '60:00'}</strong></div>
      {run ? <button onClick={stop}>Stop</button> : <div className="pills" role="group" aria-label="Start a focus timer">{[5, 25, 60].map((m) => <button key={m} aria-label={`${m} minutes`} onClick={() => start(m)}>{m}</button>)}</div>}
    </Panel>
  );
}

export function Today({ h, act, d, tell }) {
  const [day, setDay] = useState(d), [now, setNow] = useState(nowIs), [pick, setPick] = useState('');
  useEffect(() => { const t = setInterval(() => setNow(nowIs()), 20000); return () => clearInterval(t); }, []);
  const t = planned(h, day, d), list = agenda(h, day, d), hour = Number(now.slice(0, 2)), part = hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const doing = t.did?.exercises ?? t.exercises, sets = setCount(doing), next = day === d ? list.findIndex((x) => x.time > now) : -2;
  const foods = h.foods.filter((f) => f.day === day), done = Object.fromEntries(h.habits.filter((x) => x.day === day).map((x) => [x.habit, x])), meal = h.meals.find((m) => m.id === pick);
  const eat = (m) => act(() => add('foods', { day, name: m.name, kcal: Math.round(m.kcal), protein: Math.round(m.protein || 0), carbs: Math.round(m.carbs || 0), fat: Math.round(m.fat || 0), source: 'dashboard' }), `${m.name} logged`);
  const tick = (k, level) => act(() => (done[k]?.level === level ? remove('habits', done[k].id) : put('habits', { day, habit: k, level }, 'day,habit')));
  const of = (kind) => h.measures.find((m) => m.day === day && m.kind === kind), water = Number(of('water_ml')?.value ?? 0);
  const soon = [...h.items.filter((i) => i.area !== 'task'), ...h.goals].filter((i) => i.status === 'open' && i.due && i.due <= shift(d, 14)).map((i) => ({ key: i.id, day: i.due, title: i.title }))
    .concat(h.people.flatMap((p) => [p.birthday && { key: `${p.id}b`, day: nextBirthday(p.birthday, d), title: `${p.name}’s birthday` }, p.next_contact && { key: `${p.id}c`, day: p.next_contact, title: `Get in touch with ${p.name}` }]).filter((x) => x && x.day <= shift(d, 14))).sort((a, b) => a.day.localeCompare(b.day));
  const line = <li key="now" className="now"><span>Now</span><hr /><time>{now}</time></li>;
  return (
    <>
      <div className="first"><header className="hello"><p>{pretty(day, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>{day === d ? `Good ${part === 'night' ? 'evening' : part}, Sreevallabh` : pretty(day, { weekday: 'long' })}</h1></header>
      <Say d={d} now={now} act={act} tell={tell} />
      <ol className="strip panel">{Array.from({ length: 14 }, (_, i) => shift(d, i - 2)).map((x) => { const n = agenda(h, x, d); return (
        <li key={x}><button aria-current={x === day ? 'date' : undefined} onClick={() => setDay(x)}><span>{x === d ? 'Today' : `${DAYS[weekday(x)]}${x.endsWith('-01') ? `, ${pretty(x, { month: 'short' })}` : ''}`}</span><strong>{+x.slice(8)}</strong>
          <span className="dots"><span className="only-heard">{n.length} planned</span>{n.slice(0, 4).map((e) => <i key={e.key} className={e.done ? 'on' : undefined} />)}{n.length > 4 && <small>+{n.length - 4}</small>}</span></button></li>); })}</ol>
      <div className="deck">
        <Panel kind="lead" title={day === d ? 'Today' : 'Plan'} side={<small>{list.filter((x) => x.done).length} of {list.length} done</small>}>
          <ul className="list">{list.flatMap((x, i) => [i === next && line, <li key={x.key}><Entry x={x} act={act} /></li>])}{day === d && next === -1 && line}{list.length === 0 && <li className="none">Nothing planned.</li>}</ul>
        </Panel>
        <Panel kind="lead">
          <div className="lift"><div className="man">{t.rest && !t.did ? <Icon of="rest" size={72} /> : <Body sets={worked(doing)} view={['Pull', 'Lower B'].includes(t.name) ? 'back' : 'front'} />}</div>
            <div><h2>{t.run ? 'Run' : 'Workout'}</h2><strong className="big">{t.name}</strong><small>{t.state === 'done' ? 'Done' : t.state === 'missed' ? 'Missed' : sets ? `${sets} sets` : t.rest ? 'Sleep, eat, walk a little' : ''}</small>
              <a className="button mint" href={t.did ? `#training/${t.did.id}` : `#training/${day}`}>{t.did ? 'See it' : 'Open'}</a></div></div>
          {(t.why || (day === d && h.plan[0]?.note)) && <p className="why">{t.why || h.plan[0].note}</p>}
        </Panel>
        <Panel title="Food">
          <Meter label="kcal" now={sum(foods, 'kcal')} goal={h.targets.kcal} /><Meter label="protein" unit=" g" now={sum(foods, 'protein')} goal={h.targets.protein} />
          <div className="inline"><select aria-label="Planned meal" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Meal</option>{h.meals.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.kcal} kcal</option>)}</select>
            <button className="mint" disabled={!meal} onClick={async () => { if (await eat(meal)) setPick(''); }}>Log</button></div>
        </Panel>
        <Glass now={water} goal={h.targets.water_ml ?? 3000} set={(value) => act(() => (value ? put('measures', { day, kind: 'water_ml', value }, 'day,kind') : remove('measures', of('water_ml').id)))} />
        <Focus day={day} act={act} done={Boolean(done.career)} />
        <Panel title="Habits" kind="all" side={<small>{shown(h.habits)} days shown up</small>}>
          <ul className="list">{Object.entries(HABITS).filter(([k]) => k !== 'career' || ![0, 6].includes(weekday(day))).map(([k, [name, full, min]]) => (
            <li key={k} className={`habit${done[k] ? ' done' : ''}`}><button className="entry" aria-pressed={done[k]?.level === 'full'} onClick={() => tick(k, 'full')}><i className="tick">{done[k] && <Icon of="done" size={16} />}</i><span><b>{name}</b><small>{done[k]?.level === 'minimum' ? min : full}</small></span></button>
              <button className="chip" aria-label={`${name}, minimum`} aria-pressed={done[k]?.level === 'minimum'} onClick={() => tick(k, 'minimum')}>Min</button></li>))}</ul>
        </Panel>
      </div>
      </div>
      <div className="grid">
        <Panel title="Eaten">
          {foods.length === 0 && <p className="none">Nothing logged yet.</p>}
          {foods.map((f) => <Row key={f.id} sub={`${f.kcal} kcal, ${f.protein} g protein`} end={<button className="quiet" aria-label={`Delete ${f.name}`} onClick={() => act(() => remove('foods', f.id), 'Deleted. Undo it in Setup.')}>Delete</button>}>{f.name}</Row>)}
          <details><summary>Something else</summary><Form fields={[['name', 'Food', 'text', { required: true, maxLength: 300 }], ['kcal', 'kcal', 'number', { required: true, max: 6000 }], ['protein', 'Protein, g', 'number', { max: 400 }]]} go={eat} label="Log food" /></details>
        </Panel>
        <Panel title="Body">
          <Form key={`${day}${of('weight_kg')?.value}${of('sleep_h')?.value}${of('waist_cm')?.value}`} fields={[['weight_kg', 'Weight, kg', 30, 250], ['sleep_h', 'Sleep, hours', 0, 24], ['waist_cm', 'Waist, cm', 40, 200]].map(([k, label, min, max]) => [k, label, 'number', { min, max, defaultValue: of(k) ? Number(of(k).value) : undefined }])}
            go={(v) => Object.keys(v).length > 0 && act(() => put('measures', Object.entries(v).map(([kind, value]) => ({ day, kind, value })), 'day,kind'), 'Saved')} />
        </Panel>
        {soon.length > 0 && <Panel title="Coming up">{soon.map((s) => <Row key={s.key} sub={s.day < d ? `Since ${pretty(s.day)}` : pretty(s.day, { weekday: 'long', day: 'numeric', month: 'short' })}>{s.title}</Row>)}</Panel>}
      </div>
    </>
  );
}
