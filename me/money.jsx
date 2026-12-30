import React, { useEffect, useRef, useState } from 'react';
import { script } from './gmail.js';
import { add, addAll, dayAt, devices, edit, one, pretty, put, remove, rpc, server, shift, takeBack, timeAt, unadd } from './hub';
import { Form, Icon, Panel, Stats, Top, changed, rest, settle, useOnce } from './parts';
import { CATEGORIES, about, adds, ago, already, categoryOf, csv, lastMonths, lastNight, latest, monthBefore, monthOf, rupees, short, spends, unsorted, why } from './spend.js';
import './money.css';

export const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const clean = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
const named = (month, o = { month: 'long', year: 'numeric' }) => pretty(`${month}-01`, o);
const when = (x, d) => (x === d ? 'Today' : x === shift(d, -1) ? 'Yesterday' : pretty(x, { weekday: 'short', day: 'numeric', month: 'short' }));
const paid = (m) => `${rupees(m.amount)}${m.merchant ? ` to ${m.merchant}` : ''}`;
/** Whether the database puts that shop there from now on. It doesn't for a payment company, or for one lunch with a friend. */
const keeps = async (m, category) => Boolean(m.merchant) && (await one('merchants', { name: m.merchant.toLowerCase() }).catch(() => null))?.category === category;
const TYPES = [['spend', 'Spent'], ['save', 'Saved'], ['income', 'Received']];
const NAMES = 'money-names', NAMELESS = 'No name in the mail';

/** Something that opens in place. Closing it gives the focus back to the button that opened it. */
export function useOpen() {
  const [open, setOpen] = useState(false), button = useRef(null);
  const close = () => { setOpen(false); requestAnimationFrame(() => button.current?.focus()); };
  return { open, button: { ref: button, 'aria-expanded': open, onClick: () => setOpen(!open) }, close, keys: (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } };
}
/** False for a moment after things have moved: a second tap on the same spot was meant for what was there before. */
function useStill(what) {
  const still = useRef(false);
  useEffect(() => { still.current = false; const t = setTimeout(() => { still.current = true; }, 700); return () => clearTimeout(t); }, [what]);
  return still;
}
/** Enter counts once, however long it's held down. The focus may have gone on to another button by then. */
const held = (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); };

/** A category from the list, or a new one. */
function Pick({ value, names, set, label }) {
  const [before, setBefore] = useState(null), list = names.includes(value) ? names : [value, ...names];
  if (before) return <input aria-label={label} placeholder="New category" autoFocus autoComplete="off" maxLength={40} onChange={(e) => set(clean(e.target.value) || before)} onBlur={(e) => !clean(e.target.value) && setBefore(null)} />;
  return <select aria-label={label} value={value} onChange={(e) => (e.target.value === '+' ? setBefore(value) : set(e.target.value))}>{list.map((c) => <option key={c} value={c}>{cap(c)}</option>)}<option value="+">New category</option></select>;
}

