// node --test me/library.test.mjs
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { AS, UNREAD, USES, asName, asks, categoriesOf, constellation, find, isReading, itemOf, kindOf, noneLine, onInstagram, period, placed, placesOf, priceOf, reelOf, shownLine, stateOf, subject, taught, titleOf, web } from './library.js';

const D = '2027-01-06'; let n = 0; // a Wednesday
const reel = (o = {}) => ({ id: `r${String(++n).padStart(3, '0')}`, key: `ig:${n}`, link: `https://www.instagram.com/reel/abc${n}/`, creator: 'someone', came: 'whatsapp', at: '2027-01-02T10:00:00+05:30', state: 'ready', note: '', category: '', title: '', summary: '', points: [], steps: [], things: [], fits: '', suits: '', next: '', doubts: [], tags: [], also: [], used: [], ...o });
const SOME = [
  reel({ title: 'How RAG finds the right page', category: 'AI', tags: ['rag', 'retrieval'], summary: 'A search comes first.', at: '2027-01-05T10:00:00+05:30' }),
  reel({ title: 'A warm corner with a paper lamp', category: 'Room decor', tags: ['lamp'], things: [{ name: 'Paper lamp', price: 1499 }, { name: 'Jute rug', price: 1899 }], at: '2027-01-04T10:00:00+05:30' }),
  reel({ title: 'A wooden desk shelf', category: 'Room decor', tags: ['desk'], things: [{ name: 'Walnut shelf', price: 4999 }], at: '2027-01-01T10:00:00+05:30' }),
  reel({ title: 'String lights without drilling', category: 'Room decor', tags: ['lights'], at: '2027-01-03T10:00:00+05:30' }),
  reel({ title: 'Two days in Coorg', category: 'Travel', tags: ['weekend'], at: '2026-12-20T10:00:00+05:30' }),
  reel({ state: 'waiting', note: 'the one about juggling', at: '2027-01-06T10:00:00+05:30' }), reel({ state: 'unclear', category: 'Other', at: '2026-12-25T10:00:00+05:30' }),
].map(reelOf);
const ask = (typed, chip) => find(SOME, typed, chip, D), titles = (f) => f.hits.map((h) => h.reel.title), line = (typed, chip) => shownLine(ask(typed, chip), typed, D), none = (typed, chip) => noneLine(ask(typed, chip), typed, D);

