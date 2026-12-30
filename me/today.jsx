import React, { useEffect, useRef, useState } from 'react';
import { Body, worked } from './body';
import { add, addAll, edit, nowIs, one, pretty, put, remove, shift, takeBack, unadd } from './hub';
import { keysOf } from './money';
import { Form, Icon, Meter, Panel, Row, rest, useOnce } from './parts';
import { flip, forCoach, tasks } from './say';
import { Pinned } from './shown';
import { ago, already, incoming, quietly, rupees, spends } from './spend';
import { HABITS, agenda, nextBirthday, planned, shown, sum, weekday } from './stats';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const setCount = (list) => list.reduce((n, e) => n + (Array.isArray(e.sets) ? e.sets.length : [...e.sets.matchAll(/(\d+) x /g)].reduce((k, m) => k + +m[1], 0)), 0);

const SENDS = { money: 'Log it as spent', task: 'Add it as a task', coach: 'Send it to the coach' };
/** Type the day in one sentence. What was spent goes to Money, and what isn't a task goes to the coach. */
function Say({ d, now, act, tell, money }) {
  const [line, setLine] = useState(''), [flips, setFlips] = useState([]), [last, setLast] = useState(null), [force, setForce] = useState(null), [apart, setApart] = useState(false), [busy, once] = useOnce(), typed = useRef('');
  const paid = line.trim() ? spends(line, d, money) : [], to = force ?? (paid.length ? 'money' : forCoach(line) || incoming(line) ? 'coach' : 'task');
  const list = line.trim() && to === 'task' ? tasks(line, d, now).map((t, i) => (flips.includes(i) && t.time ? flip(t) : t)) : [];
  const here = to === 'money' && !apart ? already(paid, money) : []; // what came in by email already
  const change = (v, done = null) => { typed.current = v; setLine(v); setFlips([]); setForce(null); setApart(false); setLast(done); };
  const go = (e) => {
    e.preventDefault(); if (!line.trim() || typed.current !== line) return;
    if (to === 'coach') { tell(line.trim()); return; }
    const spent = to === 'money', tbl = spent ? 'money' : 'items', rows = spent ? paid.filter((_, i) => !here[i]) : list.map((t) => ({ area: 'task', title: t.title.slice(0, 300), due: t.day, starts: t.time }));
    // A payment that is here from email isn't added again. It gets these words as its note.
    const had = here.filter(Boolean), notes = paid.map((x, i) => here[i] && { id: here[i].id, now: quietly(x, here[i]) }).filter((m) => m && Object.keys(m.now).length);
    const text = spent ? [rows.length > 0 && `Added ${rows.map((x) => `${rupees(x.amount)} for ${(x.note || x.category).toLowerCase()}`).join(' and ')}.`, had.length > 0 && `${had.map((x) => rupees(x.amount)).join(' and ')} came in by email already${notes.length ? `, so your note is on ${had.length > 1 ? 'them' : 'it'} now` : ''}.`].filter(Boolean).join(' ') : `Added ${list.length} ${list.length === 1 ? 'thing' : 'things'}.`;
    // The box is free again as soon as this is saved. What was typed in the meantime stays in it.
    if (rows.length || had.length) once((free) => act(async () => {
      const ids = rows.length ? await addAll(tbl, rows) : []; for (const m of notes) await edit('money', m.id, m.now);
      change(rest(typed.current, line), { text, back: ids.length + notes.length > 0 && (() => Promise.all([ids.length > 0 && unadd(tbl, ids), ...notes.map((m) => takeBack('money', m.id, m.now))])) }); free();
    }));
  };
  const undo = async () => { if (await act(last.back)) setLast(null); };
  const when = (x) => <span className="chip">{x === d ? 'Today' : pretty(x, { weekday: 'short', day: 'numeric', month: 'short', ...(x.slice(0, 4) !== d.slice(0, 4) && { year: 'numeric' }) })}</span>;
  return (
    <div className="say">
      <form onSubmit={go}><input aria-label="Type your day in one sentence, what you spent, or anything for the coach" placeholder="Your day, or what you spent" value={line} onChange={(e) => change(e.target.value)} autoComplete="off" maxLength={4000} enterKeyHint="done" />
        <button className="white" disabled={!line.trim() || busy}>{busy ? 'Adding' : to === 'coach' && line.trim() ? 'Ask coach' : 'Add'}</button></form>
      {line.trim() && <div className="heard">
        {to === 'money' && paid.map((x, i) => <p key={i}><b>{rupees(x.amount)}</b>{x.note && <span>{x.note}</span>}<span className="chip">{x.category[0].toUpperCase() + x.category.slice(1)}</span>{when(x.day)}{here[i] && <small>Here already from your email{Number(here[i].amount) !== x.amount && ` as ${rupees(here[i].amount)}`}{here[i].merchant && `, to ${here[i].merchant}`}. Add puts your note on it.</small>}</p>)}
        {list.map((t, i) => <p key={i}><b>{t.title}</b>{when(t.day)}
          {t.time && (t.sure ? <span className="chip">{t.time}</span> : <button type="button" className="chip" onClick={() => setFlips([...flips, i])}>{t.time}? Tap to change</button>)}</p>)}
        <div className="step">{['money', 'task', 'coach'].filter((k) => k !== to && (k !== 'money' || paid.length)).map((k) => <button key={k} type="button" className="link" onClick={() => setForce(k)}>{SENDS[k]} instead</button>)}{here.some(Boolean) && <button type="button" className="link" onClick={() => setApart(true)}>It’s another payment</button>}</div></div>}
      {last && !line && <p role="status">{last.text} {last.back && <button type="button" className="link" onClick={undo}>Undo</button>}</p>}
    </div>
  );
}

