import React, { useState } from 'react';
import { add, pretty, shift } from './hub';
import { Icon, useOnce } from './parts';
import { agenda, monday, weekday } from './stats';
import { Entry } from './today';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Add({ day, act, close }) {
  const [busy, once] = useOnce();
  const go = (e) => { e.preventDefault(); const f = new FormData(e.currentTarget), title = f.get('title').trim(); if (title) once(() => act(async () => { await add('items', { area: 'task', title, due: day, starts: f.get('starts') || null }); close(); })); };
  return <form className="put" onSubmit={go} onKeyDown={(e) => e.key === 'Escape' && close()}><input name="title" aria-label="Task" placeholder="Task" required maxLength={300} autoFocus autoComplete="off" /><input name="starts" type="time" aria-label="Time" /><button className="mint" disabled={busy}>{busy ? 'Adding' : 'Add'}</button><button type="button" className="quiet" onClick={close}>Cancel</button></form>;
}

/** Seven columns on a wide screen, seven rows on a phone. */
export function Week({ h, act, d }) {
  const [from, setFrom] = useState(monday(d)), [open, setOpen] = useState(null), days = Array.from({ length: 7 }, (_, i) => shift(from, i)), end = days[6];
  return (
    <>
      <div className="top"><h1>{pretty(from, from.slice(0, 4) === end.slice(0, 4) ? { day: 'numeric', month: 'short' } : undefined)} – {pretty(end, { day: 'numeric', month: 'short', year: 'numeric' })}</h1>
        <div className="step"><button className="round" aria-label="Week before" onClick={() => setFrom(shift(from, -7))}><Icon of="back" /></button><button className="round" aria-label="Week after" onClick={() => setFrom(shift(from, 7))}><Icon of="next" /></button><button disabled={from === monday(d)} onClick={() => setFrom(monday(d))}>This week</button></div></div>
      <div className="days panel">{days.map((x) => (
        <section key={x} className={x === d ? 'now' : undefined} aria-label={pretty(x, { weekday: 'long', day: 'numeric', month: 'long' })}>
          <h2><span>{DAYS[weekday(x)]}</span> {+x.slice(8)}</h2>
          {agenda(h, x, d).filter((e) => !e.late).map((e) => <Entry key={e.key} x={e} act={act} />)}
          {open === x ? <Add day={x} act={act} close={() => setOpen(null)} /> : <button className="plus" aria-label={`Add a task on ${pretty(x, { weekday: 'long' })}`} onClick={() => setOpen(x)}>+</button>}
        </section>))}</div>
    </>
  );
}
