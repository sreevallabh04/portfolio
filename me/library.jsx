import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { addAll, dayAt, db, edit, history, plain, pretty, remove, rpc, shift, takeBack, timeAt, unadd } from './hub';
import { AS, FITS, UNREAD, USES, asName, asks, categoriesOf, constellation, find, isReading, itemOf, kindOf, noneLine, onInstagram, placed, placesOf, priceOf, reelOf, shownLine, stateOf, taught, titleOf, web } from './library.js';
import { useOpen } from './money';
import { Icon, Panel, Top, useOnce } from './parts';
import { rupees } from './spend.js';
import './library.css';

const STEP = 24, NEXT = 12, NEW = { target: '_blank', rel: 'noopener noreferrer' };
const when = (day, d) => (day === d ? 'Today' : day === shift(d, -1) ? 'Yesterday' : pretty(day, { ...(day > shift(d, -7) && { weekday: 'short' }), day: 'numeric', month: 'short', ...(day < shift(d, -300) && { year: 'numeric' }) }));
const long = (at) => pretty(dayAt(at), { day: 'numeric', month: 'long', year: 'numeric' });
const same = (s) => String(s ?? '').trim().toLowerCase();

/* What was written, said and shown in the reels is long, so it isn't part of the list. It's fetched for the one that is opened, and once for all when words are looked for, as Jarvis looks there too. */
const SAID = new Map(), stamp = (r) => `${r.state} ${r.title} ${r.summary}`, saidOf = (r) => { const x = SAID.get(r.id); return x?.stamp === stamp(r) ? x.of : undefined; }; // read again, a reel says something else
/** As much of it as Jarvis looks through. */
const heardOf = (r) => { const x = saidOf(r); return x ? { caption: x.caption.slice(0, 1500), heard: x.heard.slice(0, 1500), seen: x.seen.slice(0, 800) } : {}; };
const got = async (q) => { const { data, error } = await q; if (error) throw new Error(plain(error.message)); return data; };
async function fetchSaid(reels) {
  const ids = reels.map((r) => r.id), rows = [], ask = () => db.from('reels').select('id,caption,heard,seen');
  if (ids.length <= 40) rows.push(...await got(ask().in('id', ids)));
  else for (let from = 0; ; from += 500) { const some = await got(ask().order('id').range(from, from + 499)); rows.push(...some); if (some.length < 500) break; }
  const by = new Map(rows.map((x) => [x.id, x])); for (const r of reels) { const x = by.get(r.id); SAID.set(r.id, { stamp: stamp(r), of: { caption: x?.caption ?? '', heard: x?.heard ?? '', seen: x?.seen ?? '' } }); }
}
/** Sees to it that the long texts of these reels are here: 'busy', 'failed' or 'here'. `again` tries once more. */
function useSaid(reels) {
  const [now, setNow] = useState({}), [tries, setTries] = useState(0), need = reels.filter((r) => !saidOf(r)), key = need.map((r) => r.id + stamp(r)).join(), latest = useRef(need);
  useEffect(() => { latest.current = need; });
  useEffect(() => {
    if (!key) return undefined; let on = true;
    fetchSaid(latest.current).then(() => on && setNow({ key, state: 'here' }), () => on && setNow({ key, state: 'failed' }));
    return () => { on = false; };
  }, [key, tries]);
  return [!key ? 'here' : now.key === key && now.state === 'failed' ? 'failed' : 'busy', () => { setNow({}); setTries((n) => n + 1); }];
}
const listen = (f) => { window.addEventListener('online', f); window.addEventListener('offline', f); return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); }; };
const useOnline = () => useSyncExternalStore(listen, () => navigator.onLine, () => true);

