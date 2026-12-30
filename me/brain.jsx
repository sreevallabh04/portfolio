import React, { useCallback, useEffect, useState } from 'react';
import { brain, plain, pretty, used } from './hub';
import { Panel, Row } from './parts';

const WHO = { coach: ['Coach', 'What the coach in Ballast and on this page goes by.'], jarvis: ['Jarvis', 'Your own rules for Jarvis. They come before the ones it was built with.'] };

/** One set of rules. What was typed stays when saving fails, and a newer version from elsewhere doesn't overwrite it. */
function Rules({ name, live, save }) {
  const [text, setText] = useState(null), [busy, setBusy] = useState(false), body = live?.body ?? '', now = text ?? body, [title, about] = WHO[name];
  const go = async () => { setBusy(true); if (await save(name, now.trim())) setText(null); setBusy(false); };
  return (
    <details><summary>Rules for {title}{live?.version > 0 && <small> version {live.version}</small>}</summary>
      <p>{about}</p>
      <textarea className="rules" aria-label={`Rules for ${title}`} rows={10} maxLength={60000} value={now} onChange={(e) => setText(e.target.value)} />
      <div className="stack"><button className="solid" disabled={busy || !now.trim() || now.trim() === body.trim()} onClick={go}>Save</button>{text !== null && text !== body && <button onClick={() => setText(null)}>Put back</button>}<small>Every earlier version is kept.</small></div>
    </details>
  );
}

/** The part of the server that thinks: how often it was asked today, the rules, and what Jarvis was told. */
export function Brain({ h, act, typed }) {
  const [b, setB] = useState(null), [use, setUse] = useState([]), [all, setAll] = useState(false);
  const get = useCallback(() => Promise.all([brain(), used()]).then(([x, y]) => { setB(x); setUse(y); }), []);
  useEffect(() => { let on = true; get().catch((e) => on && setB({ off: plain(e.message) })); return () => { on = false; }; }, [get]);
  if (!b) return <Panel title="Brain"><p className="none">Loading.</p></Panel>;
  if (b.off) return <Panel title="Brain"><p className="none">{b.off}</p></Panel>;
  const named = (id) => h.devices.find((x) => x.id === id)?.name ?? { dashboard: 'This dashboard', email: 'Sorting payments', 'ai app': 'Your AI app' }[id] ?? id;
  const live = (name) => b.instructions.find((x) => x.name === name), told = [...b.memories].sort((x, y) => (y.said_at ?? '').localeCompare(x.said_at ?? '')), shown = all ? told : told.slice(0, 5);
  const save = (name, body) => act(async () => { await typed('save_instruction', { name, body }); await get(); }, 'Saved');
  const forget = (m) => act(async () => { await brain({ forget: [m.ref] }); setB((x) => ({ ...x, memories: x.memories.filter((y) => y.ref !== m.ref) })); }, 'Forgotten. Jarvis forgets it within ten minutes.');
  return (
    <Panel title="Brain">
      <p>Ballast, Jarvis and this page all think here. It’s on when the tablet is off.</p>
      {use.length === 0 ? <Row>No questions to the AI today</Row> : use.map((u) => <Row key={u.device} sub={u.failed ? `${u.failed} got no answer` : null} end={<b>{u.calls}</b>}>{named(u.device)}, questions today</Row>)}
      {['coach', 'jarvis'].map((name) => <Rules key={name} name={name} live={live(name)} save={save} />)}
      <details><summary>What Jarvis remembers <small>{told.length}</small></summary>
        {told.length === 0 && <p className="none">Nothing here yet. Jarvis brings it along when the tablet is on.</p>}
        {shown.map((m) => <Row key={m.ref} sub={[m.category, m.said_at && pretty(m.said_at)].filter(Boolean).join(', ')} end={<button className="quiet" aria-label={`Forget: ${m.text}`} onClick={() => forget(m)}>Forget</button>}>{m.text}</Row>)}
        {told.length > shown.length && <button onClick={() => setAll(true)}>Show all {told.length}</button>}
        <small>What Jarvis read in your old chats is about other people. It stays on the tablet.</small></details>
    </Panel>
  );
}
