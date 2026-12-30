// node --test me/money.test.mjs
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// The page's own code, loaded the way Vite does. Its cache stays out of node_modules, and every payment here is made up.
const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', appType: 'custom', cacheDir: path.join(os.tmpdir(), 'hq-test-money'), css: { postcss: { plugins: [] } }, resolve: { extensions: ['.jsx', '.js', '.json'] }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
after(() => vite.close());
globalThis.window = { location: { hash: '#money' }, matchMedia: () => ({ matches: true }) }; globalThis.matchMedia = window.matchMedia;
const { createElement } = await import('react'), { renderToStaticMarkup } = await import('react-dom/server'), { Money } = await vite.ssrLoadModule('/me/money.jsx'), { periodName, soFar } = await vite.ssrLoadModule('/me/year.jsx');

const D = '2026-12-30'; let n = 0;
const pay = (day, amount, category, merchant = '', kind = 'spend', more = {}) => ({ id: `p${String(++n).padStart(4, '0')}`, day, kind, amount: String(amount), category, note: '', merchant, source: 'bank', created_at: `${day}T10:00:00Z`, at: null, ...more });
const html = (money, budgets = [], more = {}) => renderToStaticMarkup(createElement(Money, { h: { money: [...money].sort((a, b) => b.day.localeCompare(a.day)), budgets: budgets.map(([category, amount], i) => ({ id: `b${i}`, category, amount: String(amount) })), devices: [], at: Date.parse(`${D}T12:00:00Z`), ...more }, d: D, act: async () => true }));
/** What can be read, without what is only for a screen reader or only for the eye. */
const text = (s) => s.replace(/<span class="only-heard"[^>]*>.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const part = (s, from, to) => { const i = s.indexOf(from); assert.ok(i >= 0, `${from} is missing in: ${s.slice(0, 500)}`); const j = to ? s.indexOf(to, i) : s.length; assert.ok(j > i, `${to} is missing after ${from}`); return s.slice(i, j); };

const some = [pay('2026-12-30', 250, 'food', 'Bakery'), pay('2026-12-01', 12000, 'rent', 'Room Owner'), pay('2026-12-02', 2000, 'cash', 'Cash'), pay('2026-12-01', 40000, 'salary', 'Works', 'income'), pay('2026-12-03', 600, 'friends', 'Friend A', 'income'), pay('2026-11-10', 700, 'food', 'Bakery'), pay('2026-11-30', 90, 'food', 'Bakery'), pay('2026-12-11', 3000, 'invest', 'Fund', 'save'), pay('2026-05-04', 9000, 'deposit', 'Room Owner', 'save'), pay('2026-05-04', 1500.5, 'shopping', 'Store')];

test('first come the month, what is left of the budget and what was saved this year', () => {
  const top = text(part(html(some, [['', 15000]]), 'now-money', 'say quick')); assert.match(top, /Spent this month .*₹12,250 .*₹790 by this day in November .*Left of the budget .*₹2,750 .*₹1,375 a day for 2 days .*Saved this year .*₹12,000 .*₹9,000 rent deposit and ₹3,000 invested/);
  assert.match(text(part(html(some, [['', 12000]]), 'now-money', 'say quick')), /Over the budget .*₹250/); assert.match(text(part(html(some), 'now-money', 'say quick')), /Left of the budget Not set Tap to set one/);
});
test('cash, own money put away and what friends paid back are not spent, and the page says so', () => {
  const month = text(part(html(some), '>This month<', 'Month by month')); assert.match(month, /₹12,250 spent/); assert.match(month, /Received ₹40,000/); assert.match(month, /Paid back ₹600/); assert.match(month, /Saved ₹3,000/); assert.match(month, /Cash taken out ₹2,000/); assert.match(month, /aren’t counted as received or spent/);
  const went = text(part(html(some), 'Where it went', '>This month<')); assert.match(went, /Rent ₹12,000/); assert.match(went, /Food ₹250/); assert.doesNotMatch(went, /Cash|Friends|Invest/);
});
test('the financial year so far, with the months that have no data', () => {
  const y = part(html(some), 'Month by month', 'Top shops'), t = text(y); assert.match(t, /FY 2026-27, so far/); assert.match(t, /There’s no data for 6 months of this year/); assert.match(y, /aria-label="January 2027, still to come"/); assert.match(y, /aria-label="April 2026, no data"/); assert.match(y, /aria-label="May 2026, ₹1,501 spent"/);
  assert.match(t, /Apr No data/); assert.match(t, /Q1 ₹1,501 ₹9,000/); assert.match(t, /Year ₹14,541 ₹12,000 ₹40,000 ₹600 ₹2,000/);
  assert.deepEqual([periodName('2026-12'), periodName('2026-q3'), periodName('2026-fy'), soFar('2025-fy', D), soFar('2026-fy', D)], ['Dec 2026', 'Q3, Oct to Dec', 'FY 2026-27', 'FY 2025-26', 'FY 2026-27, so far']);
});
test('where a payment came from can be seen, and what nobody sorted waits at the top', () => {
  const s = html([pay('2026-12-30', 45, '', 'Kiosk', 'spend', { source: 'shop' }), pay('2026-12-29', 60, 'food', 'Bakery'), pay('2026-12-28', 70, 'food', '', 'spend', { source: '', note: 'tea' })]), list = part(s, 'ledger');
  assert.match(text(s), /To sort 1 payment/); assert.equal(list.split('From your bank. ').length, 2); assert.equal(list.split('From email. ').length, 2); assert.match(text(list), /Kiosk Not sorted yet ₹45/); assert.match(text(list), /3 payments, ₹175 spent/);
});
test('names from the bank are only ever text', () => {
  const s = html([pay('2026-12-30', 45, 'food', '<img src=x onerror=alert(1)>', 'spend', { note: '"><script>x</script>' })]); assert.doesNotMatch(s, /<img|<script/); assert.match(s, /&lt;script&gt;/);
});
test('a page without any payment says so and shows no odd numbers', () => {
  const t = text(html([])); for (const x of ['Nothing yet', 'Not set', 'Categories appear once', 'The shops you pay the most appear here', 'comes back three months in a row', 'Nothing logged this month']) assert.ok(t.includes(x), x); assert.doesNotMatch(t, /NaN|undefined|Infinity|null/);
});
test('a long list starts with 40 and says how many there are', () => {
  const s = html(Array.from({ length: 300 }, (_, i) => pay('2026-12-20', i + 1, 'food', `Shop ${i}`))); assert.equal(s.split('class="paid"').length - 1, 40); assert.match(text(s), /300 payments, ₹45,150 spent/); assert.match(text(s), /200 more of 300/);
});
