import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { STILL, add, addAll, dayAt, db, edit, pretty, remove, shift, swapPage } from './hub';
import { enter, freeSlug, parse, slugOf, summary, tick, ticked } from './markdown';
import { open } from './draw';
import { Chart, Icon, Panel, Row, Top } from './parts';
import { Headline, Pin, Shown } from './shown';
import { inOrder, isShown } from './shown.js';
import { kmPerWeek, monday, perWeek, reach, series, smooth, standing, stillOn, sum } from './stats';
import { Entry } from './today';
import './pages.css';

const LONGEST = 20000;
const ICONS = ['page', 'list', 'trip', 'shop', 'home', 'work', 'idea', 'book', 'money', 'goal', 'run', 'gym', 'food', 'health', 'people', 'event'];
const SAME = { home: 'today', book: 'learn', money: 'money', goal: 'goals', run: 'run', gym: 'training', food: 'food', people: 'life', event: 'week' };
const DRAWN = {
  list: 'M11 6.5h9M11 12h9M11 17.5h9M4 6.5l1.3 1.3L8 5M4 12l1.3 1.3L8 10.5M4 17.5l1.3 1.3L8 16',
  trip: 'M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  shop: 'M6 8.5h12l1 11.4a1 1 0 0 1-1 1.1H6a1 1 0 0 1-1-1.1zM9 11.5V7a3 3 0 0 1 6 0v4.5',
  work: 'M4.5 8h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V8M3.5 13.5h17',
  idea: 'M9 17.5c0-2.2-3-3.3-3-7.5a6 6 0 0 1 12 0c0 4.2-3 5.3-3 7.5zM10 21h4',
  health: 'M12 20.5S3.5 15.6 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6.2-8.5 11.1-8.5 11.1z',
};
const Mark = ({ of, size = 24 }) => (Object.hasOwn(DRAWN, of) ? <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={DRAWN[of]} /></svg> : <Icon of={Object.hasOwn(SAME, of) ? SAME[of] : 'pages'} size={size} />);

/* What is written on a page. Text always goes in as text, never as HTML. */
const TAGS = { b: 'strong', i: 'em', s: 's' };
const Words = ({ of }) => of.map((x, i) => {
  if (x.t === 'text') return x.v;
  if (x.t === 'br') return <br key={i} />;
  if (x.t === 'code') return <code key={i}>{x.v}</code>;
  if (x.t === 'a') return <a key={i} href={x.href} target="_blank" rel="noreferrer"><Words of={x.of} /></a>;
  const Tag = TAGS[x.t]; return <Tag key={i}><Words of={x.of} /></Tag>;
});
const Lines = ({ of }) => of.map((l, i) => <React.Fragment key={i}>{i > 0 && <br />}<Words of={l} /></React.Fragment>);
const keyOf = (x) => `${x.line} ${x.text}`;

function List({ b, marks, go }) {
  const Tag = b.from === null ? 'ul' : 'ol';
  return (
    <Tag className="marks" start={b.from ?? undefined}>{b.items.map((x, i) => {
      const box = x.text !== undefined, on = marks[keyOf(x)] ?? x.done;
      return (
        <li key={i} className={box ? 'box' : x.of.length === 1 && x.of[0].t === 'a' ? 'solo' : undefined}>
          {box ? <label className={`entry${on ? ' done' : ''}`}><input type="checkbox" className="only-heard" checked={on} onChange={() => go(x, !on)} /><i className="tick">{on && <Icon of="done" size={16} />}</i><span><Words of={x.of} /></span></label> : <Words of={x.of} />}
          {x.more && <small><Lines of={x.more} /></small>}
          {x.under && <List b={x.under} marks={marks} go={go} />}
        </li>);
    })}</Tag>
  );
}
const Table = ({ b }) => {
  const at = (i) => ({ textAlign: b.side[i], whiteSpace: b.side[i] === 'right' ? 'nowrap' : undefined }), rest = (r) => r.length < b.side.length && <td colSpan={b.side.length - r.length} />;
  return (
    <div className={`wider${b.side.length > 5 ? ' far' : ''}`}><table>
      {b.head && <thead><tr>{b.head.map((c, i) => <th key={i} scope="col" style={at(i)}><Words of={c} /></th>)}{rest(b.head)}</tr></thead>}
      <tbody>{b.rows.map((r, k) => <tr key={k}>{r.map((c, i) => <td key={i} style={at(i)}><Words of={c} /></td>)}{rest(r)}</tr>)}</tbody>
    </table></div>
  );
};

