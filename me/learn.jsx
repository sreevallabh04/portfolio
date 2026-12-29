import React, { useState } from 'react';
import { add, dayAt, edit, pretty, remove, shift } from './hub';
import { useOpen } from './money';
import { Chart, Form, Icon, Panel, Row, Top, useOnce } from './parts';
import { monday, sum } from './stats';
import './money.css';

const HOURS = 5; // a week: the plan's one career hour each weekday
const same = (s) => String(s ?? '').trim().toLowerCase();
const span = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
const isWeb = (url) => /^https?:\/\//i.test(url ?? '');
/** What was typed as a full address, or null when it isn't one. */
const web = (s) => { try { const u = new URL(isWeb(s) ? s : `https://${s}`); return u.hostname.includes('.') ? u.href : null; } catch { return null; } };
const when = (day, d) => (day === d ? 'Today' : day === shift(d, -1) ? 'Yesterday' : pretty(day, { weekday: 'short', day: 'numeric', month: 'short', ...(day.slice(0, 4) !== d.slice(0, 4) && { year: 'numeric' }) }));

/** Checks a link before it's saved, because the database only takes real ones. */
const checked = (v, say) => { if (!v.url) return v; const url = web(v.url); if (!url) { say('That link doesn’t look right. Try one like example.com/course.'); return null; } return { ...v, url }; };
const LINK = (now) => ['url', 'Link', 'text', { inputMode: 'url', maxLength: 900, defaultValue: now, placeholder: 'example.com' }];

/** The link, note and next step of one topic, and a way to delete it. */
function Details({ i, act, say, step, close }) {
  return (
    <div className="stack">
      {isWeb(i.url) && step && <a className="button" href={i.url} target="_blank" rel="noreferrer">Open link</a>}
      <Form keep fields={[...(step ? [['next', 'Next step', 'text', { defaultValue: i.next ?? '', maxLength: 300 }]] : []), LINK(i.url), ['note', 'Note', 'text', { defaultValue: i.note, maxLength: 2000 }]]}
        go={async (v) => { const row = checked(v, say), ok = row && await act(async () => { if (Object.keys(row).length) await edit('items', i.id, { ...row, ...(row.note === null && { note: '' }), ...(row.url === null && { url: '' }) }); }, 'Saved'); if (ok) close(); return ok; }} />
      <div className="step"><button className="quiet bad" onClick={() => act(() => remove('items', i.id), 'Deleted. Undo it in Setup.')}>Delete topic</button><button className="quiet" onClick={close}>Close</button></div>
    </div>
  );
}

