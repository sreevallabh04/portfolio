import React, { useState } from 'react';
import { add, edit, pretty, remove } from './hub';
import { Form, Icon, Panel, Row, Top } from './parts';

const AREAS = [['body', 'Body'], ['running', 'Running'], ['career', 'Career'], ['money', 'Money'], ['life', 'Life']];
const by = (day) => day && `by ${pretty(day, { month: 'long', year: 'numeric' })}`;

function Goal({ g, h, act }) {
  const steps = h.items.filter((i) => i.goal === g.id && i.status !== 'dropped').sort((a, b) => a.created_at.localeCompare(b.created_at)), done = steps.filter((s) => s.status === 'done').length;
  const count = g.target != null, part = count ? Number(g.current ?? 0) / Number(g.target) : steps.length ? done / steps.length : 0;
  const tick = (s) => act(() => edit('items', s.id, s.status === 'done' ? { status: 'open', done_at: null } : { status: 'done', done_at: new Date().toISOString() }));
  return (
    <details className="goal" name="goal">
      <summary><span><b>{g.title}</b><small>{[count ? `${Number(g.current ?? 0)} of ${Number(g.target)} ${g.unit}`.trim() : steps.length > 0 && `${done} of ${steps.length} steps`, by(g.due)].filter(Boolean).join(' · ')}</small></span>
        <div className="track" role="img" aria-label={`${Math.round(Math.min(1, part) * 100)}% there`}><i style={{ width: `${Math.min(100, part * 100)}%` }} /></div></summary>
      <Form key={g.note} fields={[['note', 'Why this matters to you', 'text', { defaultValue: g.note, maxLength: 2000 }], ...(count ? [['current', `Now at${g.unit ? `, ${g.unit}` : ''}`, 'number', { defaultValue: Number(g.current ?? 0) }]] : []), ['due', 'By', 'date', { defaultValue: g.due ?? '' }]]} go={async (v) => { await act(() => edit('goals', g.id, { note: '', ...v }), 'Saved'); return false; }} />
      <ul className="list">{steps.map((s) => <li key={s.id} className="habit"><button className={`entry${s.status === 'done' ? ' done' : ''}`} aria-pressed={s.status === 'done'} onClick={() => tick(s)}><i className="tick">{s.status === 'done' && <Icon of="done" size={16} />}</i><span><b>{s.title}</b>{s.due && <small>{pretty(s.due)}</small>}</span></button>
        <button className="round small quiet" aria-label={`Delete ${s.title}`} onClick={() => act(() => remove('items', s.id), 'Deleted. Undo it in Setup.')}><Icon of="missed" size={18} /></button></li>)}</ul>
      <Form fields={[['title', 'Next step', 'text', { required: true, maxLength: 300 }], ['due', 'On', 'date']]} go={(v) => act(() => add('items', { area: 'task', goal: g.id, ...v }))} label="Add step" />
      <div className="step"><button onClick={() => act(() => edit('goals', g.id, { status: 'done' }), 'Goal reached')}>Reached</button><button className="quiet bad" onClick={() => act(() => edit('goals', g.id, { status: 'dropped' }), 'Dropped. Undo it in Setup.')}>Drop goal</button></div>
    </details>
  );
}

export function Goals({ h, act, d }) {
  const [more, setMore] = useState(false), open = h.goals.filter((g) => g.status === 'open'), reached = h.goals.filter((g) => g.status === 'done');
  const list = (area, title, empty, extra = []) => {
    const all = h.items.filter((i) => i.area === area && !i.goal), now = all.filter((i) => i.status === 'open'), old = all.filter((i) => i.status === 'done').slice(0, 40);
    return (
      <Panel title={title}>
        {now.length === 0 && <p className="none">{empty}</p>}
        {now.map((i) => <Row key={i.id} sub={[i.due && `${i.due < d ? 'Since' : 'Due'} ${pretty(i.due)}`, i.note].filter(Boolean).join('. ')} end={<button onClick={() => act(() => edit('items', i.id, { status: 'done', done_at: new Date().toISOString() }), 'Done')}>Done</button>}>{i.url ? <a href={i.url} target="_blank" rel="noreferrer">{i.title}</a> : i.title}</Row>)}
        {old.length > 0 && <details><summary>Finished</summary>{old.map((i) => <Row key={i.id} sub={i.done_at && pretty(i.done_at)} end={<button className="quiet" aria-label={`Delete ${i.title}`} onClick={() => act(() => remove('items', i.id), 'Deleted. Undo it in Setup.')}>Delete</button>}>{i.title}</Row>)}</details>}
        <details><summary>New entry</summary><Form fields={[['title', 'Title', 'text', { required: true, maxLength: 300 }], ['note', 'Note'], ...extra]} go={(v) => act(() => add('items', { area, ...v }), 'Saved')} /></details>
      </Panel>
    );
  };
  return (
    <>
      <Top title={`What you want from ${d.slice(5) > '11-30' ? +d.slice(0, 4) + 1 : d.slice(0, 4)}`} />
      <div className="grid two">
        <Panel title="Goals" side={<button className="white" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Close' : 'Add goal'}</button>}>
          {more && <Form fields={[['title', 'Goal', 'text', { required: true, maxLength: 300 }], ['area', 'Area', AREAS], ['target', 'Number to reach', 'number'], ['unit', 'Of what'], ['due', 'By', 'date']]} go={async (v) => { const ok = await act(() => add('goals', v), 'Saved'); if (ok) setMore(false); return ok; }} />}
          {open.map((g) => <Goal key={g.id} g={g} h={h} act={act} />)}
          {open.length === 0 && !more && <p className="none">Add your first goal, then split it into steps.</p>}
          {reached.length > 0 && <details><summary>{reached.length} reached</summary>{reached.map((g) => <Row key={g.id} end={<button className="quiet" onClick={() => act(() => edit('goals', g.id, { status: 'open' }))}>Reopen</button>}>{g.title}</Row>)}</details>}
        </Panel>
        {list('career', 'Career wins', 'Log what you shipped, taught or got praised for.')}
        {list('learning', 'Learning', 'Courses, papers and talks to get through.', [['url', 'Link', 'url']])}
        {list('task', 'Tasks', 'Nothing waiting.', [['due', 'On', 'date'], ['starts', 'At', 'time']])}
        {list('note', 'Notes', 'Nothing here.')}
      </div>
    </>
  );
}
