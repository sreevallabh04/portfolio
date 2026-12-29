import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { add, configured, db, edit, everything, load, pretty, put, remove, rpc, server, shift, today } from './hub';
import { Coach } from './coach';
import { Chart, Form, Icon, Panel, Row, Top } from './parts';
import { Goals } from './goals';
import { series, sum } from './stats';
import { Today } from './today';
import { Training } from './training';
import { Week } from './week';
import './me.css';

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const X = ({ go, what }) => <button className="quiet" aria-label={`Delete ${what}`} onClick={go}>Delete</button>;
const None = ({ children }) => <p className="none">{children}</p>;

function Food({ h, act, d }) {
  const days = Array.from({ length: 14 }, (_, i) => shift(d, i - 13)), by = (k) => days.map((x) => ({ x, y: sum(h.foods.filter((f) => f.day === x), k) })), logged = by('kcal').filter((p) => p.y && p.x < d);
  const avg = (k) => Math.round(sum(by(k).filter((p) => logged.some((l) => l.x === p.x)), 'y') / logged.length);
  return (
    <>
      <Top title="Food" sub={logged.length ? `On logged days: ${avg('kcal').toLocaleString('en-IN')} kcal and ${avg('protein')} g protein on average.` : 'Your averages appear after the first full day.'} />
      <div className="grid">
        <Panel title="Calories, last 14 days"><Chart name="Calories" bars points={by('kcal')} goal={h.targets.kcal} /></Panel>
        <Panel title="Protein, last 14 days"><Chart name="Protein" bars points={by('protein')} unit=" g" goal={h.targets.protein} /></Panel>
        <Panel title="Sleep, last 30 nights"><Chart name="Sleep" bars points={series(h.measures, 'sleep_h').slice(-30)} unit=" h" goal={h.targets.sleep_h} /></Panel>
        <Panel title="Planned meals" wide>
          {h.meals.map((m) => <Row key={m.id} sub={`${m.slot ? `${m.slot}. ` : ''}${m.kcal} kcal, ${m.protein} g protein${m.note ? `. ${m.note}` : ''}`} end={<X what={m.name} go={() => act(() => remove('meals', m.id), 'Deleted. Undo it in Setup.')} />}>{m.name}</Row>)}
          <details><summary>New planned meal</summary><Form fields={[['name', 'Name', 'text', { required: true }], ['slot', 'When'], ['kcal', 'kcal', 'number', { required: true }], ['protein', 'Protein, g', 'number', { required: true }], ['note', 'How to make it']]} go={(v) => act(() => add('meals', v), 'Saved')} /></details>
        </Panel>
      </div>
    </>
  );
}

