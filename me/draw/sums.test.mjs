// node --test me/draw/sums.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { make } from '../view.js';
import { USES, Wrong, parse, unitOf, use, work, written } from './sums.js';

const near = (a, b, by = 1) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), does = (t, v = {}) => work(parse(t, Object.keys(v)), (k) => v[k]).v, unit = (t, v) => work(parse(t, Object.keys(v)), (k) => v[k]).unit;
test('money, against what the calculators of banks and funds say', () => {
  near(use('sip', { monthly: 10000, rate: 12, years: 10 }), 2323391); near(use('sip', { monthly: 5000, rate: 12, years: 20 }), 4995740, 5); near(use('lump', { amount: 100000, rate: 10, years: 3 }), 133100);
  near(use('fd', { amount: 100000, rate: 7, years: 5 }), 141478); near(use('rd', { monthly: 1000, rate: 6.5, years: 5 }), 70991); near(use('emi', { amount: 5000000, rate: 8.5, years: 20 }), 43391); near(use('paid', { monthly: 5000, years: 20 }), 1200000); near(use('inflate', { amount: 100000, rate: 6, years: 10 }), 179085);
  near(use('sip', { monthly: 1000, rate: 0, years: 2 }), 24000); near(use('emi', { amount: 1200, rate: 0, years: 1 }), 100); near(use('rd', { monthly: 100, rate: 0, years: 1 }), 1200); assert.equal(use('sip', { monthly: 1000, rate: 12, years: 0 }), 0);
});
test('a line of savings only goes up, also between two months', () => { let was = -1; for (let y = 0; y <= 5; y += 0.03) { const v = use('sip', { monthly: 1000, rate: 12, years: y }); assert.ok(v > was, `${y}`); was = v; } });
test('sport and food', () => {
  near(use('pace', { km: 10, minutes: 55 }), 5.5, 1e-9); near(use('finish', { km: 21.0975, pace: 6 }), 126.585, 1e-9); near(use('bmi', { kg: 72, cm: 180 }), 22.22, 0.01); near(use('kcal', { protein: 100, carbs: 200, fat: 50 }), 1650, 0); near(use('percent', { part: 30, whole: 40 }), 75, 1e-9);
  assert.equal(use('one_rm', { kg: 100, reps: 1 }), 100); assert.equal(use('one_rm', { kg: 100, reps: 30 }), null);
});
test('one-rep max by the same table as the training pages', () => {
  const d = '2026-12-30'; for (let reps = 1; reps <= 20; reps++) { const h = { workouts: [{ id: 'a', title: 'Push', started: `${d}T07:00:00`, ended: `${d}T08:00:00`, exercises: [{ name: 'Row (Cable)', sets: [{ type: 'normal', kg: 80, reps }] }] }], foods: [], measures: [], habits: [], money: [], studies: [], items: [], targets: {} }; near(make({ show: ['lift:Row (Cable)'], days: 30 }, h, d).blocks[0].points[0].y, use('one_rm', { kg: 80, reps }), 0.01); }
});
test('what can’t be worked out is nothing', () => { assert.equal(use('percent', { part: 1, whole: 0 }), null); assert.equal(use('sip', { monthly: 1, rate: 1 }), null); assert.equal(use('constructor', {}), null); assert.equal(use('pace', { km: 0, minutes: 3 }), null); assert.ok(Object.values(USES).every((u) => u.needs.length && typeof u.unit === 'string')); });

test('formulas', () => {
  assert.equal(does('2+3*4'), 14); assert.equal(does('(2+3)*4'), 20); assert.equal(does('2^3^2'), 512); assert.equal(does('-2^2'), -4); assert.equal(does('2^-1'), 0.5); assert.equal(does('10-4-3'), 3); assert.equal(does('max(1, 5, 3)-min(2,1)'), 4); assert.equal(does('round(2.6)+floor(2.6)'), 5); assert.equal(does('sqrt(16)*ln(exp(2))'), 8); assert.equal(does('.5*4'), 2);
  const v = { worth: { v: 50, unit: '₹' }, paid: { v: 20, unit: '₹' }, 'fund-more': { v: 7, unit: '' }, max: { v: 3, unit: '' }, years: { v: 4, unit: 'years' } }; assert.equal(does('worth-paid', v), 30); assert.equal(does('fund-more-max', v), 4); assert.equal(does('max(max, 1)', v), 3); assert.equal(does('worth - 2*paid', v), 10);
  assert.equal(unit('worth-paid', v), '₹'); assert.equal(unit('worth/paid', v), ''); assert.equal(unit('worth*years', v), '₹'); assert.equal(unit('worth*1.1', v), '₹'); assert.equal(unit('(worth-paid)/paid*100', v), '');
});
test('nothing but a formula gets through', () => {
  for (const t of ['', ' ', '1+', '(1', '1)', '2 3', 'alert(1)', 'x', 'constructor', 'min', 'min()', 'sqrt(1,2)', '1;2', 'a=1', '"a"', '`1`', '[1]', '{1}', 'this', '1..2', '__proto__', '1'.repeat(121), `${'('.repeat(50)}1${')'.repeat(50)}`, `${'-'.repeat(100)}1`, 5, null, {}]) assert.throws(() => parse(t, ['a']), Wrong, String(t));
});

test('numbers the Indian way, on the screen and said', () => {
  const both = (n, u) => [written(n, u), written(n, u, 'speech')];
  assert.deepEqual(both(5000, '₹'), ['₹5,000', '5,000 rupees']); assert.deepEqual(both(124500, '₹'), ['₹1.2 lakh', '1.2 lakh rupees']); assert.deepEqual(both(99999.7, '₹'), ['₹1 lakh', '1 lakh rupees']); assert.deepEqual(both(99996000, '₹'), ['₹10 crore', '10 crore rupees']); assert.deepEqual(both(9999000, '₹'), ['₹1 crore', '1 crore rupees']); assert.deepEqual(both(23000000, 'Rs'), ['₹2.3 crore', '2.3 crore rupees']); assert.deepEqual(both(-4500, '₹'), ['−₹4,500', 'minus 4,500 rupees']); assert.deepEqual(both(12.5, '₹'), ['₹12.5', '12.5 rupees']); assert.deepEqual(both(1, '₹'), ['₹1', '1 rupee']);
  assert.deepEqual(both(12, '%'), ['12%', '12 percent']); assert.deepEqual(both(1, 'years'), ['1 year', '1 year']); assert.deepEqual(both(20, 'year'), ['20 years', '20 years']); assert.deepEqual(both(72.46, 'kg'), ['72.5 kg', '72.5 kilos']); assert.deepEqual(both(8000, ''), ['8,000', '8,000']); assert.deepEqual(both(5.5, 'min/km'), ['5:30 min/km', '5 minutes 30 a kilometre']); assert.deepEqual(both(118.34, 'time'), ['1:58:20', '1 hour 58 minutes']); assert.deepEqual(both(1.5, 'time'), ['1:30', '1 minute 30 seconds']);
  assert.deepEqual(both(NaN, '₹'), ['–', '']); assert.equal(unitOf(null), ''); assert.equal(written(3, 'constructor'), '3 constructor'); assert.equal(written(3, 'constructor', 'speech'), '3 constructor');
});
