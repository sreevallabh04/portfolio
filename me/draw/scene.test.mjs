// node --test me/draw/scene.test.mjs. Every number here is made up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { FORMS, KINDS, MOVES, MUSCLES, NAMES, READY, Unclear, apply, clean, cueAt, fill, heard, known, path, pick, place, ready, simple, simpler, spoken, start, told, turned, values } from './scene.js';
import { written } from './names.make.mjs';
import { readFileSync } from 'node:fs';

const base = (o = {}) => ({ title: 'T', form: 'flow', steps: [{ say: 'One thing.' }], parts: [{ id: 'a', is: 'node', label: 'A', step: 0 }], ...o }), money = clean(READY.find((r) => r.id === 'compound').scene);
const D = '2026-12-30', at = (n) => new Date(Date.parse(D) - n * 86400000).toISOString().slice(0, 10), lifted = (n, kg) => ({ id: `w${n}`, title: 'Push', started: `${at(n)}T07:00:00`, ended: `${at(n)}T08:00:00`, exercises: [{ name: 'Row (Cable)', sets: [{ type: 'normal', kg, reps: 1 }] }] });
const data = { d: D, h: { workouts: [lifted(2, 60), lifted(9, 70), lifted(20, 50)], foods: [], measures: [{ day: at(1), kind: 'weight_kg', value: '80.5' }, { day: at(4), kind: 'weight_kg', value: '81.5' }], habits: [], earlier: [], money: [], studies: [], items: [], targets: {} } };

test('a scene comes out with only what the language has', () => {
  const s = clean({ ...base(), evil: 1, onclick: 'x', parts: [{ id: 'A b!', is: 'node', label: '<b onclick=x>Hi</b> **there** https://x.y/z', style: 'x', html: '<i>', step: 9, tone: 'red', at: [99, -4], motion: 'explode' }, { is: 'script', id: 'x' }, null, 5, { id: 'p', is: 'path', d: 'M0 0L10 10' }] });
  assert.deepEqual(s.parts[0], { id: 'a-b', is: 'node', label: 'Hi there', at: [16, 0], step: 0 }); assert.equal(s.parts.length, 2); assert.ok(!('evil' in s) && !('onclick' in s)); assert.equal(s.form, 'flow');
});
test('bad input never breaks it, and nothing at all says so', () => {
  for (const x of [null, undefined, 5, 'x', [], {}, { parts: [] }, { parts: 'x' }, { parts: [{}] }, { parts: { length: 5 } }]) assert.throws(() => clean(x), Unclear);
  for (const junk of [null, 5, 'x', [], {}, [[]], NaN, { id: {} }, { toString: 1 }]) { const s = clean({ title: junk, form: junk, source: junk, focus: junk, dials: [junk], sums: [junk], steps: [junk], links: [junk], parts: [junk, { id: 'a', is: 'node', of: junk, label: junk, cue: junk, more: junk, at: junk, size: junk, value: junk, unit: junk }] }); assert.equal(s.parts.length, 1); values(s); spoken(s); cueAt(s, 'x'); }
  for (const is of Object.keys(KINDS)) for (const junk of [null, 5, 'x', [], {}]) try { clean(base({ parts: [{ id: 'q', is, of: junk, name: junk, d: junk, sum: junk, values: junk, to: junk, data: junk, value: junk, grow: junk }] })); } catch (e) { assert.ok(e instanceof Unclear, `${is}: ${e.stack}`); }
});
test('names a language has of its own are only names', () => {
  const s = clean(base({ dials: [{ id: 'constructor', min: 0, max: 5, value: 2 }], sums: [{ id: 'tostring', expr: 'constructor*2' }], parts: [{ id: '__proto__', is: 'number', value: 'hasownproperty' }, { id: 'n', is: 'label', label: '{valueof} {constructor}' }] }));
  assert.equal(values(s).constructor, 2); assert.equal(values(s).tostring, 4); assert.equal(fill('{valueof}|{constructor}', values(s), s), '–|2'); assert.equal({}.polluted, undefined);
});
test('the limits', () => {
  const s = clean(base({ parts: Array.from({ length: 90 }, (_, i) => ({ id: `n${i}`, is: 'node', label: 'x'.repeat(60), more: 'word '.repeat(90) })), links: Array.from({ length: 90 }, (_, i) => ({ from: `n${i}`, to: `n${i + 1}` })), steps: Array.from({ length: 20 }, () => ({ say: 'blah '.repeat(100) })), dials: Array.from({ length: 9 }, (_, i) => ({ id: `d${i}`, min: 0, max: 9, value: 1 })), sums: Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, expr: '1+1' })) }));
  assert.ok(s.parts.length <= 40 && s.links.length <= 40); assert.deepEqual([s.steps.length, s.dials.length, s.sums.length], [8, 4, 12]); assert.ok(JSON.stringify(s).length <= 24000); assert.ok(s.parts.every((p) => p.label.length <= 28 && p.more.length <= 200)); assert.ok(s.steps.every((x) => x.say.length <= 220));
});
test('a long text is cut between two words and never inside a number’s name', () => { const s = clean(base({ parts: [{ id: 'a', is: 'label', label: 'After a good while it is {worth} rupees' }, { id: 'b', is: 'label', label: 'A very long label for a small thing' }] })); assert.equal(s.parts[0].label, 'After a good while it'); assert.equal(s.parts[1].label, 'A very long label'); });
test('a path is numbers and seven letters', () => {
  assert.equal(path('M 0 0 L 10,20 Q 5 5 9 9 Z'), 'M0 0L10 20Q5 5 9 9Z'); assert.equal(path('M0 0C1 2 3 4 500 -6'), 'M0 0C1 2 3 4 100 0'); assert.equal(path('M10 10A5 5 0 0 1 20 20'), 'M10 10A5 5 0 0 1 20 20');
  for (const p of ['', 'L1 1', 'M0 0l5 5', 'M0 0L1', 'M0 0X1', 'M0 0L1 1url(#a)', 'M0 0<script>', `M0 0${'L1 1'.repeat(200)}`, null, 5, 'M0 0']) assert.equal(path(p), null, String(p));
});
test('sliders make sense, whatever is asked', () => {
  const d = (o) => clean(base({ dials: [{ id: 'x', ...o }] })).dials[0]; assert.deepEqual(d({ min: 10, max: 0, value: 5 }), { id: 'x', label: 'x', min: 0, max: 10, step: 0.2, value: 5, unit: '' }); const wide = d({ min: 0, max: 100, value: 500, step: -1, unit: 'rs' }); assert.deepEqual([wide.max, wide.value, wide.unit], [500, 500, '₹']); assert.ok(d({ value: 3 }).max > 3);
  const two = clean(base({ dials: [{ id: 'a', min: 0, max: 1, value: 1, time: true }, { id: 'b', min: 0, max: 1, value: 1, time: true }] })); assert.deepEqual(two.dials.map((x) => Boolean(x.time)), [true, false]); assert.deepEqual([turned(money.dials[0], 50000).max, turned(money.dials[0], 50000).value], [50000, 50000]);
});

