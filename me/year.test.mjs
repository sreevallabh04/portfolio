// The financial year on the Money page. All payments here are made up.
import test from 'node:test'; import assert from 'node:assert/strict';
import { begun, eachMonth, kindOf, monthsIn, monthsOf, only, repeating, rowsIn, running, search, since, step, topShops, yearFrom, yearName, yearOf, yearOfPeriod, yearsWith } from './year.js';
import { cameBack, isCash, monthOf, partOf, sums } from './spend.js';
let n = 0; const m = (day, amount, category = 'food', kind = 'spend', more = {}) => ({ id: `r${String(++n).padStart(4, '0')}`, day, kind, amount: String(amount), category, note: '', merchant: '', source: 'bank', created_at: `${day}T00:00:00Z`, ...more });

test('31 March belongs to the old financial year and 1 April to the new one', () => {
  assert.deepEqual(['2027-03-31', '2027-04-01', '2026-12-30', '2026-01-01'].map(yearFrom), [2026, 2027, 2026, 2025]); assert.deepEqual([2026, 2029, 2099].map(yearName), ['FY 2026-27', 'FY 2029-30', 'FY 2099-00']);
  assert.deepEqual([monthsIn(2026)[0], monthsIn(2026)[8], monthsIn(2026)[9], monthsIn(2026)[11], monthsIn(2026).length], ['2026-04', '2026-12', '2027-01', '2027-03', 12]);
  const money = [m('2027-03-31', 10), m('2027-04-01', 20), m('2026-03-31', 40), m('2026-04-01', 80)]; assert.equal(yearOf(money, 2026, '2027-04-01').spent, 90); assert.equal(yearOf(money, 2027, '2027-04-01').spent, 20); assert.equal(yearOf(money, 2025, '2027-04-01').spent, 40);
  assert.deepEqual(yearsWith(money, '2027-04-01'), [2025, 2026, 2027]); assert.deepEqual(yearsWith([], '2026-12-30'), [2026]);
});
test('the page needs all of the year before, also late in this one', () => {
  assert.deepEqual(['2026-12-30', '2027-03-31', '2027-04-01', '2028-03-31'].map(since), ['2025-04-01', '2025-04-01', '2026-02-25', '2026-04-01']);
});
test('months, quarters and the year add up, and the year is only so far', () => {
  const money = [m('2026-04-01', 0.1), m('2026-05-31', 0.2), m('2026-07-01', 100.55), m('2026-12-30', 9.45), m('2026-12-01', 4100, 'invest', 'save'), m('2026-05-01', 900, 'deposit', 'save'), m('2026-12-01', 30000, 'salary', 'income'), m('2026-12-02', 400, 'friends', 'income'), m('2026-12-02', 50, 'refund', 'income'), m('2026-12-03', 2000, 'cash')], y = yearOf(money, 2026, '2026-12-30');
  assert.deepEqual([y.spent, y.saved, y.earned, y.back, y.cash, y.soFar, y.name], [110.3, 5000, 30000, 450, 2000, true, 'FY 2026-27']); assert.deepEqual(y.quarters.map((q) => q.spent), [0.3, 100.55, 9.45, 0]); assert.deepEqual(y.quarters.map((q) => q.state), ['known', 'known', 'known', 'later']);
  assert.equal(Math.round(y.months.reduce((s, x) => s + x.spent * 100, 0)), 11030); assert.deepEqual(y.savedAs, [{ name: 'invest', amount: 4100 }, { name: 'deposit', amount: 900 }]); assert.equal(yearOf(money, 2026, '2027-04-01').soFar, false);
});
test('a month without data is missing, not a month without spending, and one that is still to come is neither', () => {
  const y = yearOf([m('2026-06-03', 5), m('2026-09-03', 5)], 2026, '2026-10-02'); assert.deepEqual(y.missing, ['2026-04', '2026-05', '2026-07', '2026-08', '2026-10']); assert.deepEqual(y.months.slice(6).map((x) => x.state), ['none', 'later', 'later', 'later', 'later', 'later']); assert.equal(y.quarters[3].state, 'later'); assert.equal(yearOf([], 2025, '2026-10-02').missing.length, 12);
});
test('a stretch of time knows its months, what comes before and after it, and whether it has begun', () => {
  assert.deepEqual(monthsOf('2026-q4'), ['2027-01', '2027-02', '2027-03']); assert.deepEqual([kindOf('2026-fy'), kindOf('2026-q1'), kindOf('2026-12')], ['year', 'quarter', 'month']); assert.deepEqual([step('2026-q4', 1), step('2026-q1', -1), step('2026-fy', 1), step('2026-12', 1), step('2027-01', -1)], ['2027-q1', '2025-q4', '2027-fy', '2027-01', '2026-12']);
  assert.deepEqual([yearOfPeriod('2027-02'), yearOfPeriod('2026-q4')], [2026, 2026]); assert.deepEqual([running('2026-q3', '2026-12-30'), running('2026-q2', '2026-12-30'), begun('2026-q4', '2026-12-30'), begun('2026-q4', '2027-01-01')], [true, false, false, true]);
  assert.equal(rowsIn([m('2027-01-01', 1), m('2026-12-31', 1)], '2026-q4').length, 1);
});
test('cash and money that came back are no spending and no income', () => {
  const rows = [m('2026-12-01', 100), m('2026-12-01', 2000, 'Cash '), m('2026-12-01', 60, 'Refund', 'income'), m('2026-12-01', 70, 'friends', 'income'), m('2026-12-01', 80, 'friends'), m('2026-12-01', 9, '', 'income')]; assert.deepEqual(sums(rows), { spent: 180, saved: 0, earned: 9, back: 130, cash: 2000 });
  assert.deepEqual([rows.filter(isCash).length, rows.filter(cameBack).length], [1, 2]); const x = monthOf(rows, [{ category: '', amount: 1000 }], '2026-12', '2026-12-30'); assert.deepEqual([x.left, x.cats.map((c) => c.name)], [820, ['food', 'friends']]); assert.deepEqual([partOf(rows).days, partOf(rows).budget], [0, null]);
  assert.deepEqual(['', 'spend', 'income', 'back', 'save', 'cash'].map((k) => only(rows, k).length), [6, 2, 1, 2, 0, 1]);
});
test('top shops: the biggest first, whatever the capitals, without rent, family, friends and cash', () => {
  const to = (merchant, amount, category, kind) => m('2026-12-01', amount, category, kind, { merchant }), t = topShops([to('Zepto', 100, 'groceries'), to('zepto', 50.5, 'groceries'), to('Cafe', 120), to('Landlady', 9000, 'rent'), to('Mum', 900, 'family'), to('Ravi', 800, 'friends'), to('ATM', 700, 'cash'), to('', 600), to('Zepto', 40, 'refund', 'income'), to('Kiosk', 5)], 2);
  assert.deepEqual(t, [{ key: 'zepto', name: 'Zepto', amount: 150.5, count: 2 }, { key: 'cafe', name: 'Cafe', amount: 120, count: 1 }]);
});
test('repeating: about once a month and about the same amount, also when the month is short or one is left out', () => {
  const at = (merchant, list, category = 'bills', kind = 'spend') => list.map(([day, amount]) => m(day, amount, category, kind, { merchant }));
  const money = [...at('Landlady', [['2026-08-31', 9400], ['2026-09-30', 9400], ['2026-10-30', 9400], ['2026-11-30', 9400]], 'rent'), ...at('Films', [['2026-05-02', 260], ['2026-07-06', 260], ['2026-08-06', 260]]), ...at('Fund', [['2026-10-11', 2200], ['2026-11-11', 2200], ['2026-12-11', 2200]], 'invest', 'save'), ...at('Tea', [['2026-10-01', 20], ['2026-10-02', 20], ['2026-10-03', 20], ['2026-10-04', 20]]), ...at('Shop', [['2026-10-01', 100], ['2026-11-01', 900], ['2026-12-01', 40]]), ...at('Twice', [['2026-11-01', 50], ['2026-12-01', 50]]), ...at('Music', [['2026-10-22', 77], ['2026-11-22', 77], ['2026-12-22', 77], ['2026-12-23', 400]]), ...at('Pay', [['2026-10-01', 9], ['2026-11-01', 9], ['2026-12-01', 9]], 'salary', 'income')], r = repeating(money, '2026-12-30');
  assert.deepEqual(r.map((x) => [x.name, x.amount, x.times, x.next, x.stopped]), [['Landlady', 9400, 4, '2026-12-30', false], ['Fund', 2200, 3, '2027-01-11', false], ['Music', 77, 3, '2027-01-22', false], ['Films', 260, 3, '2026-09-06', true]]); assert.equal(eachMonth(r), 9477);
  assert.equal(repeating(at('Rent', [['2026-11-30', 10], ['2026-12-31', 10], ['2027-01-31', 10]]), '2027-02-01')[0].next, '2027-02-28'); assert.deepEqual(repeating([], '2026-12-30'), []);
});
test('repeating: a shop that is paid all the time is no subscription, and one that ended long ago is gone', () => {
  const rides = [7, 8, 9, 10, 11, 12].flatMap((month) => [2, 9, 16, 23].map((n) => m(`2026-${String(month).padStart(2, '0')}-${String(n).padStart(2, '0')}`, 40, 'travel', 'spend', { merchant: 'Metro' }))); assert.deepEqual(repeating(rides, '2026-12-30'), []);
  const store = ['2026-10-15', '2026-11-15', '2026-12-15'].flatMap((day, i) => [m(day, 95, 'fun', 'spend', { merchant: 'Apps' }), m(day, 300 + i * 200, 'fun', 'spend', { merchant: 'Apps' })]); assert.deepEqual(repeating(store, '2026-12-30').map((x) => [x.amount, x.times]), [[95, 3]]);
  const old = ['2026-03-05', '2026-04-05', '2026-05-05'].map((day) => m(day, 260, 'fun', 'spend', { merchant: 'Films' })); assert.equal(repeating(old, '2026-07-01')[0].stopped, true); assert.deepEqual(repeating(old, '2026-12-30'), []);
});
test('search finds a name, a note, a category or an amount, and every word has to fit', () => {
  const rows = [m('2026-12-01', 1250.5, 'food', 'spend', { merchant: 'Café Ünal', note: 'With Asha' }), m('2026-12-02', 1250, 'travel', 'spend', { merchant: 'Metro' }), m('2026-11-02', 60, '', 'income')], f = (s) => search(rows, s).map((x) => rows.indexOf(x));
  assert.deepEqual([f('cafe'), f('ASHA food'), f('asha travel'), f('1250'), f('1,250.50'), f('₹60'), f(''), f('received'), f('2026-11'), f('6')], [[0], [0], [], [0, 1], [0], [2], [0, 1, 2], [2], [2], []]);
});
