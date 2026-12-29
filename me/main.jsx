import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { add, configured, db, edit, everything, load, pretty, put, remove, rpc, server, shift, today } from './hub';
import { Chart, Form, Meter, Panel, Row } from './parts';
import { HABITS, SPLIT, lifts, monday, nextBirthday, perWeek, series, setText, shown, smooth, strength, sum, weekday } from './stats';
import './me.css';

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const X = ({ go, what }) => <button className="quiet" aria-label={`Delete ${what}`} onClick={go}>Delete</button>;
const None = ({ children }) => <p className="none">{children}</p>;

function Today({ h, act, d }) {
  const [day, setDay] = useState(d), foods = h.foods.filter((f) => f.day === day), done = Object.fromEntries(h.habits.filter((x) => x.day === day).map((x) => [x.habit, x]));
  const [pick, setPick] = useState(''), meal = h.meals.find((m) => m.id === pick), due = [...h.items, ...h.goals].filter((i) => i.status === 'open' && i.due && i.due <= shift(d, 7)).sort((a, b) => a.due.localeCompare(b.due));
  const soon = h.people.flatMap((p) => [p.birthday && { p, day: nextBirthday(p.birthday, d), why: 'Birthday' }, p.next_contact && { p, day: p.next_contact, why: 'Get in touch' }]).filter((x) => x && x.day <= shift(d, 10)).sort((a, b) => a.day.localeCompare(b.day));
  const eat = (m) => act(() => add('foods', { day, name: m.name, kcal: Math.round(m.kcal), protein: Math.round(m.protein || 0), carbs: Math.round(m.carbs || 0), fat: Math.round(m.fat || 0), source: 'dashboard' }), `${m.name} logged`);
  const tick = (k, level) => act(() => (done[k]?.level === level ? remove('habits', done[k].id) : put('habits', { day, habit: k, level }, 'day,habit')));
  return (
    <>
      <div className="top"><div><h1>{pretty(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h1><p>{SPLIT[weekday(day)]}. {shown(h.habits)} days shown up.</p></div>
        <div className="step"><button onClick={() => setDay(shift(day, -1))}>Earlier</button>{day < d && <button onClick={() => setDay(shift(day, 1))}>Later</button>}</div></div>
      <div className="grid">
        <Panel title="Food">
          <Meter label="kcal" now={sum(foods, 'kcal')} goal={h.targets.kcal} /><Meter label="protein" unit=" g" now={sum(foods, 'protein')} goal={h.targets.protein} />
          <div className="inline"><select aria-label="Planned meal" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Planned meal</option>{h.meals.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.kcal} kcal</option>)}</select>
            <button className="solid" disabled={!meal} onClick={async () => { if (await eat(meal)) setPick(''); }}>Log</button></div>
          <details><summary>Something else</summary><Form fields={[['name', 'Food', 'text', { required: true, maxLength: 300 }], ['kcal', 'kcal', 'number', { required: true, max: 6000 }], ['protein', 'Protein, g', 'number', { max: 400 }]]} go={eat} label="Log food" /></details>
          {foods.map((f) => <Row key={f.id} sub={`${f.kcal} kcal, ${f.protein} g protein`} end={<X what={f.name} go={() => act(() => remove('foods', f.id), 'Deleted. Undo it in Setup.')} />}>{f.name}</Row>)}
        </Panel>
        <Panel title="Habits">
          {Object.entries(HABITS).filter(([k]) => k !== 'career' || ![0, 6].includes(weekday(day))).map(([k, [name, full, min]]) => (
            <div className="habit" key={k}><div><strong>{name}</strong><small>{done[k]?.level === 'minimum' ? min : full}</small></div>
              <div className="pair" role="group" aria-label={name}>{[['full', 'Done'], ['minimum', 'Minimum']].map(([l, t]) => <button key={l} aria-pressed={done[k]?.level === l} onClick={() => tick(k, l)}>{t}</button>)}</div></div>
          ))}
        </Panel>
        <Panel title="Body">
          <Form key={day} fields={[['weight_kg', 'Weight, kg', 'number', { min: 30, max: 250 }], ['sleep_h', 'Sleep, hours', 'number', { max: 24 }], ['waist_cm', 'Waist, cm', 'number', { min: 40, max: 200 }]]}
            go={(v) => Object.keys(v).length > 0 && act(() => put('measures', Object.entries(v).map(([kind, value]) => ({ day, kind, value })), 'day,kind'), 'Saved')} />
          {h.measures.filter((m) => m.day === day).map((m) => <Row key={m.id} end={<strong>{Number(m.value)}</strong>}>{{ weight_kg: 'Weight, kg', sleep_h: 'Sleep, hours', waist_cm: 'Waist, cm', water_ml: 'Water, ml', steps: 'Steps' }[m.kind]}</Row>)}
        </Panel>
        {(due.length > 0 || soon.length > 0) && <Panel title="Coming up">
          {due.map((i) => <Row key={i.id} sub={i.due < d ? `Overdue since ${pretty(i.due)}` : pretty(i.due)}>{i.title}</Row>)}
          {soon.map((s) => <Row key={s.p.id + s.why} sub={s.day < d ? `Since ${pretty(s.day)}` : pretty(s.day)}>{s.why}: {s.p.name}</Row>)}
        </Panel>}
      </div>
    </>
  );
}