export const Entry = ({ x, act }) => {
  const inner = <><i className="tick">{x.done && <Icon of="done" size={16} />}</i><span><b>{x.title}</b>{x.sub && <small>{x.sub}</small>}</span><time>{x.missed ? 'Missed' : x.time}</time></>;
  if (x.train) return <a className={`entry${x.done ? ' done' : ''}`} href={x.href}>{inner}</a>;
  if (x.mark) return <div className="entry mark">{inner}</div>;
  return <button className={`entry${x.done ? ' done' : ''}`} aria-pressed={x.done} onClick={() => act(() => edit('items', x.id, x.done ? { status: 'open', done_at: null } : { status: 'done', done_at: new Date().toISOString() }))}>{inner}</button>;
};

/** Every tap counts at once. Taps that come while one is being saved are saved together after it. */
function Glass({ saved, goal, drink }) {
  const [more, setMore] = useState(0), left = useRef(0), busy = useRef(false), now = Math.max(0, saved + more);
  const tap = async (ml) => {
    left.current += ml; setMore((n) => n + ml);
    if (busy.current) return; busy.current = true;
    while (left.current) { const all = left.current; left.current = 0; await drink(all); setMore((n) => n - all); }
    busy.current = false;
  };
  return (
    <Panel title="Water" kind="half">
      <div className="water"><div className="glass" role="img" aria-label={`${now} of ${goal} ml`}><i style={{ height: `${Math.min(100, (now / goal) * 100)}%` }} /></div>
        <div><strong className="big">{(now / 1000).toFixed(now % 1000 && now % 100 ? 2 : 1)}</strong><small>of {goal / 1000} litres</small></div></div>
      <div className="step"><button className="round small" aria-label="Take away 250 ml" disabled={!now} onClick={() => tap(-Math.min(250, now))}>−</button><button className="round small" aria-label="Add 250 ml" onClick={() => tap(250)}>+</button><small>250 ml</small></div>
    </Panel>
  );
}