test('numbers come from the sliders and the sums', () => {
  const v = values(money); assert.equal(Math.round(v.worth), 4995740); assert.equal(v.paid, 1200000); assert.equal(Math.round(v.growth), 3795740); assert.equal(v.total, v.worth); assert.ok(values(money, { monthly: 10000 }).worth > v.worth * 1.99); assert.equal(values(money, { years: 0 }).worth, 0);
  assert.equal(fill('{worth} after {years}', v, money), '₹50\u00a0lakh after 20\u00a0years'); assert.equal(fill('{growth} of that', v, money, 'speech'), '38 lakh rupees of that'); assert.equal(told(money, v, 'rate'), '12%');
});
test('sums that go round in a circle, or lead nowhere, are left out', () => {
  const s = clean(base({ sums: [{ id: 'a1', expr: 'b1+1' }, { id: 'b1', expr: 'a1+1' }, { id: 'c1', expr: 'nothing*2' }, { id: 'd1', expr: '1/0' }, { id: 'e1', use: 'sip', with: { monthly: 1 } }, { id: 'f1', expr: 'alert(1)' }, { id: 'g1', expr: '6*7' }] })); assert.deepEqual(values(s), { g1: 42 });
});
test('the owner’s numbers come from their rows, and are missing when there are none', () => {
  const s = clean(base({ sums: [{ id: 'best', data: 'lift:Row (Cable)', take: 'best', days: 90 }, { id: 'up', expr: 'best+5' }], parts: [{ id: 'w', is: 'number', value: { data: 'weight', take: 'last', days: 30 } }, { id: 'avg', is: 'number', value: { data: 'weight', take: 'avg' } }, { id: 'none', is: 'number', value: { data: 'sleep', take: 'avg' } }, { id: 'x', is: 'number', value: { data: 'nonsense' } }] }));
  const v = values(s, {}, data); assert.deepEqual(v, { best: 70, up: 75, w: 80.5, avg: 81 }); assert.equal(fill('{best}, {up}, {w}, {none}', v, s), '70\u00a0kg, 75\u00a0kg, 80.5\u00a0kg, –'); assert.equal(s.example, undefined); assert.deepEqual(values(s), {}); assert.equal(told(s, {}, 'w'), '–');
  const mine = clean(base({ dials: [{ id: 'kg', label: 'Now', min: 20, max: 200, value: { data: 'lift:Row (Cable)', take: 'last' } }] })); assert.equal(values(mine, {}, data).kg, 60); assert.equal(values(mine, { kg: 90 }, data).kg, 90);
});
test('numbers an AI wrote are marked as an example, unless it says where they’re from', () => {
  const ex = (o) => clean(base(o)).example; assert.equal(ex({}), undefined); assert.equal(ex({ steps: [{ say: 'It grows 12% a year.' }] }), true); assert.equal(ex({ steps: [{ say: 'It grows 12% a year.' }], source: 'RBI' }), undefined); assert.equal(ex({ parts: [{ id: 'a', is: 'row', values: [5000, 4000] }] }), true); assert.equal(ex({ parts: [{ id: 'a', is: 'node', label: 'Step 2 in 2027', more: 'H2O' }] }), undefined); assert.equal(ex({ example: true }), true); assert.equal(ex({ sums: [{ id: 'a', use: 'lump', with: { amount: 100, rate: 5, years: 3 } }] }), true);
});