function Gym({ h, d }) {
  const names = lifts(h.workouts), [lift, setLift] = useState(names.find((x) => x === 'Bench Press (Barbell)') ?? names[0] ?? ''), [n, setN] = useState(10), kg = smooth(series(h.measures, 'weight_kg')), sleep = series(h.measures, 'sleep_h').slice(-30);
  return (
    <>
      <div className="top"><div><h1>Gym</h1><p>{h.workouts.length} workouts. {h.workouts.filter((w) => monday(w.started.slice(0, 10)) === monday(d)).length} this week.</p></div></div>
      <div className="grid two">
        <Panel title="Estimated one-rep max">{names.length > 0 && <select aria-label="Lift" value={lift} onChange={(e) => setLift(e.target.value)}>{names.map((x) => <option key={x}>{x}</option>)}</select>}<Chart name={`${lift} one-rep max`} points={strength(h.workouts, lift)} unit=" kg" /></Panel>
        <Panel title="Workouts per week"><Chart name="Workouts per week" bars points={perWeek(h.workouts, d)} goal={5} /></Panel>
        <Panel title="Weight, 7-day average"><Chart name="Weight" points={kg} unit=" kg" /></Panel>
        <Panel title="Sleep"><Chart name="Sleep" bars points={sleep} unit=" h" goal={h.targets.sleep_h} /></Panel>
        <Panel title="Workouts" wide>
          {h.workouts.length === 0 && <None>Connect Ballast in Setup and your workouts appear here.</None>}
          {h.workouts.slice(0, n).map((w) => <details key={w.id} className="item"><summary>{w.title}<small>{pretty(w.started, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</small></summary>{w.note && <p>{w.note}</p>}
            {w.exercises.map((e, i) => <Row key={i} sub={e.sets.map(setText).join(', ')}>{e.name}</Row>)}</details>)}
          {h.workouts.length > n && <button onClick={() => setN(n + 20)}>Show more</button>}
        </Panel>
      </div>
    </>
  );
}

function Food({ h, act, d }) {
  const days = Array.from({ length: 14 }, (_, i) => shift(d, i - 13)), by = (k) => days.map((x) => ({ x, y: sum(h.foods.filter((f) => f.day === x), k) })), logged = by('kcal').filter((p) => p.y && p.x < d);
  const avg = (k) => Math.round(sum(by(k).filter((p) => logged.some((l) => l.x === p.x)), 'y') / logged.length);
  return (
    <>
      <div className="top"><div><h1>Food</h1><p>{logged.length ? `On logged days: ${avg('kcal').toLocaleString('en-IN')} kcal and ${avg('protein')} g protein on average.` : 'Your averages appear after the first full day.'}</p></div></div>
      <div className="grid">
        <Panel title="Calories, last 14 days"><Chart name="Calories" bars points={by('kcal')} goal={h.targets.kcal} /></Panel>
        <Panel title="Protein, last 14 days"><Chart name="Protein" bars points={by('protein')} unit=" g" goal={h.targets.protein} /></Panel>
        <Panel title="Planned meals" wide>
          {h.meals.map((m) => <Row key={m.id} sub={`${m.slot ? `${m.slot}. ` : ''}${m.kcal} kcal, ${m.protein} g protein${m.note ? `. ${m.note}` : ''}`} end={<X what={m.name} go={() => act(() => remove('meals', m.id), 'Deleted. Undo it in Setup.')} />}>{m.name}</Row>)}
          <details><summary>New planned meal</summary><Form fields={[['name', 'Name', 'text', { required: true }], ['slot', 'When'], ['kcal', 'kcal', 'number', { required: true }], ['protein', 'Protein, g', 'number', { required: true }], ['note', 'How to make it']]} go={(v) => act(() => add('meals', v), 'Saved')} /></details>
        </Panel>
      </div>
    </>
  );
}

function Goals({ h, act }) {
  const list = (area, title, empty, more = []) => {
    const all = h.items.filter((i) => i.area === area), open = all.filter((i) => i.status === 'open'), done = all.filter((i) => i.status === 'done');
    return (
      <Panel title={title}>
        {open.length === 0 && <None>{empty}</None>}
        {open.map((i) => <Row key={i.id} sub={[i.due && `Due ${pretty(i.due)}`, i.note].filter(Boolean).join('. ')} end={<button onClick={() => act(() => edit('items', i.id, { status: 'done', done_at: new Date().toISOString() }), 'Done')}>Done</button>}>{i.url ? <a href={i.url} target="_blank" rel="noreferrer">{i.title}</a> : i.title}</Row>)}
        {done.length > 0 && <details><summary>{done.length} finished</summary>{done.map((i) => <Row key={i.id} sub={i.done_at && pretty(i.done_at)} end={<X what={i.title} go={() => act(() => remove('items', i.id), 'Deleted. Undo it in Setup.')} />}>{i.title}</Row>)}</details>}
        <details><summary>New entry</summary><Form fields={[['title', 'Title', 'text', { required: true }], ['note', 'Note'], ...more]} go={(v) => act(() => add('items', { area, ...v }), 'Saved')} /></details>
      </Panel>
    );
  };
  return (
    <>
      <div className="top"><div><h1>Goals</h1><p>Become the AI expert. Get lean. Finish the half marathon.</p></div></div>
      <div className="grid">
        <Panel title="Goals" wide>
          {h.goals.filter((g) => g.status === 'open').map((g) => <div className="goal-row" key={g.id}><Row sub={[g.area, g.due && `by ${pretty(g.due, { day: 'numeric', month: 'short', year: 'numeric' })}`, g.note].filter(Boolean).join('. ')} end={<button onClick={() => act(() => edit('goals', g.id, { status: 'done' }), 'Done')}>Done</button>}>{g.title}</Row>
            {g.target != null && <div className="inline"><p>{Number(g.current ?? 0)} of {Number(g.target)} {g.unit}</p><Form fields={[['current', 'Now at', 'number', { required: true }]]} go={(v) => act(() => edit('goals', g.id, v), 'Saved')} label="Update" /></div>}</div>)}
          {h.goals.length === 0 && <None>No goals yet.</None>}
          <details><summary>New goal</summary><Form fields={[['title', 'Goal', 'text', { required: true }], ['area', 'Area', [['body', 'Body'], ['running', 'Running'], ['career', 'Career'], ['money', 'Money'], ['life', 'Life']]], ['target', 'Target number', 'number'], ['unit', 'Unit'], ['due', 'By', 'date']]} go={(v) => act(() => add('goals', v), 'Saved')} /></details>
        </Panel>
        {list('career', 'Career wins and work', 'Log what you shipped, taught or got praised for. It is your promotion file.')}
        {list('learning', 'Learning', 'Courses, papers and talks to get through.', [['url', 'Link', 'url']])}
        {list('task', 'Tasks', 'Nothing waiting.', [['due', 'By', 'date']])}
        {list('note', 'Notes', 'Nothing here.')}
      </div>
    </>
  );
}

function Life({ h, act, d }) {
  const [month, setMonth] = useState(d.slice(0, 7)), rows = h.money.filter((m) => m.day.startsWith(month)), of = (k) => sum(rows.filter((m) => m.kind === k), 'amount'), spend = rows.filter((m) => m.kind === 'spend');
  const cats = Object.entries(spend.reduce((o, m) => ({ ...o, [m.category || 'other']: (o[m.category || 'other'] || 0) + Number(m.amount) }), {})).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <div className="top"><div><h1>Life</h1><p>Money you type in, and the people who matter.</p></div></div>
      <div className="grid">
        <Panel title="Money" side={<input type="month" aria-label="Month" value={month} max={d.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />}>
          <div className="three">{[['spend', 'Spent'], ['save', 'Saved'], ['income', 'Earned']].map(([k, t]) => <div key={k}><strong>{rupees(of(k))}</strong><small>{t}</small></div>)}</div>
          {cats.map(([c, n]) => <div className="cat" key={c}><span>{c}</span><div className="track"><i style={{ width: `${(n / cats[0][1]) * 100}%` }} /></div><span>{rupees(n)}</span></div>)}
          <Form fields={[['kind', 'Type', [['spend', 'Spent'], ['save', 'Saved'], ['income', 'Earned']]], ['amount', 'Rupees', 'number', { required: true, min: 0.01 }], ['category', 'Category', 'text', { list: 'cats' }], ['day', 'Day', 'date', { defaultValue: d, required: true }]]} go={(v) => act(() => add('money', v), 'Saved')} />
          <datalist id="cats">{['food', 'travel', 'gym', 'skin', 'supplements', 'bills', 'fun'].map((c) => <option key={c} value={c} />)}</datalist>
          {rows.length > 0 && <details><summary>{rows.length} entries</summary>{rows.map((m) => <Row key={m.id} sub={[pretty(m.day), m.category, m.note].filter(Boolean).join('. ')} end={<X what="entry" go={() => act(() => remove('money', m.id), 'Deleted. Undo it in Setup.')} />}>{rupees(m.amount)} {m.kind === 'spend' ? 'spent' : m.kind === 'save' ? 'saved' : 'earned'}</Row>)}</details>}
        </Panel>
        <Panel title="People">
          {h.people.length === 0 && <None>Birthdays and people to call.</None>}
          {h.people.map((p) => <Row key={p.id} sub={[p.relation, p.birthday && `Birthday ${pretty(p.birthday)}`, p.next_contact && `Contact by ${pretty(p.next_contact)}`, p.note].filter(Boolean).join('. ')} end={p.next_contact && p.next_contact <= d ? <button onClick={() => act(() => edit('people', p.id, { next_contact: shift(d, 30) }), 'Next one in 30 days')}>Done</button> : <X what={p.name} go={() => act(() => remove('people', p.id), 'Deleted. Undo it in Setup.')} />}>{p.name}</Row>)}
          <details><summary>New person</summary><Form fields={[['name', 'Name', 'text', { required: true }], ['relation', 'Who they are'], ['birthday', 'Birthday', 'date'], ['next_contact', 'Get in touch by', 'date'], ['note', 'Note']]} go={(v) => act(() => put('people', v, 'name'), 'Saved')} /></details>
        </Panel>
      </div>
    </>
  );
}

function Setup({ h, act, say }) {
  const [code, setCode] = useState(null);
  const pair = (device, access) => act(async () => setCode({ device, code: await rpc('start_pairing', { device, access }) }));
  const save = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(await everything())], { type: 'application/json' })); a.download = `hub-${today()}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const label = (c) => { const r = c.after ?? c.before; return r.name ?? r.title ?? r.habit ?? (r.kind ? `${r.kind.replace('_', ' ')} ${r.value ?? r.amount}` : r.key); };
  return (
    <>
      <div className="top"><div><h1>Setup</h1></div><button onClick={() => db.auth.signOut()}>Sign out</button></div>
      <div className="grid">
        <Panel title="Devices">
          {h.devices.filter((x) => !x.revoked).map((x) => <Row key={x.id} sub={`${{ gym: 'Workouts only', life: 'Everything except money and people', all: 'Everything' }[x.scope]}. ${x.last_used ? `Last used ${pretty(x.last_used)}` : 'Not used yet'}`} end={<button className="quiet" onClick={() => act(() => rpc('revoke_device', { device: x.id }), 'Shut out')}>Shut out</button>}>{x.name}</Row>)}
          {code ? <div className="code"><p>{code.device === 'Ballast' ? 'On the phone that has Ballast:' : 'Give Jarvis this code:'}</p><strong>{code.code.slice(0, 5)}-{code.code.slice(5)}</strong>
              {code.device === 'Ballast' && <a className="solid" href={`ballast://pair?u=${encodeURIComponent(server)}&c=${code.code}`}>Open Ballast and connect</a>}<small>Works once, for 10 minutes. Nobody else should see it.</small></div>
            : <div className="stack"><button onClick={() => pair('Ballast', 'gym')}>Connect Ballast</button><button onClick={() => pair('Jarvis', 'life')}>Connect Jarvis, without money and people</button><button onClick={() => pair('Jarvis', 'all')}>Connect Jarvis with everything</button></div>}
        </Panel>
        <Panel title="Connect Claude or Gemini"><p>In the AI app, add a custom connector with this address, then approve it here.</p><code>{server}/mcp</code><button onClick={async () => { await navigator.clipboard.writeText(`${server}/mcp`); say('Copied'); }}>Copy</button><small>An AI app you approve can read and change everything here, money and people included.</small></Panel>
        <Panel title="Targets"><Form fields={[['kcal', 'Calories a day', 'number', { defaultValue: h.targets.kcal, min: 1500, max: 4500, required: true }], ['protein', 'Protein, g', 'number', { defaultValue: h.targets.protein, min: 50, max: 300, required: true }], ['sleep_h', 'Sleep, hours', 'number', { defaultValue: h.targets.sleep_h, min: 5, max: 10, required: true }]]}
          go={(v) => act(() => put('targets', Object.entries(v).map(([key, value]) => ({ key, value })), 'key'), 'Saved')} /></Panel>
        <Panel title="Backup"><p>The free database keeps no backups, so save a copy every week.</p><button className="solid" onClick={() => save().catch((e) => say(e.message))}>Download everything</button></Panel>
        <Panel title="Latest changes" wide>{h.changes.map((c) => <Row key={c.id} sub={`${c.actor}, ${new Date(c.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`} end={<button className="quiet" onClick={() => act(async () => { const r = await rpc('undo_change', { change: c.id }); if (r !== 'undone') throw new Error(r); }, 'Undone')}>Undo</button>}>{{ insert: 'Added', update: 'Changed', delete: 'Deleted' }[c.op]} in {c.tbl}: {label(c)}</Row>)}</Panel>
      </div>
    </>
  );
}

