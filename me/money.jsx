import React, { useRef, useState } from 'react';
import { add, addAll, edit, pretty, put, remove, shift } from './hub';
import { Form, Icon, Panel, Stats, Top, changed, rest, settle, useOnce } from './parts';
import { CATEGORIES, about, categoryOf, csv, lastMonths, monthBefore, monthOf, rupees, short, spends, why } from './spend.js';
import './money.css';

export const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const clean = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
const named = (month, o = { month: 'long', year: 'numeric' }) => pretty(`${month}-01`, o);
const TYPES = [['spend', 'Spent'], ['save', 'Saved'], ['income', 'Earned']];
const NAMES = 'money-names';

/** Something that opens in place. Closing it gives the focus back to the button that opened it. */
export function useOpen() {
  const [open, setOpen] = useState(false), button = useRef(null);
  const close = () => { setOpen(false); requestAnimationFrame(() => button.current?.focus()); };
  return { open, button: { ref: button, 'aria-expanded': open, onClick: () => setOpen(!open) }, close, keys: (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } };
}

/** A category from the list, or a new one. */
function Pick({ value, names, set, label }) {
  const [before, setBefore] = useState(null), list = names.includes(value) ? names : [value, ...names];
  if (before) return <input aria-label={label} placeholder="New category" autoFocus autoComplete="off" maxLength={40} onChange={(e) => set(clean(e.target.value) || before)} onBlur={(e) => !clean(e.target.value) && setBefore(null)} />;
  return <select aria-label={label} value={value} onChange={(e) => (e.target.value === '+' ? setBefore(value) : set(e.target.value))}>{list.map((c) => <option key={c} value={c}>{cap(c)}</option>)}<option value="+">New category</option></select>;
}