/** One line for an expense. It shows what it understood before anything is saved, and what is here already from email. */
function Quick({ h, act, d, names, month }) {
  const [line, setLine] = useState(''), [fixes, setFixes] = useState([]), [last, setLast] = useState(null), full = useOpen(), [busy, once] = useOnce(), typed = useRef(''), box = useRef(null), back = useRef(null), still = useStill(last);
  // A correction belongs to its amount and words, so it stays with them when something else in the line is taken out.
  const heard = line.trim() ? spends(line, d, h.money, true) : [], left = [...fixes], fits = (f, x) => f.amount === x.amount && (f.note.startsWith(x.note) || x.note.startsWith(f.note));
  const mine = heard.map((x) => { const i = left.findIndex((f) => fits(f, x)); return i < 0 ? null : left.splice(i, 1)[0]; }), open = heard.map((_, i) => i).filter((i) => !mine[i]?.done), list = open.map((i) => ({ ...heard[i], ...mine[i]?.now })), here = already(list, h.money), twice = here.filter(Boolean);
  const mend = (i, now, done = false) => { const fix = { amount: heard[i].amount, note: heard[i].note, now: { ...mine[i]?.now, ...now }, done }; setFixes((old) => [...old.filter((f) => f !== mine[i]), fix]); return fix; };
  const where = (days) => { const other = [...new Set(days.map((x) => x.slice(0, 7)))].filter((x) => x !== month); return other.length ? ` in ${other.map((x) => named(x, { month: 'long' })).join(' and ')}` : ''; };
  const change = (v, done = null) => { typed.current = v; setLine(v); setLast(done); if (!v.trim()) setFixes([]); };
  const go = (e) => {
    e.preventDefault(); if (!list.length || typed.current !== line) return;
    const text = `Added ${list.map((x) => `${rupees(x.amount)} for ${x.note || x.category}`).join(' and ')}${where(list.map((x) => x.day))}.${twice.length ? ` ${twice.map(paid).join(' and ')} from your email ${twice.length > 1 ? 'are' : 'is'} counted too.` : ''}`;
    once((free) => act(async () => { const ids = await addAll('money', list); change(rest(typed.current, line), { text, back: () => unadd('money', ids) }); free(); }));
  };
  // What was typed can be the note of a payment that is here already.
  const news = (i, x, m) => adds(x, m, mine[i]?.now.category);
  const join = (i, m, now) => {
    if (typed.current !== line || !still.current) return;
    once((free) => act(async () => {
      await edit('money', m.id, now); const text = [now.note && `${paid(m)} now says “${now.note}”.`, now.category && (await keeps(m, now.category) ? `${m.merchant} goes under ${now.category} from now on.` : `It’s under ${now.category}.`)].filter(Boolean).join(' '), undone = { text, back: () => takeBack('money', m.id, now) };
      if (list.length > 1 && typed.current.trim()) setLast({ ...undone, fix: mend(i, {}, true) }); else change(rest(typed.current, line), undone); free();
    }));
  };
  // The button that was pressed may be gone with what it was for. Undo gets its focus then, and after Undo the line does, except on a phone, which would open its keyboard.
  useEffect(() => { if (last && document.activeElement === document.body) back.current?.focus({ preventScroll: true }); }, [last]);
  // A second Enter would land on it by accident. A tap or a click is always meant.
  const undo = (e) => (e.detail > 0 || still.current) && once(async () => { if (!await act(last.back)) return; if (document.activeElement === back.current && matchMedia('(pointer: fine)').matches) box.current.focus({ preventScroll: true }); setFixes((old) => old.map((f) => (f === last.fix ? { ...f, done: false } : f))); setLast(null); });
  return (
    <>
    <div className="say quick" onKeyDown={held}>
      <form onSubmit={go}><input ref={box} aria-label="What you spent, for example 250 lunch" placeholder="250 lunch" value={line} onChange={(e) => change(e.target.value)} autoComplete="off" maxLength={400} enterKeyHint="done" />
        <button className="white" disabled={!list.length || busy}>{busy && line ? 'Adding' : twice.length ? 'Add anyway' : 'Add'}</button></form>
      {line.trim() && <div className="heard">
        {open.map((i, k) => { const x = list[k], m = here[k], now = m && news(i, x, m), was = !m && lastNight(x, h.money); return (
          <React.Fragment key={i}><p><span><b>{rupees(x.amount)}</b> {x.note}</span>
            <Pick value={x.category} names={names} label={`Category of ${x.note || rupees(x.amount)}`} set={(category) => mend(i, { category })} />
            <input type="date" aria-label={`Day of ${x.note || rupees(x.amount)}`} value={x.day} min={shift(d, -400)} max={d} onChange={(e) => e.target.value && e.target.value <= d && mend(i, { day: e.target.value })} /></p>
            <div role="status" className={m ? 'same' : 'only-heard'}>{m && <><small>{paid(m)} on this day is already here from your email.</small>{Object.keys(now).length > 0 && <button type="button" aria-busy={busy} onClick={() => join(i, m, now)}>{!now.category ? 'Add the note to it' : `${now.note ? 'Add the note and put' : 'Put'} it under ${now.category}`}</button>}</>}</div>
            {was && <div className="same"><small>{paid(was)} the day before is here from your email.</small><button type="button" onClick={() => mend(i, { day: was.day })}>That’s the one</button></div>}</React.Fragment>); })}
        {heard.length === 0 && <p><small>{why(line, d)}</small></p>}</div>}
      {last && (!line || last.fix) && <p role="status">{last.text} <button type="button" className="link" ref={back} onClick={undo}>Undo</button></p>}
      <button type="button" className="link" {...full.button}>Saved, received or an older day</button>
    </div>
      {full.open && <div className="panel" onKeyDown={full.keys}><Form fields={[['kind', 'Type', TYPES], ['amount', 'Rupees', 'number', { required: true, min: 0.01, max: 9999999 }], ['category', 'Category', 'text', { list: NAMES, maxLength: 40 }], ['day', 'Day', 'date', { defaultValue: d, min: shift(d, -400), max: d, required: true }], ['note', 'Note', 'text', { maxLength: 300 }]]}
        go={(v) => { const x = { note: '', ...v, category: clean(v.category) || (v.kind === 'spend' ? 'other' : '') }, m = v.kind === 'spend' && already([x], h.money)[0]; return act(() => add('money', x), `Saved${where([v.day])}${m ? `. ${paid(m)} from your email is counted too.` : ''}`); }} /></div>}
    </>
  );
}