/** The category as a constellation. One that isn't read yet has its stars, but nothing connects them. */
const Stars = memo(function Stars({ of, read = true, waits = false }) {
  const { stars, lines } = constellation(of);
  return (
    <span className={`lib-sky${waits ? ' waits' : ''}`} aria-hidden="true"><svg viewBox="0 0 48 48">
      {(read || waits) && lines.map((l, i) => <polyline key={i} pathLength="1" points={l.map((k) => stars[k].join()).join(' ')} />)}
      {stars.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.35 : 1.9} style={{ '--n': i }} />)}
    </svg></span>
  );
});
const Care = () => <svg className="icon" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 20h18.4zM12 10v4.5M12 17.4v.1" /></svg>;
const Out = () => <svg className="icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h9v9M18 6 6 18" /></svg>;
const Fit = ({ of }) => (Object.hasOwn(FITS, of) ? <span className={`lib-mark ${of}`}>{of === 'yes' && <Icon of="done" size={14} />}{FITS[of]}</span> : null);
const Doubts = ({ n }) => (n ? <span className="lib-mark care"><Care />{n} {n === 1 ? 'doubt' : 'doubts'}</span> : null);

const Card = memo(function Card({ r, d, cheap, leave }) {
  const state = stateOf(r), price = priceOf(r) || (cheap === null ? 'No price given' : '');
  return (
    <li className="panel lib-card">
      <div className="lib-head"><Stars of={r.category} read={!state} waits={isReading(r)} /><div>
        <small><span>{kindOf(r)}</span><time dateTime={r.at}>{when(dayAt(r.at), d)}</time></small>
        <h2 dir="auto"><a id={`reel-${r.id}`} href={`#library/${r.id}`} onClick={() => leave(r.id)}>{titleOf(r)}</a></h2></div></div>
      <p dir="auto">{state || r.summary}</p>
      <div className="lib-foot">{r.creator && <small dir="auto">@{r.creator}</small>}
        {(FITS[r.fits] || r.doubts.length > 0 || price) && <div className="lib-marks"><Fit of={r.fits} /><Doubts n={r.doubts.length} />{price && <span className="lib-price">{price}</span>}</div>}</div>
    </li>
  );
});

/** Shows more cards before the last one is reached, so that hundreds of them don't have to be drawn at once. */
function More({ left, more }) {
  const ref = useRef(null);
  useEffect(() => { const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && more(), { rootMargin: '1200px 0px' }); o.observe(ref.current); return () => o.disconnect(); }, [left, more]);
  return <button ref={ref} className="lib-more" onClick={more}>Show {Math.min(NEXT, left)} more of {left}</button>;
}

const Empty = () => (
  <div className="panel lib-empty"><Stars of="Saved" /><div><h2>Nothing saved yet</h2>
    <p>Share a reel to Jarvis on WhatsApp, and what it teaches shows up here.</p><p>Or send it to your second Instagram account, with the share button under the reel.</p></div></div>
);

const Chip = ({ name, count, on, go }) => <button type="button" className="chip" aria-pressed={on} onClick={go}><span dir="auto">{name}</span> {count}</button>;