const Gate = ({ children }) => <main className="gate"><h1>Hub</h1>{children}</main>;

/** Shown when Claude or another AI app asks to be let in. */
function Consent({ id }) {
  const [ask, setAsk] = useState(null), [trouble, setTrouble] = useState('');
  useEffect(() => { db.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => { if (error) setTrouble(error.message); else if (data.redirect_url && !data.client) window.location.assign(data.redirect_url); else setAsk(data); }); }, [id]);
  const answer = async (yes) => { const { error } = await db.auth.oauth[yes ? 'approveAuthorization' : 'denyAuthorization'](id); if (error) setTrouble(error.message); };
  if (trouble) return <Gate><p>{trouble}</p></Gate>;
  if (!ask) return <Gate><p>Checking the request</p></Gate>;
  let host = 'an unknown address'; try { host = new URL(ask.redirect_uri ?? ask.redirect_url).host; } catch { /* keep the wording above */ }
  return <Gate><p><strong>{ask.client?.name || 'An app'}</strong> wants to read and change everything here: health, food, goals, money and people.</p><p>It will return to <strong>{host}</strong>. Approve only if you just started this yourself and that address belongs to the app.</p><button className="solid" onClick={() => answer(true)}>Approve</button><button onClick={() => answer(false)}>Refuse</button></Gate>;
}

