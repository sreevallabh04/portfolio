import React, { useCallback, useEffect, useState } from 'react';
import { add, dayAt, db, edit, plain, pretty, timeAt } from './hub';
import { Form, Panel, Row } from './parts';

const WHO = { visitor: 'Visitor', admin: 'You', ai: 'The site’s AI' };
const when = (at) => `${pretty(dayAt(at))}, ${timeAt(at)}`;
const ok = ({ data, error }) => { if (error) throw new Error(plain(error.message)); return data; };

/** The latest chats that a visitor wrote in, newest first. Opening the chat on the website and leaving again doesn't count. */
const latest = async () => {
  const said = ok(await db.from('messages').select('session_id,content,sender,created_at').order('created_at', { ascending: false }).limit(500)), chats = new Map();
  for (const m of said) { const c = chats.get(m.session_id) ?? { last: m, n: 0 }; if (m.sender === 'visitor') { c.wrote ??= m; c.n += 1; } chats.set(m.session_id, c); }
  const ids = [...chats].filter(([, c]) => c.wrote).slice(0, 30).map(([id]) => id), rows = ids.length ? ok(await db.from('chat_sessions').select('*').in('id', ids)) : [];
  return ids.map((id) => ({ ...rows.find((r) => r.id === id), ...chats.get(id) })).filter((c) => c.id);
};
const saidIn = async (id) => ok(await db.from('messages').select('*').eq('session_id', id).order('created_at'));

/** Asks again and again while the page is in view. */
const useEvery = (seconds, look) => useEffect(() => {
  const go = () => { if (document.visibilityState === 'visible') look(); }; go();
  const t = setInterval(go, seconds * 1000); document.addEventListener('visibilitychange', go);
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', go); };
}, [seconds, look]);

function Chat({ c, say, back, refresh }) {
  const [talk, setTalk] = useState(null);
  const look = useCallback(async () => {
    try {
      const all = await saidIn(c.id), read = all.filter((m) => m.sender === 'visitor' && !m.told_at).map((m) => m.id); setTalk(all);
      if (read.length) await db.from('messages').update({ told_at: new Date().toISOString() }).in('id', read); // read here, so Jarvis needn't bring it up any more
    } catch (e) { setTalk((t) => (t?.map ? t : { off: e.message })); }
  }, [c.id]);
  useEvery(5, look);
  const change = async (row) => { try { await edit('chat_sessions', c.id, row); await refresh(); } catch (e) { say(`Not saved: ${e.message}`); } };
  const answer = async ({ text }) => {
    // Joining comes first, so the AI doesn't answer at the same time.
    try { await edit('chat_sessions', c.id, { admin_active: true, last_message_at: new Date().toISOString() }); await add('messages', { session_id: c.id, content: text, sender: 'admin' }); } catch (e) { say(`Not sent: ${e.message}`); return false; }
    await Promise.all([look(), refresh()]); return true;
  };
  return (
    <Panel title="Site messages" side={<button className="quiet" onClick={back}>All chats</button>}>
      <small>{c.visitor_name}, since {when(c.created_at)}</small>
      <div className="talk" aria-live="polite">
        {talk === null && <p className="none">Opening</p>}
        {talk?.off && <p className="none">{talk.off}</p>}
        {talk?.map?.((m) => <div key={m.id} className={m.sender === 'visitor' ? 'bubble' : `bubble mine${m.sender === 'ai' ? ' wait' : ''}`}><small>{WHO[m.sender] ?? m.sender}, {when(m.created_at)}</small>{m.content}</div>)}
      </div>
      {c.is_active ? <>
        <Form fields={[['text', 'Your answer', 'text', { required: true, maxLength: 2000 }]]} go={answer} label="Send" />
        <small>They see it only while the website is still open on their side. {c.admin_active ? 'The AI stays out of this chat.' : 'Once you answer, the AI stays out of this chat.'}</small>
        <div className="stack">{c.admin_active && <button onClick={() => change({ admin_active: false })}>Let the AI answer again</button>}<button onClick={() => change({ is_active: false, admin_active: false })}>Mark as closed</button></div>
      </> : <Row end={<button className="quiet" onClick={() => change({ is_active: true })}>Open again</button>}>This chat is closed</Row>}
    </Panel>
  );
}

/** What visitors wrote in the chat on the website. Only this account can read it. */
export function Visitors({ say }) {
  const [chats, setChats] = useState(null), [on, setOn] = useState(null), [all, setAll] = useState(false);
  const refresh = useCallback(() => latest().then(setChats, (e) => setChats((c) => (c?.map ? c : { off: e.message }))), []);
  useEvery(15, refresh);
  const open = chats?.find?.((c) => c.id === on), shown = all ? chats : chats?.slice?.(0, 5);
  if (open) return <Chat key={on} c={open} say={say} back={() => setOn(null)} refresh={refresh} />;
  return (
    <Panel title="Site messages">
      {!chats && <p className="none">Loading.</p>}
      {chats?.off && <p className="none">{chats.off}</p>}
      {chats?.length === 0 && <p className="none">What visitors write in the chat on your website.</p>}
      {shown?.map((c) => <Row key={c.id} sub={[c.visitor_name, when(c.wrote.created_at), c.n > 1 && `${c.n} messages`, !c.is_active ? 'Closed' : c.last.sender === 'admin' && 'You answered'].filter(Boolean).join(', ')}
        end={<button className="quiet" aria-label={`Read: ${c.wrote.content.slice(0, 80)}`} onClick={() => setOn(c.id)}>Read</button>}>{c.wrote.content.length > 120 ? `${c.wrote.content.slice(0, 120)}…` : c.wrote.content}</Row>)}
      {chats?.length > shown?.length && <button onClick={() => setAll(true)}>Show all {chats.length}</button>}
    </Panel>
  );
}
