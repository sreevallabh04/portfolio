// node --test me/gmail.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { script } from './gmail.js';

const HUB = 'https://hub.example/functions/v1/hub', CODE = 'KTRWMQXHPB', ME = 'tara.nair@mail.example', MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const text = script(HUB, CODE), ist = (s) => Date.parse(`${s}+05:30`), NOW = ist('2026-12-30T10:00:00');
// The pasted text with Google's services handed in, in a place that has nothing else: no console, no timers, no page.
const place = vm.createContext({}), SERVICES = ['GmailApp', 'UrlFetchApp', 'PropertiesService', 'ScriptApp', 'LockService', 'Utilities', 'Logger'];
const program = vm.runInContext(`(function (Date, ${SERVICES}) {\n${text}\nreturn { start, check, mail_, AMOUNT }; })`, place), clock = vm.runInContext('(time) => class extends Date { constructor(...a) { super(...(a.length ? a : [time()])); } static now() { return time(); } }', place);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)), ids = (list) => list.map((m) => m.id);
let made = 0;
/** A made-up mail from some moment, in a conversation of its own unless told otherwise. */
const mail = (at, o = {}) => { made += 1; return { id: `19b${made.toString(16).padStart(13, '0')}`, thread: `t${made}`, at, from: 'Lotus Bank <alerts@lotusbank.example>', subject: 'Transaction alert', text: `Rs.${made}.50 was debited from your account XX4471.`, ...o }; };
/** Only what is listed can be used. Anything else throws, above all what would change the mailbox. */
const only = (what, o) => new Proxy(o, { get: (t, k) => { if (k in t || typeof k === 'symbol') return t[k]; throw new Error(`${what}.${k} is not for this script`); } });

/**
 * Google and the hub, as strict as the real ones. They outlast a run. The script's own variables don't, so every run starts at the top of the text.
 * net(path, mails) says what the hub answers: a number, 'gone' for no answer, 'hangs' for none until the script gives up, or 'lost' when it took the mails but the answer never came back.
 * cut is when Google ends a run in the middle, whatever it is doing. no(what, now) says why Gmail refuses a search, conversations or a body at that time, or nothing. A mail's `at` is when it came. `says` is the time written on it, when that's another one.
 */
function world(mails = [], o = {}) {
  const w = { now: NOW, mails, props: new Map(), triggers: [], busy: false, posts: [], got: [], log: [], read: [], asked: [], code: CODE, keys: [], net: () => 200, edges: false, reading: 100, posting: 400, broken: false, no: () => null, calls: 0, worked: 0, cut: Infinity, searching: 300, ...o }, found = new Map();
  const alive = () => { if (w.now >= w.cut) throw new Error('cut off'); }, gmail = (what) => { alive(); w.calls++; const why = w.no(what, w.now); if (why) throw new Error(why); };
  const put = (k, v) => { alive(); assert.equal(typeof v, 'string'); assert.ok(Buffer.byteLength(v) <= 9216, `${k} is too long to keep`); w.props.set(k, v); };
  w.message = (x) => only('mail', { getId: () => x.id, getDate: () => new Date(Math.floor((x.says ?? x.at) / 1000) * 1000), getFrom: () => x.from, getSubject: () => x.subject, isInTrash: () => !!x.trash, isDraft: () => !!x.draft, isInChats: () => !!x.chat, isInInbox: () => !(x.spam || x.trash || x.sent || x.archived),
    getPlainBody: () => { w.now += w.reading; gmail('body'); if (x.stuck > w.now) throw new Error('Service error: Gmail'); w.read.push(x.id); return x.text.replace(/\n/g, '\r\n'); }, getBody: () => x.html ?? `<div>${x.text}</div>`, getHeader: (name) => { if (name === 'Message-ID') return x.typed ?? `<${x.id}@lotusbank.example>`; if (name === 'X-Mailer') return x.mailer ?? ''; if (name === 'User-Agent') return x.agent ?? ''; assert.equal(name, 'Delivered-To'); return x.sent ? '' : ME; } });
  const google = {
    GmailApp: only('GmailApp', {
      search: (...a) => {
        const q = a[0].match(/^\{([a-z ]+)\} -in:sent -in:drafts -in:spam -in:trash after:(\d+) before:(\d+)$/); assert.ok(q, a[0]); assert.equal(a.length, 3); assert.ok(a[2] <= 500); if (w.broken) throw new Error('Service error: Gmail'); gmail('search');
        w.now += w.searching; w.asked.push((q[3] - q[2]) * 1000); const words = new Set(q[1].split(' ')), after = +q[2] + (w.edges ? 0 : 1), before = +q[3] - (w.edges ? 0 : 1); // Google doesn't say whether the edges count
        const hits = w.mails.filter((x) => x.at >= after * 1000 && x.at < (before + 1) * 1000 && Math.max(x.at, x.shown ?? 0) <= w.now && !x.sent && !x.draft && !x.spam && !x.trash && `${x.subject} ${x.text} ${x.html ?? ''}`.toLowerCase().split(/[^a-z]+/).some((t) => words.has(t)));
        return [...new Set(hits.sort((p, r) => r.at - p.at).map((x) => x.thread))].slice(a[1], a[1] + a[2]).map((id) => { const t = only('conversation', { isInSpam: () => w.mails.some((x) => x.thread === id && x.spam) }); found.set(t, id); return t; });
      },
      getMessageById: (id) => { gmail('message'); const x = w.mails.find((m) => m.id === id); if (x) return w.message(x); if (w.edges) return null; throw new Error('Invalid argument: id'); },
      getMessagesForThreads: (list) => { assert.ok(list.length > 0 && list.length <= 100, `${list.length} conversations at once`); gmail('conversations'); w.now += 300; const all = new Map(list.map((t) => [found.get(t), []])); for (const x of w.mails) if (Math.max(x.at, x.shown ?? 0) <= w.now) all.get(x.thread)?.push(x); return [...all.values()].map((x) => x.sort((p, r) => p.at - r.at).map(w.message)); },
    }),
    UrlFetchApp: only('UrlFetchApp', {
      fetch: (url, { method, contentType, payload, headers, muteHttpExceptions, timeoutSeconds, ...rest }) => {
        alive();
        assert.deepEqual([method, contentType, muteHttpExceptions, rest], ['post', 'application/json', true, {}]); assert.ok(timeoutSeconds > 0 && timeoutSeconds <= 60); assert.ok(url.startsWith(`${HUB}/`), url);
        assert.ok(Buffer.byteLength(payload) < 1e6, 'more than the hub takes at once'); const path = url.slice(HUB.length), body = JSON.parse(payload); assert.ok(!body.mails || (body.mails.length <= 50 && body.mails.every((m) => m.text.length <= 4000 && m.id.length <= 100 && m.subject.length <= 300 && m.from.length <= 300)));
        const key = headers.authorization?.match(/^Bearer (hub_\w+)$/)[1]; w.posts.push({ path, body, key, at: w.now + w.posting });
        let net = w.net(path, body.mails), said = { ok: true }; if (net === 'hangs') w.now += timeoutSeconds * 1000; else w.now += w.posting; if (['gone', 'hangs'].includes(net)) throw new Error('Address unavailable');
        if (path === '/pair' && net === 200) { if (body.code === w.code) { w.code = null; w.keys.push(`hub_${w.keys.length}${'e'.repeat(63)}`); said = { key: w.keys.at(-1) }; } else net = 403; }
        if (path === '/mail' && [200, 'lost'].includes(net)) { if (w.keys.includes(key)) w.got.push(...body.mails); else net = 401; }
        if (net === 'lost') throw new Error('Timed out'); return { getResponseCode: () => net, getContentText: () => JSON.stringify(said) };
      },
    }),
    PropertiesService: { getScriptProperties: () => only('properties', { getProperty: (k) => w.props.get(k) ?? null, setProperty: put, setProperties: (all) => { for (const [k, v] of Object.entries(all)) put(k, v); }, deleteProperty: (k) => { alive(); w.props.delete(k); } }) },
    ScriptApp: only('ScriptApp', {
      AuthMode: { FULL: 'full' }, requireAllScopes: (mode) => { assert.equal(mode, 'full'); if (w.boxes) throw new Error('Authorization is required'); }, getProjectTriggers: () => w.triggers.map((t) => only('trigger', { t, getHandlerFunction: () => t.name })),
      deleteTrigger: (...a) => { assert.equal(a.length, 1); assert.ok(w.triggers.includes(a[0].t)); w.triggers = w.triggers.filter((t) => t !== a[0].t); },
      newTrigger: (name) => ({ timeBased: () => ({ everyMinutes: (every) => ({ create: () => { assert.ok([1, 5, 10, 15, 30].includes(every)); assert.ok(w.triggers.length < 20); w.triggers.push({ name, every }); } }) }) }),
    }),
    LockService: { getScriptLock: () => ({ tryLock: (ms) => { if (w.busy) { w.now += ms; return false; } w.busy = true; return true; } }) },
    Utilities: { sleep: (ms) => { w.now += ms; } }, Logger: { log: (s) => { alive(); w.log.push(s); } },
  };
  w.open = () => program(clock(() => w.now), ...SERVICES.map((x) => google[x]));
  w.run = (name) => { const from = w.now, mine = !w.busy; try { w.open()[name]({ triggerUid: '7' }); } finally { if (mine) w.busy = false; assert.ok(w.now - from < 6 * MINUTE, `${(w.now - from) / MINUTE} minutes is too long`); } return w; };
  /** Time goes by, and the script runs as long as it has its trigger. */
  w.pass = (time) => { for (const end = w.now + time; w.now < end;) { const next = w.now + 5 * MINUTE; for (const t of w.triggers) { const from = w.now; w.run(t.name); w.worked += w.now - from; } w.now = Math.max(w.now, next); } return w; };
  return w;
}
/** What came in, or should have, in a fixed order. */
const sorted = (list) => [...list].sort(), all = (w, but = []) => sorted(ids(w.mails).filter((id) => !but.includes(id))), came = (w) => sorted(new Set(ids(w.got)));
/** What is handed over of one mail, or null. */
const handed = (o) => { const w = world(); return w.open().mail_(w.message(mail(NOW - HOUR, o))); };