test('what a model often gets wrong is put right', () => {
  const N = (id, label, o = {}) => ({ id, is: 'node', label, step: 0, ...o }), body = clean({ title: 'Muscles at work in a squat', form: 'flow', steps: [{ say: 'Your quads and glutes do the work.' }], parts: [N('core', 'Core stability', { of: 'code' }), N('quads', 'Front thighs'), N('glutes', 'Butt muscles'), N('lowerback', 'Lower back')], done: true });
  assert.equal(body.form, 'body'); assert.deepEqual(body.parts.map((p) => [p.is, p.name ?? p.of, p.level]), [['move', 'squat', undefined], ['muscle', 'core', 0.3], ['muscle', 'quads', 1], ['muscle', 'glutes', 0.9], ['muscle', 'lower-back', 0.4]]);
  let s = start({ title: 'Which muscles a bench press uses', form: 'flow', steps: [{ say: 'Mostly the chest.' }, { say: 'The triceps help.' }] }); assert.equal(s.form, 'body'); s = apply(s, { part: N('chest', 'Chest') }); s = apply(s, { part: N('tri', 'Triceps', { step: 1 }) }); assert.deepEqual(s.parts.map((p) => p.id), ['bench', 'chest', 'tri']); s = apply(s, { put: { id: 'chest', label: 'Pecs' } }); assert.equal(s.parts.filter((p) => p.name === 'chest').length, 1);
  const own = { id: 'sq', is: 'move', of: 'squat', label: 'Down and up', step: 0 }, two = [{ id: 'quads', is: 'muscle', name: 'quads', step: 0 }, { id: 'glutes', is: 'muscle', name: 'glutes', step: 0 }], head = { title: 'What a squat works', form: 'body', steps: [{ say: 'Quads and glutes.' }] }, ids = (l) => { let x = start(head); for (const part of l) x = apply(x, { part }); return apply(x, { end: true }).parts.map((p) => p.id); };
  assert.deepEqual(clean({ ...head, parts: [own, ...two] }).parts.map((p) => p.id), ['sq', 'quads', 'glutes']); assert.deepEqual(ids([own, ...two]), ['sq', 'quads', 'glutes']); assert.deepEqual(ids([...two, own]), ['sq', 'quads', 'glutes']); assert.deepEqual(ids(two), ['squat', 'quads', 'glutes']); assert.deepEqual(clean({ ...head, parts: [own, own, ...two, own] }).parts.filter((p) => p.is === 'move').length, 1);
  assert.equal(clean({ title: 'How sleep builds muscle', form: 'cycle', steps: [{ say: 'Train your legs, chest, back and quads.' }], parts: [N('a', 'Train'), N('b', 'Eat')] }).form, 'cycle'); assert.equal(clean({ form: 'flow', parts: [{ id: 'a', is: 'column', label: 'A' }, { id: 'b', is: 'column', label: 'B' }, { id: 'r', is: 'row', label: 'R', values: { a: 1, b: 2 } }, { id: 'q', is: 'row', label: 'Q', values: [1, 2] }] }).form, 'compare'); assert.equal(clean({ form: 'scene', parts: [{ id: 'a', is: 'curve', sum: 'x' }] }).form, 'scene');
  assert.equal(clean({ form: 'grow', dials: [{ id: 'y', label: 'Years', min: 0, max: 10, value: 5, unit: 'years' }], parts: [{ id: 'c', is: 'curve', sum: 'y' }] }).dials[0].time, true); assert.equal(clean({ title: 'Retrieval\u2011Augmented', parts: [N('a', 'Search engine')] }).title, 'Retrieval-Augmented'); assert.equal(clean({ parts: [N('a', 'Search engine')] }).parts[0].of, 'magnifier'); assert.equal(clean({ parts: [N('a', 'Search engine', { of: 'robot' })] }).parts[0].of, 'robot');
});
test('it comes in line by line and ends up the same', () => {
  const { parts, links, ...head } = READY.find((r) => r.id === 'rag').scene; let s = start(head); assert.equal(s.parts.length, 0); assert.equal(spoken(s).length, 6); for (const p of parts) s = apply(s, { part: p }); for (const l of links) s = apply(s, { link: l }); s = apply(s, { end: true }); assert.deepEqual(s, clean({ ...head, parts, links, done: true })); for (const x of [null, 5, {}, { what: 1 }, { part: null }, { put: 5 }, { set: 'x' }, { link: 5 }, { unlink: 5 }, { head: 5 }]) assert.deepEqual(apply(s, x), s);
});
test('changes to a drawing that is there', () => {
  const s = apply(money, { end: true }), set = apply(s, { set: { monthly: 50000, nothing: 4 } }); assert.equal(set.dials[0].value, 50000); assert.equal(set.dials[0].max, 50000); assert.equal(set.parts, s.parts);
  const put = apply(s, { put: { id: 'total', label: 'at the end' } }).parts.find((p) => p.id === 'total'); assert.deepEqual([put.is, put.value, put.label, put.step], ['number', 'worth', 'at the end', 4]); assert.equal(apply(s, { put: { id: 'new', is: 'label', label: 'Hi' } }).parts.at(-1).step, -1);
  const more = apply(apply(s, { head: { title: 'Against a deposit', steps: [{ say: 'A deposit grows more slowly.' }], sums: [{ id: 'bank', use: 'rd', with: { monthly: 'monthly', rate: 7, years: 'years' } }] } }), { put: { id: 'deposit', is: 'curve', sum: 'bank', step: 0, cue: 'deposit', label: 'Bank' } });
  assert.equal(more.dials.length, 3); assert.equal(more.sums.length, 5); assert.ok(more.parts.filter((p) => p.id !== 'deposit').every((p) => p.step === -1)); assert.deepEqual(cueAt(more, '').lit.length, s.parts.length + 1); assert.deepEqual(cueAt(more, 'a deposit').now, ['deposit']);
  const less = apply(s, { drop: 'in' }); assert.ok(!less.parts.some((p) => p.id === 'in')); assert.equal(apply(s, { focus: 'y10' }).focus, 'y10'); assert.equal(apply(apply(s, { focus: 'y10' }), { focus: null }).focus, undefined); assert.equal(apply(s, { focus: 'nowhere' }).focus, undefined); assert.equal(apply(apply(s, { focus: 'in' }), { drop: 'in' }).focus, undefined); assert.deepEqual(place(s, 'y12'), { time: 12 });
  const f = clean({ ...READY.find((r) => r.id === 'rag').scene, done: true }); assert.equal(apply(f, { unlink: ['ask', 'numbers'] }).links.length, 4); assert.equal(apply(f, { drop: 'library' }).links.length, 3); assert.equal(apply(f, { head: { form: 'cycle' } }).form, 'cycle'); assert.equal(apply(f, { head: { form: 'nonsense' } }).form, 'flow');
});
test('simpler keeps the main things, and a chain stays whole', () => { const s = simpler(clean(READY.find((r) => r.id === 'rag').scene)); assert.deepEqual(s.parts.map((p) => p.id), ['ask', 'numbers', 'library', 'pages']); assert.equal(s.links.length, 3); const m = simpler(money); assert.ok(m.parts.some((p) => p.id === 'tree') && !m.parts.some((p) => p.is === 'label')); });