test('nothing asked shows everything, the newest first', () => {
  const f = ask(''); assert.equal(f.hits.length, 7); assert.equal(f.hits[0].reel.state, 'waiting'); assert.equal(f.asked, false); assert.equal(line(''), '7 reels, 3 from this week'); assert.equal(shownLine(find(SOME.slice(0, 1), '', undefined, D), '', D), '1 reel');
});
test('typed words, prices and days find what Jarvis finds, and the line says what is shown', () => {
  assert.deepEqual(titles(ask('the RAG one')), ['How RAG finds the right page']); assert.equal(line('the RAG one'), '1 reel about “RAG”');
  assert.deepEqual(titles(ask('room decor under 2,000')), ['A warm corner with a paper lamp', 'String lights without drilling']); assert.equal(line('room decor under 2,000'), '1 reel in Room decor under ₹2,000, and 1 without a price');
  assert.deepEqual(titles(ask('what did I save this week')), ['How RAG finds the right page', 'A warm corner with a paper lamp']); assert.equal(line('what did I save this week'), '2 reels from this week');
  assert.equal(line('travel'), '1 reel in Travel'); assert.equal(line('string lights under 500'), '1 reel about “string lights”, but without a price');
});
test('when there is none it says so, and shows nothing near it', () => {
  for (const q of ['skydiving', 'how to fix a leaking tap', 'bitcoin trading']) assert.equal(ask(q).hits.length, 0, q);
  assert.equal(none('that reel about Skydiving'), 'No saved reel about “Skydiving”.'); assert.equal(none('how to fix a leaking tap'), 'No saved reel about “fix leaking tap”.'); assert.equal(none('desk shelf under 500'), 'No saved reel about “desk shelf” under ₹500.'); assert.equal(none('travel yesterday'), 'No saved reel in Travel from yesterday.'); assert.equal(none('skydiving', 'AI'), 'No saved reel about “skydiving” in AI.');
});
test('a chip goes before a category that was typed, and All before both', () => {
  assert.equal(ask('travel').category, 'Travel'); assert.equal(ask('travel', 'AI').category, 'AI'); assert.equal(ask('travel', null).hits.length, 7); assert.deepEqual(titles(ask('', 'Room decor')).length, 3);
  const f = ask('', UNREAD); assert.deepEqual(f.hits.map((h) => h.reel.state), ['waiting', 'unclear']); assert.equal(shownLine(f, '', D), '2 reels without a lesson'); assert.deepEqual(ask('juggling', UNREAD).hits.length, 1); assert.equal(ask('juggling').hits.length, 0);
});
test('categories: the fullest first, Other is none of a reel that could not be read, and a typed one meets the one there is', () => {
  assert.deepEqual(categoriesOf(SOME), [['Room decor', 3], ['AI', 1], ['Travel', 1]]); assert.ok(placesOf(SOME).includes('Running') && placesOf(SOME).includes('Travel')); assert.equal(asks(SOME, 'travel', D).category, 'Travel');
  const all = placesOf(SOME); assert.equal(placed('  room   DECOR ', all), 'Room decor'); assert.equal(placed('circus tricks', all), 'Circus tricks'); assert.equal(placed(' \u202e ', all), ''); assert.ok([...placed('x'.repeat(90), all)].length <= 40); assert.deepEqual(SOME.slice(-2).map(kindOf), ['Not read yet', 'Couldn’t be read']);
});
test('days in words', () => {
  for (const [a, b, said] of [[D, D, 'today'], ['2027-01-05', '2027-01-05', 'yesterday'], ['2027-01-04', D, 'this week'], ['2026-12-28', '2027-01-03', 'last week'], ['2027-01-01', D, 'this month'], ['2026-12-01', '2026-12-31', 'last month'], ['2027-01-02', '2027-01-02', '2 January'], ['2026-12-05', '2027-01-02', '5 December 2026 to 2 January']]) assert.equal(period(a, b, D), said);
  assert.equal(line('reels from last month'), '2 reels from last month');
});
test('words are said as they were typed', () => { const w = (t) => subject(t, asks([], t, D)); assert.equal(w('What was that one about RAG?'), 'RAG'); assert.equal(w('squats, Squats & knees'), 'squats knees'); assert.equal(w('the one'), ''); assert.equal(w(''), ''); });
test('prices', () => {
  const p = (...all) => priceOf(reelOf(reel({ things: all.map((price, i) => ({ name: `t${i}`, price })) }))); assert.equal(p(1499), '₹1,499'); assert.equal(p(1899, undefined, 649), '₹649 to ₹1,899'); assert.equal(p(95, 95), '₹95'); assert.equal(p(), ''); assert.equal(p(0, -5, 'free', null, NaN), ''); assert.equal(p('250'), '₹250'); assert.equal(p(150000), '₹1,50,000');
});
test('only web links are links, and their real host is named', () => {
  for (const x of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'data:text/html,x', 'file:///c:/x', 'intent://x', '//x.example', 'http://localhost/', 'x', '', null, undefined, {}]) assert.equal(web(x), null, String(x));
  assert.deepEqual(web('https://www.instagram.com/reel/a/'), { href: 'https://www.instagram.com/reel/a/', host: 'instagram.com' }); assert.equal(web('https://instagram.com@evil.example/reel').host, 'evil.example'); assert.ok(onInstagram(web('https://instagram.com/p/a')) && !onInstagram(web('https://notinstagram.com/p/a')) && !onInstagram(web('https://instagram.com.evil.example/')) && !onInstagram(null));
});
test('a row with nonsense in it becomes a reel without it', () => {
  const r = reelOf({ id: 'x', state: 'ready', at: '2027-01-01', title: '\u202eevil\u202c\u0000 title', creator: '@a', category: 5, points: ['a', 5, null, ' '], steps: 'no list', things: [null, 5, { price: 5 }, { name: 'ok', price: '12' }], doubts: [{}, { why: 'w' }, 'x'], also: [null, { at: 'never', creator: '@b' }], used: [null, {}, { as: 'task', at: 'never' }], tags: [1, 'b'] });
  assert.deepEqual([r.title, r.creator, r.category, r.points, r.steps, r.things, r.doubts, r.also, r.used, r.tags], ['evil title', 'a', '', ['a'], [], [{ name: 'ok', link: '', price: 12 }], [{ claim: '', why: 'w' }], [{ link: '', creator: 'b', at: null, note: '' }], [{ as: 'task', at: null, title: '' }], ['b']]);
  assert.equal(reelOf(reel({ title: '👨‍👩‍👧 తెలుగు' })).title, '👨‍👩‍👧 తెలుగు'); assert.doesNotThrow(() => find([r], 'ok under 50', undefined, D));
});
test('what it is called before it is read, and what is said about it', () => {
  assert.equal(titleOf(reelOf(reel({ note: 'for the hips\nsecond line' }))), 'for the hips'); assert.equal(titleOf(reelOf(reel())), 'A reel by someone'); assert.equal(titleOf(reelOf(reel({ creator: '' }))), 'A saved reel'); assert.ok(titleOf(reelOf(reel({ note: 'word '.repeat(60) }))).length <= 81);
  const now = Date.parse('2027-01-06T12:00:00Z'), at = (min) => ({ state: 'waiting', at: new Date(now - min * 60000).toISOString() }); assert.ok(isReading(at(5), now) && !isReading(at(90), now)); assert.match(stateOf(at(5), now), /is reading this one/); assert.match(stateOf(at(90), now), /hasn’t read this one yet/); assert.match(stateOf({ state: 'unclear' }), /may be private or deleted/); assert.equal(stateOf({ state: 'ready' }), '');
});
test('what the owner writes about one that could not be read is its lesson', () => {
  const r = reelOf(reel({ state: 'unclear' })); assert.deepEqual(taught(r, { note: 'hips\nmore' }), { note: 'hips\nmore', state: 'ready', title: 'hips' }); assert.deepEqual(taught({ ...r, title: 'T' }, { note: 'hips' }), { note: 'hips', state: 'ready' }); assert.deepEqual(taught(r, { title: 'T' }), { title: 'T', state: 'ready' }); assert.deepEqual(taught(r, { category: 'AI' }), { category: 'AI' });
  for (const state of ['ready', 'waiting']) assert.deepEqual(taught({ ...r, state }, { note: 'n' }), { note: 'n' });
});
test('a task and a topic carry the link in their note', () => {
  const r = SOME[0]; assert.deepEqual(itemOf(r, 'task', { title: 'Try it', due: D }), { title: 'Try it', note: `A search comes first.\nFrom a reel: ${r.link}`, url: r.link, area: 'task', due: D }); assert.deepEqual(itemOf(r, 'learning', { title: 'RAG', next: 'Read' }), { title: 'RAG', note: `A search comes first.\nFrom a reel: ${r.link}`, url: r.link, area: 'learning', next: 'Read', doing: false });
  assert.deepEqual([itemOf(reelOf(reel({ link: 'javascript:alert(1)' })), 'task', { title: 'x' })].map((i) => [i.note, i.url]), [['From a reel', '']]); assert.deepEqual(USES.map((k) => AS[k]), ['Task', 'Learning topic']); assert.deepEqual(['recipe', 'constructor', ''].map(asName), ['Recipe page', 'Constructor', 'Used']);
});
test('every category has its stars, its own ones always the same, and all inside the field', () => {
  for (const c of ['AI', 'Prompting', 'Fitness', 'Running', 'Food', 'Room decor', 'Style', 'Money', 'Career', 'Travel', 'Productivity', 'Health', 'Tech', 'Books and reading', 'Circus', 'జీవితం', '', 'constructor']) {
    const { stars, lines } = constellation(c); assert.ok(stars.length > 4 && lines.length, c); for (const [x, y] of stars) assert.ok(x >= 3 && x <= 45 && y >= 3 && y <= 45, `${c} ${x} ${y}`); for (const l of lines) for (const k of l) assert.ok(stars[k], `${c} ${k}`); assert.deepEqual(constellation(c), { stars, lines });
  }
  assert.notDeepEqual(constellation('Circus'), constellation('Gardening')); assert.deepEqual(constellation('Recipes'), constellation('Food'));
});
test('a search through 300 long reels is quick', () => { const many = Array.from({ length: 300 }, (_, i) => reelOf(reel({ ...SOME[i % 5], id: `m${i}`, caption: 'word '.repeat(300), heard: 'other '.repeat(250), seen: 'thing '.repeat(130) }))), t = performance.now(); find(many, 'the squat reel with knees under 2,000', undefined, D); assert.ok(performance.now() - t < 1000, String(performance.now() - t)); });