function Life({ h, act, d }) {
  const [month, setMonth] = useState(d.slice(0, 7)), rows = h.money.filter((m) => m.day.startsWith(month)), of = (k) => sum(rows.filter((m) => m.kind === k), 'amount'), spend = rows.filter((m) => m.kind === 'spend');
  const cats = Object.entries(spend.reduce((o, m) => ({ ...o, [m.category || 'other']: (o[m.category || 'other'] || 0) + Number(m.amount) }), {})).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <Top title="Life" sub="Money you type in, and the people who matter." />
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
  const save = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(await everything())], { type: 'application/json' })); a.download = `hq-${today()}.json`; a.click(); URL.revokeObjectURL(a.href); };
  const label = (c) => { const r = c.after ?? c.before; return r.name ?? r.title ?? r.habit ?? (r.exercise || (c.tbl === 'plan_changes' ? `${r.day ?? ''} ${r.value}`.trim() : null)) ?? (r.kind ? `${r.kind.replace('_', ' ')} ${r.value ?? r.amount}` : r.key); };
  return (
    <>
      <Top title="Setup"><button onClick={() => db.auth.signOut()}>Sign out</button></Top>
      <div className="grid">
        <Panel title="Devices">
          {h.devices.filter((x) => !x.revoked).map((x) => <Row key={x.id} sub={`${{ gym: 'Workouts only', life: 'Everything except money and people', all: 'Everything' }[x.scope]}. ${x.last_used ? `Last used ${pretty(x.last_used)}` : 'Not used yet'}`} end={<button className="quiet" onClick={() => act(() => rpc('revoke_device', { device: x.id }), 'Shut out')}>Shut out</button>}>{x.name}</Row>)}
          {code ? <div className="code"><p>{code.device === 'Ballast' ? 'On the phone that has Ballast:' : 'Give Jarvis this code:'}</p><strong>{code.code.slice(0, 5)}-{code.code.slice(5)}</strong>
              {code.device === 'Ballast' && <a className="solid" href={`ballast://pair?u=${encodeURIComponent(server)}&c=${code.code}`}>Open Ballast and connect</a>}<small>Works once, for 10 minutes. Nobody else should see it.</small></div>
            : <div className="stack"><button className="solid" onClick={() => pair('Ballast', 'gym')}>Connect Ballast</button><button className="solid" onClick={() => pair('Jarvis', 'all')}>Connect Jarvis with everything</button><small>Then a WhatsApp message to Jarvis can change anything here.</small><button onClick={() => pair('Jarvis', 'life')}>Connect Jarvis, without money and people</button></div>}
        </Panel>
        <Panel title="Connect Claude or Gemini"><p>Your HQ is an MCP server. In the AI app, add a custom connector with this address, then approve it here.</p><code>{server}/mcp</code><button onClick={async () => { await navigator.clipboard.writeText(`${server}/mcp`); say('Copied'); }}>Copy</button><small>An AI app you approve can read and change everything here, money and people included.</small></Panel>
        <Panel title="Targets"><Form fields={[['kcal', 'Calories a day', 'number', { defaultValue: h.targets.kcal, min: 1500, max: 4500, required: true }], ['protein', 'Protein, g', 'number', { defaultValue: h.targets.protein, min: 50, max: 300, required: true }], ['sleep_h', 'Sleep, hours', 'number', { defaultValue: h.targets.sleep_h, min: 5, max: 10, required: true }], ['water_ml', 'Water, ml', 'number', { defaultValue: h.targets.water_ml ?? 3000, min: 1000, max: 6000, required: true }]]}
          go={(v) => act(() => put('targets', Object.entries(v).map(([key, value]) => ({ key, value })), 'key'), 'Saved')} /></Panel>
        <Panel title="Password"><Form fields={NEW} go={(v) => act(() => change(v), 'Password changed')} label="Change" /></Panel>
        <Panel title="Backup"><p>The free database keeps no backups, so save a copy every week.</p><button className="solid" onClick={() => save().catch((e) => say(e.message))}>Download everything</button></Panel>
        <Panel title="Latest changes" wide>{h.changes.map((c) => <Row key={c.id} sub={`${c.actor}, ${new Date(c.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`} end={<button className="quiet" onClick={() => act(async () => { const r = await rpc('undo_change', { change: c.id }); if (r !== 'undone') throw new Error(r); }, 'Undone')}>Undo</button>}>{{ insert: 'Added', update: 'Changed', delete: 'Deleted' }[c.op]} in {c.tbl.replace('_', ' ')}: {label(c)}</Row>)}</Panel>
      </div>
    </>
  );
}

const Gate = ({ children }) => <><div className="sky" aria-hidden="true" /><main className="gate panel"><h1>Sreevallabh HQ</h1>{children}</main></>;