/** One payment from email without a category. A tap on one saves it, for that shop from then on. */
function Loose({ m, first, others, sort, busy, d }) {
  const at = useOpen(), who = m.merchant || m.note || NAMELESS;
  const chip = (c) => <button key={c} type="button" className="chip" aria-busy={busy} onClick={() => sort(m, c)}>{cap(c)}</button>;
  return (
    <li>
      <b>{who}</b><strong>{rupees(m.amount)}</strong><small>{[when(m.day, d), m.merchant && m.note].filter(Boolean).join('. ')}</small>
      <div className="choices" role="group" aria-label={`Category of ${who}, ${rupees(m.amount)}`}>{first.map(chip)}<button type="button" className="chip" {...at.button}>More</button></div>
      {at.open && <div className="choices" role="group" aria-label={`More categories for ${who}`} onKeyDown={at.keys}>{others.map(chip)}
        <form onSubmit={(e) => { e.preventDefault(); const c = clean(new FormData(e.currentTarget).get('category')); if (c) sort(m, c); }}><input name="category" aria-label={`New category for ${who}`} placeholder="New category" required maxLength={40} autoComplete="off" /><button aria-busy={busy}>Save</button></form></div>}
    </li>
  );
}
const FEW = 6, shopOf = (m) => (m.merchant || m.id).toLowerCase();
/** The payments nobody has sorted yet. The database sorts the rest of a shop along with the one that was tapped. */
function ToSort({ money, names, act, d }) {
  // The five choices keep their places while they're being tapped, even when another category gets ahead.
  const [first] = useState(() => names.slice(0, 5)), [more, setMore] = useState(false), [last, setLast] = useState(null), [saving, setSaving] = useState([]), [busy, once] = useOnce(), box = useRef(null);
  const rows = money.filter(unsorted).sort(latest), shown = more ? rows : rows.slice(0, FEW), still = useStill(shown.map((m) => m.id).join()), others = names.filter((c) => !first.includes(c)), told = last && (!last.back || money.some((m) => m.id === last.id && m.category === last.category)) ? last : null;
  // A line that leaves takes the focus with it. The next line gets it then, or Undo after the last one.
  useEffect(() => { if (!last || document.activeElement !== document.body) return; const li = box.current?.querySelectorAll('.sorts > li') ?? []; (li[Math.min(last.at, li.length - 1)] ?? box.current)?.querySelector('button')?.focus(); }, [last]);
  if (!rows.length && !told) return null;
  // A shop is saved once at a time, with all its lines.
  const sort = async (m, category) => {
    const shop = shopOf(m); if (!still.current || saving.includes(shop)) return;
    const at = rows.indexOf(m), who = m.merchant, n = rows.filter((x) => shopOf(x) === shop).length;
    let kept; setSaving((l) => [...l, shop]); const ok = await act(async () => { await edit('money', m.id, { category }); kept = keeps(m, category); }); setSaving((l) => l.filter((x) => x !== shop));
    if (ok) setLast({ id: m.id, at, category, who, text: await kept ? `${who} goes under ${category} from now on.${n > 1 ? ` That sorted ${n} payments.` : ''}` : `That ${rupees(m.amount)} is under ${category} now.`, back: () => takeBack('money', m.id, { category }) });
  };
  // Another one may have been sorted while this was undone. Then that keeps its own Undo.
  const undo = () => still.current && once(async () => { if (await act(last.back)) setLast((now) => (now === last ? { at: last.at, text: `Undone. ${last.who || 'It'} is back in the list.` } : now)); });
  // The button goes away when the rest is shown, so the first new line gets its focus.
  const all = () => { setMore(true); requestAnimationFrame(() => box.current?.querySelector(`.sorts > li:nth-child(${FEW + 1}) button`)?.focus({ preventScroll: true })); };
  return (
    <div className="to-sort" ref={box} onKeyDown={held}><Panel title="To sort" side={rows.length > 0 && <small>{rows.length} {rows.length === 1 ? 'payment' : 'payments'}</small>}>
      {rows.length === 0 ? <p className="none">Nothing left to sort.</p> : <ul className="sorts">{shown.map((m) => <Loose key={m.id} m={m} first={first} others={others} sort={sort} busy={saving.includes(shopOf(m))} d={d} />)}</ul>}
      {!more && rows.length > FEW && <button onClick={all}>Show all {rows.length}</button>}
      <div role="status" className={told ? 'told' : 'only-heard'}>{told && <><span>{told.text}</span>{told.back && <button type="button" className="link" aria-busy={busy} onClick={undo}>Undo</button>}</>}</div>
    </Panel></div>
  );
}

