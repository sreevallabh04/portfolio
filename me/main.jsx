import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { STILL, TABLET, add, configured, dayAt, db, edit, everything, history, leave, letIn, load, newest, one, plain, pretty, put, remove, rpc, server, shift, today } from './hub';
import { Brain } from './brain';
import { Coach } from './coach';
import { Drawing, feed, openSaved } from './draw';
import { Chart, Form, Icon, Panel, Row, Top } from './parts';
import { Goals } from './goals';
import { Learn } from './learn';
import { Library } from './library';
import { Money } from './money';
import { rupees } from './spend';
import { Pages, keepDrawing } from './pages';
import { series, sum } from './stats';
import { Today } from './today';
import { Training } from './training';
import { Visitors } from './visitors';
import { Week } from './week';
import './me.css';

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

function Life({ h, act, say, d }) {
  return (
    <>
      <Top title="Life" sub="Birthdays, who to call, and what you promised." />
      <div className="grid">
        <Panel title="People">
          {h.people.length === 0 && <None>Birthdays and people to call.</None>}
          {h.people.map((p) => <Row key={p.id} sub={[p.relation, p.birthday && `Birthday ${pretty(p.birthday)}`, p.next_contact && `Contact by ${pretty(p.next_contact)}`, p.note].filter(Boolean).join('. ')} end={p.next_contact && p.next_contact <= d ? <button onClick={() => act(() => edit('people', p.id, { next_contact: shift(d, 30) }), 'Next one in 30 days')}>Done</button> : <X what={p.name} go={() => act(() => remove('people', p.id), 'Deleted. Undo it in Setup.')} />}>{p.name}</Row>)}
          <details><summary>New person</summary><Form fields={[['name', 'Name', 'text', { required: true }], ['relation', 'Who they are'], ['birthday', 'Birthday', 'date'], ['next_contact', 'Get in touch by', 'date'], ['note', 'Note']]} go={(v) => act(() => put('people', v, 'name'), 'Saved')} /></details>
        </Panel>
        <Visitors say={say} />
      </div>
    </>
  );
}

const TEXTS = ['Had 3 eggs and 2 rotis', 'Spent 250 on lunch', 'Weight 72.5, slept 7 hours', "Can't train tomorrow", 'Studied AI agents for 45 minutes', 'Remind me to call mom at 7 pm', 'Make me a page for my Goa trip', 'How much protein is left?', 'Undo that'];

const MAY = { gym: 'Workouts only.', life: 'Everything except money, people and pages.', mail: 'Hands in payment mails only.', all: 'Everything.' };