/** The cards for what is asked. `s` is what was typed and chosen; it stays while a reel is open. */
function Shelf({ reels, h, d, s, set, placeRef, asleep }) {
  const words = useMemo(() => asks(reels, s.asked, d).find.length > 0, [reels, s.asked, d]), [said, again] = useSaid(words ? reels : []);
  const found = useMemo(() => find(words ? reels.map((r) => ({ ...r, ...heardOf(r) })) : reels, s.asked, s.chip, d), [reels, s.asked, s.chip, d, words, said]); // eslint-disable-line react-hooks/exhaustive-deps
  const chips = useMemo(() => categoriesOf(reels), [reels]), unread = reels.filter((r) => r.state !== 'ready').length, [open, setOpen] = useState(false), n = found.hits.length, box = useRef(null);
  const chip = (of, name, count) => <Chip key={of ?? ''} name={name} count={count} on={found.category === of} go={() => set({ chip: found.category === of ? null : of, many: STEP })} />, more = useCallback(() => set((x) => ({ many: x.many + NEXT })), [set]), leave = useCallback((id) => { placeRef.current = { y: window.scrollY, id }; }, [placeRef]);
  // Back from a reel, the page stands where it was left, with the focus on that card.
  useLayoutEffect(() => { const p = placeRef.current; if (!p) return; placeRef.current = null; window.scrollTo(0, p.y); document.getElementById(`reel-${p.id}`)?.focus({ preventScroll: true }); }, [placeRef]);
  const clear = () => { set({ typed: '', asked: '', chip: undefined, many: STEP }); box.current.focus(); };
  return (
    <>
      <Top title="Library" sub="What the reels you saved taught you." />
      <div className="say lib-ask"><form role="search" onSubmit={(e) => { e.preventDefault(); set({ asked: s.typed, many: STEP }); if (!window.matchMedia('(pointer: fine)').matches) box.current.blur(); }}>
        <svg className="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2 20.5 20.5" /></svg>
        <input ref={box} type="search" aria-label="Search your reels" placeholder="room decor under 2,000" value={s.typed} onChange={(e) => set({ typed: e.target.value })} autoComplete="off" maxLength={300} enterKeyHint="search" />
        {s.typed && <button type="button" className="quiet" aria-label="Clear the search" onClick={clear}><Icon of="missed" size={18} /></button>}</form></div>
      {chips.length + Boolean(unread) > 0 && <div className={`lib-chips${open ? ' all' : ''}`} role="group" aria-label="Categories">
        {chip(null, 'All', reels.length)}{chips.map(([c, k]) => chip(c, c, k))}{unread > 0 && chip(UNREAD, 'Not read', unread)}
        {chips.length > 4 && <button type="button" className={`chip lib-rest${chips.length > 15 ? '' : ' narrow'}`} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fewer' : 'More'}</button>}</div>}
      <p className="lib-line" role="status">{asleep && `You’re offline. This is from ${timeAt(h.at)}. `}{n > 0 ? shownLine(found, s.asked, d) : said === 'busy' ? 'Looking through what was said in them' : ''}</p>
      {n === 0 && said !== 'busy' && <div className="panel lib-none"><p role="status">{noneLine(found, s.asked, d)}</p>{said === 'failed' && <p>There’s no connection, so only titles, summaries and your notes were searched.</p>}
        <div className="step">{said === 'failed' && <button onClick={again}>Try again</button>}{found.category && s.asked.trim() && <button onClick={() => set({ chip: null })}>Look in all categories</button>}<button onClick={clear}>Show all reels</button></div></div>}
      <ul className="lib-list" aria-label="Saved reels">{found.hits.slice(0, s.many).map(({ reel, cheap }) => <Card key={reel.id} r={reel} d={d} cheap={found.w.under === null ? undefined : cheap} leave={leave} />)}</ul>
      {n > s.many && <More left={n - s.many} more={more} />}
    </>
  );
}

/* One reel */

/** A text that is corrected where it stands. */
function Pen({ label, value, max, line, need, save, close }) {
  const [busy, once] = useOnce();
  const go = (e) => { e.preventDefault(); const raw = new FormData(e.currentTarget).get('text').trim(), v = line ? raw.replace(/\s+/g, ' ') : raw; if (v === value) { close(); return; } once(async () => { if (await save(v)) close(); }); };
  const keys = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'Enter' && !e.nativeEvent.isComposing && (line || e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.requestSubmit(); } };
  return (
    <form className="lib-pen" onSubmit={go} onKeyDown={(e) => (e.target.tagName === 'TEXTAREA' || e.key === 'Escape') && keys(e)}>
      <textarea name="text" aria-label={label} defaultValue={value} maxLength={max} rows={line ? 2 : 4} required={need} autoFocus dir="auto" onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)} />
      <div className="step"><button className="solid" disabled={busy}>{busy ? 'Saving' : 'Save'}</button><button type="button" className="quiet" onClick={close}>Cancel</button></div>
    </form>
  );
}
/** A panel whose text can be corrected. Without a text it asks for one. */
function Part({ title, field, label, r, max, line, change, ask, children }) {
  const at = useOpen(), value = r[field];
  return (
    <Panel title={title} side={!at.open && <button className="quiet" aria-label={`${value ? 'Edit' : 'Add'} ${label}`} {...at.button}>{value ? 'Edit' : 'Add'}</button>}>
      {at.open ? <Pen label={label} value={value} max={max} line={line} save={(v) => change({ [field]: v }, 'Saved.')} close={at.close} /> : value ? <p className={`lib-text${field === 'summary' ? ' lib-lead' : ''}`} dir="auto">{value}</p> : <p className="none">{ask}</p>}
      {children}
    </Panel>
  );
}