/* Live pieces: the dashboard's own numbers and lists, inside a page. */
const daily = (list, k, d, n) => Array.from({ length: n }, (_, i) => shift(d, i - n + 1)).map((x) => ({ x, y: Math.round(sum(list.filter((r) => r.day === x), k)) }));
const weekly = (list, k, d, n) => Array.from({ length: n }, (_, i) => shift(monday(d), (i - n + 1) * 7)).map((x) => ({ x, y: Math.round(sum(list.filter((r) => monday(r.day) === x), k)) }));
const weeks = (n) => Math.max(2, Math.ceil(n / 7)), lately = (points, d, n) => points.filter((p) => p.x > shift(d, -n)), spent = (h) => h.money.filter((m) => m.kind === 'spend');
const LIVE = {
  weight: (h, d, n) => ({ name: 'Weight, 7-day average', unit: ' kg', points: lately(smooth(series(h.measures, 'weight_kg')), d, n) }),
  waist: (h, d, n) => ({ name: 'Waist', unit: ' cm', points: lately(series(h.measures, 'waist_cm'), d, n) }),
  sleep: (h, d, n) => ({ name: 'Sleep', unit: ' h', bars: true, goal: h.targets.sleep_h, points: lately(series(h.measures, 'sleep_h'), d, n) }),
  steps: (h, d, n) => ({ name: 'Steps', bars: true, points: lately(series(h.measures, 'steps'), d, n) }),
  // The dashboard loads the food of the last 60 days.
  calories: (h, d, n) => ({ name: 'Calories a day', bars: true, days: Math.min(60, n), goal: h.targets.kcal, points: daily(h.foods, 'kcal', d, Math.min(60, n)) }),
  protein: (h, d, n) => ({ name: 'Protein a day', unit: ' g', bars: true, days: Math.min(60, n), goal: h.targets.protein, points: daily(h.foods, 'protein', d, Math.min(60, n)) }),
  running: (h, d, n) => ({ name: 'Kilometres a week', unit: ' km', bars: true, points: kmPerWeek(h.workouts, d, weeks(n)) }),
  workouts: (h, d, n) => ({ name: 'Workouts a week', bars: true, goal: 5, points: perWeek(h.workouts, d, weeks(n)) }),
  spending: (h, d, n) => (n > 31 ? { name: 'Rupees spent a week', bars: true, points: weekly(spent(h), 'amount', d, weeks(n)) } : { name: 'Rupees spent a day', bars: true, points: daily(spent(h), 'amount', d, n) }),
  study: (h, d, n) => ({ name: 'Minutes studied a week', unit: ' min', bars: true, points: weekly(h.studies, 'minutes', d, weeks(n)) }),
};
function Live({ b, h, d }) {
  const { days = b.days, points, ...c } = useMemo(() => LIVE[b.name](h, d, b.days), [b.name, b.days, h, d]);
  return <figure><figcaption>{c.name}, last {days} days</figcaption><Chart {...c} points={points.some((p) => p.y > 0) ? points : []} /></figure>;
}