/** Sign in with a password. The link in the reset email comes back here and opens NewPassword. */
function SignIn({ note, say }) {
  const [busy, setBusy] = useState(false), [seen, setSeen] = useState(false), [email, setEmail] = useState('');
  const go = async (e) => {
    e.preventDefault(); setBusy(true); say('');
    const { error } = await db.auth.signInWithPassword({ email: email.trim(), password: new FormData(e.currentTarget).get('password') });
    if (error) say(error.code === 'invalid_credentials' || /invalid login/i.test(error.message) ? 'That email and password don’t match.' : error.message);
    setBusy(false);
  };
  const reset = async () => {
    if (!email.includes('@')) return say('Type your email first, then ask for the link.');
    const { error } = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/me/` });
    return say(error ? error.message : 'If that account exists, a link is on its way. Open it in this browser.');
  };
  return (
    <Gate><p>Private. One account only.</p>
      <form className="sign" onSubmit={go}>
        <label><span>Email</span><input name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label><span>Password</span><input name="password" type={seen ? 'text' : 'password'} autoComplete="current-password" required /></label>
        <label className="check"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} />Show password</label>
        <p role="alert">{note}</p>
        <button className="solid" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
        <button type="button" className="quiet" onClick={reset}>Forgot password</button>
      </form></Gate>
  );
}
const NEW = [['password', 'New password, 12 characters or more', 'password', { required: true, minLength: 12, maxLength: 72, autoComplete: 'new-password' }]];
const change = async ({ password }) => { const { error } = await db.auth.updateUser({ password }); if (error) throw new Error(error.message); };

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

const More = () => (
  <><Top title="More" /><div className="menu">{[['food', 'Food', 'Averages, planned meals and sleep'], ['goals', 'Goals', 'Goals, career wins, learning, tasks and notes'], ['life', 'Life', 'Money and people'], ['setup', 'Setup', 'Devices, AI apps, targets, backup and undo']].map(([k, t, sub]) => <a key={k} href={`#${k}`}><i><Icon of={k} /></i><span><strong>{t}</strong><small>{sub}</small></span><Icon of="next" size={20} /></a>)}</div></>
);

// On a phone the last four sit behind More. A wide screen shows them all and has no More.
const TABS = { today: ['Today', Today], week: ['Week', Week], training: ['Training', Training], coach: ['Coach', Coach], food: ['Food', Food], goals: ['Goals', Goals], life: ['Life', Life], setup: ['Setup', Setup], more: ['More', More] };
const LATER = ['food', 'goals', 'life', 'setup'];
const here = () => { const [tab, arg] = window.location.hash.slice(1).split('/'); return { tab: TABS[tab] ? tab : 'today', arg }; };

function App() {
  const [session, setSession] = useState(undefined), [owner, setOwner] = useState(null), [h, setH] = useState(null), [at, setAt] = useState(here), [note, setNote] = useState(''), [d, setD] = useState(today), [line, setLine] = useState(''), [reset, setReset] = useState(false);
  const uid = session?.user?.id, consent = new URLSearchParams(window.location.search).get('authorization_id');
  useEffect(() => { db.auth.getSession().then(({ data }) => setSession(data.session)); const { data } = db.auth.onAuthStateChange((what, s) => { setSession(s); if (what === 'PASSWORD_RECOVERY') setReset(true); }); return () => data.subscription.unsubscribe(); }, []);
  useEffect(() => { const f = () => { setAt(here()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(''), 5000); return () => clearTimeout(t); }, [note]);
  const refresh = useCallback(async () => { setD(today()); setH(await load()); }, []);
  useEffect(() => { setOwner(null); setH(null); if (uid) rpc('is_owner').then(async (yes) => { setOwner(yes); if (yes && !consent) await refresh(); }).catch((e) => setNote(e.message)); }, [uid, consent, refresh]);
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible' && owner && !consent) refresh().catch(() => {}); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [owner, consent, refresh]);
  const act = async (work, said) => { try { await work(); await refresh(); if (said) setNote(said); return true; } catch (e) { setNote(`Not saved: ${e.message}`); return false; } };
  const clear = useCallback(() => setLine(''), []);
  const toast = note && <div className="toast" role="status">{note}</div>;

  if (session === undefined) return <Gate><p>Opening</p></Gate>;
  if (!session) return <SignIn note={note} say={setNote} />;
  if (reset) return <Gate><p>Choose a new password.</p><Form fields={NEW} go={async (v) => { try { await change(v); setReset(false); return true; } catch (e) { setNote(e.message); return false; } }} />{note && <p role="alert">{note}</p>}</Gate>;
  if (owner === false) return <Gate><p>This account can’t open this page.</p><button onClick={() => db.auth.signOut()}>Sign out</button></Gate>;
  if (owner && consent) return <Consent id={consent} />;
  if (!h) return <Gate><p>{note || 'Opening'}</p>{note && <button onClick={() => window.location.reload()}>Try again</button>}</Gate>;
  const { tab, arg } = at, View = TABS[tab][1], tell = (t) => { setLine(t); window.location.hash = 'coach'; };
  return (
    <>
      <div className="sky" aria-hidden="true" /><nav aria-label="Sections">{Object.entries(TABS).map(([k, [t]]) => (
        <a key={k} href={`#${k}`} className={LATER.includes(k) ? 'later' : k === 'more' ? `more${LATER.includes(tab) ? ' on' : ''}` : undefined} aria-current={k === tab ? 'page' : undefined}><Icon of={k} /><span>{t}</span></a>))}</nav>
      <main key={tab + (tab === 'training' ? arg ?? '' : '')} className={tab}><View h={h} act={act} say={setNote} d={d} arg={arg} refresh={refresh} tell={tell} asked={line} clear={clear} /></main>
      {toast}
    </>
  );
}

createRoot(document.getElementById('root')).render(configured ? <App /> : <Gate><p>Not switched on yet.</p></Gate>);