const markUsed = async (id, how) => { const [row] = await got(db.from('reels').select('used').eq('id', id)); if (row) await edit('reels', id, { used: how(Array.isArray(row.used) ? row.used : []) }); };
/** Makes a task or a topic to learn out of it. */
function Use({ r, h, d, act, say, tell }) {
  const [as, setAs] = useState(null), [busy, once] = useOnce();
  const go = (e) => {
    e.preventDefault(); const f = new FormData(e.currentTarget), title = f.get('title').trim(), twin = as === 'learning' && h.items.find((i) => i.area === 'learning' && i.status === 'open' && same(i.title) === same(title)); if (!title) return;
    if (twin) { say(`${twin.title} is in Learn already.`); return; }
    once(async () => {
      let ids = [], marked = true; const entry = { as, at: new Date().toISOString(), title };
      const ok = await act(async () => { ids = await addAll('items', [itemOf(r, as, { title, due: f.get('due') || null, next: r.next || null })]); await markUsed(r.id, (l) => [...l, entry]).catch(() => { marked = false; }); });
      if (ok) { setAs(null); tell({ text: `${as === 'task' ? 'Added to your tasks.' : 'Added to Learn, under Up next.'}${marked ? '' : ' This page couldn’t note that down.'}`, back: async () => { await unadd('items', ids); await markUsed(r.id, (l) => l.filter((x) => x?.at !== entry.at)); } }); }
    });
  };
  return (
    <div className="lib-use" onKeyDown={(e) => e.key === 'Escape' && as && setAs(null)}>
      <h3>Use this as</h3>
      <div className="step">{USES.map((k) => <button key={k} type="button" aria-expanded={as === k} onClick={() => setAs(as === k ? null : k)}>{AS[k]}</button>)}</div>
      {as && <form key={as} onSubmit={go}><label><span>{as === 'task' ? 'Task' : 'Topic'}</span><input name="title" defaultValue={as === 'task' ? r.next || titleOf(r) : titleOf(r)} required maxLength={300} autoComplete="off" autoFocus /></label>
        {as === 'task' && <label><span>On</span><input name="due" type="date" defaultValue={d} min={d} /></label>}
        <button className="solid" disabled={busy}>{busy ? 'Adding' : as === 'task' ? 'Add task' : 'Add to Learn'}</button></form>}
      {r.used.length > 0 && <ul className="lib-used">{r.used.map((u, i) => <li key={i}><Icon of="done" size={16} /><span dir="auto"><b>{u.title || asName(u.as)}</b><small>{[u.title && asName(u.as), u.at && long(u.at)].filter(Boolean).join(', ')}</small></span></li>)}</ul>}
    </div>
  );
}
/** Another category: one tap for those there are, or a new name. */
function Move({ r, reels, move, close }) {
  const places = useMemo(() => placesOf(reels), [reels]);
  const go = (e) => { e.preventDefault(); const c = placed(new FormData(e.currentTarget).get('name'), places); if (c && c !== r.category) move(c); else close(); };
  return (
    <div className="panel lib-move" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <h2>Move it to</h2>
      <div className="lib-chips all">{places.map((c, i) => <button key={c} type="button" className="chip" aria-pressed={c === r.category} autoFocus={i === 0} onClick={() => (c === r.category ? close() : move(c))}><span dir="auto">{c}</span></button>)}</div>
      <form onSubmit={go}><label><span>Or a new category</span><input name="name" maxLength={40} required autoComplete="off" /></label><button>Move</button></form>
    </div>
  );
}
const Said = ({ r }) => {
  const [state, again] = useSaid([r]), of = saidOf(r);
  if (state === 'failed') return <Panel title="From the reel itself"><p>Its caption and words couldn’t be fetched.</p><button onClick={again}>Try again</button></Panel>;
  if (!of) return <Panel title="From the reel itself"><p className="none" role="status">Fetching its caption and words</p></Panel>;
  const parts = [['Caption', of.caption], ['What was said', of.heard], ['What could be seen', of.seen]].filter(([, t]) => t.trim()); if (!parts.length) return null;
  return <Panel title="From the reel itself" kind="lib-said">{parts.map(([name, t]) => <details key={name}><summary>{name}</summary><p className="lib-text" dir="auto">{t}</p></details>)}</Panel>;
};
const Link = ({ to, what, children }) => <a className="button" href={to.href} {...NEW} aria-label={`${what}, on ${to.host}, in a new tab`}>{children}</a>;

