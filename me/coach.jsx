import React, { useEffect, useRef, useState } from 'react';
import { coach } from './hub';
import { Icon, Top } from './parts';

const IDEAS = ['How is my week going?', 'I can’t train tomorrow', 'What should I eat tonight?', 'Is my running on track?'];

export function Coach({ refresh, say, asked, clear }) {
  const [talk, setTalk] = useState(null), [text, setText] = useState(''), [busy, setBusy] = useState(false), end = useRef(null), sent = useRef(false);
  const send = async (words) => {
    const line = words.trim(); if (!line || busy) return;
    setText(''); setBusy(true); setTalk((t) => [...(t ?? []), { mine: true, text: line }]);
    try { const { answer, did } = await coach({ say: line }); setTalk((t) => [...t, { mine: false, text: answer }]); if (did?.length) refresh().catch(() => {}); }
    catch (e) { setTalk((t) => t.slice(0, -1)); setText(line); say(e.message); }
    setBusy(false);
  };
  useEffect(() => { coach({}).then((r) => setTalk(r.talk)).catch((e) => { setTalk([]); say(e.message); }); }, [say]);
  useEffect(() => { if (talk && asked && !sent.current) { sent.current = true; clear(); send(asked); } });
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [talk, busy]);
  const fresh = async () => { try { setTalk((await coach({ new: true })).talk); } catch (e) { say(e.message); } };
  return (
    <div className="chat">
      <Top title="Coach" sub="Ask, change the plan, or log anything.">{talk?.length > 0 && <button onClick={fresh} disabled={busy}>New chat</button>}</Top>
      <div className="talk" aria-live="polite">
        {talk === null && <p className="none">Opening</p>}
        {talk?.length === 0 && !busy && <p className="none">It knows your workouts, runs, food, sleep, habits and goals. Google’s Gemini writes the answers, so those details are sent to Google. Money, people and maps are not.</p>}
        {talk?.map((t, i) => <div key={i} className={t.mine ? 'bubble mine' : 'bubble'}><span className="only-heard">{t.mine ? 'You' : 'Coach'}: </span>{t.text}</div>)}
        {busy && <div className="bubble wait">Thinking</div>}
        <div ref={end} />
      </div>
      <div className="ask">
        {talk?.length === 0 && !busy && <div className="ideas">{IDEAS.map((x) => <button key={x} onClick={() => send(x)}>{x}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea aria-label="Message to the coach" rows={1} maxLength={4000} value={text} placeholder="Message" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
          <button className="solid round" aria-label="Send" disabled={busy || !text.trim()}><Icon of="send" /></button>
        </form>
      </div>
    </div>
  );
}