const MINUTE = 60000, HOUR = 60 * MINUTE, SCRIPTS = 'https://script.google.com/home';
/** The keys of the script in the owner's Google account, the one that looked last first. */
export const keysOf = (list) => list.filter((x) => x.name === 'Gmail' && x.scope === 'mail' && !x.revoked).sort((a, b) => (b.last_used ?? '').localeCompare(a.last_used ?? ''));

/** Setting up the script that hands in payment mails, one step after the other. */
function Steps({ close }) {
  const [made, setMade] = useState(null), [busy, once] = useOnce(), box = useRef(null);
  const copy = () => once(async () => {
    let text; try { text = script(server, await rpc('start_pairing', { device: 'Gmail', access: 'mail' })); } catch { setMade({ says: 'That didn’t work. Check your connection and try again.' }); return; }
    try { await navigator.clipboard.writeText(text); setMade({ text, says: 'Copied. Run it within 10 minutes.' }); }
    catch { setMade({ text, marked: true, says: 'Copying isn’t allowed here. The text below is marked, so press Ctrl and C. Then run it within 10 minutes.' }); }
  });
  // Where copying isn't allowed, the text is at least marked. After ten minutes its code is no longer accepted, so it goes.
  useEffect(() => { if (!made?.text) return undefined; if (made.marked) box.current.focus(); const t = setTimeout(() => setMade({ says: 'That copy is too old to run now. Copy it again.' }), 10 * MINUTE); return () => clearTimeout(t); }, [made]);
  return (
    <>
      <p className="why narrow">These steps need a computer. Open this page there.</p>
      <ol className="steps">
        <li><div><button className="solid" aria-busy={busy} autoFocus onClick={copy}>Copy my script</button><span role="status">{made?.says}</span></div>
          {made?.text && <textarea ref={box} readOnly rows={4} spellCheck={false} aria-label="My script" value={made.text} onFocus={(e) => e.target.select()} />}</li>
        <li><div><a className="button" href="https://script.google.com/create" target="_blank" rel="noreferrer">Open a new script</a><span>Use the Google account your payment mails go to.</span></div></li>
        <li>Click into the text there, press Ctrl and A, then Ctrl and V. Press Save, then Run, with “start” chosen next to it.</li>
        <li>Google asks for permission and warns that it hasn’t checked this app. That’s normal for a script of your own. Choose Advanced, then “Go to Untitled project (unsafe)”. Tick every box it shows, then choose Allow or Continue.<p className="why">It lists reading, sending and deleting mail, because Google has only one Gmail permission for scripts like this. Yours only reads, and you can check that in its text.</p></li>
        <li>This panel says Connected as soon as the first look is done.</li>
      </ol>
      <small>The script sends only mails about payments, and their text isn’t kept.</small>
      <button className="quiet" onClick={close}>Close</button>
    </>
  );
}