const FROM = { whatsapp: 'from WhatsApp', instagram: 'from Instagram', dashboard: 'added here' }, SUITS = { yes: 'Why it suits you', partly: 'Where it suits you', no: 'Why it’s not for you' };
function One({ r, reels, h, d, act, say, tell, gone }) {
  const title = useOpen(), move = useOpen(), sure = useOpen(), top = useRef(null), to = web(r.link), state = stateOf(r), read = !state, to1 = onInstagram(to) ? 'Open on Instagram' : to && `Open on ${to.host}`;
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, []);
  // What is changed while Jarvis still has to read one isn't in the list of changes, so that is put back by hand.
  const change = async (now, text) => { const row = taught(r, now), old = Object.fromEntries(Object.keys(row).map((k) => [k, r[k]])), ok = await act(() => edit('reels', r.id, row)); if (ok) tell({ text, back: () => (r.state === 'waiting' ? edit('reels', r.id, old) : takeBack('reels', r.id, row)) }); return ok; };
  const drop = async () => {
    gone(r.id); if (!await act(() => remove('reels', r.id))) { gone(null); return; } window.location.hash = 'library';
    tell({ text: `Deleted “${titleOf(r)}”.`, back: async () => { const c = (await history(30, true)).find((x) => x.tbl === 'reels' && x.before?.id === r.id), said = c ? await rpc('undo_change', { change: c.id }) : 'it isn’t among the latest changes any more.'; if (said !== 'undone') throw new Error(said); } });
  };
  return (
    <article className="lib-one">
      <a className="back" href="#library"><Icon of="back" />Library</a>
      <header>
        <Stars of={r.category} read={read} waits={isReading(r)} />
        <div>
          <p>{[kindOf(r), `saved ${long(r.at)}`, FROM[r.came]].filter(Boolean).join(', ')}</p>
          {title.open ? <Pen label="Title" value={r.title} max={120} line need save={(v) => change({ title: v }, 'Saved.')} close={title.close} /> : <h1 ref={top} tabIndex={-1} dir="auto">{titleOf(r)}</h1>}
          {(r.creator || FITS[r.fits] || r.doubts.length > 0) && <div className="lib-marks">{r.creator && <small dir="auto">@{r.creator}</small>}<Fit of={r.fits} /><Doubts n={r.doubts.length} /></div>}
          <div className="lib-does">{to && <a className="solid" href={to.href} {...NEW}>{to1}<Out /><span className="only-heard">, in a new tab</span></a>}
            <span>{r.state !== 'waiting' && <><button className="quiet" {...title.button}>{r.title ? 'Edit title' : 'Add title'}</button><button className="quiet" {...move.button}>Move</button></>}<button className="quiet bad" {...sure.button}>Delete</button></span></div>
        </div>
      </header>
      {move.open && <Move r={r} reels={reels} close={move.close} move={async (c) => { if (await change({ category: c }, `Moved to ${c}.`)) move.close(); }} />}
      {sure.open && <div className="panel lib-sure" role="group" aria-label="Delete this reel" onKeyDown={sure.keys}><p>Delete this reel from your library?</p><div className="step"><button className="lib-yes" onClick={drop}>Yes, delete it</button><button autoFocus onClick={sure.close}>Keep it</button></div></div>}
      {read ? <div className="lib-two">
        <div className="stacked">
          <Part title="Main idea" field="summary" label="the main idea" ask="Nothing was written down." r={r} max={600} change={change}>
            {r.points.length > 0 && <><h3>Worth remembering</h3><ul className="lib-points">{r.points.map((p, i) => <li key={i} dir="auto">{p}</li>)}</ul></>}</Part>
          {r.steps.length > 0 && <Panel title="Steps"><ol className="lib-steps">{r.steps.map((p, i) => <li key={i} dir="auto">{p}</li>)}</ol></Panel>}
          {r.things.length > 0 && <Panel title="What it names"><ul className="lib-things">{r.things.map((x, i) => { const at = web(x.link); return <li key={i}><div dir="auto"><b>{x.name}</b>{at && <small>{at.host}</small>}</div>{x.price && <strong>{rupees(x.price)}</strong>}{at && <Link to={at} what={`Open ${x.name}`}>Open</Link>}</li>; })}</ul></Panel>}
        </div>
        <div className="stacked">
          {(r.suits || SUITS[r.fits]) && <Panel title={SUITS[r.fits] ?? 'For you'}><p className="lib-text" dir="auto">{r.suits || `${FITS[r.fits]}. Jarvis didn’t say why.`}</p></Panel>}
          <Part title="Next step" field="next" label="the next step" ask="No next step yet." r={r} max={300} line change={change}><Use r={r} h={h} d={d} act={act} say={say} tell={tell} /></Part>
          {r.doubts.length > 0 && <Panel title="Take this with care" kind="lib-doubts"><ul>{r.doubts.map((x, i) => <li key={i} dir="auto">{x.claim && <b>{x.claim}</b>}<span>{x.why}</span></li>)}</ul></Panel>}
          <Part title="Your note" field="note" label="your note" ask="Why did you save it? Jarvis also looks for a reel by this." r={r} max={1000} change={change} />
          {r.also.length > 0 && <Panel title="The same lesson elsewhere"><ul className="lib-things">{r.also.map((x, i) => { const at = web(x.link), who = x.creator ? `@${x.creator}` : 'Another reel'; return <li key={i}><div dir="auto"><b>{who}</b><small>{[x.at && long(x.at), x.note].filter(Boolean).join('. ')}</small></div>{at && <Link to={at} what={`Open the reel by ${x.creator || 'someone else'}`}>Open</Link>}</li>; })}</ul></Panel>}
          <Said r={r} />
        </div>
      </div> : <div className="lib-two"><Unread r={r} state={state} change={change} /></div>}
    </article>
  );
}
/** Nothing to read yet, or nothing that could be read. Then the owner can say what it teaches. */
function Unread({ r, state, change }) {
  const [busy, once] = useOnce(), save = (e) => { e.preventDefault(); const note = new FormData(e.currentTarget).get('text').trim(); if (note) once(() => change({ note }, 'Saved.')); };
  if (r.state === 'waiting') return <><Panel><p className="lib-lead" role="status">{state}</p><p>What it teaches shows up here by itself.</p></Panel><Part title="Your note" field="note" label="your note" ask="You can say why you saved it. Jarvis keeps that in mind." r={r} max={1000} change={change} /></>;
  return (
    <Panel><p className="lib-lead" role="status">{state}</p>
      <form className="lib-pen" onSubmit={save}><label><span>Write what it teaches, and it’s found by that</span><textarea name="text" defaultValue={r.note} maxLength={1000} rows={3} required dir="auto" /></label><div className="step"><button className="solid" disabled={busy}>{busy ? 'Saving' : 'Save'}</button></div></form></Panel>
  );
}

