// node --test me/say.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { flip, forCoach, tasks } from './say.js';

const d = '2026-12-29', at = (s, now = '18:42') => tasks(s, d, now).map((t) => [t.title, t.day, t.time, t.sure]); // a Tuesday
test('a day in one sentence', () => assert.deepEqual(at('gym at 8, call Sam at 9, plan the launch'), [['Gym', d, '20:00', false], ['Call Sam', d, '21:00', false], ['Plan the launch', d, null, true]]));
test('days, clear times and small words', () => {
  assert.deepEqual(at('call mom tomorrow at 9:30pm'), [['Call mom', '2026-12-30', '21:30', true]]);
  assert.deepEqual(at('dentist on friday 10am; pay rent thursday'), [['Dentist', '2027-01-01', '10:00', true], ['Pay rent', '2026-12-31', null, true]]);
  assert.deepEqual(at('standup tomorrow at 9'), [['Standup', '2026-12-30', '09:00', false]]);
  assert.deepEqual(at('review tuesday 14:15'), [['Review', '2027-01-05', '14:15', true]]);
  assert.deepEqual(at('remind me to buy 2 packs of oats'), [['Buy 2 packs of oats', d, null, true]]);
  assert.deepEqual(at(' , ;'), []);
});
test('a wrong guess flips', () => assert.equal(flip(tasks('gym at 8', d, '18:42')[0]).time, '08:00'));
test('what goes to the coach', () => {
  for (const s of ['how is my week?', 'I can’t train tomorrow', 'ate 3 eggs', '2 rotis and dal', 'I ran 3 km', 'swap legs and pull']) assert.ok(forCoach(s), s);
  for (const s of ['gym at 8, call Sam at 9', 'plan the launch', 'monday review at 10']) assert.ok(!forCoach(s), s);
});
