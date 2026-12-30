import React from 'react';
import { pretty, shift } from './hub';
import { Icon, Panel } from './parts';
import { about, cap, short, sums } from './spend.js';
import { Count } from './trained';
import { begun, eachMonth, kindOf, monthsOf, running, yearName, yearsWith } from './year.js';

const word = (month, o = { month: 'long' }) => pretty(`${month}-01`, o), and = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const QUARTER = (p) => { const [a, , c] = monthsOf(p); return `Q${p.slice(-1)}, ${word(a, { month: 'short' })} to ${word(c, { month: 'short' })}`; };
/** "Dec 2026", "Q3, Oct to Dec" or "FY 2026-27". */
export const periodName = (p) => (kindOf(p) === 'year' ? yearName(Number(p.slice(0, 4))) : kindOf(p) === 'quarter' ? QUARTER(p) : word(p, { month: 'short', year: 'numeric' }));
export const soFar = (p, d) => `${periodName(p)}${running(p, d) ? ', so far' : ''}`;

const plan = { rent: 'rent deposit', deposit: 'rent deposit', invest: 'invested' };
/** The three numbers this page is for: spent this month, left of the budget, saved this year. */
export function Now({ x, money, year, d, go, budget }) {
  const before = shift(`${d.slice(0, 7)}-01`, -1), then = sums(money.filter((m) => m.day.startsWith(before.slice(0, 7)) && m.day.slice(8) <= d.slice(8))).spent, left = x.budget ? Math.round(x.budget.amount) - Math.round(x.spent) : 0;
  const savedAs = year.savedAs.length > 1 ? and(year.savedAs.slice(0, 3).map((s) => `${about(s.amount)} ${plan[s.name] ?? s.name}`)) : '';
  return (
    <section className="panel now-money" aria-label="Right now">
      <button className="tell" onClick={() => go('month')}><span>Spent this month</span><strong><Count to={x.spent} show={about} /></strong><small>{then > 0 ? `${about(then)} by this day in ${word(before.slice(0, 7))}` : x.spent > 0 ? `${about(x.spent / Number(d.slice(8)))} a day` : 'Nothing yet'}</small></button>
      <button className="tell" {...budget.button}><span>{left < 0 ? 'Over the budget' : 'Left of the budget'}</span><strong className={left < 0 ? 'bad' : undefined}>{x.budget ? <Count to={Math.abs(left)} show={about} /> : 'Not set'}</strong><small>{!x.budget ? 'Tap to set one' : left > 0 ? `${about(Math.floor(left / x.days))} a day for ${x.days === 1 ? 'today' : `${x.days} days`}` : `of ${about(x.budget.amount)}`}</small></button>
      <button className="tell" onClick={() => go('saved')}><span>Saved this year</span><strong><Count to={year.saved} show={about} /></strong><small>{savedAs || `${year.name}, so far`}</small></button>
    </section>
  );
}