/** A timer that survives closing the page. Finishing it ticks the career habit. */
function Focus({ day, act, level }) {
  const read = () => { try { return JSON.parse(localStorage.getItem('focus')); } catch { return null; } };
  const [run, setRun] = useState(read), [, beat] = useState(0), over = useRef(false), left = run ? Math.max(0, run.until - Date.now()) : 0, part = run ? 1 - left / (run.min * 60000) : 0, done = Boolean(level(day));
  const stop = () => { localStorage.removeItem('focus'); setRun(null); };
  const start = (min) => { const r = { min, until: Date.now() + min * 60000, day }; localStorage.setItem('focus', JSON.stringify(r)); over.current = false; setRun(r); };
  useEffect(() => { if (!run) return undefined; const t = setInterval(() => beat((n) => n + 1), 1000); return () => clearInterval(t); }, [run]);
  useEffect(() => { if (!run || left || over.current) return; over.current = true; const { min, day: on } = run; stop(); act(async () => { if (min >= 50 || level(on) !== 'full') await put('habits', { day: on, habit: 'career', level: min >= 50 ? 'full' : 'minimum' }, 'day,habit'); }, `${min} minutes done. Career ticked.`); });
  const sec = Math.ceil(left / 1000);
  return (
    <Panel title="Focus" kind="half">
      <div className="ring" role="timer" aria-label={run ? `${Math.ceil(sec / 60)} minutes left` : 'Not running'}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle className="on" cx="50" cy="50" r="44" pathLength="100" strokeDasharray={`${run ? part * 100 : done ? 100 : 0} 100`} /></svg>
        <strong>{run ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : done ? 'Done' : '60:00'}</strong></div>
      {run ? <button onClick={stop}>Stop</button> : <div className="pills" role="group" aria-label="Start a focus timer">{[5, 25, 60].map((m) => <button key={m} aria-label={`${m} minutes`} onClick={() => start(m)}>{m}</button>)}</div>}
    </Panel>
  );
}