test('the text is whole, short, and only reads', () => {
  const lines = text.trimEnd().split('\n'), found = (look) => [...new Set(text.match(look))].sort(), services = () => ({ PropertiesService: { getScriptProperties: () => ({}) } });
  assert.ok(lines.length < 130, `${lines.length} lines`); assert.ok(text.includes(`HUB = "${HUB}", CODE = "${CODE}"`)); const bare = vm.createContext(services()); vm.runInContext(text, bare); assert.equal(typeof bare.start, 'function', 'as it stands, too');
  assert.ok(![...text].some((c) => c < ' ' && c !== '\n'), 'a backslash got lost'); assert.doesNotMatch(text, /`|\$\{|undefined|—/);
  for (const odd of ['https://x.example/"\\', '`${"\'$& $1 $`', 'a\nb\r\u2028\\u0041', '</script><!-- */ //']) { const o = vm.createContext(services()); vm.runInContext(`${script(odd, odd)}\nthis.got = [HUB, CODE].join('|');`, o); assert.equal(o.got, `${odd}|${odd}`, 'the address and the code arrive as they are'); }
  assert.deepEqual([...text.matchAll(/^function (\w+)/gm)].map((m) => m[1]).filter((f) => !f.endsWith('_')), ['start', 'check'], 'start comes first in the box at the top, and the helpers are not in it');
  // Google asks for permission by the names it finds in the text, even in comments.
  assert.deepEqual(found(/\b(?:[A-Z][A-Za-z]+(?:App|Service)|Session|Utilities|Logger|Maps|Gmail|Drive|People)(?=\.)/g), ['GmailApp', 'LockService', 'Logger', 'PropertiesService', 'ScriptApp', 'UrlFetchApp', 'Utilities']);
  assert.deepEqual(found(/GmailApp\.\w+/g), ['GmailApp.getMessageById', 'GmailApp.getMessagesForThreads', 'GmailApp.search']); assert.deepEqual(found(/(?:(?<![\w/])[mt]|\])\.\w+(?=\()/g), ['].getDate', '].isInSpam', 'm.getBody', 'm.getDate', 'm.getFrom', 'm.getHeader', 'm.getId', 'm.getPlainBody', 'm.getSubject', 'm.isDraft', 'm.isInChats', 'm.isInInbox', 'm.isInTrash', 't.getHandlerFunction']);
});

test('start links it once and sets the clock', () => {
  const w = world([mail(NOW - DAY)], { triggers: [{ name: 'check', every: 1 }, { name: 'check', every: 5 }] }).run('start');
  assert.deepEqual(w.posts[0], { path: '/pair', body: { code: CODE }, key: undefined, at: w.posts[0].at }); assert.ok(w.posts.slice(1).every((p) => p.path === '/mail' && p.body.via === 'mail' && p.key === w.keys[0]));
  assert.deepEqual(w.triggers, [{ name: 'check', every: 5 }]); assert.equal(w.props.get('key'), w.keys[0]); assert.equal(w.got.length, 1); assert.match(w.log[0], /^It is set up/);
  w.pass(DAY); assert.equal(w.posts.filter((p) => p.path === '/pair').length, 1);
});
test('start again repairs it, although the code is used up', () => {
  for (const net of [200, 'gone', 500]) {
    const w = world([mail(NOW - DAY)]).run('start'), key = w.keys[0]; w.triggers = []; w.now += 3 * DAY; w.mails.push(mail(w.now - HOUR)); w.net = (path) => (path === '/pair' ? net : 200); w.run('start');
    assert.deepEqual(w.triggers, [{ name: 'check', every: 5 }]); assert.equal(w.props.get('key'), key); assert.deepEqual(ids(w.got), ids(w.mails));
  }
  const w = world([mail(NOW - DAY)]).run('start'); w.code = CODE; w.run('start'); assert.equal(w.keys.length, 2); assert.equal(w.props.get('key'), w.keys[1], 'a new code brings a new key');
  for (const minute of [2, 12, 22]) { const away = world([], { net: (path) => (path === '/pair' ? 200 : 'gone') }).run('start').pass(3 * HOUR); away.now = NOW + 4 * HOUR + minute * MINUTE; away.net = () => 200; away.mails.push(mail(away.now - MINUTE)); away.run('start'); assert.equal(away.got.length, 1, 'after a long outage it looks at once'); }
});
test('start says what is wrong, and sets nothing up', () => {
  const no = (o, says) => { const w = world([mail(NOW - DAY)], o); assert.throws(() => w.run('start'), says); assert.deepEqual([w.triggers, [...w.props], w.got], [[], [], []]); };
  no({ code: 'another' }, /^Error: This copy is too old or was used before\. Copy the script from your dashboard again\.$/); no({ boxes: true }, /Authorization is required/);
  for (const net of ['gone', 500, 404]) no({ net: () => net }, /^Error: Your dashboard did not answer\. Press Run again in a minute\.$/);
});
test('start leaves other triggers alone, and check says where to begin', () => {
  const w = world([], { triggers: [{ name: 'backup', every: 30 }, { name: 'check', every: 1 }] }).run('start'); assert.deepEqual(w.triggers, [{ name: 'backup', every: 30 }, { name: 'check', every: 5 }]);
  const none = world().run('check'); assert.deepEqual([none.posts, none.asked, none.log], [[], [], ['To begin, choose "start" in the box at the top and press Run.']]);
});

test('the first look goes back to the first day of last month in India', () => {
  for (const [now, first] of [['2026-12-30T10:00:00', '2026-11-01'], ['2026-12-31T23:50:00', '2026-11-01'], ['2027-01-01T00:10:00', '2026-12-01'], ['2027-03-31T12:00:00', '2027-02-01']]) {
    const at = ist(`${first}T00:00:00`), one = { thread: 'one' }, w = world([mail(at - DAY, one), mail(at - 1000, one), mail(at, one), mail(at + 1000, one)], { now: ist(now) }).run('start'); assert.deepEqual(ids(w.got), ids(w.mails.slice(2)), now);
  }
});
test('the first look can take until the next month', () => {
  for (const down of ['gone', 500]) { const w = world(many(200, (i) => mail(ist('2026-11-01T00:10:00') + i * 7 * HOUR)), { net: (path) => (path === '/pair' ? 200 : down) }).run('start').pass(4 * DAY); assert.equal(w.got.length, 0); w.net = () => 200; w.pass(2 * HOUR); assert.deepEqual(came(w), all(w), 'still from 1 November'); }
});
test('1,500 mails at the first look', () => {
  const w = world(many(1500, (i) => mail(NOW - 59 * DAY + i * 56 * MINUTE)), { reading: 300, posting: 2500 }).run('start'); assert.ok(w.got.length > 200 && w.got.length < 1500); w.pass(30 * MINUTE); assert.deepEqual(ids(w.got), ids(w.mails), 'every one once, the oldest first'); assert.ok(w.calls < 2000 && w.worked < 20 * MINUTE, `${w.calls} calls, ${w.worked / MINUTE} minutes`);
});
test('none falls between two stretches of the first look', () => {
  const w = world(many(900, (i) => { const at = NOW - 55 * DAY + i * 1.4 * HOUR; return mail(at, { says: at + [-5, -0.5, -0.01, 0, 0.2, 5.5][i % 6] * HOUR }); }), { reading: 1500 }).run('start').pass(3 * HOUR); assert.deepEqual(came(w), all(w));
});
test('however slow Gmail is, it gets on, and no run is cut off by Google', () => {
  for (const reading of [5000, 9000, 25000]) { const w = world(many(120, (i) => mail(NOW - 30 * DAY + i * 5 * HOUR)), { reading, posting: 20000 }).run('start').pass(12 * HOUR); assert.deepEqual(ids(w.got), ids(w.mails)); }
  const w = world([mail(NOW - HOUR)], { searching: 30000 }).run('start'); assert.equal(w.got.length, 0); w.pass(10 * MINUTE); assert.equal(w.got.length, 1, 'an almost empty mailbox');
});
test('a run that Google ends in the middle loses nothing', () => {
  for (let seed = 1; seed < 7; seed++) {
    let r = seed * 104729; const roll = (n) => { r = (r * 48271) % 2147483647; return r % n; }, w = world(many(300, (i) => mail(NOW - 50 * DAY + i * 4 * HOUR)), { net: (path, list) => (list?.length > 1 && !roll(9) ? 500 : 200) }), { run } = w;
    w.run = (name) => { w.cut = w.now + 1500 + roll(20000); w.mails.push(mail(w.now + roll(5000))); try { run(name); } catch (e) { assert.equal(e.message, 'cut off'); } w.cut = Infinity; return w; }; w.run('start'); assert.equal(w.triggers.length, 1); w.pass(6 * HOUR); w.run = run; w.pass(HOUR); assert.deepEqual(came(w), all(w), `${seed}`);
  }
  const w = world(many(300, (i) => mail(NOW - 5 * DAY + i * MINUTE, { thread: `chat${i % 5}`, text: 'Lunch at one? I paid nobody.' })), { reading: 1000 }), { run } = w; w.run = (name) => { w.cut = w.now + 100000; try { run(name); } catch (e) { assert.equal(e.message, 'cut off'); } w.cut = Infinity; return w; }; w.run('start').pass(HOUR); assert.equal(new Set(w.read).size, 300); assert.ok(w.read.length < 450, `${w.read.length}: it remembers where it was`);
});
test('at most 40 at once, the oldest first', () => {
  const mails = many(150, (i) => mail(NOW - DAY - ((i * 67) % 150) * 10 * MINUTE)), w = world(mails).run('start').pass(HOUR), sizes = w.posts.slice(1).map((p) => p.body.mails.length);
  assert.deepEqual(ids(w.got), ids(mails.sort((a, b) => a.at - b.at))); assert.equal(Math.max(...sizes), 40); assert.ok(sizes.filter(Boolean).length < 10, `${sizes}`);
});
test('more conversations than one search gives', () => {
  const w = world(many(700, (i) => mail(NOW - HOUR - Math.floor(i / 7) * 1000, { text: `Paid Rs ${i + 1}` })), { reading: 10 }).run('start').pass(HOUR); assert.equal(w.got.length, 700); assert.equal(new Set(ids(w.got)).size, 700);
});
test('a long first look is done in pieces', () => {
  const mails = many(900, (i) => mail(NOW - 50 * DAY + i * HOUR)), w = world(mails, { reading: 1500 }).run('start'); assert.ok(w.got.length > 0 && w.got.length < 300); assert.match(w.log.at(-1), /^There is more to read/);
  w.pass(2 * HOUR); assert.deepEqual(ids(w.got), ids(mails)); assert.equal(new Set(w.read).size, w.read.length, 'no mail is opened twice');
  const slow = world(mails.slice(-90), { posting: 59000 }).run('start').pass(HOUR); assert.deepEqual(ids(slow.got), ids(slow.mails));
});

test('trouble at the hub loses nothing', () => {
  for (const net of ['gone', 'lost', 429, 500, 503]) for (const nth of [1, 2]) {
    let n = 0; const mails = many(90, (i) => mail(NOW - DAY + i * MINUTE)), w = world(mails, { net: (path) => (path === '/mail' && ++n === nth ? net : 200) }).run('start');
    assert.equal(w.posts.length, 1 + nth, 'it stops at once'); assert.match(w.log.at(-1), /did not answer/); w.mails.push(mail(w.now + 1000)); w.pass(10 * MINUTE); assert.deepEqual([...new Set(ids(w.got))], ids(w.mails)); if (net !== 'lost') assert.equal(w.got.length, 91);
  }
  const w = world([mail(NOW - HOUR)]).run('start'); w.net = () => 'gone'; w.mails.push(...many(60, (i) => mail(w.now + i * HOUR))); w.pass(3 * DAY); assert.equal(w.got.length, 1); w.net = () => 200; w.pass(35 * MINUTE); assert.deepEqual(ids(w.got), ids(w.mails), 'three days without a connection');
});
test('trouble in Gmail is tried again quietly', () => {
  const w = world([mail(NOW - HOUR)], { broken: true }).run('start'); assert.match(w.log.at(-1), /^This look stopped early\. .*Service error: Gmail$/); assert.equal(w.posts.length, 1, 'it does not say that it looked'); w.broken = false; w.pass(10 * MINUTE); assert.deepEqual(ids(w.got), ids(w.mails));
});
test('when Gmail has had enough for today, no mail is given up', () => {
  for (const what of ['search', 'conversations', 'body']) { const w = world(many(700, (i) => mail(NOW - 50 * DAY + i * HOUR)), { no: (x, now) => (x === what && now > NOW + 2000 && now < NOW + 20 * HOUR ? 'Service invoked too many times for one day: gmail.' : null) }).run('start').pass(DAY); assert.deepEqual(came(w), all(w), what); assert.ok(!w.log.some((s) => /too long to keep/.test(s)), 'more than it can keep for later'); }
});
test('a mail that Gmail cannot open does not hold up the others', () => {
  const mails = many(50, (i) => mail(NOW - HOUR + i * MINUTE)), odd = [3, 4, 5, 6, 7, 48].map((i) => mails[i]), w = world(mails); for (const m of odd) m.stuck = Infinity;
  w.run('start'); assert.deepEqual(ids(w.got), ids(mails).filter((id) => !ids(odd).includes(id))); w.mails.push(mail(w.now + MINUTE)); w.pass(10 * MINUTE); assert.equal(w.got.at(-1).id, w.mails.at(-1).id); assert.ok(!w.log.some((s) => /stopped early/.test(s)));
  w.pass(3 * DAY); assert.equal(w.got.length, 45); odd[0].stuck = 0; odd[4].stuck = 0; w.pass(4 * HOUR); assert.deepEqual(sorted(ids(w.got).slice(45)), sorted([odd[0].id, odd[4].id]), 'they come in as soon as Gmail opens them, also days later'); assert.ok(!w.log.some((s) => /stopped early/.test(s)));
  let n = 0; const once = world(many(9, (i) => mail(NOW - HOUR + i * MINUTE)), { no: (what) => (what === 'body' && ++n === 4 ? 'Service error: Gmail' : null) }).run('start'); assert.deepEqual(ids(once.got), ids(once.mails), 'it only stumbled');
});
const breaksOn = (bad, how = 500) => (path, list) => (list?.some((m) => bad.includes(m.id)) ? how : 200);
test('a mail that the hub breaks on does not hold up the others', () => {
  for (const how of [500, 503, 546, 'gone', 'hangs']) {
    const mails = many(60, (i) => mail(NOW - 20 * DAY + i * 6 * HOUR)), bad = [0, 17, 18, 40].map((i) => mails[i].id), w = world(mails, { net: breaksOn(bad, how) }).run('start').pass(2 * HOUR); assert.deepEqual(came(w), all(w, bad), `${how}`);
    const late = mail(w.now + MINUTE); w.mails.push(late); w.pass(10 * MINUTE); assert.equal(w.got.at(-1).id, late.id, 'back to normal');
  }
  const mails = many(400, (i) => mail(NOW - 5 * HOUR + i * 40000)), pairs = many(400, (i) => i).filter((i) => i % 25 > 22).map((i) => mails[i].id), full = world(mails, { net: breaksOn(pairs) }).run('start').pass(HOUR); assert.deepEqual(came(full), all(full, pairs), 'two side by side, many times');
  const row = many(60, (i) => mail(NOW - 20 * DAY + i * 6 * HOUR)), five = ids(row.slice(20, 25)), slow = world(row, { net: breaksOn(five) }).run('start').pass(5 * HOUR); assert.deepEqual(came(slow), all(slow, five), 'five in a row take some hours');
  const w = world([mail(NOW - DAY)]).run('start'), bad = mail(w.now + MINUTE); w.net = breaksOn([bad.id]); w.mails.push(bad); w.pass(3 * HOUR); const n = w.posts.length; w.pass(HOUR); assert.ok(w.posts.length - n < 20, 'the newest one of all: it does not go wild');
  w.mails.push(mail(w.now + MINUTE)); w.pass(35 * MINUTE); assert.equal(w.got.at(-1).id, w.mails.at(-1).id, 'and the next one still comes in');
});
test('when the hub breaks on every mail, or now and then, it is not the mails', () => {
  const quiet = { text: 'Lunch at one? I paid nobody.' };
  for (const mails of [many(200, (i) => mail(NOW - 50 * DAY + i * 5 * HOUR, i % 3 ? {} : quiet)), many(8, (i) => mail(NOW - 56 * DAY + i * 7.5 * DAY))]) {
    const w = world(mails, { net: (path, list) => (list?.length ? 500 : 200) }).run('start').pass(20 * HOUR); assert.equal(w.got.length, 0); assert.ok(w.posts.length < 1200, `${w.posts.length} times`); w.net = () => 200; w.pass(HOUR); assert.deepEqual(came(w), all(w, ids(mails.filter((m) => m.text === quiet.text))));
  }
  for (let seed = 1; seed < 9; seed++) { let r = seed * 7919; const roll = (n) => { r = (r * 48271) % 2147483647; return r % n; }, shaky = world(many(400, (i) => mail(NOW - 50 * DAY + i * 3.2 * HOUR)), { net: (path) => (path === '/mail' && !roll(20) ? ['gone', 'lost', 429, 500][roll(4)] : 200) }).run('start').pass(4 * DAY); assert.deepEqual(came(shaky), all(shaky), `${seed}`); }
});
test('when the hub cannot store payments for a while, all of them come in once it can', () => {
  // It answers, and takes what is no payment. That must not look as if something was wrong with each payment.
  const offer = { from: 'Anar Store <news@anarstore.example>', subject: 'Only today', text: 'Rs.500 off your next order.' }, sip = { text: 'Rs.2000 was debited from your account XX4471 for your SIP.' }, payment = (m) => /debited/.test(m.text), kind = (m) => /SIP/.test(m.text);
  for (const how of [500, 'gone', 400]) for (const which of [payment, kind, () => true]) for (const first of [true, false]) {
    const w = world(first ? many(300, (i) => mail(NOW - 55 * DAY + i * 4.3 * HOUR, [offer, {}, sip][i % 3])) : many(60, (i) => mail(NOW + (i + 1) * 6 * MINUTE, [offer, {}, sip][i % 3]))), net = (path, list) => (list?.some(which) ? how : 200);
    if (first) w.net = net; w.run('start'); w.net = net; w.pass(8 * HOUR); if (which === kind) assert.deepEqual(came(w), all(w, ids(w.mails.filter(kind))), 'the others come in meanwhile'); else assert.ok(!w.got.some(which)); w.net = () => 200; w.pass(2 * HOUR); assert.deepEqual(came(w), all(w), `${how}, ${which}, ${first ? 'the first look' : 'later on'}`); assert.equal(w.got.length, w.mails.length, 'each once');
  }
  const w = world(many(1500, (i) => mail(NOW - 55 * DAY + i * 50 * MINUTE, i % 3 ? {} : offer)), { net: (path, list) => (list?.some(payment) ? 500 : 200), reading: 1000 }).run('start').pass(DAY); assert.ok(w.got.length < 500); w.net = () => 200; w.pass(8 * HOUR); assert.deepEqual(came(w), all(w), 'more than it can keep for later'); assert.ok(!w.log.some((s) => /too long to keep/.test(s)));
  // Weeks with payments and weeks without: that nothing had to be handed over is no sign that others get through.
  const weeks = world(many(56, (i) => mail(NOW - 56 * DAY + i * DAY, i % 14 < 7 && i % 7 < 1 ? {} : { text: 'Lunch at one? I paid nobody.' })), { net: (path, list) => (list?.length ? 500 : 200) }).run('start').pass(50 * MINUTE); assert.equal(weeks.got.length, 0); weeks.net = () => 200; weeks.pass(6 * MINUTE); assert.equal(weeks.got.length, 4, 'it goes on where it was, at once');
});
test('a mail that is kept for later and then deleted does not hold up the others', () => {
  for (const edges of [true, false]) {
    const w = world(many(12, (i) => mail(NOW - 20 * DAY + i * DAY)), { edges }), bad = w.mails.filter((_, i) => i % 2); w.net = breaksOn(ids(bad)); w.run('start').pass(HOUR); assert.equal(w.got.length, 6); bad[0].trash = true; w.mails = w.mails.filter((m) => m !== bad[1] && m !== bad[4]); w.net = () => 200; w.pass(2 * HOUR); assert.deepEqual(came(w), all(w, [bad[0].id])); assert.deepEqual(w.props.get('later').split(' ').slice(1).sort(), sorted([bad[1].id, bad[4].id]), 'only what Gmail does not know any more');
    const n = w.calls; w.pass(DAY); assert.ok(w.calls - n < 700, `${w.calls - n} calls`);
  }
});
test('a long outage costs next to nothing, and nothing is lost', () => {
  // Google gives 90 minutes and 20,000 mail calls a day. Whoever uses them up is shut out until the next day.
  for (const net of ['hangs', 'gone', 503]) {
    const w = world(many(300, (i) => mail(NOW - 30 * DAY + i * HOUR)), { net: (path) => (path === '/pair' ? 200 : net) }).run('start'); w.calls = 0; w.worked = 0; w.mails.push(mail(w.now + HOUR)); w.pass(DAY);
    assert.ok(w.worked < 45 * MINUTE, `${net}: ${Math.round(w.worked / MINUTE)} minutes of work in a day`); assert.ok(w.calls < 100, `${net}: ${w.calls} calls to Gmail in a day`); w.net = () => 200; w.pass(2 * HOUR); assert.deepEqual(came(w), all(w));
  }
  const w = world(many(300, (i) => mail(NOW - 30 * DAY + i * HOUR)), { net: (path, list) => (list?.length ? 500 : 200) }).run('start').pass(3 * DAY); w.calls = 0; w.pass(DAY); assert.ok(w.calls < 1000, `only an empty hand-in works: ${w.calls} calls to Gmail on the fourth day`); w.net = () => 200; w.pass(2 * HOUR); assert.deepEqual(came(w), all(w));
});
test('a refused batch goes one by one, and only the refused mail is left out', () => {
  for (const at of [[0], [39], [5, 6, 30], [89]]) for (const posting of [400, 20000]) {
    const mails = many(90, (i) => mail(NOW - DAY + i * MINUTE)), bad = at.map((i) => mails[i].id), net = (path, list) => (list?.some((m) => bad.includes(m.id)) ? 400 : 200), w = world(mails, { net, posting }).run('start').pass(2 * HOUR);
    assert.deepEqual(ids(w.got), ids(mails).filter((id) => !bad.includes(id))); const n = w.posts.length, tries = w.posts.filter((p) => p.body.mails?.length).length; assert.ok(tries < 65, `${tries} tries: once it is found, the rest goes together again`);
    w.pass(30 * HOUR); const again = w.posts.slice(n).map((p) => p.body.mails).filter((x) => x.length); assert.ok(again.length <= 60 && again.every((x) => x.length === 1 && bad.includes(x[0].id)), 'only every half hour, and on its own'); w.net = () => 200; w.pass(35 * MINUTE); assert.deepEqual(came(w), all(w), 'until it is taken');
  }
  const w = world([mail(NOW - HOUR)], { net: (path, list) => (path === '/mail' && !list.length ? 400 : 200) }).run('start'); w.mails.push(mail(w.now)); w.pass(10 * MINUTE); assert.equal(w.got.length, 2);
});
test('disconnected on the dashboard, it stops for good', () => {
  const w = world([mail(NOW - HOUR)]).run('start'); w.keys = []; w.mails.push(mail(w.now + MINUTE)); w.pass(HOUR); assert.deepEqual([w.triggers, w.props.has('key'), w.got.length], [[], false, 1]); assert.equal(w.log.filter((s) => /has disconnected this script/.test(s)).length, 1);
  const n = w.posts.length; w.run('check'); assert.equal(w.posts.length, n); assert.throws(() => w.run('start'), /too old or was used before/);
  w.code = CODE; w.run('start'); assert.deepEqual(ids(w.got), ids(w.mails), 'connected again, it goes on where it was');
  const quiet = world().run('start'); quiet.keys = []; quiet.pass(5 * MINUTE); assert.deepEqual(quiet.triggers, [], 'also on a day without payments');
});
test('an old run does not undo a new start', () => {
  const w = world([mail(NOW - HOUR)]).run('start'), old = w.props.get('key'); w.mails.push(mail(w.now)); w.keys = [];
  w.net = (path) => { if (path === '/mail') { w.keys = ['hub_new']; w.props.set('key', 'hub_new'); w.net = () => 200; return 401; } return 200; }; w.run('check');
  assert.equal(w.posts.at(-1).key, old); assert.equal(w.props.get('key'), 'hub_new'); assert.equal(w.triggers.length, 1); w.pass(5 * MINUTE); assert.equal(w.got.length, 2);
});
test('never two looks at once', () => {
  const w = world([mail(NOW - HOUR)]).run('start'); w.mails.push(mail(w.now)); w.now += MINUTE; w.busy = true; const n = w.posts.length; w.run('check'); assert.equal(w.posts.length, n); w.busy = false; w.run('check'); assert.equal(w.got.length, 2);
});
test('it looks back three days once a day, and only a little otherwise', () => {
  const w = world().run('start'); w.asked = []; w.pass(3 * DAY); assert.equal(w.asked.length, 3 * 288); assert.deepEqual(w.asked.filter((t) => t > HOUR / 2).map((t) => Math.round(t / HOUR)), [84, 84, 84], 'three days, and six hours more on both sides');
  const busy = world(many(1000, (i) => mail(NOW + i * 6 * MINUTE)), { reading: 10 }).run('start').pass(4.5 * DAY); assert.equal(busy.got.length, 1000, '240 mails a day, and each one only once');
});
test('a mail comes in within minutes, whatever time is written on it', () => {
  // Google doesn't say whether it tells when a mail was sent or when it came. Banks' queues and clocks are not always right.
  for (const off of [-5 * HOUR, -20 * MINUTE, -30000, 30000, 5.5 * HOUR]) { const w = world().run('start'), at = w.now + 2 * MINUTE; w.mails.push(mail(at, { says: at + off })); w.pass(10 * MINUTE); assert.deepEqual(ids(w.got), ids(w.mails), `${off / MINUTE} minutes off`); w.pass(2 * DAY); assert.equal(w.got.length, 1, 'only once'); }
  const w = world().run('start'); w.mails.push(mail(w.now + MINUTE, { shown: w.now + 9 * MINUTE })); w.pass(15 * MINUTE); assert.equal(w.got.length, 1, 'Gmail finds it some minutes later');
});
test('it says so when it has looked, also when there is nothing', () => {
  const w = world(many(50, (i) => mail(NOW - DAY + i * MINUTE, { text: 'Lunch at one? I paid nobody.' }))).run('start'); assert.deepEqual(w.posts.slice(1).map((p) => p.body), [{ via: 'mail', mails: [] }]); w.pass(HOUR); assert.equal(w.posts.length, 14);
});

test('nothing is missed and nothing is sent twice, whenever a mail comes', () => {
  for (const [seed, load, edges] of [[3, 1, false], [8, 1, true], [21, 1, false], [34, 1, true], [55, 8, false]]) {
    let r = seed; const roll = (n) => { r = (r * 48271) % 2147483647; return r % n; }, mails = [mail(NOW - 9 * DAY, { thread: 'daily0' })], w = world(mails, { edges, reading: 50 });
    // Some come in the same second, some while it is looking, some show up hours late or can't be opened at first, and many belong to one long conversation.
    for (let i = 0; i < 250 * load; i++) {
      const t = NOW + roll(3 * DAY), o = { thread: `${roll(3) ? 'daily' : 'some'}${Math.floor(mails.length / 150)}`, ...(roll(6) ? {} : { shown: t + roll(20 * HOUR) }), ...(roll(40) ? {} : { stuck: t + roll(10 * HOUR) }), ...(roll(9) ? {} : { text: 'Lunch at one? I paid nobody.' }) };
      mails.push(mail(t, o)); if (!roll(4)) mails.push(mail(roll(2) ? t : Math.floor(t / 1000) * 1000 + 999, o));
    }
    const { run } = w.run('start'); w.run = (name) => { if (!roll(4)) mails.push(mail(w.now + roll(1500), { thread: `daily${Math.floor(mails.length / 150)}` })); const down = !roll(12); w.net = () => (down ? ['gone', 500][roll(2)] : 200); return run(name); };
    w.pass(3 * DAY); w.run = run; w.net = () => 200; w.pass(2 * DAY);
    const due = ids(mails.filter((m) => /Rs/.test(m.text))), got = ids(w.got); assert.deepEqual([...new Set(got)].sort(), due.sort()); if (load === 1) assert.equal(got.length, due.length, 'sent twice'); // it can't remember thousands, and the hub takes a mail twice without harm
    const first = new Map(); for (const p of w.posts) for (const m of p.body.mails ?? []) if (!first.has(m.id)) first.set(m.id, p.at); for (const m of mails) if (!m.shown && !m.stuck && first.has(m.id) && m.at > NOW) assert.ok(first.get(m.id) - m.at < HOUR, 'too late');
  }
});
test('only the new mail of a conversation counts', () => {
  const one = { thread: 'daily' }, w = world([mail(NOW - 70 * DAY, one), mail(NOW - 9 * DAY, one), mail(NOW - HOUR, one)]).run('start'); assert.deepEqual(ids(w.got), ids(w.mails.slice(1)));
  for (let i = 0; i < 5; i++) { w.mails.push(mail(w.now + 2 * MINUTE, one), mail(w.now + 2 * MINUTE + 300, one)); w.pass(10 * MINUTE); assert.deepEqual(ids(w.got), ids(w.mails.slice(1))); } assert.equal(new Set(w.read).size, w.read.length);
});

test('nothing from spam, trash, drafts, chats or sent mail', () => {
  const one = { thread: 'one' }, came = mail(NOW - HOUR, one);
  for (const o of [{ trash: true }, { draft: true }, { chat: true }, { sent: true, from: `Tara Nair <${ME}>` }, { sent: true, from: 'Tara Nair <tara@nair.example>' }, { from: `Tara Nair <${ME.toUpperCase()}>` }]) { const w = world([came, mail(NOW - HOUR, { ...one, ...o }), mail(NOW - HOUR, o)]).run('start'); assert.deepEqual(ids(w.got), [came.id], Object.keys(o).join()); }
  const w = world([mail(NOW - HOUR, { spam: true }), mail(NOW - HOUR, { ...one, spam: true }), came]).run('start'); assert.deepEqual(ids(w.got), [came.id], 'one in spam does not hide the others of its conversation'); w.mails.push(mail(w.now + MINUTE, one)); w.pass(10 * MINUTE); assert.equal(w.got.length, 2);
  const later = mail(NOW - 10 * HOUR, { spam: true }), rescued = world([later]).run('start'); assert.deepEqual(rescued.got, []); later.spam = false; rescued.pass(25 * HOUR); assert.deepEqual(ids(rescued.got), [later.id], 'marked as not spam later');
  const found = mail(NOW + HOUR, { spam: true }), days = world([found]).run('start').pass(2 * DAY); found.spam = false; days.pass(DAY); assert.deepEqual(ids(days.got), [found.id], 'also two days later');
});
test('what counts as an amount', () => {
  const { AMOUNT } = world().open(), amount = (s) => AMOUNT.test(s);
  for (const s of ['₹450', '₹ 1,20,000.50', 'Rs.500/-', 'Rs 500', 'Rs. 500', 'rs500', 'RS.:500', 'INR 99.00', 'INR:99', 'Rs.\n500', '1,299.00 INR', '500 Rs', '500/-', '500 rupees', 'Rupees 500', '500 ₹', 'Amount (INR) 864.50', 'Amount (Rs.) Mode', '$12.99', 'USD 12', 'US$ 12', '€9', '£3', 'AED 40', '12 EUR', 'THB 300', 'debited by 240.0 on']) assert.ok(amount(s), s);
  for (const s of ['450', '12 items', 'order 12345', 'cars 20', 'users 500', 'at 10:30', '01-12-2026', '1-/2', 'euros 5 stars', 'rs', '₹', 'debited by you']) assert.ok(!amount(s), s);
});
test('only with an amount and a payment word', () => {
  assert.ok(handed({ text: 'You paid ₹450' })); assert.ok(handed({ text: 'UPI/P2M/600000000001/BLUE FERN CAFE Rs 80' })); assert.ok(handed({ subject: '₹450 paid to Blue Fern Cafe', text: 'Thank you' })); assert.ok(handed({ text: 'Your card was used for USD 12.00' }));
  for (const text of ['You paid 450', 'Tickets from ₹450, see you there', 'Your order 12345 is on its way', 'A deal worth ₹5 billion', 'The orderly cost ₹40, repaid']) assert.equal(handed({ subject: 'Hello', text }), null, text);
});

const CODES = [ // [subject, text]
  ['OTP for your transaction', '483920 is your OTP for a transaction of INR 500.00 at Kite Stores. Do not share it.'], ['Lotus Bank', '483920 is the OTP for the payment of Rs 500, valid for 10 minutes. Never share it with anyone.'],
  ['Payment request', 'Your OTP for the payment of ₹500 is\n\n483920\n\nDo not share it with anyone.'], ['Payment request', 'Do not share OTP 483920 with anyone. It is for your payment of Rs 500.'], ['Payment request', 'Never share your OTP:4839 for the payment of Rs 500'],
  ['Payment request', 'For your payment of Rs.500, and never share this OTP: 4 8 3 9 2 0'], ['Payment of ₹500', 'One Time Password (OTP) - 48392015 (do not share)'],
  ['Payment of ₹500', 'Please enter the one-time PIN we sent to your phone.'], ['Kite Stores', 'Your verification code is 4839. Free delivery on orders above ₹499.'], ['Payment request', '483920\n\nis the OTP for your payment of Rs 500'], ['Kite Stores', 'Use code to sign in. Orders above ₹499 ship free.'],
  ['Kite Stores', 'Here is your sign-in code. Orders above ₹499 ship free.'], ['Kite Stores', 'Your temporary password is Fern-22. Orders above ₹499 ship free.'], ['Kite Stores', 'We got a request to reset your password. Orders above ₹499 ship free.'], ['Kite Stores', 'Click to finish the password reset. Orders above ₹499 ship free.'],
  ['Reset your password', 'Orders above ₹499 ship free.'], ['Verify your email', 'Orders above ₹499 ship free.'], ['New sign-in to your account', 'Orders above ₹499 ship free.'], ['You logged in from a new device', 'Orders above ₹499 ship free.'], ['Never share this OTP', 'For your payment of Rs 500:\n4839'],
  ['Your order is out for delivery', 'Give the OTP 4839 to the driver. Paid: ₹450'], ['Payment of ₹500', '<b>Your</b> O\u200bTP is 483920'],
];
test('never a code or a password reset', () => { for (const [subject, body] of CODES) { assert.equal(handed({ subject, text: body }), null, `${subject}: ${body}`); assert.equal(handed({ subject, text: 'Please view this in a browser.', html: `<p>${body.replace(/\n/g, '<br>')}</p>` }), null, body); } });
test('a code that stands in some other mail is taken out', () => {
  const bare = (s) => s.replace(/[\s*_\u200b-]/g, ''), places = [(s, end) => ({ subject: 'Kite Stores', text: `${s} ${end}` }), (s, end) => ({ subject: 'Kite Stores', text: `${end}\n\n${s}` }), (s, end) => ({ subject: 'Kite Stores', text: 'Please view this in a browser.', html: `<p>${s.replace(/\n/g, '</p><p>')}</p><p>${end}</p>` }), (s, end) => ({ subject: s.replace(/\n+/g, ' '), text: end })];
  const never = (s, secret) => { for (const end of ['Get ₹100 off your next order.', 'Total paid ₹450.00\nThank you for your order.', 'Rs.250.00 was debited from your account XX4471.\nNever share your OTP with anyone.']) for (const place of places) { const out = handed(place(s, end)); assert.ok(!out || !bare(out.subject + out.text).includes(bare(secret)), JSON.stringify([s, out])); } };
  // In plain text, bold is *so* and italics are _so_.
  for (const code of ['483920', '48392', '4839 2017', '483 920', '483-920', '4 8 3 9 2 0', '*483920*', '_483920_']) for (const s of [`Your code is ${code}.`, `${code} is your Kite code.`, `${code} is your code. Never share it.`, `Enter ${code} to sign in.`, `Kite Stores: ${code} is what you need to log in.`, `Here is your code:\n\n${code}`, `*Code:* ${code}`, `_Use ${code} as your login code_`, `Your order: use ${code} to sign in.`, `Order 118: ${code} is your OTP.`, `Login code for your account: ${code}`, `The code for your order\n\n${code}`, `Enter the code you received: ${code}`,
    `Here is the code we sent to your phone: ${code}`, `The key for your ticket is ${code}`, `For help call 1800 000 4471. ${code} is your code.`, `PIN for your card ending 4471 is ${code}`, `G-${code} is your Kite code.`, `[${code}] is your code`, `• ${code} is your code`, `** ${code} is your code*`, `Use the number below for your payment of Rs.500.\n\n${code}\n\nNever share your OTP with anyone.`]) never(s, code);
  for (const [s, secret] of [['Your new PIN: 4839', '4839'], ['Pickup code 4839', '4839'], ['Start your ride with PIN 4839.', '4839'], ['Your code is KT-4839.', '4839'], ['CVV: 483', '483'], ['Your password is Fern@22.', 'Fern@22'], ['User ID: tara22\n*Password:* Fern@22', 'Fern@22'], ['Your login code is\n\n4\n\n8\n\n3\n\n9', '4839'], ['Gift card PIN 483920', '483920']]) never(s, secret);
  assert.equal(handed({ subject: 'Your order is confirmed', text: 'Order 48291337, total ₹450.00. Pickup code: 4839' }).text, 'Order 48291337, total ₹450.00. Pickup code: 0000', 'and the rest still goes');
  for (const end of ['** 4471', '**4471', '•• 4471', 'XX 4471', 'xx4471', '**** **** **** 4471']) assert.equal(handed({ text: `Rs.250.00 spent on your card ${end} at Kite. Never share your PIN or OTP.` })?.text, `Rs.250.00 spent on your card ${end} at Kite. Never share your PIN or OTP.`, 'the end of a card number stays');
});
test('words about codes hold no payment back', () => {
  const alert = 'Rs.250.00 was debited from your account XX4471 to BLUE FERN CAFE on 01-12-2026. Your UPI reference number is 600000000001.', text = (s, html) => (html ? { subject: 'Transaction alert', text: '', html: `<p>${s.replace(/\n/g, '<br>')}</p>` } : { subject: 'Transaction alert', text: s });
  for (const s of ['Never share your OTP, PIN or CVV with anyone.', 'NEVER SHARE your Card number, CVV, PIN,\nOTP, Internet Banking User ID, Password or URN with\nanyone, even if the caller says he is from the bank.', 'Please do not share your user ID /\npassword or your Card number / CVV /\nOTP with anyone.', 'Lotus Bank never asks for your OTP. Not you? Call 1800 000 4471 or SMS BLOCK 4471 to 1234567890.', '*Never* share your *OTP* or _PIN_.', 'Never share your password', 'Lotus Bank and its people will never ask you for your\nOTP, PIN or CVV here or on the phone.', 'We will never\nask for your OTP here or by phone.', 'Fern Street 4839, open until ten at night\nThis payment was verified by OTP.',
    'We don’t ask for a one-time password on the phone.', "We don't ask for your OTP.", 'Do not share your OTP, for help call 1800 0000.', 'Never share your OTP, not even at 1800 000 4471.', 'Never share your OTP; SMS BLKCC 4471 to 5676766.', 'Beware of fraud: sharing an OTP can empty your account.', 'Keep your OTP and PIN to yourself.', 'Do not share the OTP for your card ending 4471 with anyone.', 'If you did not make this purchase, reset your password.', 'This payment of Rs 1500 was made without OTP on 01-12-2026.',
    'Up to Rs.5000 you can pay without an OTP.', 'This payment was authenticated with an OTP.', 'The transaction was verified by OTP.', 'Mode: OTP', 'Authentication: OTP - Verified', 'For payments above Rs.15,000 you will be asked for an OTP.', 'An OTP is required for payments above INR 15,000.', 'You can turn OTP on or off in the app.', 'You approved it with your UPI PIN.', 'Reference\n48392015\nNever share your OTP with anyone.', 'Order 48291337, verified by OTP.', 'Bengaluru\n560001\nWe will never ask for your OTP.', 'On December 30, 2026 at 10:15 it was verified by OTP.',
    'HSN code: 996331. PIN code 999999', 'Booking code 4839', 'This is a one-time payment.', 'Use code FERN50 to get ₹50 off your next order.', 'Use code FERN2027 to get ₹50 off your next order.', 'Your referral code is TARA2027.', 'To see your bill, log in to your account.', 'Forgot your password? Reset it in the app.', 'Bring a passcode-free locker coin.', 'Your card ending with 4471 was used without an OTP.'])
    for (const all of [`${alert}\n${s}`, `${s}\n${alert}`]) for (const html of [false, true]) assert.ok(handed(text(all, html))?.text.includes(alert), all);
  assert.equal(handed({ text: 'Never share your PIN or password\n₹450.00\npaid to Blue Fern Cafe' }).text, 'Never share your PIN or password\n₹450.00\npaid to Blue Fern Cafe');
});
test('what people write to each other stays', () => {
  const gmail = '<CAF4x+8Zq1=abc@mail.gmail.com>', outlook = '<PN2PR01MB1234ABCD@PN2PR01MB1234.INDPRD01.PROD.OUTLOOK.COM>';
  for (const [from, subject, body, typed] of [['Asha Rao <made.up.person@gmail.com>', 'Dinner on Sunday', 'By the way, I paid ₹500 for the cake.'], ['Asha Rao <asha.rao@yahoo.co.in>', 'News', 'I paid the lawyer Rs 20,000 today.'], ['Meera via Tenants <tenants@googlegroups.com>', 'Lift repair', 'All flats have to pay ₹1,500 for the lift.'], ['Nikhil Rane <nikhil@rane.example>', 'Re: Dinner on Sunday', 'I will bring the wine, paid ₹900 for it.'], ['Nikhil Rane <nikhil@rane.example>', 'FW: Hotel booking confirmed', 'Look what I booked for the two of us, total ₹9,000.'],
    ['Asha Rao <asha@rao.example>', 'A favour', 'Can you lend me ₹5,000 until my salary is credited? Please do not tell Nikhil.', gmail], ['Dr Rane <rane@clinic.example>', 'Your results', 'The scan is clear. The last visit is still to be paid, ₹800.', gmail], ['Devika Nair <devika@firm.example>', 'Your offer letter', 'Your yearly pay is INR 24,00,000. Please keep this confidential.', outlook]]) assert.equal(handed({ from, subject, text: body, ...(typed ? { typed } : {}) }), null, `${from}: ${subject}`);
  for (const [from, subject, body, typed] of [['Fern Clinic <info@fernclinic.example>', 'Your visit', 'Receipt for your visit: ₹800 paid', gmail], ['Fern Clinic <info@fernclinic.example>', 'Thank you', 'Payment of ₹800 received. Thank you.', outlook], ['Lotus Bank <alerts@lotusbank.example>', 'Transaction alert', 'Rs.250.00 was debited from your account XX4471', outlook], ['Kite Stores <noreply@kitestores.example>', 'Refund', '₹450 was refunded', gmail], ['Kite Stores <hello@kitestores.example>', 'Repaid', '₹450 was refunded']]) assert.ok(handed({ from, subject, text: body, ...(typed ? { typed } : {}) }), `${from}: ${subject}`);
  for (const o of [{ mailer: 'iPhone Mail (22B91)' }, { mailer: 'Apple Mail (2.3826.300.87)' }, { mailer: 'iPad Mail (22B91)' }, { mailer: 'Microsoft Outlook 16.0' }, { agent: 'Mozilla Thunderbird' }, { mailer: 'Zoho Mail', agent: 'Zoho Mail' }, { agent: 'Roundcube Webmail/1.6.6' }, { agent: 'K-9 Mail for Android' }, { typed: '<a1b2c3.1767000000000@email.android.com>' }]) {
    const letter = { from: 'Asha Rao <asha@rao.example>', subject: 'A favour', text: 'Can you lend me ₹5,000 until my salary is credited?', ...o }; assert.equal(handed(letter), null, JSON.stringify(o)); assert.ok(handed({ ...letter, from: 'Fern Clinic <info@fernclinic.example>', subject: 'Your visit', text: 'Receipt for your visit: ₹800 paid' }), 'a bill that somebody typed');
  }
  assert.ok(handed({ from: 'Kite Stores <hello@kitestores.example>', subject: 'Repaid', text: '₹450 was refunded', mailer: 'PHPMailer 6.9.1', agent: 'Kite Stores/2.0' }), 'written by a program');
  const w = world([mail(NOW - HOUR, { from: 'Asha Rao <made.up.person@gmail.com>', text: 'I paid ₹500 for the cake.' })]).run('start'); assert.deepEqual(w.read, [], 'its text is not even opened');
});

test('what is sent of a mail', () => {
  const m = mail(NOW - HOUR, { subject: 'You paid\u200b ₹450', text: 'Paid  to\u00a0Blue Fern Cafe\n\n\n  ₹450 \n' }), w = world([m]).run('start');
  assert.deepEqual(w.got, [{ id: m.id, from: m.from, subject: 'You paid ₹450', at: new Date(m.at).toISOString(), text: 'Paid to Blue Fern Cafe\n₹450' }]); assert.equal(handed({ text: 'Rent for flat 1204, paid ₹9,000' }).text, 'Rent for flat 1204, paid ₹9,000'); const none = handed({ subject: '', text: 'Paid ₹450\nto Blue Fern Cafe' }); assert.deepEqual([none.subject, none.text], ['', 'Paid ₹450\nto Blue Fern Cafe']);
});
test('the first 800 characters, and what stands around an amount', () => {
  const lines = many(200, (i) => `Line ${i} says nothing much`), body = (o) => { const list = [...lines]; for (const [i, s] of Object.entries(o)) list[i] = s; const [text, airy] = ['\n', '\n\n \n'].map((x) => handed({ subject: 'Your bill is paid', text: list.join(x) }).text); assert.equal(airy, text, 'blank lines count for nothing'); return text; };
  const start = lines.join('\n').slice(0, 800); assert.equal(start.length, 800);
  assert.equal(body({ 100: 'Total Rs 450', 150: 'Fee ₹5' }), [start, lines[98], lines[99], 'Total Rs 450', lines[101], lines[148], lines[149], 'Fee ₹5', lines[151]].join('\n'));
  assert.equal(body({ 100: 'Total Rs.', 101: '450' }), [start, lines[99], 'Total Rs.', '450'].join('\n'), 'an amount over two lines'); assert.equal(body({ 199: 'Paid ₹9' }), [start, lines[197], lines[198], 'Paid ₹9'].join('\n'), 'at the end');
  assert.equal(handed({ text: `${'x'.repeat(900)} paid ₹9` }).text.length, 908, 'one long line with an amount stays whole');
  assert.ok(handed({ text: `${'x\n'.repeat(99990)}Paid ₹9` }).text.endsWith('x\nPaid ₹9')); assert.equal(handed({ text: `${'x\n'.repeat(1000000)}Paid ₹9` }), null, 'the end of a giant mail is not looked at'); const began = performance.now(); handed({ text: `${'<style '.repeat(30000)}Paid ₹9` }); assert.ok(performance.now() - began < 2000, 'and it is quick');
});
test('a long bill keeps its beginning and its end, where the total is', () => {
  for (let more = 0; more < 26; more++) { // so it is cut at every place of a line once
    const end = `Thank you${'!'.repeat(more)}`, { text: long } = handed({ text: `Order 48291337\n${many(500, (i) => `Item ${i} costs ₹${i + 1}.00`).join('\n')}\nTotal paid ₹125250.00\n${end}` }), lines = long.split('\n'); assert.ok(long.length > 3800 && long.length <= 4000); assert.equal(lines[0], 'Order 48291337'); assert.deepEqual(lines.slice(-2), ['Total paid ₹125250.00', end]);
    const cut = lines.findIndex((s) => s.endsWith('…')), amount = (s) => s.match(/\d+\.00$/)?.[0], item = (s) => +s.match(/^Item (\d+) /)[1]; assert.ok(cut > 0); assert.equal(amount(lines[cut - 1]), `${item(lines[cut - 1]) + 1}.00`); assert.equal(amount(lines[cut + 1]), `${item(lines[cut + 2])}.00`, 'no amount is cut in half'); assert.doesNotMatch(lines[cut], /\d…/);
  }
});
test('a giant subject or name does not make it too much for the hub', () => {
  const w = world(many(45, (i) => mail(NOW - DAY + i * MINUTE, { from: `${'Lotus '.repeat(9000)}<alerts@lotusbank.example>`, subject: `Payment ${'of ₹5 '.repeat(9000)}` }))).run('start'); assert.deepEqual(ids(w.got), ids(w.mails)); assert.ok(w.got.every((m) => m.subject.startsWith('Payment of ₹5')));
});
test('no web addresses, only the names shops go by', () => {
  const body = (s) => handed({ text: `Paid ₹450. ${s}` }).text.slice(11);
  for (const [s, left] of [['See https://track.example/a?b=c&d=9#e now', 'See now'], ['Help <https://help.example/x/y> here', 'Help here'], ['At WWW.KITESTORES.EXAMPLE/BILL', 'At KITESTORES.EXAMPLE'], ['kitestores.example/r/88?t=secret, bye', 'kitestores.example bye'], ['(kitestores.example?t=secret', '(kitestores.example'], ['upi://pay?pa=fern@okbank', ''],
    ['At KITESTORES.EXAMPLE on 01/12/2026, Rs.500/- to fern.cafe@okbank', 'At KITESTORES.EXAMPLE on 01/12/2026, Rs.500/- to fern.cafe@okbank'], ['UPI/P2M/600000000001/MR.FERN/Payment and/or a/c', 'UPI/P2M/600000000001/MR.FERN/Payment and/or a/c']]) assert.equal(body(s), left, s);
});
test('amounts that only the designed version has', () => {
  const html = '<html><head><title>Receipt</title><style>p { width: 12px } /* Rs 9 */</style></head><body>&#8203;&zwnj;&nbsp;<table><tr><td>Total&nbsp;paid</td><td>&#8377;450.00</td></tr></table><a href="https://track.example/x">Domino&#39;s</a><br>Rs.&nbsp;20 fee, &#x20B9;5 tax</body></html>';
  assert.equal(handed({ text: 'Please view this mail in a browser.', html }).text, "Total paid\n₹450.00\nDomino's\nRs. 20 fee, ₹5 tax"); assert.equal(handed({ text: '', html: '<p>No amount here, but an order</p>' }), null); assert.equal(handed({ text: 'Paid ₹1', html: '<p>Paid ₹2</p>' }).text, 'Paid ₹1');
  assert.equal(handed({ text: '', html: `<p><img src="data:image/png;base64,${'iVBORw0KGgo'.repeat(30000)}">Total paid ₹450.00</p>` }).text, 'Total paid ₹450.00', 'a picture inside the mail'); assert.equal(handed({ text: '', html: '<table><tr><td>Total paid</td><td><div><p>₹</p></div></td><td><div><p>450.00</p></div></td></tr></table>' }).text, 'Total paid\n₹\n450.00', 'the sign and the number in cells of their own');
  assert.equal(handed({ text: 'Total paid: *₹450.00* at _Blue Fern Cafe_, card **4471, UPI/PAYTM*FERN' }).text, 'Total paid: ₹450.00 at Blue Fern Cafe, card **4471, UPI/PAYTM*FERN', 'bold and italics in plain text');
});