const Row = ({ name, of, className }) => <tr className={className}><th scope="row">{name}</th>{of.state === 'none' ? <td colSpan={5}>No data</td> : ['spent', 'saved', 'earned', 'back', 'cash'].map((k) => <td key={k}>{of[k] > 0 ? about(of[k]) : ''}</td>)}</tr>;
/** One financial year: its months as bars, its quarters under them, and the sums. Each of them can be tapped. */
export function Year({ y, money, d, period, go, turn }) {
  const top = Math.max(1, ...y.months.map((m) => m.spent)), whole = `${y.year}-fy`, years = yearsWith(money, d), later = years.some((x) => x > y.year), earlier = years.some((x) => x < y.year);
  return (
    <Panel title="Month by month" kind="year" side={(earlier || later) && <div className="step"><button className="round small" aria-label="Year before" disabled={!earlier} onClick={() => turn(-1)}><Icon of="back" size={20} /></button><button className="round small" aria-label="Year after" disabled={!later} onClick={() => turn(1)}><Icon of="next" size={20} /></button></div>}>
      <button className="entry whole" aria-pressed={period === whole} onClick={() => go(whole)}><span><b>{soFar(whole, d)}</b><small>{[y.earned > 0 && `${about(y.earned)} received`, y.back > 0 && `${about(y.back)} paid back`].filter(Boolean).join(', ') || 'Nothing received'}</small></span><strong>{about(y.spent)}</strong></button>
      <ol className="year-bars">{y.months.map((m, i) => {
        const says = m.state === 'later' ? 'still to come' : m.state === 'none' ? 'no data' : `${about(m.spent)} spent`;
        return <li key={m.month}><button className={m.state} style={{ '--i': i }} disabled={m.state === 'later'} aria-pressed={m.month === period} aria-label={`${word(m.month, { month: 'long', year: 'numeric' })}, ${says}`} title={`${word(m.month)}: ${says}`} onClick={() => go(m.month)}><b>{m.state === 'known' ? short(m.spent).slice(1) : m.state === 'none' ? '?' : ''}</b><i style={{ height: `${m.state === 'known' ? (m.spent / top) * 100 : 0}px` }} /><span>{word(m.month, { month: 'short' })}</span></button></li>;
      })}</ol>
      <ol className="quarters">{y.quarters.map((q) => <li key={q.period}><button disabled={!begun(q.period, d)} aria-pressed={q.period === period} aria-label={`${QUARTER(q.period)}, ${q.state === 'later' ? 'still to come' : `${about(q.spent)} spent`}`} onClick={() => go(q.period)}><small>{q.name}</small><b>{q.state === 'later' ? '' : short(q.spent)}</b></button></li>)}</ol>
      {y.missing.length > 0 && <p className="why">{y.missing.length > 5 ? `There’s no data for ${y.missing.length} months of this year.` : `There’s no data for ${and(y.missing.map((m) => word(m)))}.`}</p>}
      <details><summary>Show as a table</summary><div className="sums"><table><thead><tr><th>Month</th><th>Spent</th><th>Saved</th><th>Received</th><th>Paid back</th><th>Cash</th></tr></thead>
        <tbody>{y.quarters.filter((q) => q.state !== 'later').map((q) => <React.Fragment key={q.period}>{y.months.filter((m) => monthsOf(q.period).includes(m.month) && m.state !== 'later').map((m) => <Row key={m.month} name={word(m.month, { month: 'short' })} of={m} />)}<Row className="sum" name={q.name} of={q} /></React.Fragment>)}<Row className="sum" name="Year" of={y} /></tbody></table></div></details>
    </Panel>
  );
}

export const Shops = ({ list, name, on, pick }) => (
  <Panel title="Top shops" side={<small>{name}</small>}>
    {list.length === 0 ? <p className="none">The shops you pay the most appear here.</p> : <ul className="list shops">{list.map((x, i) => <li key={x.key} style={{ '--i': i }}><button className="entry" aria-pressed={on === x.key} onClick={() => pick(x)}><b>{x.name}</b><strong>{about(x.amount)}</strong><span className="track" aria-hidden="true"><i className="plain" style={{ width: `${(x.amount / list[0].amount) * 100}%` }} /></span><small>{x.count === 1 ? 'Once' : `${x.count} times, ${about(x.amount / x.count)} each`}</small></button></li>)}</ul>}
  </Panel>
);

/** What goes out by itself every month. It's worked out from the payments, so nobody has to keep a list. */
export const Repeats = ({ list, d, on, pick }) => {
  const day = (x) => pretty(x, { day: 'numeric', month: 'short' });
  return (
    <Panel title="Repeating payments" side={eachMonth(list) > 0 && <small>{about(eachMonth(list))} a month</small>}>
      {list.length === 0 ? <p className="none">A payment that comes back three months in a row appears here.</p> : <ul className="list shops">{list.map((x, i) => <li key={x.key} style={{ '--i': i }}><button className={`entry${x.stopped ? ' stopped' : ''}`} aria-pressed={on === x.key} onClick={() => pick(x)}><b>{x.name}</b><strong>{about(x.amount)}</strong><small>{[cap(x.category), x.stopped ? `last on ${day(x.last)}, so it seems to have stopped` : x.next < d ? `expected since ${day(x.next)}` : x.next === d ? 'expected today' : `next about ${day(x.next)}`].join(', ')}</small></button></li>)}</ul>}
    </Panel>
  );
};