const Bar = ({ part, children }) => <div><div className="split">{children}</div>{part !== null && <div className="track" role="img" aria-label={`${Math.round(Math.min(1, part) * 100)}% there`}><i style={{ width: `${Math.min(100, part * 100)}%` }} /></div>}</div>;
const doneOn = (i) => i.status === 'done' && i.done_at && dayAt(i.done_at);
const when = (i, d) => i.due && (i.due < d ? `Since ${pretty(i.due)}` : i.due === d ? 'Today' : pretty(i.due, { weekday: 'short', day: 'numeric', month: 'short' }));
function Open({ name, h, d, act }) {
  if (name === 'tasks') {
    // The next ten, and what was done today in its old place, so a wrong tap is easy to take back.
    const at = (i) => `${i.due ?? '9'} ${i.starts ?? '9'}`, sort = (l) => l.sort((a, b) => at(a).localeCompare(at(b))), all = h.items.filter((i) => i.area === 'task' && stillOn(h, i)), left = sort(all.filter((i) => i.status === 'open')), list = sort([...left.slice(0, 10), ...all.filter((i) => doneOn(i) === d)]);
    return (
      <div className="live">{list.length === 0 && <p className="none">No open tasks.</p>}
        <ul className="list">{list.map((i) => <li key={i.id}><Entry act={act} x={{ id: i.id, title: i.title, done: i.status === 'done', time: i.starts?.slice(0, 5) ?? '', sub: when(i, d) }} /></li>)}</ul>
        <a className="button link" href="#goals">{left.length > 10 ? `All ${left.length} open tasks` : 'All tasks'}</a></div>
    );
  }
  if (name === 'goals') {
    const all = h.goals.filter((g) => g.status === 'open');
    return (
      <div className="live">{all.length === 0 && <p className="none">No open goals.</p>}
        {all.slice(0, 10).map((g) => <Bar key={g.id} part={reach(h, g)}><b>{g.title}</b><small>{[g.target != null && standing(g), g.due && `by ${pretty(g.due, { month: 'short', year: 'numeric' })}`].filter(Boolean).join(', ')}</small></Bar>)}
        <a className="button link" href="#goals">Open goals</a></div>
    );
  }
  const all = h.items.filter((i) => i.area === 'learning' && i.status === 'open').sort((a, b) => Boolean(b.doing) - Boolean(a.doing));
  return (
    <div className="live">{all.length === 0 && <p className="none">Nothing on your learning list.</p>}
      {all.slice(0, 10).map((i) => <Row key={i.id} sub={i.next} end={i.doing && <span className="chip done">Now</span>}>{i.title}</Row>)}
      <a className="button link" href="#learn">Open Learn</a></div>
  );
}
function Countdown({ b, d }) {
  const n = Math.round((Date.parse(b.day) - Date.parse(d)) / 86400000), says = n !== 0 && `${Math.abs(n) === 1 ? 'day' : 'days'} ${n > 0 ? 'to go' : 'ago'}`, on = pretty(b.day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return <div className="count"><strong>{n === 0 ? 'Today' : Math.abs(n).toLocaleString('en-IN')}</strong><div><b>{b.label || says || on}</b><small>{[b.label && says, (b.label || says) && on].filter(Boolean).join(', ')}</small></div></div>;
}
function Progress({ b }) {
  const rupees = b.unit === '₹', f = (n) => `${rupees ? '₹' : ''}${n.toLocaleString('en-IN', { maximumFractionDigits: 3 })}`;
  return <Bar part={b.now / b.goal}><b>{b.label || 'Progress'}</b><small>{b.unit === '%' ? `${f(b.now)}%` : `${f(b.now)} of ${f(b.goal)}${rupees ? '' : ` ${b.unit}`}`.trim()}</small></Bar>;
}

const Block = ({ b, ...o }) => {
  if (b.t === 'text') return <p><Lines of={b.lines} /></p>;
  if (b.t === 'head') return <h3><Words of={b.of} /></h3>;
  if (b.t === 'list') return <List b={b} marks={o.marks} go={o.go} />;
  if (b.t === 'table') return <Table b={b} />;
  if (b.t === 'quote') return <blockquote><Lines of={b.lines} /></blockquote>;
  if (b.t === 'pre') return <pre>{b.text}</pre>;
  if (b.t === 'chart') return <Live b={b} h={o.h} d={o.d} />;
  if (b.t === 'open') return <Open name={b.name} h={o.h} d={o.d} act={o.act} />;
  if (b.t === 'countdown') return <Countdown b={b} d={o.d} />;
  if (b.t === 'progress') return <Progress b={b} />;
  return <hr />;
};
/** Fills the columns without holes: a card takes as many thin rows as it's high, so the next one goes where there's room first. */
const useFill = (cards) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const fit = (e) => e.style.setProperty('--high', Math.ceil(e.getBoundingClientRect().height) + 16), o = new ResizeObserver((all) => all.forEach((x) => fit(x.target)));
    for (const e of ref.current.children) { fit(e); o.observe(e); }
    return () => o.disconnect();
  }, [cards]);
  return ref;
};
/** A heading with nothing under it stands above the cards that follow. */
const Cards = ({ cards, marks, ...o }) => (
  <div className="grid md" ref={useFill(cards)}>{cards.map((c, i) => {
    if (!c.blocks.length) return <h2 key={i} className="over"><Words of={c.title} /></h2>;
    const { done, total } = ticked(c.blocks, (x) => marks[keyOf(x)] ?? x.done), count = total > 0 && <small>{done} of {total} done</small>;
    return <Panel key={i} title={c.title && <Words of={c.title} />} wide={c.blocks.some((b) => b.t === 'table' && b.side.length > 5)} side={count}>{c.blocks.map((b, k) => <Block key={k} b={b} marks={marks} {...o} />)}{!c.title && count}</Panel>;
  })}</div>
);