/** One topic being learned right now. */
function Topic({ i, mine, act, d, say }) {
  const step = useOpen(), other = useOpen(), more = useOpen(), [busy, once] = useOnce(), week = sum(mine.filter((s) => s.day >= monday(d)), 'minutes'), total = sum(mine, 'minutes');
  const log = (v) => act(() => add('studies', { day: d, topic: i.title, ...v }), `${span(v.minutes)} logged for ${i.title}`), move = (row, said) => act(() => edit('items', i.id, row), said);
  const next = async (e) => { e.preventDefault(); if (await move({ next: String(new FormData(e.currentTarget).get('next')).trim() || null }, 'Next step saved')) step.close(); };
  return (
    <li className="topic">
      <header><div><h3>{i.title}</h3><small>{total ? `${week ? span(week) : 'No time'} this week, ${span(total)} in total` : 'No time logged yet'}</small></div>
        {isWeb(i.url) && <a className="button" href={i.url} target="_blank" rel="noreferrer" aria-label={`Open the link for ${i.title}`}>Open</a>}</header>
      {i.note && <p>{i.note}</p>}
      <div><button className="entry" {...step.button}><span><small>Next step</small><b>{i.next || 'Choose one small step'}</b></span><Icon of="next" size={16} /></button>
        {step.open && <form onSubmit={next} onKeyDown={step.keys}><input className="long" aria-label={`Next step for ${i.title}`} name="next" defaultValue={i.next ?? ''} maxLength={300} autoFocus autoComplete="off" />
          <div className="step"><button className="solid">Save</button>{i.next && <button type="button" onClick={async () => { if (await move({ next: null }, 'Next step cleared')) step.close(); }}>Clear</button>}<button type="button" className="quiet" onClick={step.close}>Cancel</button></div></form>}</div>
      <div><small>Log time</small><div className="pills" role="group" aria-label={`Log time for ${i.title}`}>{[25, 45].map((m) => <button key={m} aria-busy={busy} onClick={() => once(() => log({ minutes: m }))}>{m} min</button>)}<button {...other.button}>Other</button></div></div>
      {other.open && <div onKeyDown={other.keys}><Form fields={[['minutes', 'Minutes', 'number', { required: true, min: 1, max: 1440, step: 1, autoFocus: true }], ['day', 'Day', 'date', { required: true, defaultValue: d, min: shift(d, -400), max: d }], ['note', 'What you did', 'text', { maxLength: 2000 }]]} go={async (v) => { const ok = await log(v); if (ok) other.close(); return ok; }} label="Log time" /></div>}
      <div className="step"><button onClick={() => move({ status: 'done', done_at: new Date().toISOString(), doing: false }, `${i.title} learned`)}>Learned</button><button className="quiet" onClick={() => move({ doing: false }, 'Paused. It’s under Up next.')}>Pause</button><button className="quiet" {...more.button}>Details</button></div>
      {more.open && <div onKeyDown={more.keys}><Details i={i} act={act} say={say} close={more.close} /></div>}
    </li>
  );
}

/** One topic for later. Tapping it opens its details. */
function Later({ i, time, act, say }) {
  const at = useOpen();
  return (
    <li><button className="entry" {...at.button}><span><b>{i.title}</b><small>{[time > 0 && `${span(time)} so far`, i.next ? `Next: ${i.next}` : i.note].filter(Boolean).join('. ')}</small></span><Icon of="next" size={16} /></button>
      <button aria-label={`Start ${i.title}`} onClick={() => act(() => edit('items', i.id, { doing: true }), `Learning ${i.title} now`)}>Start</button>
      {at.open && <div className="stack" onKeyDown={at.keys}><Details i={i} act={act} say={say} step close={at.close} /></div>}</li>
  );
}