const TABS = { today: ['Today', Today], gym: ['Gym', Gym], food: ['Food', Food], goals: ['Goals', Goals], life: ['Life', Life], setup: ['Setup', Setup] };
const here = () => (TABS[window.location.hash.slice(1)] ? window.location.hash.slice(1) : 'today');

function App() {
  const [session, setSession] = useState(undefined), [owner, setOwner] = useState(null), [h, setH] = useState(null), [tab, setTab] = useState(here), [note, setNote] = useState(''), [d, setD] = useState(today);
  const uid = session?.user?.id, consent = new URLSearchParams(window.location.search).get('authorization_id');
  useEffect(() => { db.auth.getSession().then(({ data }) => setSession(data.session)); const { data } = db.auth.onAuthStateChange((_, s) => setSession(s)); return () => data.subscription.unsubscribe(); }, []);
  useEffect(() => { const f = () => { setTab(here()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(''), 5000); return () => clearTimeout(t); }, [note]);
  const refresh = useCallback(async () => { setD(today()); setH(await load()); }, []);
  useEffect(() => { setOwner(null); setH(null); if (uid) rpc('is_owner').then(async (yes) => { setOwner(yes); if (yes && !consent) await refresh(); }).catch((e) => setNote(e.message)); }, [uid, consent, refresh]);
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible' && owner && !consent) refresh().catch(() => {}); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [owner, consent, refresh]);
  const act = async (work, said) => { try { await work(); await refresh(); if (said) setNote(said); return true; } catch (e) { setNote(`Not saved: ${e.message}`); return false; } };
  const toast = note && <div className="toast" role="status">{note}</div>;

  if (session === undefined) return <Gate><p>Opening</p></Gate>;
  if (!session) return <Gate><p>Private. One account only.</p><button className="solid" onClick={() => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.href.split('#')[0] } })}>Sign in with Google</button></Gate>;
  if (owner === false) return <Gate><p>This account can’t open this page.</p><button onClick={() => db.auth.signOut()}>Sign out</button></Gate>;
  if (owner && consent) return <Consent id={consent} />;
  if (!h) return <Gate><p>{note || 'Opening'}</p>{note && <button onClick={() => window.location.reload()}>Try again</button>}</Gate>;
  const View = TABS[tab][1];
  return <><nav aria-label="Sections">{Object.entries(TABS).map(([k, [t]]) => <a key={k} href={`#${k}`} aria-current={k === tab ? 'page' : undefined}>{t}</a>)}</nav><main key={tab}><View h={h} act={act} say={setNote} d={d} /></main>{toast}</>;
}

createRoot(document.getElementById('root')).render(configured ? <App /> : <Gate><p>Not switched on yet.</p></Gate>);