/* Saving */
const got = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };
const newest = async (id) => { const [p] = await got(db.from('pages').select('body').eq('id', id)); if (!p) throw new Error('this page was deleted on another screen.'); return p.body; };
/** The address for a title, picked the way the server does it. It asks for the ones in use now, since Jarvis may have just made a page. */
const address = async (title, id) => freeSlug(title, (await got(db.from('pages').select('id,slug'))).filter((x) => x.id !== id).map((x) => x.slug));
/** A tick shows at once. Ticks are saved in order, each on top of the newest text, so nothing written elsewhere gets lost. */
function useTicks(p, act) {
  const [marks, setMarks] = useState({}), want = useRef({}), busy = useRef(false);
  const go = async (x, done) => {
    want.current[keyOf(x)] = { line: x.line, text: x.text, done, was: p.body }; setMarks((m) => ({ ...m, [keyOf(x)]: done }));
    if (busy.current) return; busy.current = true;
    while (Object.keys(want.current).length) {
      const now = want.current; let gone = []; want.current = {};
      await act(async () => {
        // If something is written elsewhere between reading and writing, it's read again.
        for (let n = 0; ; n++) {
          const old = await newest(p.id); let body = old; gone = [];
          for (const t of Object.values(now)) { const b = tick(body, t.line, t.text, t.done, t.was); if (b === null) gone.push(t.text); else body = b; }
          if (body === old || await swapPage(p.id, old, body)) return;
          if (n > 8) throw new Error('this page keeps changing on another screen. Try again in a moment.');
        }
      });
      if (gone.length) await act(async () => { throw new Error(`“${gone[0]}” is no longer on this page.`); });
      setMarks((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k in want.current || !(k in now))));
    }
    busy.current = false;
  };
  return [marks, go];
}
// What is being written survives a reload of the tab, until it's saved or cancelled.
const kept = (id) => { try { return JSON.parse(sessionStorage.getItem(`page ${id}`)); } catch { return null; } };
const keep = (id, v) => { try { if (v) sessionStorage.setItem(`page ${id}`, JSON.stringify(v)); else sessionStorage.removeItem(`page ${id}`); } catch { /* the text is still in the box */ } };

const Pick = ({ on, set }) => <fieldset className="picks"><legend>Icon</legend>{ICONS.map((k) => <label key={k} title={k}><input type="radio" name="icon" aria-label={k} checked={k === on} onChange={() => set(k)} /><Mark of={k} /></label>)}</fieldset>;
const HELP = [['## Packing', 'Starts a new card'], ['- [ ] Charger', 'A line to tick'], ['- Charger', 'A bullet, or 1. for numbers'], ['**bold** *italic* ~~struck~~', 'Styles'], ['[Map](https://…)', 'A link'], ['| Day | Cost |', 'A table, one line per row'], ['> Remember', 'A quote'],
  ['{{countdown 2027-12-05 Race}}', 'Days left'], ['{{progress 12 of 21 km, Longest run}}', 'A progress bar'], ['{{weight 90}}', 'A live chart. Also waist, sleep, steps, calories, protein, running, workouts, spending and study'], ['{{tasks}}', 'A live list. Also goals and learning']];
const START = [['Line to tick', '- [ ] '], ['Bullet', '- '], ['New card', '## '], ['Table', '| What | When | Cost |\n| --- | --- | --- |\n| ']];
const type = (t, s) => { t.focus(); if (document.execCommand(s ? 'insertText' : 'delete', false, s)) return; t.setRangeText(s, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); };

