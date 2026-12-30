// node --test me/spend.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES, adds, ago, already, csv, guess, incoming, lastMonths, lastNight, latest, monthBefore, monthOf, quietly, rupees, short, spends, spent, unsorted, why } from './spend.js';

const d = '2026-12-29'; // a Tuesday
const is = (line, amount, category, note, day = d, past = []) => assert.deepEqual(spent(line, d, past), { kind: 'spend', amount, category, note, day }, line);
const no = (...lines) => lines.forEach((s) => assert.equal(spent(s, d), null, s));

test('an expense in a few words', () => {
  is('250 lunch', 250, 'food', 'Lunch');
  is('lunch 250', 250, 'food', 'Lunch');
  is('uber 180 yesterday', 180, 'travel', 'Uber', '2026-12-28');
  is('spent 1,200 on groceries', 1200, 'groceries', '');
  is('I just spent 90 on chai with Asha', 90, 'food', 'Chai with Asha');
  is('paid 500 for haircut', 500, 'skin', 'Haircut');
  is('bought shoes for 2,499', 2499, 'shopping', 'Shoes');
  is('paid rent 12000', 12000, 'rent', ''); is('gave mom 500', 500, 'family', 'Mom');
  is('dinner with Asha cost 900', 900, 'food', 'Dinner with Asha');
  is('paid 700 to Sam', 700, 'other', 'Sam');
  is('add 250 lunch', 250, 'food', 'Lunch'); is('train ticket 620', 620, 'travel', 'Train ticket'); is('gym 1500', 1500, 'gym', ''); is('paid income tax 12000', 12000, 'other', 'Income tax');
  is('got lunch from the cafe 250', 250, 'food', 'Lunch from the cafe'); is('paid electricity due 1450', 1450, 'bills', 'Electricity due'); is('phone recharge plan 299', 299, 'bills', 'Phone recharge plan');
  is('chai and samosa 60', 60, 'food', 'Chai and samosa'); is('dinner with mom and dad 900', 900, 'food', 'Dinner with mom and dad');
});
test('every way to write rupees', () => {
  for (const s of ['₹250 lunch', '₹ 250 lunch', 'Rs 250 lunch', 'rs.250 lunch', 'Rs250 lunch', '250rs lunch', 'INR 250 lunch', 'inr250 lunch', 'lunch 250/-', '250 rupees lunch', 'lunch 250 bucks', 'lunch ₹250']) is(s, 250, 'food', 'Lunch');
  is('1.2k groceries', 1200, 'groceries', ''); is('groceries 1.25K', 1250, 'groceries', '');
  is('₹1,20,000 laptop', 120000, 'other', 'Laptop'); is('paid 1.5 lakh for bike', 150000, 'travel', 'Bike');
  is('₹99.50 coffee', 99.5, 'food', 'Coffee'); is('₹10 toffee', 10, 'other', 'Toffee');
});
test('counts are not amounts', () => {
  is('bought 2 coffees for 300', 300, 'food', '2 coffees'); is('spent 250 on 3 coffees', 250, 'food', '3 coffees'); is('2 coffees 300', 300, 'food', '2 coffees'); is('1/2 kg paneer 120', 120, 'groceries', '1/2 kg paneer');
  is('milk 2 l 120', 120, 'groceries', 'Milk 2 l'); is('30 eggs 210', 210, 'groceries', '30 eggs'); is('movie Dune 2 400', 400, 'fun', 'Movie Dune 2');
  no('bought 3 shirts', 'spent 2 hours on the deck', 'spent 45 minutes on groceries', 'paid 5 people');
});
test('days that have been', () => {
  is('dinner 450 day before yesterday', 450, 'food', 'Dinner', '2026-12-27'); is('uber 180 3 days ago', 180, 'travel', 'Uber', '2026-12-26');
  is('spent 300 on petrol on sunday', 300, 'travel', 'Petrol', '2026-12-27'); is('paid 300 for petrol last tuesday', 300, 'travel', 'Petrol', '2026-12-22');
  is('lunch 250 24 dec', 250, 'food', 'Lunch', '2026-12-24'); is('dec 24 lunch 250', 250, 'food', 'Lunch', '2026-12-24'); is('lunch 250 on 24/12', 250, 'food', 'Lunch', '2026-12-24');
  assert.equal(spent('lunch 250 on 28 dec', '2027-01-02').day, '2026-12-28');
  no('lunch 250 on 31 feb', 'rent 12000 5 jan', 'rent 12000 tomorrow', 'movie 300 friday', 'lunch 250 next monday');
});
test('ordinary tasks are never money', () => no(
  'gym at 8', 'call Sam at 9:30', 'run 5 km', '3 eggs', 'plan the launch', 'gym at 8, call Sam at 9, plan the launch', 'lunch with Sam at 1', 'dinner at 8.30', 'dinner 20:30', 'lunch 12 with Sam', 'movie at 19', 'standup tomorrow at 9',
  'buy 2 packs of oats', 'buy milk 60', 'pay rent', 'pay rent 12000', 'pay ₹500 to Sam', 'book tickets 300', 'read 20 pages', 'read book 30', '30 push ups', 'bench 90 kg', 'bench 90', 'weight 72.5', 'slept 7 hours', '2 rotis and dal', 'had 3 eggs and 2 rotis',
  'call 9876543210', 'water 500 ml', 'water 500', '10k run', 'ran 10k', '8000 steps', 'oats 50 g', 'shake 330 kcal', 'review PR 1204', 'flat 302', 'meeting room 1204', 'electricity bill 1450 due friday', 'remind me to pay 500', 'how much did I spend on 250 lunches?',
  'train 45', 'train 12627', 'gym 45', 'new year party 2027', 'vitamin d 60000 iu', 'sun cream', 'got paid 45000', 'I will buy shoes for 2000', 'gym at 8, 250 lunch', 'dinner 8 pm 300', 'gym 8', 'chai 10', 'budget 6000 food', 'set my food budget to 6000', 'salary 45000', 'got 500 from Sam', 'saved 5000', 'refund 300 amazon', 'sip 5000', '250', '', '   ', 'lunch', '₹0 lunch', 'covid19 test', 'gate 6E 2134', 'dentist on friday 10am; pay rent thursday'));