/** One line for an expense. It shows what it understood before anything is saved. */
function Quick({ h, act, d, names, month }) {
  const [line, setLine] = useState(''), [fixes, setFixes] = useState([]), [last, setLast] = useState(null), full = useOpen(), [busy, once] = useOnce(), typed = useRef('');
  // A correction belongs to its amount and words, so it stays with them when something else in the line is taken out.
  const heard = line.trim() ? spends(line, d, h.money, true) : [], left = [...fixes], fits = (f, x) => f.amount === x.amount && (f.note.startsWith(x.note) || x.note.startsWith(f.note));
  const mine = heard.map((x) => { const i = left.findIndex((f) => fits(f, x)); return i < 0 ? null : left.splice(i, 1)[0]; }), list = heard.map((x, i) => ({ ...x, ...mine[i]?.now }));
  const mend = (i, now) => setFixes([...fixes.filter((f) => f !== mine[i]), { amount: heard[i].amount, note: heard[i].note, now: { ...mine[i]?.now, ...now } }]);
  const where = (days) => { const other = [...new Set(days.map((x) => x.slice(0, 7)))].filter((x) => x !== month); return other.length ? ` in ${other.map((x) => named(x, { month: 'long' })).join(' and ')}` : ''; };
  const change = (v, done = null) => { typed.current = v; setLine(v); setLast(done); if (!v.trim()) setFixes([]); };
  const go = (e) => {
    e.preventDefault(); if (!list.length || typed.current !== line) return;
    const text = `Added ${list.map((x) => `${rupees(x.amount)} for ${x.note || x.category}`).join(' and ')}${where(list.map((x) => x.day))}.`;
    once((free) => act(async () => { const ids = await addAll('money', list); change(rest(typed.current, line), { text, ids }); free(); }));
  };
  const undo = async () => { if (await act(() => Promise.all(last.ids.map((id) => remove('money', id))))) setLast(null); };
  return (
    <>
    <div className="say quick">
      <form onSubmit={go}><input aria-label="What you spent, for example 250 lunch" placeholder="250 lunch" value={line} onChange={(e) => change(e.target.value)} autoComplete="off" maxLength={400} enterKeyHint="done" />
        <button className="white" disabled={!list.length || busy}>{busy ? 'Adding' : 'Add'}</button></form>
      {line.trim() && <div className="heard">
        {list.map((x, i) => <p key={i}><span><b>{rupees(x.amount)}</b> {x.note}</span>
          <Pick value={x.category} names={names} label={`Category of ${x.note || rupees(x.amount)}`} set={(category) => mend(i, { category })} />
          <input type="date" aria-label={`Day of ${x.note || rupees(x.amount)}`} value={x.day} min={shift(d, -400)} max={d} onChange={(e) => e.target.value && e.target.value <= d && mend(i, { day: e.target.value })} /></p>)}
        {list.length === 0 && <p><small>{why(line, d)}</small></p>}</div>}
      {last && !line && <p role="status">{last.text} <button type="button" className="link" onClick={undo}>Undo</button></p>}
      <button type="button" className="link" {...full.button}>Saved, earned or an older day</button>
    </div>
      {full.open && <div className="panel" onKeyDown={full.keys}><Form fields={[['kind', 'Type', TYPES], ['amount', 'Rupees', 'number', { required: true, min: 0.01, max: 9999999 }], ['category', 'Category', 'text', { list: NAMES, maxLength: 40 }], ['day', 'Day', 'date', { defaultValue: d, min: shift(d, -400), max: d, required: true }], ['note', 'Note', 'text', { maxLength: 300 }]]}
        go={(v) => act(() => add('money', { ...v, category: clean(v.category) || (v.kind === 'spend' ? 'other' : '') }), `Saved${where([v.day])}`)} /></div>}
    </>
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
      {(x.spent > 0 || x.saved > 0 || x.earned > 0) && <Stats of={[[x.days ? 'A day so far' : 'A day', x.spent > 0 && about(x.spent / today)], ['Saved', x.saved > 0 && about(x.saved)], ['Earned', x.earned > 0 && about(x.earned)]]} />}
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
      <details><summary>Show as a table</summary><div className="sums"><table><thead><tr><th>Month</th><th>Spent</th><th>Saved</th><th>Earned</th></tr></thead><tbody>{[...six].reverse().map((m) => <tr key={m.month}><td>{named(m.month, { month: 'short' })}</td><td>{about(m.spent)}</td><td>{about(m.saved)}</td><td>{about(m.earned)}</td></tr>)}</tbody></table></div></details>
    </Panel>
  );
};