/* The page itself, loaded the way Vite does. Its cache stays out of node_modules. */
const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', appType: 'custom', cacheDir: path.join(os.tmpdir(), 'hq-test-library'), css: { postcss: { plugins: [] } }, resolve: { extensions: ['.jsx', '.js', '.json'] }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
after(() => vite.close());
globalThis.window = { location: { hash: '#library' }, matchMedia: () => ({ matches: true }), addEventListener() {}, removeEventListener() {} }; globalThis.matchMedia = window.matchMedia;
const { error } = console; console.error = (m, ...x) => /useLayoutEffect does nothing/.test(m) || error(m, ...x); // only true of a page made for nobody to look at
const { createElement } = await import('react'), { renderToStaticMarkup } = await import('react-dom/server'), { Library } = await vite.ssrLoadModule('/me/library.jsx');
const html = (reels, arg) => renderToStaticMarkup(createElement(Library, { h: { reels, items: [], at: Date.now() }, d: D, arg, act: async () => true, say() {}, refresh: async () => {} }));
const text = (s) => s.replace(/<span class="only-heard"[^>]*>.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const EVIL = reel({ id: 'evil', title: '<img src=x onerror=alert(1)>', link: 'javascript:alert(1)', creator: '<b>x</b>', category: '<i>AI</i>', summary: '<script>x</script>', points: ['<svg onload=x>'], steps: ['<iframe>'], note: '"><script>', suits: '<u>', next: '<button onclick=x>', fits: 'yes', things: [{ name: '<a href=x>', link: 'javascript:alert(2)', price: 5 }, { name: 'shop', link: 'https://instagram.com@evil.example/' }, null], doubts: [{ claim: '<s>', why: '<s>' }], also: [{ link: 'data:text/html,x', creator: '<b>' }], used: [{ as: '<b>', title: '<b>' }] });

test('an empty library says how to add a reel, also when the database has no such table yet', () => { for (const r of [[], undefined]) { const t = text(html(r)); assert.match(t, /Nothing saved yet/); assert.match(t, /to Jarvis on WhatsApp/); assert.match(t, /second Instagram account/); assert.doesNotMatch(t, /undefined|NaN|null/); } });
test('a list starts with 24 cards and says how many there are', () => { const s = html(Array.from({ length: 300 }, (_, i) => reel({ title: `Lesson ${i}`, category: 'AI' }))); assert.equal(s.split('lib-card').length - 1, 24); assert.match(text(s), /300 reels/); assert.match(text(s), /Show 12 more of 276/); });
test('a card says what suits, what is doubtful and what it costs, and shows no picture of the reel', () => {
  const s = html([reel({ title: 'T', category: 'Food', creator: 'cook', summary: 'One. Two.', fits: 'partly', doubts: [{ claim: 'a', why: 'b' }, { claim: 'c', why: 'd' }], things: [{ name: 'x', price: 95 }] }), reel({ fits: 'no', title: 'U' })]), t = text(s); for (const x of ['Food', '@cook', 'One. Two.', 'Partly', '2 doubts', '₹95', 'Not for you', 'No category']) assert.ok(t.includes(x), x); assert.doesNotMatch(s, /<img|<video|<iframe/);
});
test('an opened reel has everything about it', () => {
  const r = reel({ id: 'full', title: 'T', category: 'Food', summary: 'Idea.', points: ['P1'], steps: ['S1'], things: [{ name: 'Pan', price: 900, link: 'https://shop.example.com/pan' }], fits: 'yes', suits: 'Because.', next: 'Cook.', doubts: [{ claim: 'Claim', why: 'Reason' }], note: 'Mine', also: [{ link: 'https://www.instagram.com/reel/zzzzz/', creator: 'other', at: '2026-12-01' }], used: [{ as: 'task', at: '2027-01-02T00:00:00Z', title: 'Cook it' }] }), s = html([r], 'FULL'), t = text(s);
  for (const x of ['Idea.', 'P1', 'S1', 'Pan', '₹900', 'shop.example.com', 'Why it suits you', 'Because.', 'Cook.', 'Claim', 'Reason', 'Mine', '@other', '1 December 2026', 'Cook it', 'Open on Instagram', 'Learning topic']) assert.ok(t.includes(x), x);
  const links = s.match(/<a [^>]*target="_blank"[^>]*>/g); assert.equal(links.length, 3); for (const a of links) assert.match(a, /rel="noopener noreferrer"/);
});
test('what a stranger wrote is only ever text', () => {
  for (const s of [html([EVIL]), html([EVIL], 'evil')]) { assert.doesNotMatch(s, /<(?:img|script|iframe|b>x|i>AI|u>|s>)|<svg onload|javascript:|href="(?:data|x)/); assert.match(s, /&lt;img src=x/); } assert.match(html([EVIL], 'evil'), /on evil\.example/); assert.doesNotMatch(html([EVIL], 'evil'), /Open on/);
});
test('one that waits or could not be read says so', () => { assert.match(text(html([reel({ id: 'w', state: 'waiting', at: new Date().toISOString() })], 'w')), /Jarvis is reading this one/); const t = text(html([reel({ id: 'u', state: 'unclear' })], 'u')); assert.match(t, /couldn’t read this one: it may be private or deleted/); assert.match(t, /Write what it teaches/); });