function Setup({ h, act, say }) {
  const [code, setCode] = useState(null), [many, setMany] = useState(30), [gone, setGone] = useState(false), [far, setFar] = useState(null), linked = (name) => h.devices.find((x) => !x.revoked && x.name === name);
  // Who else gets in is decided only where the password was typed, so not on a tablet that Jarvis lets in.
  const own = TABLET && h.devices.some((x) => x.opens && !x.revoked), typed = (name, args) => rpc(name, args).catch((e) => { throw new Error(/not allowed/.test(e.message) ? 'sign out, sign in with your password, and try again.' : e.message); });
  const pair = (device, access) => act(async () => setCode({ device, code: await typed('start_pairing', { device, access }) }));
  const save = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(await everything())], { type: 'application/json' })); a.download = `hq-${today()}.json`; a.click(); URL.revokeObjectURL(a.href); };
  // The page comes with the last 30 changes. Older ones, or only what was deleted, are fetched when asked for.
  useEffect(() => {
    if (many === 30 && !gone) return undefined;
    let on = true; history(many, gone).then((list) => on && setFar({ of: `${many} ${gone}`, list }), (e) => on && say(plain(e.message)));
    return () => { on = false; };
  }, [many, gone, h, say]);
  const latest = many === 30 && !gone ? h.changes : far?.of === `${many} ${gone}` ? far.list : far?.list ?? h.changes;
  // A bank statement is one line among them, in its place.
  const bank = !gone && h.statement && (latest.length < many || h.statement.id > latest.at(-1).id) ? [h.statement] : [], lines = [...latest, ...bank].sort((a, b) => b.id - a.id);
  const when = (c) => new Date(c.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  // A goal and its steps are deleted together, so they come back together, the goal first. A payment's category goes to the whole shop, so that comes back as a whole too.
  const undo = async (c) => {
    const name = (x) => (x.after?.name ?? x.after?.merchant ?? '').toLowerCase(), along = (x) => x.at === c.at && x.actor === c.actor;
    const lot = c.op === 'delete' && ['goals', 'items'].includes(c.tbl) ? latest.filter((x) => x.op === 'delete' && along(x) && ['goals', 'items'].includes(x.tbl)).sort((a, b) => (b.tbl === 'goals') - (a.tbl === 'goals'))
      : c.op === 'update' && c.tbl === 'money' && c.actor !== 'email' && name(c) ? [c, ...latest.filter((x) => x !== c && along(x) && ['money', 'merchants'].includes(x.tbl) && name(x) === name(c))] : [c];
    for (const x of lot) { const r = await rpc('undo_change', { change: x.id }); if (r !== 'undone' && x.id === c.id) throw new Error(r); }
  };
  const label = (c) => { const r = c.after ?? c.before; if (c.tbl === 'budgets') return `${r.category || 'month'} budget ₹${r.amount}`; if (c.tbl === 'money') return [rupees(r.amount), r.merchant || r.note, r.category].filter(Boolean).join(', '); if (c.tbl === 'merchants') return [r.name.replace(/(^|\s)\S/g, (x) => x.toUpperCase()), r.category].filter(Boolean).join(', '); if (c.tbl === 'reels') return r.title || 'one that couldn’t be read'; if (c.tbl === 'studies') return `${r.minutes} minutes of ${r.topic}`; return r.name ?? r.title ?? r.habit ?? (r.exercise || (c.tbl === 'plan_changes' ? `${r.day ?? ''} ${r.value}`.trim() : null)) ?? (r.kind ? `${r.kind.replace('_', ' ')} ${r.value ?? r.amount}` : r.key); };
  return (
    <>
      <Top title="Setup">{!own && <button onClick={leave}>Sign out</button>}</Top>
      <div className="grid">
        <Panel title="Devices">
          {h.devices.filter((x) => !x.revoked).map((x) => <React.Fragment key={x.id}><Row sub={`${MAY[x.scope]} ${x.last_used ? `Last used ${pretty(dayAt(x.last_used))}` : 'Not used yet'}`} end={<button className="quiet" onClick={() => act(() => rpc('revoke_device', { device: x.id }), 'Shut out. If it was lost, sign out all other screens too.')}>Shut out</button>}>{x.name}</Row>
            {!TABLET && x.name === 'Jarvis' && x.scope === 'all' && <Row sub={x.opens ? 'Not asked. Jarvis opens this page by itself.' : 'Asked for when it signs in, as in any browser.'} end={<button className="quiet" aria-label={x.opens ? 'Ask for the password on the tablet' : 'Don’t ask for the password on the tablet'} onClick={() => act(() => typed('let_open', { device: x.id, yes: !x.opens }), x.opens ? 'Done. If the dashboard is open on the tablet, sign out all other screens too. It can stay open for up to an hour.' : 'Jarvis’s tablet opens by itself again within a minute')}>{x.opens ? 'Ask for it' : 'Don’t ask'}</button>}>Password on the tablet</Row>}</React.Fragment>)}
          {own ? <small>To connect Ballast or Jarvis again, open Setup on your phone or laptop.</small> : code ? <div className="code"><p>{code.device === 'Ballast' ? 'On the phone that has Ballast:' : 'Give Jarvis this code:'}</p><strong>{code.code.slice(0, 5)}-{code.code.slice(5)}</strong>
              {code.device === 'Ballast' && <a className="solid" href={`ballast://pair?u=${encodeURIComponent(server)}&c=${code.code}`}>Open Ballast and connect</a>}<small>Works once, for 10 minutes. Nobody else should see it.</small></div>
            : <div className="stack"><button className={linked('Ballast') ? '' : 'solid'} onClick={() => pair('Ballast', 'gym')}>Connect Ballast{linked('Ballast') && ' again'}</button><button className={linked('Jarvis') ? '' : 'solid'} onClick={() => pair('Jarvis', linked('Jarvis')?.scope ?? 'all')}>Connect Jarvis {linked('Jarvis') ? 'again' : 'with everything'}</button>
              {!linked('Jarvis') && <><small>Then a WhatsApp message to Jarvis can change anything here.</small><button onClick={() => pair('Jarvis', 'life')}>Connect Jarvis, without money, people and pages</button></>}</div>}
          <div className="stack"><button onClick={() => act(others, 'Signed out everywhere else')}>Sign out all other screens</button><small>For a lost phone or tablet. A page that is open there can go on for up to an hour, and an AI app you connected may ask again.{h.devices.some((x) => x.opens && !x.revoked) && ' Jarvis’s tablet signs itself in again, so shut Jarvis out first if that’s the one you lost.'}</small></div>
        </Panel>
        <Panel title="What to text Jarvis" kind="tall"><ul className="asks">{TEXTS.map((x) => <li key={x} className="bubble mine">{x}</li>)}</ul></Panel>
        <Panel title="Connect Claude or Gemini"><p>Your HQ is an MCP server. In the AI app, add a custom connector with this address, then approve it here.</p><code>{server}/mcp</code><button onClick={async () => { await navigator.clipboard.writeText(`${server}/mcp`); say('Copied'); }}>Copy</button><small>An AI app you approve can read and change everything here, money and people included.</small></Panel>
        <Panel title="Targets"><Form keep fields={[['kcal', 'Calories a day', 'number', { defaultValue: h.targets.kcal, min: 1500, max: 4500, required: true }], ['protein', 'Protein, g', 'number', { defaultValue: h.targets.protein, min: 50, max: 300, required: true }], ['sleep_h', 'Sleep, hours', 'number', { defaultValue: h.targets.sleep_h, min: 5, max: 10, required: true }], ['water_ml', 'Water, ml', 'number', { defaultValue: h.targets.water_ml ?? 3000, min: 1000, max: 6000, required: true }]]}
          go={(v) => act(async () => { if (Object.keys(v).length) await put('targets', Object.entries(v).map(([key, value]) => ({ key, value })), 'key'); }, 'Saved')} /></Panel>
        {!own && <Panel title="Password"><Form fields={NEW} go={(v) => act(() => change(v), 'Password changed')} label="Change" /></Panel>}
        <Brain h={h} act={act} typed={typed} />
        <Panel title="Backup"><p>Your PC saves a copy every Sunday evening if it’s on. The free database keeps none of its own.</p><button className="solid" onClick={() => save().catch((e) => say(e.message))}>Download everything</button></Panel>
        <Panel title="Latest changes" wide side={<button className="quiet" aria-pressed={gone} onClick={() => { setGone(!gone); setMany(30); }}>{gone ? 'Show all changes' : 'Only what was deleted'}</button>}>{lines.length === 0 && <None>Nothing yet.</None>}{lines.map((c) => c === h.statement ? <Row key={c.id} sub={when(c)}>{c.payments ? `Added ${c.payments.toLocaleString('en-IN')} ${c.payments === 1 ? 'payment' : 'payments'} from a bank statement` : 'Changed payments of a bank statement'}</Row> : <Row key={c.id} sub={`${c.actor}, ${when(c)}`} end={<button className="quiet" onClick={() => act(() => undo(c), 'Undone')}>Undo</button>}>{{ insert: 'Added', update: 'Changed', delete: 'Deleted' }[c.op]} in {c.tbl === 'merchants' ? 'shops' : c.tbl.replace('_', ' ')}: {label(c)}</Row>)}{latest.length >= many && <button onClick={() => setMany(many + 30)}>Show older</button>}</Panel>
      </div>
    </>
  );
}