/** One entry. Tapping it opens it for changes. */
function Entry({ m, act, d }) {
  const at = useOpen(), c = categoryOf(m), kind = m.kind === 'spend' ? '' : m.kind === 'save' ? 'Saved' : 'Earned', name = m.note || (kind && !m.category ? kind : cap(c));
  const save = async (e) => {
    e.preventDefault(); const v = changed(e.currentTarget), row = { ...v, ...('amount' in v && { amount: Number(v.amount) }) }, group = 'category' in v ? clean(v.category) : m.category;
    if ('category' in v || ('kind' in v && !group)) row.category = group || ((v.kind ?? m.kind) === 'spend' ? 'other' : '');
    if (await act(async () => { if (Object.keys(row).length) await edit('money', m.id, row); }, 'Saved')) at.close();
  };
  return (
    <li className="paid">
      <button className="entry" {...at.button}><span><b>{name}</b><small>{[kind !== name && kind, (m.note || kind) && m.category && c !== name.toLowerCase() && cap(c)].filter(Boolean).join(', ')}</small></span><strong>{m.kind === 'income' && '+'}{rupees(m.amount)}</strong><Icon of="next" size={16} /></button>
      {at.open && <form onSubmit={save} onKeyDown={at.keys} ref={settle}>
        <label className="long"><span>Note</span><input name="note" maxLength={1000} autoComplete="off" defaultValue={m.note} /></label>
        <label><span>Rupees</span><input name="amount" type="number" inputMode="decimal" min="0.01" max="9999999" step="any" required defaultValue={Number(m.amount)} /></label>
        <label><span>Category</span><input name="category" list={NAMES} maxLength={40} autoComplete="off" defaultValue={m.category} /></label>
        <label><span>Day</span><input name="day" type="date" max={m.day > d ? m.day : d} required defaultValue={m.day} /></label>
        <label><span>Type</span><select name="kind" defaultValue={m.kind}>{TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <div className="step"><button className="solid">Save</button><button type="button" className="bad" onClick={() => act(() => remove('money', m.id), 'Deleted. Undo it in Setup.')}>Delete</button><button type="button" className="quiet" onClick={at.close}>Cancel</button></div>
      </form>}
    </li>
  );
}

const LONG = 40;
function Entries({ rows, all, month, only, clear, act, d, at }) {
  const [more, setMore] = useState(false), list = [...rows].sort((a, b) => b.day.localeCompare(a.day) || (b.created_at ?? '').localeCompare(a.created_at ?? '') || a.id.localeCompare(b.id)), days = [...new Set((more ? list : list.slice(0, LONG)).map((m) => m.day))];
  const save = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([csv(all)], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = `money-${month}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  return (
    <section className="panel ledger" ref={at} aria-label="Entries">
      <header><h2 aria-live="polite">{only ? `${cap(only)}, ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}` : 'Entries'}</h2><div className="step">{only && <button onClick={clear}>Show all</button>}{all.length > 0 && <button className="quiet" onClick={save}>Download CSV</button>}</div></header>
      {rows.length === 0 && <p className="none">{only ? `Nothing spent on ${only} in ${named(month, { month: 'long' })}.` : month === d.slice(0, 7) ? 'Nothing logged this month. Type it above, or text Jarvis “spent 250 on lunch”.' : `Nothing logged in ${named(month)}.`}</p>}
      {days.map((x) => { const mine = list.filter((m) => m.day === x), out = mine.filter((m) => m.kind === 'spend'); return (
        <section key={x} className="on-day"><h3><span>{x === d ? 'Today' : x === shift(d, -1) ? 'Yesterday' : pretty(x, { weekday: 'short', day: 'numeric', month: 'short' })}</span>{out.length > 0 && <small>{rupees(out.reduce((n, m) => n + Number(m.amount), 0))} spent</small>}</h3>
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
  return (
    <>
      <Top title="Money"><div className="step which"><button className="round" aria-label="Month before" disabled={month <= oldest} onClick={() => go(monthBefore(month))}><Icon of="back" /></button><strong aria-live="polite">{named(month, { month: 'short', year: 'numeric' })}</strong><button className="round" aria-label="Month after" disabled={month >= now} onClick={() => go(monthBefore(month, -1))}><Icon of="next" /></button></div></Top>
      <Quick h={h} act={act} d={d} names={names} month={month} />
      <datalist id={NAMES}>{names.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="grid">
        <div className="stacked"><Month key={month} x={x} title={month === now ? 'This month' : named(month, { month: 'long' })} act={act} today={month === now ? Number(d.slice(8)) : new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()} />
          <Months six={lastMonths(h.money, now)} month={month} go={go} /></div>
        <Panel title="Where it went">
          {x.cats.length === 0 ? <p className="none">Categories appear once you’ve logged something.</p> : <ul className="list">{x.cats.map((c) => <Purse key={c.name} c={c} act={act} on={c.name === open} toggle={() => pick(c.name)} />)}</ul>}
          <details><summary>Budget for a category</summary><Form fields={[['category', 'Category', 'text', { list: NAMES, required: true, maxLength: 40, placeholder: free[0] }], ['amount', 'Rupees a month', 'number', { required: true, min: 1, max: 9999999 }]]} go={(v) => act(() => put('budgets', { category: clean(v.category), amount: v.amount }, 'category'), 'Budget saved')} label="Save budget" /></details>
        </Panel>
        <Entries key={`${month}${open}`} at={ledger} rows={open ? x.rows.filter((m) => m.kind === 'spend' && categoryOf(m) === open) : x.rows} all={x.rows} month={month} only={open} clear={() => setOnly(null)} act={act} d={d} />
      </div>
    </>
  );
}
