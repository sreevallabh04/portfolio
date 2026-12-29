// node --test me/body.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { SIDES, spoken, worked } from './muscles.js';

const set = { kg: 70, reps: 8 };
test('a planned day counts the sets in its text', () => {
  assert.deepEqual(worked([{ name: 'Bench Press (Barbell)', sets: '1 x 5-7 at 70 kg, 2 x 8-10 at 70 kg' }]), { chest: 3, 'front-delts': 1.8, triceps: 1.8 });
  assert.deepEqual(worked([{ name: 'Bench Press (Barbell)', sets: '2 x 8' }, { name: 'Triceps Pushdown', sets: '10 x 12 at 20 kg' }]).triceps, 11.2);
});
test('a logged day leaves out warm-ups', () => {
  assert.equal(worked([{ name: 'Squat (Barbell)', sets: [{ ...set, type: 'warmup' }, set, { ...set, type: 'normal' }] }]).quads, 2);
  assert.deepEqual(worked([{ name: 'Squat (Barbell)', sets: [{ ...set, type: 'warmup' }] }]), {});
});
test('a name that is a little different still counts, an unknown one doesn’t', () => {
  const one = (name) => worked([{ name, sets: [set] }]);
  assert.deepEqual(one('Barbell Bench Press'), one('Bench Press (Barbell)'));
  assert.deepEqual(one('Lat Pulldowns - Wide Grip (Cable)'), one('Lat Pulldown (Cable)'));
  assert.deepEqual(one('Deadlift'), one('Deadlift (Barbell)'));
  for (const n of ['Stretching', '', undefined, 'constructor']) assert.deepEqual(one(n), {});
  assert.deepEqual(worked(undefined), {});
});
test('the text says the most worked muscle first', () => {
  assert.equal(spoken({ triceps: 1.8, chest: 3, 'front-delts': 2, biceps: 0.3 }), 'Chest 3 sets, triceps 2, front delts 2');
  assert.equal(spoken({ core: 1 }), 'Core 1 set');
  assert.equal(spoken({}), '');
});
test('every muscle can be seen from some side, and every mask is there', () => {
  const { names } = JSON.parse(fs.readFileSync(new URL('./muscles.json', import.meta.url)));
  for (const m of new Set(Object.values(names).flatMap(Object.keys))) assert.ok(SIDES.front.includes(m) || SIDES.back.includes(m), m);
  for (const [v, list] of Object.entries(SIDES)) for (const f of [v, ...list.map((m) => `${v}-${m}`)]) assert.ok(fs.existsSync(new URL(`../public/me/body/${f}.webp`, import.meta.url)), f);
});