/** Payments from the owner's own mails: connecting them, and whether the script there still looks. */
function Mails({ h, act, d }) {
  const steps = useOpen(), end = useOpen(), [busy, once] = useOnce(), [now, setNow] = useState(null), { list, at } = now ?? { list: h.devices, at: h.at }, asked = useRef(0), keys = keysOf(list), looked = keys[0]?.last_used, soon = !looked && (steps.open || keys.length > 0);
  // Nothing else on this page tells when the script last looked, so it's asked for: every minute, and every five seconds while the first look is awaited.
  useEffect(() => {
    let on = true;
    const ask = async () => { if (document.visibilityState !== 'visible') return; const n = ++asked.current; try { const fresh = await devices(); if (on && n === asked.current) setNow({ list: fresh, at: Date.now() }); } catch { /* offline: the next try is soon */ } };
    ask(); const t = setInterval(ask, soon ? 5000 : MINUTE); document.addEventListener('visibilitychange', ask);
    return () => { on = false; clearInterval(t); document.removeEventListener('visibilitychange', ask); };
  }, [soon]);
  const stop = () => once(async () => { if (await act(() => Promise.all(keys.map((x) => rpc('revoke_device', { device: x.id }))), 'Disconnected')) { asked.current++; setNow(null); end.close(); steps.close(); } });
  const since = looked ? at - Date.parse(looked) : 0, late = !looked && keys.length > 0 && at - Date.parse(keys[0].created_at) > 15 * MINUTE, on = looked && dayAt(looked), time = looked && `${timeAt(looked)} ${on === d ? 'today' : on === shift(d, -1) ? 'yesterday' : `on ${pretty(on)}`}`;
  const quiet = since > HOUR, says = quiet ? '' : looked ? 'Connected' : keys.length > 0 && !late ? 'Almost there. The script is linked, and its first look can take a few minutes.' : '';
  return (
    <Panel title="From your email" kind="mail" side={keys.length > 0 && <button className="quiet" {...end.button}>Disconnect</button>}>
      {end.open && keys.length > 0 && <div className="stack" onKeyDown={end.keys}><p id="mail-end">Payments from your email won’t be added here any more. What’s already here stays.</p><div className="step"><button className="bad" aria-describedby="mail-end" aria-busy={busy} onClick={stop}>Disconnect now</button><button className="quiet" aria-describedby="mail-end" autoFocus onClick={end.close}>Keep it</button></div></div>}
      <div className={says ? undefined : 'only-heard'}><p role="status" className={looked ? 'linked' : undefined}>{says && looked && <Icon of="done" size={20} />}{says}</p>
        {says && looked && <small>Last looked {ago(since)}</small>}</div>
      {(quiet || late) && <><p className="why">{looked ? `It hasn’t looked since ${time}, so payments may be missing here.` : 'The script is linked, but its first look isn’t done.'} To fix it, open the script on a computer, choose “start” at the top and press Run. If the script is gone, disconnect and set it up again.</p><a className="button" href={SCRIPTS} target="_blank" rel="noreferrer">Open my scripts</a></>}
      {keys.length === 0 && <><p>A small script in your Google account looks for payment mails every 5 minutes and adds them here, sorted.</p>
        {steps.open ? <div className="stack" onKeyDown={steps.keys}><Steps close={steps.close} /></div> : <button className="solid" {...steps.button}>Set it up</button>}</>}
    </Panel>
  );
}

