// node --test me/draw/live.test.mjs
import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import * as live from './live.js';
import { READY, spoken } from './scene.js';

const sent = []; globalThis.window = { jarvis: { postMessage: (x) => sent.push(JSON.parse(x)) } }; const { hqDraw: q } = live, rag = READY.find((r) => r.id === 'rag').scene, money = READY.find((r) => r.id === 'compound').scene, stream = (s) => { const { parts, links, ...head } = s; return [{ head }, ...parts.map((part) => ({ part })), ...(links ?? []).map((link) => ({ link })), { end: true }]; }, ids = () => q.state().parts.map((p) => p.id);
afterEach(() => { q.close(); sent.length = 0; });

test('the canvas is there at once, with places for what comes', () => { q.open({ title: 'How RAG works', form: 'flow', points: ['Question', 'Search', 'Answer'] }); const s = q.state(); assert.deepEqual([s.open, s.title, s.form, s.parts], [true, 'How RAG works', 'flow', []]); assert.equal(live.now().ghosts.parts.length, 3); assert.equal(q.scene(), null); });
test('it comes line by line, and shows what is said', () => {
  q.open({ title: 'x', form: 'flow' }); for (const l of stream(rag)) q.line(l); assert.equal(q.state().title, rag.title); assert.deepEqual(ids(), ['ask']); const w = spoken(q.scene()).join(' ').split(' ');
  q.said(`One moment. ${w.slice(0, 12).join(' ')}`); assert.deepEqual(ids(), ['ask', 'numbers']); q.said('One moment.'); assert.deepEqual(ids(), ['ask', 'numbers'], 'never less'); q.said(w.join(' ')); assert.equal(ids().length, 6); assert.equal(q.state().step, 5);
});
test('words that came before the drawing count', () => { q.open({ title: 'x' }); q.said('You ask a question. It is turned into numbers'); for (const l of stream(rag)) q.line(l); assert.ok(ids().includes('numbers')); });
test('when the voice stops, everything is there', () => { for (const l of stream(rag)) q.line(l); assert.equal(q.state().open, true); q.hush(); assert.equal(ids().length, 6); });
test('a follow-up changes the same drawing, and only the new part waits for the voice', () => {
  for (const l of stream(money)) q.line(l); q.hush(); const n = ids().length; for (const l of [{ head: { title: 'Fund and bank', steps: [{ say: 'A deposit at seven percent grows more slowly.' }], sums: [{ id: 'bank', use: 'rd', with: { monthly: 'monthly', rate: 7, years: 'years' } }] } }, { put: { id: 'deposit', is: 'curve', sum: 'bank', step: 0, cue: 'deposit', label: 'Bank', tone: 'mint' } }, { set: { years: 15 } }, { focus: 'y12' }]) q.line(l);
  assert.equal(ids().length, n + 1, 'the first new part is there at once'); assert.equal(q.state().dials.years, 12); assert.equal(q.scene().focus, 'y12'); q.said('A deposit at'); assert.ok(ids().includes('deposit')); assert.deepEqual(live.now().now, ['deposit']); q.line({ drop: 'in' }); assert.ok(!ids().includes('in')); assert.equal(q.state().title, 'Fund and bank');
});
test('sliders: numbers for Jarvis, and the scene as it stands', () => {
  for (const l of stream(money)) q.line(l); q.act({ set: { monthly: 10000 } }); live.dial('years', 25); const s = q.state(); assert.deepEqual(s.dials, { monthly: 10000, years: 25, rate: 12 }); const by = Object.fromEntries(s.numbers.map((n) => [n.id, n])); assert.deepEqual(by.monthly, { id: 'monthly', label: 'Every month', text: '₹10,000', speech: '10,000 rupees' }); assert.equal(by.worth.text, '₹1.9 crore'); assert.equal(by.worth.label, 'It becomes'); assert.ok(by.growth); assert.deepEqual(q.scene().dials.map((d) => d.value), [10000, 25, 12]); q.act({ set: { monthly: 60000 } }); assert.equal(q.scene().dials[0].max, 60000); q.act({ set: { nothing: 1, monthly: 'x' } }); assert.equal(q.state().dials.monthly, 60000);
});
test('simpler has less in it', () => { for (const l of stream(rag)) q.line(l); q.hush(); q.act({ simpler: true }); assert.equal(ids().length, 4); });
test('a tap tells Jarvis what it is, in words he can say', () => { for (const l of stream(money)) q.line(l); live.tap('total'); assert.deepEqual(sent.at(-1).tap.id, 'total'); assert.match(sent.at(-1).tap.more, /lakh rupees/); assert.match(live.now().tap.more, /₹/); live.tap('nothing'); assert.equal(live.now().tap, null); });
test('closing says so once', () => { q.open({ title: 'x' }); sent.length = 0; q.close(); q.close(); assert.deepEqual(sent, [{ closed: true }]); assert.equal(q.state().open, false); });
test('trouble before anything came: the plain drawing, and it says so', async () => { q.open({ title: 'How coffee is made', form: 'flow', points: ['Roast', 'Grind', 'Brew'] }); q.line({ trouble: 'limit', say: 'The free limit for today is used up.' }); assert.match(q.state().note, /limit/); await new Promise((r) => { setTimeout(r, 2700); }); assert.equal(q.scene().parts.length, 3); assert.match(q.state().note, /limit/); });
test('nonsense changes nothing', () => { for (const x of [null, 5, 'x', [], { a: 1 }]) { q.open(x ?? undefined); q.line(x); q.act(x); q.said(x); } q.open({ scene: { parts: 'x' } }); assert.equal(q.state().open, true); assert.match(q.state().note, /nothing/i); });
test('it tells itself where there is no voice', async () => { q.open({ scene: rag }); await new Promise((r) => { setTimeout(r, 2400); }); assert.equal(q.state().playing, true); assert.ok(ids().length >= 1); live.pause(); assert.equal(q.state().playing, false); q.said('You ask a question'); assert.equal(live.now().voice, true); });