const FEW = 6;
export function Learn({ h, act, d, say }) {
  const all = h.items.filter((i) => i.area === 'learning' && i.status !== 'dropped').sort((a, b) => a.created_at.localeCompare(b.created_at) || a.title.localeCompare(b.title)), open = all.filter((i) => i.status === 'open');
  const now = open.filter((i) => i.doing), later = open.filter((i) => !i.doing), done = all.filter((i) => i.status === 'done').sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));
  const fresh = useOpen(), [many, setMany] = useState(FEW), [old, setOld] = useState(FEW), adding = fresh.open || !all.length, of = (i) => h.studies.filter((s) => same(s.topic) === same(i.title));
  const start = monday(d), week = sum(h.studies.filter((s) => s.day >= start && s.day <= d), 'minutes'), left = HOURS * 60 - week, sessions = [...h.studies].sort((a, b) => b.day.localeCompare(a.day) || (b.created_at ?? '').localeCompare(a.created_at ?? '') || a.id.localeCompare(b.id));
  const points = Array.from({ length: 8 }, (_, k) => shift(start, (k - 7) * 7)).map((x) => ({ x, y: Math.round(sum(h.studies.filter((s) => s.day >= x && s.day <= shift(x, 6)), 'minutes') / 6) / 10 }));
  const save = async (v) => {
    const twin = open.find((i) => same(i.title) === same(v.title)), row = checked(v, say); if (!row) return false;
    if (twin) { say(`${twin.title} is already here, under ${twin.doing ? 'Learning now' : 'Up next'}.`); return false; }
    const ok = await act(() => add('items', { area: 'learning', ...row, doing: row.doing === 'now' }), row.doing === 'now' ? `Learning ${row.title} now` : 'Added to Up next'); if (ok && fresh.open) fresh.close(); return ok;
  };
  return (
    <>
      <Top title="Learn">{all.length > 0 && <button className="white" {...fresh.button}>{fresh.open ? 'Close' : 'Add topic'}</button>}</Top>
      <div className="grid">
        {adding && <section className="panel wide" aria-label="New topic" onKeyDown={fresh.keys}>{!all.length && <header><h2>What do you want to learn first?</h2></header>}
          <Form fields={[['title', 'Topic', 'text', { required: true, maxLength: 300, autoFocus: fresh.open }], ['next', 'First step', 'text', { maxLength: 300 }], LINK(), ['note', 'Note', 'text', { maxLength: 2000 }], ['doing', 'When', [['now', 'Now'], ['later', 'Later']]]]} go={save} label="Add topic" /></section>}
        <Panel title="Learning now">
          {now.length === 0 ? <p className="none">{later.length ? 'Nothing right now. Start something from Up next.' : 'Nothing right now. Add a topic, or text Jarvis “I’m learning prompt caching”.'}</p> : <ul className="topics">{now.map((i) => <Topic key={i.id} i={i} mine={of(i)} act={act} d={d} say={say} />)}</ul>}
        </Panel>
        <div className="stacked">
          <Panel title="This week">
            <div className="meter"><div><strong>{span(week)}</strong> of {HOURS} hours</div><div className="track" role="img" aria-label={`${Math.round((week / HOURS / 60) * 100)}% of ${HOURS} hours`}><i style={{ width: `${Math.min(100, (week / HOURS / 60) * 100)}%` }} /></div><small>{left > 0 ? `${span(left)} to go` : left ? `Goal reached, and ${span(-left)} more` : 'Goal reached'}</small></div>
            {sessions.length > 0 ? <Chart name="Hours of learning a week" points={points} unit=" h" bars goal={HOURS} /> : <p className="none">Log time on a topic, or text Jarvis “studied prompt caching for 40 minutes”.</p>}
          </Panel>
          {sessions.length > 0 && <Panel title="Sessions">
            {sessions.slice(0, many).map((s) => <Row key={s.id} sub={[`${when(s.day, d)}, ${span(s.minutes)}`, s.note].filter(Boolean).join('. ')} end={<button className="quiet" aria-label={`Delete ${span(s.minutes)} of ${s.topic}, ${when(s.day, d)}`} onClick={() => act(() => remove('studies', s.id), 'Deleted. Undo it in Setup.')}>Delete</button>}>{s.topic}</Row>)}
            {sessions.length > many && <button onClick={() => setMany(many + 20)}>Show {Math.min(20, sessions.length - many)} more</button>}
          </Panel>}
        </div>
        <div className="stacked">
          <Panel title="Up next">
            {later.length === 0 ? <p className="none">Topics you want to get to later.</p> : <ul className="wait-list">{later.map((i) => <Later key={i.id} i={i} time={sum(of(i), 'minutes')} act={act} say={say} />)}</ul>}
          </Panel>
          {done.length > 0 && <Panel title="Learned">
            {done.slice(0, old).map((i) => { const time = sum(of(i), 'minutes'); return <Row key={i.id} sub={[i.done_at && pretty(dayAt(i.done_at), { day: 'numeric', month: 'long', year: 'numeric' }), time > 0 && span(time)].filter(Boolean).join(', ')} end={<button className="quiet" aria-label={`Learn ${i.title} again`} onClick={() => act(() => edit('items', i.id, { status: 'open', done_at: null, doing: true }), `Learning ${i.title} now`)}>Learn again</button>}>{isWeb(i.url) ? <a href={i.url} target="_blank" rel="noreferrer">{i.title}</a> : i.title}</Row>; })}
            {done.length > old && <button onClick={() => setOld(old + 20)}>Show {Math.min(20, done.length - old)} more</button>}
          </Panel>}
        </div>
      </div>
    </>
  );
}