/** Sets, changes or clears one budget, right where it is shown. */
function Limit({ name, now, act, close, keys }) {
  const save = async (e) => { e.preventDefault(); const amount = Number(new FormData(e.currentTarget).get('amount')); if (await act(() => put('budgets', { category: name, amount }, 'category'), 'Budget saved')) close(); };
  return (
    <form className="limit" onSubmit={save} onKeyDown={keys}>
      <label><span>{name ? `${cap(name)}, rupees a month` : 'Everything together, rupees a month'}</span><input name="amount" type="number" inputMode="decimal" min="1" max="9999999" step="any" required autoFocus autoComplete="off" defaultValue={now ? Number(now.amount) : undefined} /></label>
      <div className="step"><button className="solid">Save</button>{now && <button type="button" onClick={async () => { if (await act(() => remove('budgets', now.id), 'Budget cleared')) close(); }}>Clear</button>}<button type="button" className="quiet" onClick={close}>Cancel</button></div>
    </form>
  );
}
const Bar = ({ part, over, plain }) => <span className="track" aria-hidden="true"><i className={over ? 'over' : plain ? 'plain' : undefined} style={{ width: `${Math.min(100, part * 100)}%` }} /></span>;

function Month({ x, title, act, today }) {
  const at = useOpen(), left = x.budget ? Math.round(x.budget.amount) - Math.round(x.spent) : 0;
  const words = left < 0 ? `${about(-left)} over budget` : left === 0 ? 'The budget is used up' : !x.days ? `${about(left)} under budget` : x.days === 1 ? `${about(left)} left for today` : `${about(left)} left, ${about(Math.floor(left / x.days))} a day for ${x.days} days`;
  return (
    <Panel title={title} side={<button className="quiet" {...at.button}>{x.budget ? 'Change budget' : 'Set a budget'}</button>}>
      <div className="meter"><div><strong>{about(x.spent)}</strong> {x.budget ? `of ${about(x.budget.amount)}` : 'spent'}</div>
        {x.budget && <><Bar part={x.spent / Number(x.budget.amount)} over={left < 0} /><small className={left < 0 ? 'bad' : undefined}>{words}</small></>}</div>
      {at.open && <Limit name="" now={x.budget} act={act} close={at.close} keys={at.keys} />}
      {(x.spent > 0 || x.saved > 0 || x.earned > 0) && <Stats of={[[x.days ? 'A day so far' : 'A day', x.spent > 0 && about(x.spent / today)], ['Saved', x.saved > 0 && about(x.saved)], ['Received', x.earned > 0 && about(x.earned)]]} />}
    </Panel>
  );
}

function Purse({ c, act, on, toggle }) {
  const at = useOpen(), left = c.budget ? Math.round(c.budget.amount) - Math.round(c.amount) : 0, over = left < 0;
  const words = !c.budget ? `${Math.round(c.share * 100) || 'Under 1'}% of the month` : over ? `${about(-left)} over ${about(c.budget.amount)}` : `${about(left)} left of ${about(c.budget.amount)}`;
  return (
    <li className="purse">
      <button className="entry" aria-pressed={on} onClick={toggle}><b>{cap(c.name)}</b><strong>{about(c.amount)}</strong><Bar part={c.budget ? c.amount / Number(c.budget.amount) : c.share} over={over} plain={!c.budget} /><small className={over ? 'bad' : undefined}>{words}</small></button>
      <button className="quiet" aria-label={`${c.budget ? 'Change' : 'Set'} the ${c.name} budget`} {...at.button}>Budget</button>
      {at.open && <Limit name={c.name} now={c.budget} act={act} close={at.close} keys={at.keys} />}
    </li>
  );
}

const Months = ({ six, month, go }) => {
  const top = Math.max(...six.map((m) => m.spent));
  if (!top) return <Panel title="Last 6 months"><p className="none">Each month gets a bar here once you’ve logged something.</p></Panel>;
  return (
    <Panel title="Last 6 months">
      <ol className="months">{six.map((m) => <li key={m.month}><button aria-pressed={m.month === month} aria-label={`${named(m.month)}, ${about(m.spent)} spent`} title={`${named(m.month)}: ${about(m.spent)}`} onClick={() => go(m.month)}><b>{short(m.spent)}</b><i style={{ height: `${(m.spent / top) * 104}px` }} /><span>{named(m.month, { month: 'short' })}</span></button></li>)}</ol>
      <details><summary>Show as a table</summary><div className="sums"><table><thead><tr><th>Month</th><th>Spent</th><th>Saved</th><th>Received</th></tr></thead><tbody>{[...six].reverse().map((m) => <tr key={m.month}><td>{named(m.month, { month: 'short' })}</td><td>{about(m.spent)}</td><td>{about(m.saved)}</td><td>{about(m.earned)}</td></tr>)}</tbody></table></div></details>
    </Panel>
  );
};