/** An address without its reel: it may have come a moment ago, so the list is fetched once more before saying that it isn't there. */
function Missing({ refresh }) {
  const [over, setOver] = useState(false);
  useEffect(() => { let on = true; refresh().catch(() => {}).then(() => on && setOver(true)); return () => { on = false; }; }, [refresh]);
  return <><a className="back" href="#library"><Icon of="back" />Library</a>{over ? <><Top title="There’s no reel here" /><div className="panel lib-none"><p>It was deleted, or the address isn’t complete. Setup can bring a deleted one back, under Latest changes.</p><a className="button" href="#library">See all reels</a></div></> : <p role="status">Looking for it</p>}</>;
}

/** What was just done, with a way back. */
function Done({ it, act, tell }) {
  const [busy, once] = useOnce(), undo = () => once(async () => { if (await act(it.back)) tell({ text: 'Taken back.' }); });
  useEffect(() => { if (!it) return undefined; const t = setTimeout(() => tell(null), it.back ? 12000 : 4000); return () => clearTimeout(t); }, [it, tell]);
  return <div role="status">{it && <div className="lib-done"><span dir="auto">{it.text}</span>{it.back && <button disabled={busy} onClick={undo}>Undo</button>}</div>}</div>;
}

export function Library({ h, act, d, arg, say, refresh }) {
  const reels = useMemo(() => (h.reels ?? []).map(reelOf), [h.reels]), [s, setS] = useState({ typed: '', asked: '', chip: undefined, many: STEP }), [done, tell] = useState(null), [dropped, gone] = useState(null), placeRef = useRef(null), asleep = !useOnline();
  const set = useCallback((x) => setS((old) => ({ ...old, ...(typeof x === 'function' ? x(old) : x) })), []);
  // It looks once the typing pauses. A category that is typed counts more than one chosen before.
  useEffect(() => {
    if (s.typed === s.asked) return undefined;
    const t = setTimeout(() => set((old) => ({ asked: old.typed, many: STEP, ...(asks(reels, old.typed, d).category !== asks(reels, old.asked, d).category && { chip: undefined }) })), 180);
    return () => clearTimeout(t);
  }, [s.typed, s.asked, set, d, reels]);
  useEffect(() => { if (!arg) gone(null); }, [arg]);
  // That Jarvis finished reading one isn't a change to undo, so the number the page goes by stays the same. While one waits, this asks for it.
  const waiting = reels.filter((x) => x.state === 'waiting').map((x) => x.id).slice(0, 40).join();
  useEffect(() => {
    if (!waiting) return undefined; const ids = waiting.split(',');
    const t = setInterval(async () => { if (document.visibilityState !== 'visible') return; try { const now = await got(db.from('reels').select('id,state').in('id', ids)); if (now.length < ids.length || now.some((x) => x.state !== 'waiting')) await refresh(); } catch { /* offline: the next try is in eight seconds */ } }, 8000);
    return () => clearInterval(t);
  }, [waiting, refresh]);
  const r = arg && reels.find((x) => x.id === arg.toLowerCase());
  return (
    <>
      {r ? <One key={r.id} r={r} reels={reels} h={h} d={d} act={act} say={say} tell={tell} gone={gone} />
        : arg && arg.toLowerCase() !== dropped ? <Missing key={arg} refresh={refresh} />
        : reels.length ? <Shelf reels={reels} h={h} d={d} s={s} set={set} placeRef={placeRef} asleep={asleep} /> : <><Top title="Library" sub="What the reels you saved taught you." /><Empty /></>}
      <Done it={done} act={act} tell={tell} />
    </>
  );
}