/* The voice */
const walk = (s, words) => { const w = words.split(/\s+/), out = []; for (let i = 0; i <= w.length; i++) out.push(cueAt(s, w.slice(0, i).join(' '))); return out; };
const never = (steps) => steps.reduce((a, b) => { assert.ok(b.step >= a.step, 'it went back'); for (const x of a.lit) assert.ok(b.lit.includes(x), `${x} went away`); return b; });
test('numbers and endings are heard the same', () => {
  const h = (t) => heard(t).map((x) => x.w).join(' '); for (const [a, b] of [['five thousand', '5,000'], ['₹1.2 lakh', 'one point two lakh rupees'], ['twenty-one point one', '21.1'], ['twelve percent', '12%'], ['a hundred and twenty', 'a hundred and 20'], ['two lakh fifty thousand', '2,50,000'], ['Muscles', 'muscle'], ['running', 'run']]) assert.equal(h(a).replace(/ rup$/, ''), h(b).replace(/ rup$/, ''), `${a} / ${b}`);
});
test('every ready drawing: read out word by word, each part comes in its own sentence, and nothing goes back', () => {
  for (const r of READY) {
    const s = clean(r.scene), say = spoken(s), all = walk(s, say.join(' ')); never(all); assert.deepEqual(all.at(-1).lit.sort(), s.parts.map((p) => p.id).sort(), r.id); assert.equal(all.at(-1).step, s.steps.length - 1, r.id);
    let n = 0; say.forEach((x, i) => { const from = n; n += x.split(/\s+/).length; const now = all[n]; for (const p of s.parts) if (p.step === i) assert.ok(now.lit.includes(p.id), `${r.id}: ${p.id} isn't there after sentence ${i + 1}`); if (i) for (const p of s.parts) if (p.step > i) assert.ok(!all[from].lit.includes(p.id), `${r.id}: ${p.id} is there too early`); });
  }
});
test('a voice that starts with something else and says it a little differently', () => {
  const s = clean(READY.find((r) => r.id === 'rag').scene), said = 'One moment, sir. Right. So, first you ask your question. Then that gets turned into a list of numbers, which stand for what it means. We search through the library, all your documents, with those numbers. And we pull out the few pages that fit best. Next the model goes and reads them along with the question. And so the answer is from your own pages rather than from memory.', all = walk(s, said); never(all);
  const when = (id) => said.split(/\s+/).slice(0, all.findIndex((x) => x.lit.includes(id))).join(' '); assert.match(when('numbers'), /list of numbers,$/); assert.match(when('library'), /library,$/); assert.match(when('model'), /the model$/); assert.match(when('answer'), /the answer$/); assert.equal(all.at(-1).step, 5);
});
test('a voice in other words, or another language, still gets the whole drawing', () => {
  const s = clean(READY.find((r) => r.id === 'rag').scene), n = spoken(s).join(' ').split(/\s+/).length, all = walk(s, Array.from({ length: Math.round(n * 1.5) }, (_, i) => `మాట${i}`).join(' ')); never(all); assert.equal(all.at(-1).step, 5); assert.equal(all.at(-1).lit.length, 6); assert.ok(all[Math.round(n / 2)].lit.length >= 2);
});
test('a skipped sentence doesn’t hold it up, and a repeated one doesn’t take it back', () => {
  const s = clean(READY.find((r) => r.id === 'half').scene); const a = never(walk(s, 'This is where you start, five kilometres. In week ten comes the longest one, sixteen or seventeen')); assert.equal(a.step, 3); assert.ok(a.lit.includes('w4') && a.lit.includes('w7') && a.lit.includes('w10') && !a.lit.includes('race')); assert.ok(never(walk(s, `${spoken(s).slice(0, 4).join(' ')} ${spoken(s).slice(0, 2).join(' ')}`)).step >= 3);
});
test('something is there before the first word, and what is talked about is known', () => { for (const r of READY) { const s = clean(r.scene); assert.ok(cueAt(s, '').step === 0 && cueAt(s, '').lit.length <= 1); } const s = clean(READY.find((r) => r.id === 'squat').scene); assert.deepEqual(cueAt(s, 'A squat is a big push from the legs. The front of your thighs, the quads').now, ['quads']); });
test('a scene without sentences shows its parts', () => assert.deepEqual(cueAt(clean({ parts: [{ id: 'a', is: 'node' }, { id: 'b', is: 'node' }] }), '').lit, ['a']));