export function Today({ h, act, d, tell, say }) {
  // A day that was picked holds until midnight. After that the page is on the new day by itself.
  const [chosen, setChosen] = useState(null), day = chosen?.on === d ? chosen.day : d, [now, setNow] = useState(nowIs), [pick, setPick] = useState(''), [logging, once] = useOnce();
  useEffect(() => { const t = setInterval(() => setNow(nowIs()), 20000); return () => clearInterval(t); }, []);
  const t = planned(h, day, d), list = agenda(h, day, d), hour = Number(now.slice(0, 2)), part = hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const up = shown([...h.habits, ...h.earlier]);
  const doing = t.did?.exercises ?? t.exercises, sets = setCount(doing), next = day === d ? list.findIndex((x) => x.time > now) : -2;
  const foods = h.foods.filter((f) => f.day === day), done = Object.fromEntries(h.habits.filter((x) => x.day === day).map((x) => [x.habit, x])), meal = h.meals.find((m) => m.id === pick);
  const eat = (m) => act(() => add('foods', { day, name: m.name, kcal: Math.round(m.kcal), protein: Math.round(m.protein || 0), carbs: Math.round(m.carbs || 0), fat: Math.round(m.fat || 0), source: 'dashboard' }), `${m.name} logged`);
  // A tick that comes from the log goes when that entry goes, so there's nothing to take away here.
  const tick = (k, level) => { const was = done[k], set = was && (was.level === level || (was.auto && was.level === 'full'));
    if (set && !was.id) return say('That tick comes from what you logged. Delete that entry and it goes too.');
    return act(() => (set ? remove('habits', was.id) : put('habits', { day, habit: k, level }, 'day,habit'))); };
  const of = (kind) => h.measures.find((m) => m.day === day && m.kind === kind);
  // On top of what is there now, which may be more than this page knows about.
  const drink = (ml) => act(async () => { const was = await one('measures', { day, kind: 'water_ml' }); await put('measures', { day, kind: 'water_ml', value: Math.max(0, Number(was?.value ?? 0) + ml) }, 'day,kind'); });
  // A box that was emptied takes its number away.
  const body = (v) => act(() => Promise.all(Object.entries(v).map(([kind, value]) => (value === null ? remove('measures', of(kind).id) : put('measures', { day, kind, value }, 'day,kind')))), 'Saved');
  const soon = [...h.items.filter((i) => i.area !== 'task'), ...h.goals].filter((i) => i.status === 'open' && i.due && i.due <= shift(d, 14)).map((i) => ({ key: i.id, day: i.due, title: i.title }))
    .concat(h.people.flatMap((p) => [p.birthday && { key: `${p.id}b`, day: nextBirthday(p.birthday, d), title: `${p.name}’s birthday` }, p.next_contact && { key: `${p.id}c`, day: p.next_contact, title: `Get in touch with ${p.name}` }]).filter((x) => x && x.day <= shift(d, 14))).sort((a, b) => a.day.localeCompare(b.day));
  const looked = Date.parse(keysOf(h.devices)[0]?.last_used), quiet = h.at - looked > 6 * 3600000; // the script that reads payment mails looks every five minutes
  const line = <li key="now" className="now"><span>Now</span><hr /><time>{now}</time></li>;
  return (
    <>
      <div className="first"><header className="hello"><p>{pretty(day, { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>{day === d ? `Good ${part === 'night' ? 'evening' : part}, Sreevallabh` : pretty(day, { weekday: 'long' })}</h1></header>
      <Say d={d} now={now} act={act} tell={tell} money={h.money} />
      {quiet && <p className="why">Your payment emails were last checked {ago(h.at - looked)}, so Money may be missing some. <a href="#money">See what to do</a></p>}
      <ol className="strip panel">{Array.from({ length: 14 }, (_, i) => shift(d, i - 2)).map((x) => { const n = agenda(h, x, d); return (
        <li key={x}><button aria-current={x === day ? 'date' : undefined} onClick={() => setChosen({ on: d, day: x })}><span>{x === d ? 'Today' : `${DAYS[weekday(x)]}${x.endsWith('-01') ? `, ${pretty(x, { month: 'short' })}` : ''}`}</span><strong>{+x.slice(8)}</strong>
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
            <button className="mint" disabled={!meal || logging} onClick={() => once(async () => { if (await eat(meal)) setPick((x) => (x === meal.id ? '' : x)); })}>{logging ? 'Logging' : 'Log'}</button></div>
        </Panel>
        <Glass key={day} saved={Number(of('water_ml')?.value ?? 0)} goal={h.targets.water_ml ?? 3000} drink={drink} />
        <Focus day={day} act={act} level={(on) => h.habits.find((x) => x.day === on && x.habit === 'career')?.level} />
        <Panel title="Habits" kind="all" side={<small>{up} {up === 1 ? 'day' : 'days'} shown up</small>}>
          <ul className="list">{Object.entries(HABITS).filter(([k]) => k !== 'career' || ![0, 6].includes(weekday(day))).map(([k, [name, full, min]]) => (
            <li key={k} className={`habit${done[k] ? ' done' : ''}`}><button className="entry" aria-pressed={done[k]?.level === 'full'} onClick={() => tick(k, 'full')}><i className="tick">{done[k] && <Icon of="done" size={16} />}</i><span><b>{name}</b><small>{done[k]?.auto ? 'Ticked from your log' : done[k]?.level === 'minimum' ? min : full}</small></span></button>
              <button className="chip" aria-label={`${name}, minimum`} aria-pressed={done[k]?.level === 'minimum'} onClick={() => tick(k, 'minimum')}>Min</button></li>))}</ul>
        </Panel>
      </div>
      </div>
      <Pinned h={h} d={d} />
      <div className="grid">
        <Panel title="Eaten">
          {foods.length === 0 && <p className="none">Nothing logged yet.</p>}
          {foods.map((f) => <Row key={f.id} sub={`${f.kcal} kcal, ${f.protein} g protein`} end={<button className="quiet" aria-label={`Delete ${f.name}`} onClick={() => act(() => remove('foods', f.id), 'Deleted. Undo it in Setup.')}>Delete</button>}>{f.name}</Row>)}
          <details><summary>Something else</summary><Form fields={[['name', 'Food', 'text', { required: true, maxLength: 300 }], ['kcal', 'kcal', 'number', { required: true, max: 6000 }], ['protein', 'Protein, g', 'number', { max: 400 }]]} go={eat} label="Log food" /></details>
        </Panel>
        <Panel title="Body">
          <Form key={day} keep fields={[['weight_kg', 'Weight, kg', 30, 250], ['sleep_h', 'Sleep, hours', 0, 24], ['waist_cm', 'Waist, cm', 40, 200]].map(([k, label, min, max]) => [k, label, 'number', { min, max, defaultValue: of(k) ? Number(of(k).value) : undefined }])} go={body} />
        </Panel>
        {soon.length > 0 && <Panel title="Coming up">{soon.map((s) => <Row key={s.key} sub={s.day < d ? `Since ${pretty(s.day)}` : pretty(s.day, { weekday: 'long', day: 'numeric', month: 'short' })}>{s.title}</Row>)}</Panel>}
      </div>
    </>
  );
}
