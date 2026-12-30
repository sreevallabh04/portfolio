// The financial year, 1 April to 31 March, with its quarters and months. Also what repeats, who got the most, and the search on the Money page.
import { shift } from './hub-days.js';
import { cameBack, categoryOf, isCash, monthBefore, sums, total } from './spend.js';

const two = (n) => String(n).padStart(2, '0');
/** The year in which the financial year of a day began: 2026 for 1 April 2026 and for 31 March 2027. */
export const yearFrom = (day) => Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) < 4 ? 1 : 0);
/** The first day of payments that this page needs: the whole financial year before this one, and never less than 400 days. */
export const since = (d) => [shift(d, -400), `${yearFrom(d) - 1}-04-01`].sort()[0];
export const yearName = (y) => `FY ${y}-${two((y + 1) % 100)}`;
export const monthsIn = (y) => Array.from({ length: 12 }, (_, i) => `${y + (i > 8 ? 1 : 0)}-${two(((i + 3) % 12) + 1)}`);
const QUARTERS = ['Apr to Jun', 'Jul to Sep', 'Oct to Dec', 'Jan to Mar'];

/** A stretch of time on the page: a month "2026-12", a quarter "2026-q3" or a whole year "2026-fy", both named after the year they began in. */
export const kindOf = (p) => (p.endsWith('fy') ? 'year' : /q\d$/.test(p) ? 'quarter' : 'month');
export const yearOfPeriod = (p) => (kindOf(p) === 'month' ? yearFrom(`${p}-01`) : Number(p.slice(0, 4)));
export function monthsOf(p) { const kind = kindOf(p); if (kind === 'month') return [p]; const all = monthsIn(Number(p.slice(0, 4))), q = Number(p.slice(-1)); return kind === 'year' ? all : all.slice(q * 3 - 3, q * 3); }
export const rowsIn = (money, p) => { const own = new Set(monthsOf(p)); return money.filter((m) => own.has(m.day.slice(0, 7))); };
/** The stretch before or after, of the same kind. */
export function step(p, n) {
  const kind = kindOf(p); if (kind === 'month') return monthBefore(p, -n); const y = Number(p.slice(0, 4)); if (kind === 'year') return `${y + n}-fy`;
  const i = y * 4 + Number(p.slice(-1)) - 1 + n; return `${Math.floor(i / 4)}-q${(i % 4) + 1}`;
}
/** It hasn't ended yet, so its sums are only "so far". */
export const running = (p, d) => monthsOf(p).includes(d.slice(0, 7));
export const begun = (p, d) => monthsOf(p)[0] <= d.slice(0, 7);

/**
 * One financial year in numbers. A month is "later" while it is still to come, and "none" when it's over or running and nothing is known about it:
 * that isn't the same as nothing spent.
 */
export function yearOf(money, y, d) {
  const now = d.slice(0, 7), by = new Map(monthsIn(y).map((m) => [m, []])); for (const m of money) by.get(m.day.slice(0, 7))?.push(m);
  const months = [...by].map(([month, rows]) => ({ month, state: month > now ? 'later' : rows.length ? 'known' : 'none', ...sums(rows) }));
  const quarters = QUARTERS.map((words, i) => { const own = months.slice(i * 3, i * 3 + 3); return { period: `${y}-q${i + 1}`, name: `Q${i + 1}`, words, state: own.every((m) => m.state === 'later') ? 'later' : own.some((m) => m.state === 'known') ? 'known' : 'none', ...sums(own.flatMap((m) => by.get(m.month))) }; });
  const saved = new Map(); for (const m of [...by.values()].flat()) if (m.kind === 'save') saved.set(categoryOf(m), (saved.get(categoryOf(m)) ?? 0) + Number(m.amount));
  return { year: y, name: yearName(y), soFar: yearFrom(d) === y, months, quarters, missing: months.filter((m) => m.state === 'none').map((m) => m.month), ...sums([...by.values()].flat()), savedAs: [...saved].map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 })).sort((a, b) => b.amount - a.amount) };
}
/** The financial years that anything is known about, and always the running one. */
export const yearsWith = (money, d) => [...new Set([yearFrom(d), ...money.map((m) => yearFrom(m.day))])].sort((a, b) => a - b);