/** On everything that came from email. */
const Mailed = () => <><svg className="icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3.5 7l8.5 6.5L20.5 7" /></svg><span className="only-heard">From email. </span></>;

/** One entry. Tapping it opens it for changes. */
function Entry({ m, act, d }) {
  const at = useOpen(), [busy, once] = useOnce(), c = categoryOf(m), shop = m.merchant ?? '', kind = m.kind === 'spend' ? '' : m.kind === 'save' ? 'Saved' : 'Received', name = m.note || shop || (unsorted(m) ? NAMELESS : kind && !m.category ? kind : cap(c)), low = name.toLowerCase();
  const more = [kind !== name && kind, shop.toLowerCase() !== low && shop, unsorted(m) ? 'Not sorted yet' : m.category && c !== low && cap(c)].filter(Boolean).join(', ');
  const save = (e) => {
    e.preventDefault(); const form = e.currentTarget, filled = () => [...new FormData(form).values()].join('\n'), sent = filled(), v = changed(form), row = { ...v, ...('amount' in v && { amount: Number(v.amount) }) }, group = 'category' in v ? clean(v.category) : m.category;
    // Without a category, what came from email waits to be sorted.
    if ('category' in v || ('kind' in v && !group)) row.category = group || ((v.kind ?? m.kind) === 'spend' && !m.source ? 'other' : '');
    // What was typed while this was saved isn't saved yet, so the form stays open with it.
    once(async () => { if (await act(async () => { if (Object.keys(row).length) await edit('money', m.id, row); }, 'Saved') && filled() === sent) at.close(); });
  };
  return (
    <li className="paid">
      <button className="entry" {...at.button}><span><b>{name}</b>{m.source ? <small className="mailed"><Mailed /><span>{more}</span></small> : <small>{more}</small>}</span><strong>{m.kind === 'income' && '+'}{rupees(m.amount)}</strong><Icon of="next" size={16} /></button>
      {at.open && <form onSubmit={save} onKeyDown={at.keys} ref={settle}>
        <label className="long"><span>Note</span><input name="note" maxLength={1000} autoComplete="off" defaultValue={m.note} /></label>
        <label><span>Rupees</span><input name="amount" type="number" inputMode="decimal" min="0.01" max="9999999" step="any" required defaultValue={Number(m.amount)} /></label>
        <label><span>Category</span><input name="category" list={NAMES} maxLength={40} autoComplete="off" defaultValue={m.category} /></label>
        <label><span>Day</span><input name="day" type="date" max={m.day > d ? m.day : d} required defaultValue={m.day} /></label>
        <label><span>Type</span><select name="kind" defaultValue={m.kind}>{TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        {shop && m.kind === 'spend' && <small className="long">If you change the category, {shop} goes there from now on.</small>}
        <div className="step"><button className="solid" aria-busy={busy}>Save</button><button type="button" className="bad" aria-busy={busy} onClick={() => once(() => act(() => remove('money', m.id), 'Deleted. Undo it in Setup.'))}>Delete</button><button type="button" className="quiet" onClick={at.close}>Cancel</button></div>
      </form>}
    </li>
  );
}

const LONG = 40;
function Entries({ rows, all, month, only, clear, act, d, at }) {
  const [more, setMore] = useState(false), list = [...rows].sort(latest), days = [...new Set((more ? list : list.slice(0, LONG)).map((m) => m.day))];
  const save = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([csv(all)], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = `money-${month}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  return (
    <section className="panel ledger" ref={at} aria-label="Entries">
      <header><h2 aria-live="polite">{only ? `${cap(only)}, ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}` : 'Entries'}</h2><div className="step">{only && <button onClick={clear}>Show all</button>}{all.length > 0 && <button className="quiet" onClick={save}>Download CSV</button>}</div></header>
      {rows.length === 0 && <p className="none">{only ? `Nothing spent on ${only} in ${named(month, { month: 'long' })}.` : month === d.slice(0, 7) ? 'Nothing logged this month. Type it above, or text Jarvis “spent 250 on lunch”.' : `Nothing logged in ${named(month)}.`}</p>}
      {days.map((x) => { const mine = list.filter((m) => m.day === x), out = mine.filter((m) => m.kind === 'spend'); return (
        <section key={x} className="on-day"><h3><span>{when(x, d)}</span>{out.length > 0 && <small>{rupees(out.reduce((n, m) => n + Number(m.amount), 0))} spent</small>}</h3>
          <ul className="list">{mine.map((m) => <Entry key={m.id} m={m} act={act} d={d} />)}</ul></section>); })}
      {!more && days.length < new Set(list.map((m) => m.day)).size && <button onClick={() => setMore(true)}>Show all {list.length}</button>}
    </section>
  );
}

export function Money({ h, act, d }) {
  const now = d.slice(0, 7), oldest = monthBefore(shift(d, -400).slice(0, 7), -1), [chosen, setChosen] = useState(null), month = chosen?.on === now ? chosen.month : now, [only, setOnly] = useState(null), ledger = useRef(null);
  const x = monthOf(h.money, h.budgets, month, d), used = new Map(); h.money.forEach((m) => m.kind === 'spend' && used.set(categoryOf(m), (used.get(categoryOf(m)) ?? 0) + 1));
  const names = [...new Set([...[...used].sort((a, b) => b[1] - a[1]).map(([c]) => c), ...h.budgets.map((b) => b.category), ...CATEGORIES])].filter((c) => c && c !== 'other').concat('other');
  const go = (m) => { setChosen({ on: now, month: m }); setOnly(null); }, open = x.cats.some((c) => c.name === only) ? only : null;
  const pick = (c) => { if (c === open) { setOnly(null); return; } setOnly(c); requestAnimationFrame(() => { const r = ledger.current?.getBoundingClientRect(); if (r && (r.top > innerHeight - 160 || r.top < 0)) ledger.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }); };
  const free = names.filter((c) => !x.cats.some((y) => y.name === c));
  // Until the mails are connected, and when they have stopped coming in, that is the first thing to do here. It keeps its place for this visit, so it doesn't jump away at the last step.
  const [start] = useState(() => !(h.at - Date.parse(keysOf(h.devices)[0]?.last_used) < HOUR)), mails = <Mails h={h} act={act} d={d} />;
  return (
    <>
      <Top title="Money"><div className="step which"><button className="round" aria-label="Month before" disabled={month <= oldest} onClick={() => go(monthBefore(month))}><Icon of="back" /></button><strong aria-live="polite">{named(month, { month: 'short', year: 'numeric' })}</strong><button className="round" aria-label="Month after" disabled={month >= now} onClick={() => go(monthBefore(month, -1))}><Icon of="next" /></button></div></Top>
      <Quick h={h} act={act} d={d} names={names} month={month} />
      {start && mails}
      <ToSort money={h.money} names={names} act={act} d={d} />
      <datalist id={NAMES}>{names.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="grid">
        <div className="stacked"><Month key={month} x={x} title={month === now ? 'This month' : named(month, { month: 'long' })} act={act} today={month === now ? Number(d.slice(8)) : new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()} />
          <Months six={lastMonths(h.money, now)} month={month} go={go} />{!start && mails}</div>
        <Panel title="Where it went">
          {x.cats.length === 0 ? <p className="none">Categories appear once you’ve logged something.</p> : <ul className="list">{x.cats.map((c) => <Purse key={c.name} c={c} act={act} on={c.name === open} toggle={() => pick(c.name)} />)}</ul>}
          <details><summary>Budget for a category</summary><Form fields={[['category', 'Category', 'text', { list: NAMES, required: true, maxLength: 40, placeholder: free[0] }], ['amount', 'Rupees a month', 'number', { required: true, min: 1, max: 9999999 }]]} go={(v) => act(() => put('budgets', { category: clean(v.category), amount: v.amount }, 'category'), 'Budget saved')} label="Save budget" /></details>
        </Panel>
        <Entries key={`${month}${open}`} at={ledger} rows={open ? x.rows.filter((m) => m.kind === 'spend' && categoryOf(m) === open) : x.rows} all={x.rows} month={month} only={open} clear={() => setOnly(null)} act={act} d={d} />
      </div>
    </>
  );
}