test('on the Money page almost anything with a number counts', () => {
  const at = (s) => { const x = spent(s, d, [], true); return x && [x.amount, x.category, x.note, x.day]; };
  assert.deepEqual(at('chai 10'), [10, 'food', 'Chai', d]); assert.deepEqual(at('250'), [250, 'other', '', d]); assert.deepEqual(at('pay ₹500 to Sam'), [500, 'other', 'Sam', d]); assert.deepEqual(at('chai at 20'), [20, 'food', 'Chai', d]); assert.deepEqual(at('sun cream 300'), [300, 'other', 'Sun cream', d]);
  assert.deepEqual(at('keychain 60'), [60, 'other', 'Keychain', d]); assert.deepEqual(at('lunch 250 at 13:30'), [250, 'food', 'Lunch', d]); assert.deepEqual(at('movie 300 friday'), [300, 'fun', 'Movie', '2026-12-25']);
  for (const s of ['3 eggs', 'salary 45000', 'saved 5000', 'rent 12000 tomorrow', 'rent 12000 5 jan', 'food budget 6000', 'lunch', 'lunch 13:30', 'dinner 8 pm']) assert.equal(at(s), null, s);
  assert.match(why('salary 45000', d), /full form/); for (const s of ['rent 12000 tomorrow', 'rent 12000 5 jan', 'how much?']) assert.match(why(s, d), /already spent/, s); assert.match(why('food budget 6000', d), /Budgets/); assert.match(why('lunch', d), /amount/);
});
test('the category comes from the owner first', () => {
  const past = [{ kind: 'spend', category: 'eating out', note: 'Swiggy dinner' }, { kind: 'spend', category: 'food', note: 'Swiggy' }, { kind: 'spend', category: 'pets', note: 'Bruno food' }, { kind: 'save', category: 'x', note: 'Netflix' }, { kind: 'spend', category: '', note: 'Zomato' }];
  assert.equal(guess('Swiggy', past), 'eating out'); assert.equal(guess('Bruno vet', past), 'pets'); assert.equal(guess('pets toy', past), 'pets'); assert.equal(guess('Netflix', past), 'fun'); assert.equal(guess('Zomato', past), 'food');
  assert.equal(guess('Swiggy groceries', past), 'groceries'); assert.equal(guess('Something'), 'other'); assert.equal(guess('constructor'), 'other'); assert.equal(guess('ice cream'), 'food'); assert.equal(guess('Eating out with Asha', past), 'eating out');
  is('Bruno 400', 400, 'pets', 'Bruno', d, [{ kind: 'spend', category: 'pets', note: 'Bruno' }]); no('Bruno 400');
});
test('a shop that is known from email', () => {
  const past = [{ kind: 'spend', category: 'gifts', note: '', merchant: 'Rahul S' }, { kind: 'spend', category: '', note: '', merchant: 'Corner Store' }, { kind: 'spend', category: 'pets', note: 'Vet', merchant: 'Neha Clinic' }, { kind: 'spend', category: 'eating out', note: 'Zomato', merchant: null }];
  assert.equal(guess('Rahul', past), 'gifts'); assert.equal(guess('Neha', past), 'pets'); assert.equal(guess('vet', past), 'pets'); assert.equal(guess('Corner', past), 'other'); assert.equal(guess('Zomato', past), 'eating out'); assert.equal(guess('Rahul groceries', past), 'groceries');
  // What it was for says more than who was paid some other time, unless that is a shop from the list.
  past.push({ kind: 'spend', category: 'rent', note: '', merchant: 'Asha K' }, { kind: 'spend', category: 'work', note: '', merchant: 'Uber' });
  assert.deepEqual(['Asha', 'Chai with Asha', 'Dinner with Rahul', 'Movie with Rahul', 'Uber', 'Uber home with Asha', 'Cab with Asha'].map((s) => guess(s, past)), ['rent', 'food', 'food', 'fun', 'work', 'work', 'travel']);
});
test('a changed expense counts with its new words', () => {
  const was = { id: 1, kind: 'spend', category: 'pets', note: 'Bruno', merchant: '' }, now = { ...was, note: 'Vet' };
  assert.deepEqual([guess('Bruno', [was]), guess('Vet', [was]), guess('Bruno', [now]), guess('Vet', [now]), guess('Bruno', [was])], ['pets', 'other', 'other', 'pets', 'pets']);
});
test('learning and cash', () => {
  assert.ok(CATEGORIES.includes('learning') && CATEGORIES.includes('cash') && CATEGORIES.at(-1) === 'other');
  const at = (s, past = []) => { const x = spent(s, d, past, true); return [x.amount, x.category]; };
  assert.deepEqual(at('python course 999'), [999, 'learning']); assert.deepEqual(at('atm 2000'), [2000, 'cash']); assert.deepEqual(at('2000 cash withdrawal'), [2000, 'cash']);
  // It mostly says how something was paid, so anything else in the line counts first.
  assert.deepEqual(at('paid 300 cash for lunch'), [300, 'food']); assert.deepEqual(at('cash for auto 60'), [60, 'travel']); assert.deepEqual(at('300 cash to Rahul', [{ kind: 'spend', category: 'gifts', note: '', merchant: 'Rahul S' }]), [300, 'gifts']); assert.deepEqual(at('300 lunch', [{ kind: 'spend', category: 'cash', note: 'Cash for something' }]), [300, 'food']);
  no('atm 2000', 'cash 500', 'need cash 2000', 'cash for Sam 500'); // on Today these are still tasks
});
test('several in one line', () => {
  const at = (s, sure) => spends(s, d, [], sure).map((x) => [x.amount, x.note || x.category, x.day]);
  assert.deepEqual(at('250 lunch, 180 uber'), [[250, 'Lunch', d], [180, 'Uber', d]]); assert.deepEqual(at('spent 250 on lunch and 20 on tea'), [[250, 'Lunch', d], [20, 'Tea', d]]);
  for (const s of ['250 lunch, 180 uber yesterday', 'yesterday 250 lunch, 180 uber']) assert.deepEqual(at(s), [[250, 'Lunch', '2026-12-28'], [180, 'Uber', '2026-12-28']]);
  assert.deepEqual(at('250 lunch today, 180 uber yesterday'), [[250, 'Lunch', d], [180, 'Uber', '2026-12-28']]);
  assert.deepEqual(at('spent 1,200 on groceries, milk and eggs'), [[1200, 'Groceries, milk and eggs', d]]); assert.deepEqual(at('gym at 8, 250 lunch'), []); assert.deepEqual(at('250, 300', true), []);
});
test('a small amount beside another one', () => {
  const at = (s, sure) => spends(s, d, [], sure).map((x) => [x.amount, x.category, x.note]);
  assert.deepEqual(at('chai 20 and auto 60'), [[20, 'food', 'Chai'], [60, 'travel', 'Auto']]); assert.deepEqual(at('250 lunch, 20 chai'), [[250, 'food', 'Lunch'], [20, 'food', 'Chai']]);
  assert.deepEqual(at('lunch 250, chai 20, auto 60'), [[250, 'food', 'Lunch'], [20, 'food', 'Chai'], [60, 'travel', 'Auto']]);
  // Under ten rupees it's more likely a time, unless the whole page is about money.
  assert.deepEqual(at('dinner 250, movie 9'), [[250, 'food', 'Dinner, movie 9']]); assert.deepEqual(at('lunch 250, coffee 5'), [[250, 'food', 'Lunch, coffee 5']]);
  assert.deepEqual(at('100 lunch, 5 toffee', true), [[100, 'food', 'Lunch'], [5, 'other', 'Toffee']]); assert.deepEqual(at('5 toffee', true), [[5, 'other', 'Toffee']]);
});
test('a count behind an expense is not a second one', () => {
  const at = (s) => [false, true].map((sure) => spends(s, d, [], sure).map((x) => [x.amount, x.note || x.category])), both = (s, x) => assert.deepEqual(at(s), [x, x], s);
  both('spent 300 on 2 dosas and 1 coffee', [[300, '2 dosas and 1 coffee']]); both('spent 1,500 on shoes and 2 shirts', [[1500, 'Shoes and 2 shirts']]); both('spent 80 on 2 coffees and 3 idlis', [[80, '2 coffees and 3 idlis']]);
  both('spent 250 on lunch and 5 on parking', [[250, 'Lunch'], [5, 'Parking']]); both('bought 2 shirts 900, 1 cap 300', [[900, '2 shirts'], [300, '1 cap']]);
});
test('two amounts without a comma', () => {
  const at = (s) => spends(s, d, [], true).map((x) => [x.amount, x.note]);
  assert.deepEqual(at('250 lunch 180 uber'), [[250, 'Lunch'], [180, 'Uber']]); assert.deepEqual(at('lunch 250 + uber 180'), [[250, 'Lunch'], [180, 'Uber']]); assert.deepEqual(at('lunch 250 dinner 300'), [[250, 'Lunch'], [300, 'Dinner']]);
  assert.deepEqual(at('sunscreen spf 50 649'), [[649, 'Sunscreen spf 50']]); assert.deepEqual(at('2027 diary 350'), []); assert.match(why('2027 diary 350', d), /two amounts/);
});
test('the day, however it is said', () => {
  is('dinner 450 last night', 450, 'food', 'Dinner', '2026-12-28'); is('uber 180 2 days back', 180, 'travel', 'Uber', '2026-12-27'); is('bought movie tickets 600 for friday', 600, 'fun', 'Movie tickets for friday');
  assert.equal(spent('paid 700 for cab on 31st', '2027-01-02').day, '2026-12-31'); assert.equal(spent('rent 9000 on 1st', d, [], true).day, '2026-12-01'); assert.equal(spent('emi 4500 on 5th', d, [], true).day, '2026-12-05');
  // Not days at all.
  is('bought 1st class ticket 450', 450, 'other', '1st class ticket'); is('paid 500 for 2nd hand book', 500, 'other', '2nd hand book'); is('maid for 2nd floor 500', 500, 'bills', 'Maid for 2nd floor');
  no('rent 9000 on 1st'); // on Today this is a task for the coming 1st
});
test('money that comes in or is put away is not spent', () => {
  for (const s of ['mom gave me 2000', 'dad gave 5000', 'Ravi paid me 300', 'returned shoes 2499', '₹1,20,000 fd', 'fd 50000', 'ppf 1500', 'mutual fund 5000', 'mutual funds 5000', 'recurring deposit 2000', 'sip 5000', 'salary 45000', 'set my food budget to 6000']) { for (const sure of [false, true]) assert.deepEqual(spends(s, d, [], sure), [], s); assert.ok(incoming(s), s); }
  is('cab to mg rd 250', 250, 'travel', 'Cab to mg rd'); is('auto to brigade rd 80', 80, 'travel', 'Auto to brigade rd');
  for (const s of ['250 lunch', 'gym at 8', 'call dad', 'gave mom 500', 'cab to mg rd 250']) assert.ok(!incoming(s), s);
});
test('a time in a line about money that is gone', () => {
  is('paid 300 for movie at 9 pm', 300, 'fun', 'Movie'); is('spent 120 on auto at 9:30', 120, 'travel', 'Auto'); no('got train 12627 at 9 pm', 'got class at 9 in room 302', 'gave talk at 3 pm in room 204');
  is('paid 1.5 lac for bike', 150000, 'travel', 'Bike');
});
test('a month in numbers', () => {
  const m = (day, amount, category, kind = 'spend') => ({ id: day + amount, day, amount, category, kind, note: '' });
  const money = [m('2026-12-29', 1240, 'Food'), m('2026-12-02', 760.5, 'food'), m('2026-12-10', 500, ''), m('2026-12-10', 300, 'other'), m('2026-12-01', 5000, '', 'save'), m('2026-12-01', 45000, '', 'income'), m('2026-11-30', 999, 'food')];
  const x = monthOf(money, [{ category: '', amount: '4000.00' }, { category: 'food', amount: 2000 }, { category: 'fun', amount: 1000 }], '2026-12', d);
  assert.deepEqual([x.spent, x.saved, x.earned, x.left, x.days, Math.round(x.perDay)], [2800.5, 5000, 45000, 1199.5, 3, 400]);
  assert.deepEqual(x.cats.map((c) => [c.name, c.amount, c.left, c.count]), [['food', 2000.5, -0.5, 2], ['other', 800, null, 2], ['fun', 0, 1000, 0]]);
  const old = monthOf(money, [], '2026-11', d); assert.deepEqual([old.spent, old.left, old.days, old.perDay, old.cats[0].share], [999, null, 0, null, 1]);
  const none = monthOf([], [], '2026-12', d); assert.deepEqual([none.spent, none.cats, none.budget], [0, [], null]);
  assert.equal(monthOf(money, [{ category: '', amount: 2000 }], '2026-12', d).perDay, null);
});
test('months across a year', () => {
  assert.deepEqual([monthBefore('2027-01'), monthBefore('2027-01', 13), monthBefore('2026-12', 0), monthBefore('2026-12', -1)], ['2026-12', '2025-12', '2026-12', '2027-01']);
  assert.deepEqual(lastMonths([{ day: '2026-11-05', kind: 'spend', amount: 5 }], '2027-01', 3), [{ month: '2026-11', spent: 5, saved: 0, earned: 0 }, { month: '2026-12', spent: 0, saved: 0, earned: 0 }, { month: '2027-01', spent: 0, saved: 0, earned: 0 }]);
  assert.equal(monthOf([], [{ category: '', amount: 2900 }], '2028-02', '2028-02-29').days, 1);
});
test('a payment that waits for a category', () => {
  const m = (more) => ({ kind: 'spend', category: '', source: 'bank', ...more });
  assert.deepEqual([m(), m({ category: ' ' }), m({ category: null, source: 'shop' })].map(unsorted), [true, true, true]);
  // Typed by hand, sorted, money that came in, and rows from before payments came from email.
  assert.deepEqual([m({ source: '' }), m({ category: 'food' }), m({ kind: 'income' }), { kind: 'spend', category: '' }, m({ source: null })].map(unsorted), [false, false, false, false, false]);
  assert.deepEqual(monthOf([{ day: d, amount: 300, kind: 'spend', category: '', source: 'bank', merchant: 'Rahul S' }], [], '2026-12', d).cats.map((c) => [c.name, c.amount]), [['other', 300]]);
});
test('newest first', () => {
  const m = (id, day, at, created_at) => ({ id, day, at, created_at });
  const list = [m('a', '2026-12-28', '2026-12-28T18:00:00Z', '2026-12-29T09:00:00Z'), m('b', d, '2026-12-29T04:00:00Z', '2026-12-29T04:05:00Z'), m('c', d, null, '2026-12-29T08:00:00Z'), m('d', d, '2026-12-29T09:00:00Z', '2026-12-29T09:01:00Z'), m('f', '2026-12-01'), m('e', '2026-12-01')];
  assert.equal([...list].sort(latest).map((x) => x.id).join(''), 'dcbaef'); assert.equal([...list].reverse().sort(latest).map((x) => x.id).join(''), 'dcbaef');
});
test('what is typed may be here already from email', () => {
  const m = (id, merchant, amount, more) => ({ id, day: d, kind: 'spend', amount, category: '', note: '', merchant, source: 'bank', ...more }), at = (line, money) => already(spends(line, d, money, true), money).map((x) => x?.id ?? null);
  assert.deepEqual(at('250 dinner with Asha', [m(1, 'Swiggy', '250.00')]), [1]); assert.deepEqual(at('99.50 tea', [m(1, 'Chai Point', '99.50')]), [1]); assert.deepEqual(at('250', [m(1, '', 250)]), [1]);
  // Another amount or day, a note on it already, money received, typed by hand, and rows from before.
  assert.deepEqual(at('251 dinner', [m(1, 'Swiggy', 250)]), [null]); assert.deepEqual(at('250 dinner yesterday', [m(1, 'Swiggy', 250)]), [null]); assert.deepEqual(at('250 dinner', [m(1, 'Swiggy', 250, { note: 'With Asha' }), m(2, 'Swiggy', 250, { kind: 'income' }), m(3, '', 250, { source: '' }), { id: 4, day: d, kind: 'spend', amount: 250, category: '', note: '' }]), [null]);
  assert.deepEqual(at('250 dinner', [{ id: 5, day: d, kind: 'spend', amount: 250, source: 'shop' }]), [5]);
  // Each one is offered once. The shop's name decides first, then the category, whatever the order.
  const two = [m(1, 'Metro', 30, { category: 'travel' }), m(2, 'Meadow Bakery', 30, { category: 'food' })];
  for (const money of [two, [...two].reverse()]) { assert.deepEqual(at('30 something, 30 metro', money), [2, 1]); assert.deepEqual(at('30 auto, 30 tea', money), [1, 2]); assert.deepEqual(at('30 tea, 30 bakery', money), [1, 2]); }
  assert.deepEqual(at('30 bun, 30 tea, 30 juice', two).filter(Boolean).sort(), [1, 2]);
});
test('an amount said in round numbers is the payment it means', () => {
  const m = (id, merchant, amount, category = '', more) => ({ id, day: d, kind: 'spend', amount, category, note: '', merchant, source: 'bank', ...more }), at = (line, money) => already(spends(line, d, money, true), money).map((x) => x?.id ?? null);
  assert.deepEqual(at('707 airtel', [m(1, 'Airtel', '706.82', 'bills')]), [1]); assert.deepEqual(at('350 swiggy', [m(1, 'Swiggy', 349, 'food')]), [1]); assert.deepEqual(at('350 lunch', [m(1, 'Nagaraj Tea Stall', 349)]), [1]);
  // A round number needs more than being near, any other number has to be right, and the exact amount goes first.
  assert.deepEqual(at('350', [m(1, 'Nagaraj Tea Stall', 349)]), [null]); assert.deepEqual(at('350 auto', [m(1, 'Swiggy', 349, 'food')]), [null]); assert.deepEqual(at('352 swiggy', [m(1, 'Swiggy', 351, 'food')]), [null]); assert.deepEqual(at('360 swiggy', [m(1, 'Swiggy', 349, 'food')]), [null]);
  for (const l of [[m(1, 'Swiggy', 349, 'food'), m(2, 'Truffles', 350, 'food')], [m(2, 'Truffles', 350, 'food'), m(1, 'Swiggy', 349, 'food')]]) assert.deepEqual(at('350 swiggy', l), [2]);
});
test('last night’s dinner, written down in the morning', () => {
  const m = (id, amount, more) => ({ id, day: '2026-12-28', kind: 'spend', amount, category: 'food', note: '', merchant: 'Truffles', source: 'bank', ...more }), was = (line, money) => lastNight(spends(line, d, money, true)[0], money)?.id ?? null;
  assert.equal(was('460 dinner', [m(1, 460)]), 1); assert.equal(was('460 dinner', [m(1, 459)]), null); assert.equal(was('460 dinner', [m(1, 460, { note: 'With Asha' })]), null); assert.equal(was('460 dinner', [m(1, 460, { source: '' })]), null); assert.equal(was('460 dinner', [m(1, 460, { day: '2026-12-27' })]), null);
});
test('one lunch with a friend is about that payment', () => {
  const m = (merchant, category = '', note = '') => ({ merchant, category, note, kind: 'spend', source: 'bank' }), x = (line) => spends(line, d, [], true)[0], today = (line, to) => quietly(x(line), to);
  assert.deepEqual(today('450 lunch', m('Ravi Kumar')), { note: 'Lunch', category: 'food' }); assert.deepEqual(today('450 food', m('Ravi Kumar')), { note: 'Food', category: 'food' }); assert.deepEqual(today('450', m('Ravi Kumar')), {}); assert.deepEqual(today('450 swiggy', m('Swiggy')), { category: 'food' });
  // What is sorted keeps its category there. On the Money page the button says what will happen, so there it can change.
  assert.deepEqual(today('250 groceries', m('Swiggy', 'food')), { note: 'Groceries' }); assert.deepEqual(today('250 milk', m('Swiggy', 'food')), { note: 'Milk' }); assert.deepEqual(today('450 food', m('Swiggy', 'food')), {});
  assert.deepEqual(adds(x('250 groceries'), m('Swiggy', 'food')), { category: 'groceries' }); assert.deepEqual(adds(x('450 food'), m('Ravi Kumar'), 'fun'), { category: 'fun' });
});
test('how long ago', () => {
  const min = 60000; assert.deepEqual([-5 * min, 0, 59999, min, 59.9 * min, 60 * min, 47.9 * 60 * min, 48 * 60 * min, 9 * 1440 * min].map(ago), ['just now', 'just now', 'just now', '1 minute ago', '59 minutes ago', '1 hour ago', '47 hours ago', '2 days ago', '9 days ago']);
});
test('rupees for people', () => {
  assert.deepEqual([rupees(1240), rupees(99.5), rupees('120000.00'), rupees(0)], ['₹1,240', '₹99.50', '₹1,20,000', '₹0']);
  assert.deepEqual([short(950), short(999.7), short(9440), short(12440), short(99960), short(1240000), short(9999999), short(23400000)], ['₹950', '₹1k', '₹9.4k', '₹12k', '₹1L', '₹12.4L', '₹1Cr', '₹2.3Cr']);
});
test('a spreadsheet can’t be made to run anything', () => {
  const t = csv([{ day: '2026-12-29', kind: 'spend', category: '=1+1', note: '@SUM(A1), "x"', amount: '250.50' }, { day: '2026-12-01', kind: 'income', category: '', note: ' +91 98', amount: 5 }, { day: '2026-12-02', kind: 'save', category: '-x', note: 'two\nlines', amount: 7 }]);
  assert.equal(t, '\uFEFFDay,Type,Category,Note,Rupees,Shop or person,Came from\r\n2026-12-01,Received,,\' +91 98,5,,\r\n2026-12-02,Saved,\'-x,"two\nlines",7,,\r\n2026-12-29,Spent,\'=1+1,"\'@SUM(A1), ""x""",250.5,,\r\n');
  // A shop picks its own name, so that is not to be trusted either.
  const shop = (merchant, source = 'bank') => csv([{ day: d, kind: 'spend', category: 'food', note: '', amount: 5, merchant, source }]).split('\r\n').slice(1, -1).join('|');
  assert.deepEqual(['=HYPERLINK("http://x.test","Pay")', '+1', '-1', '@cmd', '\t=1', ' =1', 'Tea, "Sons" & Co', 'Chai Point'].map((x) => shop(x).split(',5,')[1]), ['"\'=HYPERLINK(""http://x.test"",""Pay"")",Bank', '\'+1,Bank', '\'-1,Bank', '\'@cmd,Bank', '\'\t=1,Bank', '\' =1,Bank', '"Tea, ""Sons"" & Co",Bank', 'Chai Point,Bank']);
  assert.equal(shop('', ''), `${d},Spent,food,,5,,`);
});