const shopKey = (m) => (m.merchant ?? '').trim().toLowerCase();
/** Rent, family and friends aren't shops, however much they get. */
const NO_SHOP = new Set(['rent', 'family', 'friends']);
/** Who got the most, the biggest first. */
export function topShops(rows, n = 8) {
  const by = new Map(); for (const m of rows) { const k = shopKey(m); if (!k || m.kind !== 'spend' || isCash(m) || NO_SHOP.has(categoryOf(m))) continue; by.set(k, [...(by.get(k) ?? []), m]); }
  return [...by].map(([key, list]) => ({ key, name: list[0].merchant, amount: total(list), count: list.length })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)).slice(0, n);
}

const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000), alike = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 0.1;
/** The same day a month later, or the last one of a shorter month. */
const monthAfter = (day) => { const next = monthBefore(day.slice(0, 7), -1), last = new Date(Date.UTC(Number(next.slice(0, 4)), Number(next.slice(5)), 0)).getUTCDate(); return `${next}-${two(Math.min(Number(day.slice(8)), last))}`; };
/** A month has 28 to 31 days, and a payment can be a few days early or late. One month may be left out. */
const monthly = (n) => (n >= 25 && n <= 36) || (n >= 53 && n <= 68);
/**
 * What goes out about once a month, for nearly the same amount, to the same name: at least three times, and with no more than one month left out in a row.
 * A shop that is paid all the time isn't one, even if two metro rides a month apart cost the same: others to it may be as many as the row has, not more.
 * It has stopped when the next one is more than ten days late, and half a year later nobody needs to know any more.
 */
export function repeating(money, d) {
  const by = new Map(); for (const m of money) { const k = shopKey(m); if (k && m.kind !== 'income' && !isCash(m)) by.set(k, [...(by.get(k) ?? []), m]); }
  const out = [];
  for (const [key, list] of by) {
    const left = [...list].sort((a, b) => b.day.localeCompare(a.day));
    // The newest payment starts a row, and each one before it has to be a month away and cost about the same.
    while (left.length > 2) {
      const row = [left.shift()]; for (const m of [...left]) { const last = row.at(-1); if (alike(Number(m.amount), Number(last.amount)) && monthly(gap(m.day, last.day))) { row.push(m); left.splice(left.indexOf(m), 1); } }
      if (row.length < 3 || row[0].day < shift(d, -183) || list.filter((m) => m.day >= row.at(-1).day && m.day <= row[0].day).length > row.length * 2) continue; const next = monthAfter(row[0].day);
      out.push({ key: `${key}|${row[0].id}`, shop: key, name: row[0].merchant, category: categoryOf(row[0]), kind: row[0].kind, amount: Number(row[0].amount), times: row.length, last: row[0].day, next, stopped: shift(next, 10) < d, ids: row.map((m) => m.id) });
    }
  }
  return out.sort((a, b) => a.stopped - b.stopped || b.amount - a.amount || a.name.localeCompare(b.name));
}
export const eachMonth = (list) => Math.round(list.filter((x) => !x.stopped && x.kind === 'spend').reduce((n, x) => n + x.amount, 0) * 100) / 100;

const plain = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
/** Every word has to be somewhere: in the name, the note, the category or the day. A number is an amount, with or without its paise and commas. */
export function search(money, typed) {
  const words = plain(typed).replace(/(\d),(?=\d)/g, '$1').replace(/₹/g, ' ').split(/\s+/).filter(Boolean); if (!words.length) return money;
  return money.filter((m) => { const text = ` ${[m.merchant, m.note, categoryOf(m), m.day, m.kind === 'income' ? 'received' : m.kind === 'save' ? 'saved' : 'spent'].map(plain).join(' ')} `, amount = Number(m.amount); return words.every((w) => (/^\d+(?:\.\d+)?$/.test(w) ? amount === Number(w) || Math.floor(amount) === Number(w) || (w.length > 3 && text.includes(w)) : text.includes(w))); });
}
export const SHOW = [['', 'All'], ['spend', 'Spent'], ['income', 'Received'], ['back', 'Paid back'], ['save', 'Saved'], ['cash', 'Cash']];
/** The payments of one sort. "Received" is what came in for good, and "Paid back" what friends and shops gave back. */
export const only = (rows, what) => (!what ? rows : rows.filter((m) => (what === 'cash' ? isCash(m) : what === 'back' ? cameBack(m) : m.kind === what && !isCash(m) && !cameBack(m))));