/* Without an AI, and ready ones */
test('a plain drawing of a few points', () => {
  for (const f of [...FORMS, 'x']) { const s = simple('How coffee is made', f, ['Pick the berries: only the red ones', 'Dry them', 'Roast', 'Grind', 'Brew']); assert.ok(s.parts.length >= (f === 'compare' ? 3 : 5), f); assert.ok(FORMS.includes(s.form)); assert.equal(s.steps.length, 5); assert.ok(s.done); } assert.equal(simple('Coffee').parts.length, 1); assert.equal(simple('', 'flow', [null, 5, { label: 'Coin', of: 'coin' }, { label: 'Coin' }]).parts.length, 2); assert.ok(simple('x', 'flow', Array(40).fill('same')).parts.length <= 7);
});
test('questions find their drawing, and others don’t', () => {
  const find = (t) => { const s = ready(t); return s && READY.find((r) => r.scene.title === s.title).id; };
  for (const [t, k] of [['Explain compound interest', 'compound'], ['what if I start a SIP? what is a sip', 'compound'], ['How does RAG work, step by step?', 'rag'], ['Which muscles does a squat use?', 'squat'], ['Show me my road to the half marathon', 'half'], ['Put two phones side by side', 'phones'], ['Is a SIP better than a fixed deposit?', 'sip-fd'], ['How does sleep build muscle', 'sleep'], ['how does a neural network learn', 'network'], ['why does it rain', 'water'], ['what is progressive overload', 'overload']]) assert.equal(find(t), k, t);
  for (const t of ['', null, 'what is the weather', 'storage', 'call mom', 'dragon']) assert.equal(find(t), null, String(t));
});
test('every ready drawing is clean as it is, and names only what exists', () => {
  for (const r of READY) { const s = clean(r.scene); assert.equal(s.parts.length, r.scene.parts.length, r.id); assert.equal(s.links.length, (r.scene.links ?? []).length); assert.equal(Boolean(s.example), Boolean(r.scene.example), r.id); for (const [i, p] of s.parts.entries()) { assert.equal(p.label ?? '', r.scene.parts[i].label ?? '', p.id); if (p.is === 'move') assert.ok(MOVES.includes(p.of)); else if (p.of) assert.ok(NAMES.includes(p.of), `${r.id}: no drawing of ${p.of}`); if (p.cue) assert.ok(cueAt(s, spoken(s).slice(0, p.step + 1).join(' ')).lit.includes(p.id)); } for (const l of s.links) assert.ok(s.parts.some((p) => p.id === l.from) && s.parts.some((p) => p.id === l.to)); const v = values(s); for (const x of [...s.steps.map((y) => y.say), ...s.parts.flatMap((p) => [p.label, p.more])]) assert.doesNotMatch(fill(x ?? '', v, s), /[{}–]/, `${r.id}: ${x}`); }
});
test('the names are those of the drawings', () => { assert.equal(readFileSync(new URL('./names.js', import.meta.url), 'utf8'), written()); assert.equal(known('Coins'), 'coins'); assert.equal(known('nothing like it'), null); assert.equal(pick('It grows like a tree'), 'tree'); assert.equal(MUSCLES.length, 21); });