const draft = (p) => ({ title: p.title, icon: p.icon, body: p.body, was: { title: p.title, icon: p.icon, body: p.body } });
function Pen({ p, act, close }) {
  const [v, setV] = useState(() => kept(p.id) ?? draft(p)), [clash, setClash] = useState(false), [busy, setBusy] = useState(false), box = useRef(null);
  const set = (x) => { const n = { ...v, ...x }; setV(n); keep(p.id, n); }, mine = v.body !== v.was.body, over = v.body.length - LONGEST, other = mine && (clash || p.body !== v.was.body);
  // Until something is written here, the box follows changes made elsewhere.
  if (!mine && p.body !== v.was.body) setV({ ...v, body: p.body, was: { ...v.was, body: p.body } });
  // Writing goes on at the end of the text, also with the buttons above it.
  useEffect(() => { const t = box.current; t.setSelectionRange(t.value.length, t.value.length); if (window.matchMedia('(pointer: fine)').matches) t.focus({ preventScroll: true }); }, []);
  const leave = () => { keep(p.id, null); close(); };
  // Only what was changed here is saved, so a new title or a tick from another screen stays.
  const save = async (anyway) => {
    const title = v.title.trim(), named = title !== v.was.title; if (busy || over > 0 || !title) return; setBusy(true);
    const ok = await act(async () => {
      const row = { ...(named && { title, ...(title.toLowerCase() !== p.title.toLowerCase() && { slug: await address(title, p.id) }) }), ...(v.icon !== v.was.icon && { icon: v.icon }) };
      if (mine && !anyway) { if (!await swapPage(p.id, v.was.body, v.body, row)) { await newest(p.id); setClash(true); throw new Error('this page changed on another screen. Choose which text to keep.'); } }
      else if (mine || Object.keys(row).length) await edit('pages', p.id, { ...row, ...(mine && { body: v.body }) });
    }, 'Saved');
    setBusy(false); if (ok) leave();
  };
  const theirs = () => act(async () => { const now = await newest(p.id); set({ body: now, was: { ...v.was, body: now } }); setClash(false); });
  const key = (e) => {
    if ((e.ctrlKey || e.metaKey) && ['Enter', 's'].includes(e.key)) { e.preventDefault(); if (!other) save(); return; }
    const t = e.currentTarget, x = e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && t.selectionStart === t.selectionEnd && enter(t.value, t.selectionStart); if (!x) return;
    e.preventDefault(); if (x.cut) t.setSelectionRange(t.selectionStart - x.cut, t.selectionStart); type(t, x.put ?? '');
  };
  const put = (s) => { const t = box.current, at = t.selectionStart; type(t, (t.value.slice(t.value.lastIndexOf('\n', at - 1) + 1, at).trim() ? '\n' : '') + s); };
  return (
    <Panel kind="pen">
      <form className="write" onSubmit={(e) => { e.preventDefault(); if (!other) save(); }}>
        <label><span>Title</span><input value={v.title} onChange={(e) => set({ title: e.target.value })} required maxLength={100} autoComplete="off" /></label>
        <Pick on={ICONS.includes(v.icon) ? v.icon : 'page'} set={(icon) => set({ icon })} />
        <div><label htmlFor="page-text"><span>Text</span></label>
          <div className="starts" role="group" aria-label="Add to the text">{START.map(([t, s]) => <button key={t} type="button" className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => put(s)}>{t}</button>)}</div>
          <textarea id="page-text" ref={box} value={v.body} onChange={(e) => set({ body: e.target.value })} onKeyDown={key} autoCapitalize="sentences" /></div>
        {over > 0 && <p role="alert">{over.toLocaleString('en-IN')} {over === 1 ? 'character' : 'characters'} too long. Move some of it to a second page.</p>}
        {over > -1000 && over <= 0 && <small>{(-over).toLocaleString('en-IN')} characters left</small>}
        <details><summary>How to write it</summary><dl className="help">{HELP.map(([a, b]) => <div key={a}><dt><code>{a}</code></dt><dd>{b}</dd></div>)}</dl></details>
        <div className="save">
          {other ? <><p role="status">This page changed on another screen while you were writing.</p><button type="button" className="solid" disabled={busy || over > 0} onClick={() => save(true)}>Keep mine</button><button type="button" onClick={theirs}>Drop mine, show the new text</button></>
            : <button className="solid" disabled={busy || over > 0}>{busy ? 'Saving' : 'Save'}</button>}
          <button type="button" className="quiet" onClick={leave}>Cancel</button></div>
      </form>
    </Panel>
  );
}