const Gate = ({ children }) => <><div className="sky" aria-hidden="true" /><main className="gate panel"><h1>Sreevallabh HQ</h1>{children}</main></>;

/** The page has one account, so it only asks for the password. The name is not a secret: the server checks the password and the owner. */
const LOGIN = 'hq@sreevallabh.me';
function SignIn({ note, say }) {
  const [busy, setBusy] = useState(false), [seen, setSeen] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); say('');
    const { error } = await db.auth.signInWithPassword({ email: LOGIN, password: new FormData(e.currentTarget).get('password') });
    if (error) say(error.code === 'invalid_credentials' || /invalid login/i.test(error.message) ? 'Wrong password.' : plain(error.message));
    setBusy(false);
  };
  return (
    <Gate><p>Private.</p>
      <form className="sign" onSubmit={go}>
        <input type="email" autoComplete="username" value={LOGIN} readOnly hidden />
        <label><span>Password</span><input name="password" type={seen ? 'text' : 'password'} autoComplete="current-password" required autoFocus /></label>
        <label className="check"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} />Show password</label>
        <p role="alert">{note}</p>
        <button className="solid" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
      </form></Gate>
  );
}
/** On the tablet Jarvis lets the page in. It asks for the password only when Jarvis may not, or when somebody would rather type it. */
function LetIn({ note, say }) {
  const [why, setWhy] = useState(''), [tries, setTries] = useState(0), [typing, setTyping] = useState(false);
  useEffect(() => {
    let t, on = true; // it goes on trying behind the password box, which stays once it's there
    letIn().catch(() => 'later').then((w) => { if (!on || !w) return; setWhy((was) => (was === 'refused' ? was : w)); t = setTimeout(() => setTries(tries + 1), w === 'refused' ? 60000 : Math.min(10 * 2 ** tries, 120) * 1000); });
    return () => { on = false; clearTimeout(t); };
  }, [tries]);
  if (typing || why === 'refused') return <SignIn note={note || (typing ? '' : 'Jarvis isn’t allowed to open this page by itself. Change that in Setup on your phone or laptop, or sign in here.')} say={say} />;
  return <Gate><p role="status">{why ? 'Can’t open it right now. Trying again.' : 'Opening'}</p>{why && <button onClick={() => setTyping(true)}>Use the password</button>}</Gate>;
}
const NEW = [['password', 'New password, 12 characters or more', 'password', { required: true, minLength: 12, maxLength: 72, autoComplete: 'new-password' }]];
const others = async () => { const { error } = await db.auth.signOut({ scope: 'others' }); if (error) throw new Error(plain(error.message)); };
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
  <><Top title="More" /><div className="menu">{[['food', 'Food', 'Averages, planned meals and sleep'], ['money', 'Money', 'What you spend, and your budgets'], ['learn', 'Learn', 'What you’re learning, and time studied'], ['library', 'Library', 'What your saved reels taught you'], ['goals', 'Goals', 'Goals, career wins, tasks and notes'], ['life', 'Life', 'The people who matter'], ['pages', 'Pages', 'Pages you or Jarvis made'], ['setup', 'Setup', 'Devices, AI apps, targets, backup and undo']].map(([k, t, sub]) => <a key={k} href={`#${k}`}><i><Icon of={k} /></i><span><strong>{t}</strong><small>{sub}</small></span><Icon of="next" size={20} /></a>)}</div></>
);

