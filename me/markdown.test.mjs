// node --test me/markdown.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { enter, freeSlug, inline, live, parse, plain, slugOf, summary, tick, ticked } from './markdown.js';

const same = assert.deepEqual, text = (v) => ({ t: 'text', v }), one = (body) => parse(body)[0].blocks[0];
// Counts the work itself, not the time spent waiting for a busy computer, and takes the best of a few tries. A pattern that gets stuck needs many seconds every time.
const worked = (work) => { const t = process.cpuUsage(); work(); const u = process.cpuUsage(t); return (u.user + u.system) / 1000; };
const fast = (what, work) => { let ms = Infinity; for (let n = 0; n < 4 && ms > 800; n++) ms = Math.min(ms, worked(work)); assert.ok(ms <= 800, `${what} took ${Math.round(ms)} ms of work`); };

test('headings start cards, and a small heading stays inside one', () => {
  const cards = parse('Hello\n# Plan\ntext\n## Packing ##\n### Clothes\n- Shirt\n#hashtag');
  same(cards.map((c) => c.title && plain(c.title)), [null, 'Plan', 'Packing']);
  same(cards[2].blocks.map((b) => b.t), ['head', 'list', 'text']);
  same(parse('# Goa trip\nBeach.\n## Packing', 'goa TRIP').map((c) => c.title && plain(c.title)), [null, 'Packing']);
  same(parse('# Goa trip\n## Packing\n- Shirt', 'Goa trip').map((c) => plain(c.title)), ['Packing']);
  same(plain(parse('# C#')[0].title), 'C#');
});
test('paragraphs keep their line breaks', () => {
  same(parse('one\ntwo\n\nthree')[0].blocks, [{ t: 'text', lines: [[text('one')], [text('two')]] }, { t: 'text', lines: [[text('three')]] }]);
  same(parse(''), []); same(parse(null), []); same(parse('\n \n'), []);
});
test('bold, italic, struck and code', () => {
  same(inline('a **b** *c* ~~d~~ `e*f*`'), [text('a '), { t: 'b', of: [text('b')] }, text(' '), { t: 'i', of: [text('c')] }, text(' '), { t: 's', of: [text('d')] }, text(' '), { t: 'code', v: 'e*f*' }]);
  same(inline('***x***'), [{ t: 'b', of: [{ t: 'i', of: [text('x')] }] }]);
  same(inline('*a **b** c*'), [{ t: 'i', of: [text('a '), { t: 'b', of: [text('b')] }, text(' c')] }]);
  same(inline('**Bus**: 9 pm')[0], { t: 'b', of: [text('Bus')] });
  for (const s of ['2 * 3 * 4', '3*10*60 kg', 'snake_case_name', '** no **', '**open', 'a*', '____', '`', '``', '~~', '5 ** 2 ** 3']) same(inline(s), [text(s)]);
  same(inline('\\*not italic\\*'), [text('*not italic*')]);
  same(inline('one<br>two').map((x) => x.t), ['text', 'br', 'text']);
});
test('links open only web addresses', () => {
  same(inline('[Stay](https://a.in/x_(1)) now'), [{ t: 'a', href: 'https://a.in/x_(1)', of: [text('Stay')] }, text(' now')]);
  same(inline('see https://www.a.in/b, or (http://c.in).'), [text('see '), { t: 'a', href: 'https://www.a.in/b', of: [text('a.in/b')] }, text(', or ('), { t: 'a', href: 'http://c.in/', of: [text('c.in')] }, text(').')]);
  same(inline('**https://a.in**'), [{ t: 'b', of: [{ t: 'a', href: 'https://a.in/', of: [text('a.in')] }] }]);
  same(inline('![Map](https://a.in/m.png)'), [{ t: 'a', href: 'https://a.in/m.png', of: [text('Map')] }]);
  // text that looks like an address inside a link doesn't make a second link
  same(inline('[https://good.in](https://a.in)'), [{ t: 'a', href: 'https://a.in/', of: [text('https://good.in')] }]);
});
test('script and other addresses stay harmless text', () => {
  for (const s of ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '[x](data:text/html,hi)', '[x](JaVaScRiPt:alert(1))', 'javascript:alert(1)', '[x](//a.in)', '[x](https://)', 'https://', '&lt;b&gt;'])
    same(parse(s), [{ title: null, blocks: [{ t: 'text', lines: [[text(s)]] }] }], s);
  const hrefs = (x) => (Array.isArray(x) ? x.flatMap(hrefs) : x && typeof x === 'object' ? [x.href, ...Object.values(x).flatMap(hrefs)].filter((v) => typeof v === 'string' && /:/.test(v)) : []);
  for (const u of hrefs(parse('[a](https://a.in"onclick=x) <https://b.in> [c]( javascript:x ) https://c.in/<script>'))) assert.match(u, /^https?:\/\//);
});
test('bullets, numbers and one level under them', () => {
  const l = one('- a\n  - b\n    - c\n  more of c\n* d\n+ e');
  same(l.items.map((x) => [plain(x.of), x.under?.items.map((y) => plain(y.of)) ?? []]), [['a', ['b', 'c']], ['d', []], ['e', []]]);
  same(l.items[0].under.items[1].more, [[text('more of c')]]);
  const n = one('3. three\n4) four\n   - under\n\n5. five');
  same([n.from, n.items.length, n.items[1].under.from], [3, 3, null]);
  same(parse('- a\n1. b')[0].blocks.length, 2); same(parse('- a\n\ntext')[0].blocks.map((b) => b.t), ['list', 'text']);
  same(one('**Bold** start').t, 'text'); same(one('-5 degrees').t, 'text');
});
test('lines to tick know where they are', () => {
  const l = one('- [ ] Passport\n- [x] **Charger**\n  1. [X] Cable\n- plain\n- [] Cap\n- [ ]');
  same(l.items.map((x) => [x.line, x.done, x.text]), [[0, false, 'Passport'], [1, true, '**Charger**'], [undefined, undefined, undefined], [4, false, 'Cap'], [undefined, undefined, undefined]]);
  same(l.items[1].under.items[0].line, 2); same(ticked([l]), { done: 2, total: 4 });
});
test('a tick changes one line and nothing else', () => {
  const body = '# Trip\r\n- [ ] Milk\r\n  - [ ] Milk\r\n\r\n* [x] Milk  \r\nMilk';
  same(tick(body, 2, 'Milk', true), body.replace('  - [ ] Milk', '  - [x] Milk'));
  same(tick(body, 1, 'Milk', true), body.replace('- [ ] Milk', '- [x] Milk'));
  same(tick(body, 4, 'Milk', false), body.replace('[x] Milk', '[ ] Milk'));
  same(tick('New line on top\n- [ ] Eggs\n- [ ] $& $1', 1, '$& $1', true), 'New line on top\n- [ ] Eggs\n- [x] $& $1');
  same(tick('- [ ] Eggs', 0, 'Milk', true), null); same(tick('Milk', 0, 'Milk', true), null); same(tick('1. [] Go', 0, 'Go', true), '1. [x] Go');
  // every line the page can tick is found again
  for (const eol of ['\n', '\r\n', '\r']) { const b = ['- [ ] a', '\t- [ ] a', '2) [x] b  ', '- [ ] a'].join(eol), all = one(b); for (const x of [...all.items, ...(all.items[0].under?.items ?? [])]) if (x.text) same(parse(tick(b, x.line, x.text, !x.done)).length, 1); }
});
test('tables, also broken ones', () => {
  const t = one('| Item | Cost | When |\n|:--|--:|:-:|\n| Bus \\| train | ₹1,200 | |\n| Stay | 3,400 | **Fri** | extra |\n| Food |');
  same(t.head.map(plain), ['Item', 'Cost', 'When']); same(t.side, ['left', 'right', 'center', 'left']);
  same(t.rows.map((r) => r.map(plain)), [['Bus | train', '₹1,200', ''], ['Stay', '3,400', 'Fri', 'extra'], ['Food']]);
  same(one('a | b\n--- | ---\n1 | 2').rows.length, 1); same(one('| a | b |\n| 1 | 2 |').rows.length, 1); same(one('| | |\n|---|---|\n| 1 | x |').head, null);
  same(one('| Day | Kg |\n|---|---|\n| Mon | 72.5 |').side, ['left', 'right']);
  for (const s of ['| lonely |', 'a | b', '|', '||', '|---|---|', '|\n|', '| a |\n|', '|||\n|||\n|||']) assert.ok(parse(s).length, s);
  same(one('either | or').lines, [[text('either | or')]]);
});
test('quotes, lines and code', () => {
  same(one('> one\n>two').lines, [[text('one')], [text('two')]]); same(parse('a\n---\nb\n* * *')[0].blocks.map((b) => b.t), ['text', 'rule', 'text', 'rule']);
  same(one('```js\n- [ ] not a tick\n```'), { t: 'pre', text: '- [ ] not a tick' }); same(one('```\nnever closed'), { t: 'pre', text: 'never closed' });
});
test('live pieces', () => {
  same(live('{{weight 90}}'), { t: 'chart', name: 'weight', days: 90 }); same(live('{{ Sleep }}'), { t: 'chart', name: 'sleep', days: 30 }); same(live('{{study: last 5 days}}'), { t: 'chart', name: 'study', days: 7 }); same(live('{{steps 9999}}').days, 400);
  same(live('{{tasks}}'), { t: 'open', name: 'tasks' });
  same(live('{{countdown 2027-12-05 Half marathon}}'), { t: 'countdown', day: '2027-12-05', label: 'Half marathon' }); same(live('{{countdown 2027-12-05}}').label, '');
  same(live('{{progress 12 of 21 km, Longest run}}'), { t: 'progress', now: 12, goal: 21, unit: 'km', label: 'Longest run' });
  same(live('{{progress ₹45,000 of ₹1,20,000, Fund, safe}}'), { t: 'progress', now: 45000, goal: 120000, unit: '₹', label: 'Fund, safe' });
  same(live('{{progress 60%, Thesis}}'), { t: 'progress', now: 60, goal: 100, unit: '%', label: 'Thesis' }); same(live('{{progress 3/10}}'), { t: 'progress', now: 3, goal: 10, unit: '', label: '' });
  for (const s of ['{{weather}}', '{{weight ninety}}', '{{countdown 2027-02-30 x}}', '{{countdown soon}}', '{{progress 5}}', '{{progress 1 of 0}}', '{{progress a of b}}', '{{tasks now}}', '{{}}', '{{', '{{constructor}}', '{{weight}} and more']) same(one(s), { t: 'text', lines: [[text(s)]] }, s);
  same(parse('Before\n{{tasks}}\nafter')[0].blocks.map((b) => b.t), ['text', 'open', 'text']);
  same(parse('{{weight 90}} {{waist}}\n{{sleep}}{{tasks}}')[0].blocks.map((b) => b.name), ['weight', 'waist', 'sleep', 'tasks']); same(parse('{{weight}} {{weather}}')[0].blocks.length, 1); same(one('{{weight}} {{weather}}').t, 'text');
});
test('Telugu, emoji and Windows line ends', () => {
  same(parse('# గోవా యాత్ర 🏖️\r\n\r\n**ప్యాకింగ్** జాబితా\r\n- [ ] ఛార్జర్ 🔌\r\n').map((c) => [plain(c.title), c.blocks.map((b) => b.t)]), [['గోవా యాత్ర 🏖️', ['text', 'list']]]);
  same(tick('- [ ] ఛార్జర్ 🔌', 0, 'ఛార్జర్ 🔌', true), '- [x] ఛార్జర్ 🔌'); same(slugOf('గోవా'), 'page'); same(inline('👨‍👩‍👧 *సరే*'), [text('👨‍👩‍👧 '), { t: 'i', of: [text('సరే')] }]);
  same(inline('క*ఖ*గ'), [text('క*ఖ*గ')]);
});
test('addresses of pages', () => {
  same(['Goa trip!', '  50% off / Diwali  ', '---', '🏖️', 'Ünique é', `${'a'.repeat(59)} b`].map(slugOf), ['goa-trip', '50-off-diwali', 'page', 'page', 'nique', 'a'.repeat(59)]);
  same(freeSlug('Goa trip', []), 'goa-trip'); same(freeSlug('Goa trip', ['goa-trip', 'goa-trip-2']), 'goa-trip-3');
  const long = freeSlug('b'.repeat(80), ['b'.repeat(60)]); same([long.length, long.endsWith('-2')], [60, true]);
});
test('a page in short', () => {
  same(summary('# Trip\n## Packing\n- [x] Cap\n- [ ] Shoes\n\nWe **leave** Friday.', 'Trip'), { first: 'We leave Friday.', live: false, done: 1, total: 2 });
  same(summary('- [ ] Cap', 'x').first, 'Cap'); same(summary('{{weight}}', 'x'), { first: '', live: true, done: 0, total: 0 }); same(summary('', 'x').total, 0);
});
test('a tick finds its line after others were added', () => {
  const was = '## Mon\n- [ ] Workout\n\n## Tue\n- [ ] Workout\n- [ ] Read\n', now = '## Note\nHi\n- [ ] A\n- [ ] B\n\n' + was, tue = (s) => s.replace('## Tue\n- [ ] Workout', '## Tue\n- [x] Workout');
  same(tick(now, 4, 'Workout', true, was), tue(now)); same(tick(was, 4, 'Workout', true), tue(was)); same(tick('- [ ] A\n- [ ] A\n- [ ] A', 1, 'A', true), '- [ ] A\n- [x] A\n- [ ] A');
  same(tick('- [ ] New\n- [ ] A\n- [ ] A', 1, 'A', true, '- [ ] A\n- [ ] A'), '- [ ] New\n- [ ] A\n- [x] A'); same(tick('- [ ] B', 0, 'A', true, '- [ ] A'), null);
});
test('code in one line, and fences of any length', () => {
  same(inline('run ```npm run dev``` now'), [text('run '), { t: 'code', v: 'npm run dev' }, text(' now')]); same(parse('```npm run dev```\n\n- [ ] Next')[0].blocks.map((b) => b.t), ['text', 'list']);
  same(one('````\n```js\nx\n```\n````'), { t: 'pre', text: '```js\nx\n```' }); same(one('~~~\n- [ ] no\n~~~'), { t: 'pre', text: '- [ ] no' });
});
test('Enter in front of the first word makes room above', () => {
  same(enter('- [x] Charger', 6), { cut: 6, put: '- [ ] \n- [x] ' }); same(enter('- Charger', 2), { cut: 2, put: '- \n- ' }); same(enter('3. Charger', 3), { cut: 3, put: '3. \n4. ' });
});
test('Enter goes on with a list', () => {
  same(enter('- [x] Milk', 10), { put: '\n- [ ] ' }); same(enter('a\n  9. go', 9), { put: '\n  10. ' }); same(enter('- Milk\n- ', 9), { cut: 2 }); same(enter('- [ ] ', 6), { cut: 6 });
  same(enter('plain', 5), null); same(enter('- Milk', 0), null); same(enter('', 0), null);
});
test('the longest page is drawn at once, whatever is on it', () => {
  const n = 20000, fill = (s) => s.repeat(Math.ceil(n / s.length)).slice(0, n);
  for (const s of ['a', '*', '**', '**a ', '*a ', '_', '~~a', '`', '[', '[a](', '[a](https://', '(', '#', '# ', '- ', '- a\n', '- [ ] a\n', '  - a\n', '|', '| a ', '| a | b |\n', '|-', '> ', '>\n', '\n', ' ', ' \n', '{', '{{', '{{weight}}\n', '{{weight}} ', '{{a}}', 'https://', 'https://a.in ', '\\', '<br', '!', '1. ', '```\n', '\t', '-', '- - ', '🏖️', 'క ', '1,', '{{progress 1,', 'a |\n', '|\n'])
    fast(JSON.stringify(s), () => { const b = fill(s); assert.ok(Array.isArray(parse(b, 'x'))); summary(b, 'x'); tick(b, 5, 'a', true); });
  fast('one very wide row', () => { const b = parse('|'.repeat(n / 2) + '\n|'.repeat(n / 4))[0].blocks[0]; assert.equal(b.rows.length, n / 4); assert.equal(b.side.length, n / 2 - 1); });
  fast('a hash far away', () => parse(`# a${'#'.repeat(n)}b`)); fast('spaces', () => parse(`- a${' '.repeat(n)}b\n# a${' '.repeat(n)}b`)); fast('a long rule', () => parse(`${'- '.repeat(n / 2)}x`));
});