const Back = () => <a className="back" href="#pages"><Icon of="back" />Pages</a>;
const copy = async (s) => {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* an app window without that right gets the old way */ }
  const t = document.createElement('textarea'); t.value = s; t.className = 'only-heard'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
};
/** Puts a drawing on a page of its own. '' when it worked, otherwise why it didn't. */
export async function keepDrawing(scene) { const title = scene.title || 'Drawing'; try { await add('pages', { title, icon: 'idea', slug: await address(title), body: '', drawing: scene }); return ''; } catch (e) { return `Not kept: ${e.message}`; } }
function One({ p, h, act, d, say, drop }) {
  const [pen, setPen] = useState(() => Boolean(kept(p.id))), [wrote, setWrote] = useState(false), [marks, go] = useTicks(p, act), cards = useMemo(() => parse(p.body, p.title), [p.body, p.title]);
  // A page with a drawing opens as the drawing, over the whole screen. Closing it leaves the page with its buttons.
  const draw = () => open({ scene: p.drawing, page: true }); useEffect(() => { if (p.drawing) draw(); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (isShown(p) && !pen) return (
    <Shown p={p} h={h} d={d} act={act} notes={cards.length > 0 && <Cards cards={cards} marks={marks} go={go} h={h} d={d} act={act} />}>
      <Pin p={p} act={act} /><button className="quiet" autoFocus={wrote} onClick={() => setPen(true)}>Edit</button><button className="quiet bad" onClick={drop}>Delete</button>
    </Shown>
  );
  return (
    <>
      <Back />
      <div className="top paper"><div className="who"><i><Mark of={p.icon} size={26} /></i><div><h1>{p.title}</h1></div></div>
        {!pen && <div className="inline"><button className="white" autoFocus={wrote} onClick={() => setPen(true)}>Edit</button><button onClick={async () => say(await copy(p.body) ? 'Copied' : 'Couldn’t copy. Open Edit and copy it there.')}>Copy text</button><Pin p={p} act={act} /><button className="quiet bad" onClick={drop}>Delete</button></div>}</div>
      {pen ? <Pen p={p} act={act} close={() => { setWrote(true); setPen(false); }} /> : cards.length ? <Cards cards={cards} marks={marks} go={go} h={h} d={d} act={act} />
        : p.drawing ? <Panel title="A drawing you kept" kind="lone"><button className="solid" onClick={draw}>Open the drawing</button></Panel>
        : <Panel kind="lone"><p>Nothing on this page yet.</p><button onClick={() => setPen(true)}>Write something</button></Panel>}
    </>
  );
}

const Sheet = ({ p, h, d }) => {
  const s = useMemo(() => summary(p.body, p.title), [p.body, p.title]);
  return (
    <a className="panel card" href={`#pages/${p.slug}`}>
      <div className="who"><i><Mark of={p.icon} size={22} /></i><div><strong>{p.title}</strong><small>{isShown(p) ? <Headline p={p} h={h} d={d} /> : s.first || (p.drawing ? 'A drawing' : s.live ? 'Live from your dashboard' : 'Empty')}</small></div></div>
      {s.total > 0 && <div><div className="track" aria-hidden="true"><i style={{ width: `${(s.done / s.total) * 100}%` }} /></div><small>{s.done} of {s.total} done</small></div>}
    </a>
  );
};
const KINDS = {
  list: ['Checklist', 'list', () => '- [ ] First thing\n- [ ] Second thing\n'],
  trip: ['Trip', 'trip', (d) => `{{countdown ${shift(d, 30)} Leaving}}\n\n## Packing\n- [ ] ID card\n- [ ] Charger and power bank\n- [ ] Medicines\n- [ ] Toothbrush\n\n## Bookings\n| What | When | Cost |\n| --- | --- | --- |\n| Travel | | |\n| Stay | | |\n\n## Plan\n1. First day\n`],
  tracker: ['Tracker', 'goal', () => '{{progress 0 of 10, Done so far}}\n\n## Next steps\n- [ ] First step\n\n## Log\n| Day | What | Result |\n| --- | --- | --- |\n| | | |\n'],
  empty: ['Empty page', 'page', () => ''],
};
const ASKS = ['Show my bench progress against my sleep this month', 'Make me a page for my Goa trip with a packing list', 'Add sunscreen to my Goa trip page', 'Make a page that tracks my half marathon'];

function New({ act, d }) {
  const [title, setTitle] = useState(''), [kind, setKind] = useState('list'), [icon, setIcon] = useState(null), [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); const t = title.trim(); if (!t || busy) return; setBusy(true);
    const p = { title: t, icon: icon ?? KINDS[kind][1], body: KINDS[kind][2](d) };
    // An empty page opens with the pen in hand.
    if (await act(async () => { p.slug = await address(t); const [id] = await addAll('pages', [p]); if (!p.body) keep(id, draft(p)); }, 'Page made')) window.location.hash = `pages/${p.slug}`;
    else setBusy(false);
  };
  return (
    <Panel title="New page" kind="pen"><form className="write" onSubmit={go}>
      <div className="put"><label><span>Title</span><input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={100} autoComplete="off" autoFocus /></label>
        <label><span>Start with</span><select value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(KINDS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></label></div>
      <Pick on={icon ?? KINDS[kind][1]} set={setIcon} />
      <button className="solid" disabled={busy}>{busy ? 'Saving' : 'Make page'}</button>
    </form></Panel>
  );
}
function All({ h, act, d }) {
  const [more, setMore] = useState(false);
  return (
    <>
      <Top title="Pages" sub="Charts, trips, lists, trackers: anything you want to keep in one place."><button className="white" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Close' : 'New page'}</button></Top>
      {more && <New act={act} d={d} />}
      {h.pages.length > 0 && <div className="grid sheets">{inOrder(h.pages).map((p) => <Sheet key={p.id} p={p} h={h} d={d} />)}</div>}
      <Panel title={h.pages.length ? 'Text Jarvis for more' : 'Text Jarvis to make your first page'} kind="lone">{h.pages.length === 0 && <p>Send something like this on WhatsApp and the page shows up here. New page makes one by hand.</p>}<ul className="asks">{ASKS.map((x) => <li key={x} className="bubble mine">{x}</li>)}</ul></Panel>
    </>
  );
}
const Missing = () => <><Back /><Top title="There’s no page here" /><Panel kind="lone"><p>It may have a new name, or it was deleted. Setup can bring a deleted page back, under Latest changes.</p><a className="button" href="#pages">See all pages</a></Panel></>;

/** The page an address means. Jarvis may use the title it was told, so that counts too. */
const find = (pages, arg) => {
  const s = (() => { try { return decodeURIComponent(arg); } catch { return arg; } })().trim().toLowerCase(), k = /[a-z0-9]/.test(s) && slugOf(s);
  return pages.find((p) => p.slug === s) ?? pages.find((p) => p.title.toLowerCase() === s) ?? pages.find((p) => p.slug === k) ?? pages.find((p) => slugOf(p.title) === k);
};
/**
 * Jarvis opens a page right after making it, so it may not be in what was loaded. Then it's looked for again: at once, and every second for a while.
 * The still picture is of charts only, so there it waits for those.
 */
function Seek({ arg, refresh }) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let t; const until = Date.now() + (STILL ? 12000 : 10000), look = async () => {
      try { const p = find(await got(db.from('pages').select('*')), arg); if (p && (!STILL || isShown(p))) await refresh(); } catch { /* offline: the next try is in a second */ }
      if (t !== null) { if (Date.now() < until) t = setTimeout(look, 1000); else setOver(true); }
    };
    look(); return () => { clearTimeout(t); t = null; };
  }, [arg, refresh]);
  if (over && !STILL) return <Missing />;
  return STILL ? null : <div className="shown lost"><div className="bits seek"><Back /><div className="dawn" aria-hidden="true" /><p role="status">Getting this page ready</p></div></div>;
}
export function Pages({ h, act, d, arg, say, refresh }) {
  const [gone, setGone] = useState(false), [on, setOn] = useState(null), p = arg && (h.pages.find((x) => x.id === on) ?? find(h.pages, arg));
  if (p && p.id !== on) setOn(p.id);
  // A new title brings a new address. An open page stays open and takes its new address along.
  const slug = p?.slug; useEffect(() => { const { hash } = window.location; if (slug && hash.startsWith('#pages/') && hash !== `#pages/${slug}`) window.history.replaceState(null, '', `#pages/${slug}`); }, [slug]);
  if (STILL && !isShown(p)) return <Seek arg={arg ?? ''} refresh={refresh} />;
  if (!arg || (!p && gone)) return <All h={h} act={act} d={d} />;
  if (!p) return on ? <Missing /> : <Seek key={arg} arg={arg} refresh={refresh} />;
  const drop = async () => { setGone(true); if (await act(() => remove('pages', p.id), 'Deleted. Undo it in Setup.')) window.location.hash = 'pages'; else setGone(false); };
  return <One key={p.id} p={p} h={h} act={act} d={d} say={say} drop={drop} />;
}