// On a phone the last eight sit behind More. A wide screen shows them all and has no More.
const TABS = { today: ['Today', Today], week: ['Week', Week], training: ['Training', Training], coach: ['Coach', Coach], food: ['Food', Food], money: ['Money', Money], learn: ['Learn', Learn], library: ['Library', Library], goals: ['Goals', Goals], life: ['Life', Life], pages: ['Pages', Pages], setup: ['Setup', Setup], more: ['More', More] };
const LATER = ['food', 'money', 'learn', 'library', 'goals', 'life', 'pages', 'setup'];
const here = () => { const [tab, arg] = window.location.hash.slice(1).split('/'); return tab === 'draw' && arg ? { tab: 'today', draw: arg } : { tab: TABS[tab] ? tab : 'today', arg }; };

function App() {
  const [session, setSession] = useState(undefined), [owner, setOwner] = useState(null), [h, setH] = useState(null), [at, setAt] = useState(here), [note, setNote] = useState(''), [d, setD] = useState(today), [line, setLine] = useState('');
  const uid = session?.user?.id, consent = new URLSearchParams(window.location.search).get('authorization_id');
  useEffect(() => { db.auth.getSession().then(({ data }) => setSession(data.session)); const { data } = db.auth.onAuthStateChange((what, s) => setSession(s)); return () => data.subscription.unsubscribe(); }, []);
  useEffect(() => { const f = () => { setAt(here()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(''), 5000); return () => clearTimeout(t); }, [note]);
  // Answers can arrive out of order: one that was asked for before a newer one, or before a save, would bring the old state back.
  const asked = useRef(0), shown = useRef(0);
  const refresh = useCallback(async () => { const n = ++asked.current; setD(today()); const fresh = await load(); if (n > shown.current) { shown.current = n; setH(fresh); } }, []);
  // Opening takes two answers from the server. If either fails, it is tried again until the page is there.
  const [tries, setTries] = useState(0);
  useEffect(() => {
    setOwner(null); setH(null); if (!uid) return undefined;
    const before = shown.current; let t;
    rpc('is_owner').then((yes) => { setOwner(yes); return yes && !consent ? refresh() : undefined; })
      .catch((e) => { setNote(e.message); t = setTimeout(() => { if (shown.current === before) setTries((n) => n + 1); }, 5000); });
    return () => clearTimeout(t);
  }, [uid, consent, refresh, tries]);
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible' && owner && !consent) refresh().catch(() => {}); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [owner, consent, refresh]);
  // Something sent from WhatsApp, Ballast or another screen shows up here without a reload, and so does a new day.
  const seen = useRef(0); useEffect(() => { if (h) seen.current = h.upTo; }, [h]);
  useEffect(() => { if (!owner || consent) return undefined; const t = setInterval(async () => { if (document.visibilityState !== 'visible') return; setD(today()); try { if (await newest() !== seen.current) await refresh(); } catch { /* offline: the next try is in ten seconds */ } }, 10000); return () => clearInterval(t); }, [owner, consent, refresh]);
  const act = async (work, said) => {
    try { await work(); } catch (e) { seen.current = -1; setNote(`Not saved: ${e.message}`); return false; } // it may have been saved all the same, so the next look fetches everything
    shown.current = asked.current;
    try { await refresh(); if (said) setNote(said); } catch { seen.current = -1; setNote('Saved. This page will catch up once the connection is back.'); }
    return true;
  };
  // Drawings: they use the same rows as the page, and #draw/its-number opens one that was sent as a link.
  useEffect(() => { feed(h && owner ? { h: { ...h, habits: [...h.habits, ...(h.earlier ?? [])] }, d } : null); }, [h, owner, d]);
  useEffect(() => { if (owner && !consent && at.draw) openSaved(at.draw, async (id) => (/^[0-9a-f-]{36}$/i.test(id) ? (await one('drawings', { id }))?.scene : null)); }, [owner, consent, at]); // the same link again is a new `at`
  const clear = useCallback(() => setLine(''), []);
  const toast = note && <div className="toast" role="status">{note}</div>;

  if (session === undefined) return <Gate><p>Opening</p></Gate>;
  if (!session) return TABLET ? <LetIn note={note} say={setNote} /> : <SignIn note={note} say={setNote} />;
  if (owner === false) return <Gate><p>This account can’t open this page.</p><button onClick={leave}>Sign out</button></Gate>;
  if (owner && consent) return <Consent id={consent} />;
  if (!h) return <Gate><p>{note || (tries ? 'Trying again' : 'Opening')}</p>{(note || tries > 0) && <button onClick={() => window.location.reload()}>Try again</button>}</Gate>;
  const { tab, arg } = at, View = TABS[tab][1], tell = (t) => { setLine(t); window.location.hash = 'coach'; };
  return (
    <>
      <div className="sky" aria-hidden="true" />{!STILL && <nav aria-label="Sections">{Object.entries(TABS).map(([k, [t]]) => (
        <a key={k} href={`#${k}`} className={LATER.includes(k) ? 'later' : k === 'more' ? `more${LATER.includes(tab) ? ' on' : ''}` : undefined} aria-current={k === tab ? 'page' : undefined}><Icon of={k} /><span>{t}</span></a>))}</nav>}
      <main key={tab + (['training', 'pages'].includes(tab) ? arg ?? '' : '')} className={tab}><View h={h} act={act} say={setNote} d={d} arg={arg} refresh={refresh} tell={tell} asked={line} clear={clear} /></main>
      {!STILL && toast}
    </>
  );
}

createRoot(document.getElementById('root')).render(configured ? <><App />{!STILL && <Drawing keep={keepDrawing} />}</> : <Gate><p>Not switched on yet.</p></Gate>);