test('growth starts at nothing, even when the model lets the years begin at five', () => {
  const s = (min, max, form = 'grow') => clean({ head: undefined, title: 'x', form, dials: [{ id: 'years', label: 'Years', min, max, step: 1, value: Math.max(min, max / 2), unit: 'years', time: true }], sums: [{ id: 'paid', use: 'paid', with: { monthly: 1000, years: 'years' } }], steps: [{ say: 'It grows.' }], parts: [{ id: 'in', is: 'curve', sum: 'paid', step: 0 }] }).dials[0].min;
  assert.equal(s(5, 30), 0); assert.equal(s(1, 20), 0); assert.equal(s(0, 20), 0); assert.equal(s(25, 40), 25, 'an age is no beginning'); assert.equal(s(5, 30, 'flow'), 5);
});

test('a squat always shows its muscles, however the model puts them', () => {
  const head = { title: 'The engine of a squat', form: 'body', steps: [{ say: 'The squat is an orchestra.' }, { say: 'Your quads absorb the descent.' }, { say: 'Your glutes and hamstrings drive you up.' }] };
  const of = (parts) => clean({ ...head, parts, done: true }).parts.filter((p) => p.is === 'muscle').map((p) => [p.name, p.level]);
  // as one model wrote it on 31 December: every muscle as a squat of its own, and none of them was drawn
  assert.deepEqual(of([{ id: 'quads', is: 'move', of: 'squat', muscle: 'quads', level: 5, step: 1 }, { id: 'hams', is: 'move', of: 'squat', muscle: 'hamstrings', level: 3, step: 2 }]), [['quads', 1], ['hamstrings', 0.35]]);
  const bare = apply(apply(start(), { head }), { end: true }).parts.filter((p) => p.is === 'muscle').map((p) => [p.name, p.level, p.step]); assert.deepEqual(bare, [['quads', 1, 1], ['hamstrings', 0.35, 2], ['glutes', 0.9, 2]], 'only sentences came');
  assert.deepEqual(of([{ id: 'c', is: 'muscle', name: 'core', level: 9 }]), [['core', 0.4]], 'one that the exercise only holds still with is never the brightest');
  const free = (level) => clean({ title: 'Your back', form: 'body', steps: [], parts: [{ id: 'l', is: 'muscle', name: 'lats', level }], done: true }).parts.find((p) => p.is === 'muscle').level;
  assert.deepEqual([0.7, 4, 9, 95].map(free), [0.7, 0.8, 0.9, 0.95]);
});
test('notes are paper and not money', () => { const of = (x) => clean({ title: 'x', form: 'flow', steps: [], parts: [{ id: 'a', is: 'node', of: x }], done: true }).parts[0].of; assert.deepEqual([of('note'), of('notes'), of('chunks'), of('cash'), of('rupee note')], ['documents', 'documents', 'documents', 'cash', 'cash']); });
test('the first sentence always has something to look at', () => {
  const steps = [{ say: 'Two phones.' }, { say: 'The first one lasts.' }, { say: 'The second one sees.' }], step = (s) => s.parts.map((p) => p.step);
  assert.deepEqual(step(clean({ title: 'x', form: 'compare', steps, parts: [{ id: 'a', is: 'column', of: 'phone', step: 1, cue: 'first' }, { id: 'b', is: 'column', of: 'phone', step: 2 }, { id: 'c', is: 'row', values: [1, 2], step: 2 }], done: true })), [0, 0, 2]);
  assert.deepEqual(step(clean({ title: 'x', form: 'flow', steps, parts: [{ id: 'a', is: 'node', step: 2 }, { id: 'b', is: 'node', step: 1, cue: 'first' }], done: true })), [2, 0]);
  assert.deepEqual(step(clean({ title: 'x', form: 'flow', steps, parts: [{ id: 'b', is: 'node', step: 1 }] })), [1], 'while it still comes in nothing moves');
});

test('a unit is said once, also when a model writes it behind a value that brings its own', () => {
  const s = clean({ title: 'x', form: 'grow', dials: [{ id: 'years', label: 'Years', min: 0, max: 20, step: 1, value: 10, unit: 'years', time: true }, { id: 'monthly', label: 'Every month', min: 0, max: 9000, step: 500, value: 5000, unit: '₹' }], sums: [], steps: ['x'], parts: [{ id: 'a', is: 'label', label: 'A', step: 0 }], done: true }), v = values(s);
  assert.equal(fill('After {years} years you put in {monthly} rupees.', v, s).replace(/\u00a0/g, ' '), 'After 10 years you put in ₹5,000.'); assert.equal(fill('After {years} years, {monthly} rupees.', v, s, 'speech'), 'After 10 years, 5,000 rupees.'); assert.equal(fill('Years and years ago', v, s), 'Years and years ago');
});
