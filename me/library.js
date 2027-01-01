// The reel library without the page: what is found, what is said about it, and what a stranger's text may become. The search itself is reel-find.js, which Jarvis uses too.
import { shift } from './hub-days.js';
import { CATEGORIES, pricesOf, search, wanted, wordsOf } from './reel-find.js';
import { rupees } from './spend.js';

/* A stranger wrote the reel, and an AI the rest. So every field is made sure of before it's used. */
const HIDDEN = /[^\P{Cc}\n]|[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu; // control signs, and those that turn the order of letters round
const text = (v) => (typeof v === 'string' ? v.replace(HIDDEN, '').trim() : ''), list = (v) => (Array.isArray(v) ? v : []), objects = (v) => list(v).filter((x) => x && typeof x === 'object');
const moment = (v) => (Number.isNaN(Date.parse(v)) ? null : v);
/** A row as this page uses it: texts are texts, lists are lists, and what makes no sense is left out. One that couldn't be read is filed under Other, which says nothing. */
export const reelOf = (r) => ({
  ...r, link: text(r.link), creator: text(r.creator).replace(/^@/, ''), note: text(r.note), category: r.state !== 'ready' && r.category === 'Other' ? '' : text(r.category), title: text(r.title), summary: text(r.summary), suits: text(r.suits), next: text(r.next),
  points: list(r.points).map(text).filter(Boolean), steps: list(r.steps).map(text).filter(Boolean), tags: list(r.tags).map(text).filter(Boolean),
  things: objects(r.things).map((x) => ({ name: text(x.name), link: text(x.link), price: Number(x.price) > 0 ? Number(x.price) : null })).filter((x) => x.name),
  doubts: objects(r.doubts).map((x) => ({ claim: text(x.claim), why: text(x.why) })).filter((x) => x.claim || x.why),
  also: objects(r.also).map((x) => ({ link: text(x.link), creator: text(x.creator).replace(/^@/, ''), at: moment(x.at), note: text(x.note) })),
  used: objects(r.used).map((x) => ({ as: text(x.as), at: moment(x.at), title: text(x.title) })).filter((x) => x.title || x.as),
});

/** A link as it may be opened: { href, host }, or null. Only http and https, and the host is where it really leads, whatever the text looks like. */
export function web(link) { try { const u = new URL(link); return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.') ? { href: u.href, host: u.host.replace(/^www\./, '') } : null; } catch { return null; } }
export const onInstagram = (to) => Boolean(to) && /(?:^|\.)instagram\.com$/.test(to.host);

const cut = (t, max) => { const all = [...t]; return all.length <= max ? t : `${all.slice(0, max - 1).join('').replace(/\s+\S*$/, '')}…`; };
/** What to call one. Before it's read there is only what the owner wrote, or who made it. */
export const titleOf = (r) => r.title || cut(r.note.split('\n')[0], 80) || (r.creator ? `A reel by ${r.creator}` : 'A saved reel');
/** Whether it's being read right now. An hour is far more than that takes. */
export const isReading = (r, now = Date.now()) => r.state === 'waiting' && now - Date.parse(r.at) < 3600000;
/** Why there is nothing to read yet, or ''. */
export const stateOf = (r, now = Date.now()) => ({
  waiting: isReading(r, now) ? 'Jarvis is reading this one.' : 'Jarvis hasn’t read this one yet.',
  unclear: 'I couldn’t read this one: it may be private or deleted.', private: 'I couldn’t read this one: it’s private.', gone: 'I couldn’t read this one: it was deleted.',
}[r.state] ?? '');
/** Its category, or why it has none. */
export const kindOf = (r) => r.category || { ready: 'No category', waiting: 'Not read yet' }[r.state] || 'Couldn’t be read';
export const FITS = { yes: 'Suits you', partly: 'Partly', no: 'Not for you' };
export const priceOf = (r) => { const all = pricesOf(r), a = Math.min(...all), b = Math.max(...all); return !all.length ? '' : a === b ? rupees(a) : `${rupees(a)} to ${rupees(b)}`; };

/** The categories there are, the fullest first. */
export const categoriesOf = (reels) => { const n = new Map(); for (const r of reels) if (r.category) n.set(r.category, (n.get(r.category) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
/** All that a reel can be moved to: those there are, and the usual ones. */
export const placesOf = (reels) => [...new Set([...categoriesOf(reels).map(([c]) => c), ...CATEGORIES])].sort((a, b) => a.localeCompare(b));
/** A category that was typed: the one that's there when only the capitals differ. '' when nothing was. */
export const placed = (typed, places) => { const t = text(typed).replace(/\s+/g, ' ').slice(0, 40).trim(); return places.find((p) => p.toLowerCase() === t.toLowerCase()) ?? (t && t[0].toUpperCase() + t.slice(1)); };

/** What was typed, as the search takes it. It knows the usual categories and those there are, as Jarvis does. */
export const asks = (reels, typed, today) => wanted(typed, { known: [...new Set([...CATEGORIES, ...categoriesOf(reels).map(([c]) => c).filter((c) => c !== 'Other').slice(0, 30)])], today });
export const UNREAD = '?';
/**
 * What the box and the chips ask for. `chip` is undefined while nobody chose one: then the category comes from what was typed. null is all of them, and UNREAD those without a lesson.
 * One that is still being read isn't looked through, as Jarvis doesn't either; without a question it's there, under Not read.
 * Gives { hits: [{ reel, cheap }], w, category, asked }.
 */
export function find(reels, typed, chip, today) {
  const w = asks(reels, typed, today), unread = chip === UNREAD, category = unread ? null : chip === undefined ? w.category : chip, looks = w.find.length || w.under !== null || w.from;
  return { hits: search(unread ? reels.filter((r) => r.state !== 'ready') : looks ? reels.filter((r) => r.state !== 'waiting') : reels, { ...w, category }), w: { ...w, category }, category: unread ? UNREAD : category, asked: Boolean(w.find.length || w.under !== null || w.from || category || unread) };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monday = (d) => shift(d, -((new Date(d).getUTCDay() + 6) % 7)), day = (x, d) => `${+x.slice(8)} ${MONTHS[x.slice(5, 7) - 1]}${x.slice(0, 4) === d.slice(0, 4) ? '' : ` ${x.slice(0, 4)}`}`;
/** Days in words: "this week", "yesterday", "1 December to 31 December". */
export function period(from, to, d) {
  const m = monday(d), last = shift(`${d.slice(0, 7)}-01`, -1);
  for (const [name, a, b] of [['today', d, d], ['yesterday', shift(d, -1), shift(d, -1)], ['this week', m, d], ['last week', shift(m, -7), shift(m, -1)], ['this month', `${d.slice(0, 7)}-01`, d], ['last month', `${last.slice(0, 7)}-01`, last], ['this year', `${d.slice(0, 4)}-01-01`, d]]) if (from === a && to === b) return name;
  return from === to ? day(from, d) : `${day(from, d)} to ${day(to, d)}`;
}
/** What was asked about, in the words that were typed: only those the search looks for. */
export const subject = (typed, w) => { const has = new Set(w.find), used = new Set(); return (String(typed).slice(0, 300).match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu) ?? []).filter((x) => wordsOf(x).some((s) => has.has(s) && !used.has(s) && used.add(s))).join(' '); };
const rest = ({ w, category }, d) => [category === UNREAD ? 'without a lesson' : category && `in ${category}`, w.under !== null && `under ${rupees(w.under)}`, w.from && `from ${period(w.from, w.to ?? d, d)}`].filter(Boolean).map((x) => ` ${x}`).join('');
const dayOf = (at) => new Date(Date.parse(at) + 330 * 60000).toISOString().slice(0, 10);
/** The quiet line over the cards. */
export function shownLine(found, typed, d) {
  const n = found.hits.length, many = (k) => `${k.toLocaleString('en-IN')} ${k === 1 ? 'reel' : 'reels'}`, about = subject(typed, found.w), topic = about && ` about “${about}”`, under = found.w.under !== null, cheap = found.hits.filter((h) => h.cheap).length;
  // A reel that names no price may still be the right one, so it's shown, but not counted as one under that price.
  if (under && !cheap) return `${many(n)}${topic}${rest({ ...found, w: { ...found.w, under: null } }, d)}, but without a price`;
  if (found.asked) return `${many(under ? cheap : n)}${topic}${rest(found, d)}${under && cheap < n ? `, and ${n - cheap} without a price` : ''}`;
  const week = found.hits.filter((h) => dayOf(h.reel.at) >= monday(d)).length; return week && week < n ? `${many(n)}, ${week} from this week` : many(n);
}
export const noneLine = (found, typed, d) => { const about = subject(typed, found.w); return `No saved reel${about && ` about “${about}”`}${rest(found, d)}.`; };

/** What a reel turns into: the row for items, with the link in its note, written the way Jarvis does it. */
export function itemOf(r, as, { title, due = null, next = null }) {
  const to = web(r.link); return { title, note: [r.summary, to ? `From a reel: ${to.href}` : 'From a reel'].filter(Boolean).join('\n'), url: to?.href ?? '', ...(as === 'task' ? { area: 'task', due } : { area: 'learning', next, doing: false }) };
}
/** What the owner writes about one that couldn't be read is its lesson from then on, and its title when it has none. Jarvis does the same. */
export const taught = (r, row) => (['unclear', 'private', 'gone'].includes(r.state) && (row.note || row.title) ? { ...row, state: 'ready', ...(!r.title && !row.title && { title: [...row.note.split('\n')[0].trim()].slice(0, 90).join('') }) } : row);
/* Both can be made here. The rest is what Jarvis can make of one. */
export const USES = ['task', 'learning'], AS = { task: 'Task', learning: 'Learning topic', workout: 'Workout idea', recipe: 'Recipe page' };
export const asName = (as) => (Object.hasOwn(AS, as) ? AS[as] : as ? as[0].toUpperCase() + as.slice(1) : 'Used');

/* Every category is its own constellation: stars on a field of 48 by 48, and the lines between them. */
const SHAPES = {
  ai: [[[7, 15], [7, 33], [24, 7], [24, 24], [24, 41], [41, 24]], [[0, 2, 1, 3, 0, 4, 1], [2, 5, 3], [4, 5]]],
  prompting: [[[7, 10], [41, 10], [41, 31], [23, 31], [14, 40], [14, 31], [7, 31], [16, 20.5], [24, 20.5], [32, 20.5]], [[0, 1, 2, 3, 4, 5, 6, 0]]],
  fitness: [[[6, 17], [6, 31], [13, 11], [13, 37], [13, 24], [35, 24], [35, 11], [35, 37], [42, 17], [42, 31], [6, 24], [42, 24]], [[0, 10, 1], [2, 4, 3], [10, 4, 5, 11], [6, 5, 7], [8, 11, 9]]],
  running: [[[31, 7], [27, 15], [22, 27], [32, 31], [29, 42], [15, 34], [5, 33], [35, 21], [42, 16], [16, 17], [11, 24]], [[0, 1, 2, 3, 4], [2, 5, 6], [1, 7, 8], [1, 9, 10]]],
  food: [[[6, 24], [42, 24], [36, 35], [28, 41], [20, 41], [12, 35], [17, 17], [20, 12], [17, 7], [29, 17], [32, 12], [29, 7]], [[0, 1, 2, 3, 4, 5, 0], [6, 7, 8], [9, 10, 11]]],
  room: [[[17, 7], [31, 7], [37, 20], [11, 20], [24, 20], [24, 41], [15, 41], [33, 41]], [[0, 1, 2, 4, 3, 0], [4, 5], [6, 5, 7]]],
  style: [[[17, 8], [24, 13], [31, 8], [43, 17], [37, 25], [33, 21], [33, 41], [15, 41], [15, 21], [11, 25], [5, 17]], [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0]]],
  money: [[[13, 8], [35, 8], [13, 17], [35, 17], [21, 8], [28, 12], [27, 21], [15, 25], [31, 41]], [[0, 4, 1], [2, 3], [4, 5, 6, 7, 8]]],
  career: [[[6, 16], [18, 16], [30, 16], [42, 16], [42, 39], [6, 39], [18, 9], [30, 9], [6, 26], [24, 29], [42, 26]], [[0, 1, 2, 3, 10, 4, 5, 8, 0], [1, 6, 7, 2], [8, 9, 10]]],
  travel: [[[4, 39], [17, 15], [25, 28], [31, 20], [44, 39], [36, 9]], [[0, 1, 2, 3, 4, 0]]],
  time: [[[13, 7], [35, 7], [24, 24], [35, 41], [13, 41]], [[0, 1, 2, 3, 4, 2, 0]]],
  health: [[[24, 41], [8, 25], [7, 14], [16, 8], [24, 16], [32, 8], [41, 14], [40, 25]], [[0, 1, 2, 3, 4, 5, 6, 7, 0]]],
  tech: [[[11, 10], [37, 10], [37, 30], [11, 30], [4, 39], [44, 39]], [[0, 1, 2, 3, 0], [3, 4, 5, 2]]],
  book: [[[24, 13], [13, 9], [5, 10], [5, 36], [13, 35], [24, 40], [35, 35], [43, 36], [43, 10], [35, 9]], [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 5]]],
};
const ALSO = { ai: 'llm agents ml machine', prompting: 'prompt prompts', fitness: 'gym workout training exercise mobility', running: 'run marathon cardio', food: 'recipe recipes cooking nutrition diet', room: 'home decor interior furniture diy', style: 'fashion clothes grooming skincare', money: 'finance investing budget business', career: 'work job interview interviews', travel: 'trip trips places outdoors', time: 'productivity focus habits habit', health: 'sleep wellness mind mindset relationships', tech: 'coding code software programming gadgets apps design', book: 'learning books study reading education language' };
const NAMED = new Map(Object.entries(ALSO).flatMap(([k, t]) => [k, ...t.split(' ')].map((w) => [w, k])));
/** A category nobody drew gets one of its own from its name: always the same one, and no two alike. */
function own(name) {
  let s = 2166136261; for (const c of name.toLowerCase()) s = Math.imul(s ^ c.codePointAt(0), 16777619); const next = () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s = Math.imul(s ^ (s >>> 13), 3266489909); s ^= s >>> 16; return (s >>> 0) / 4294967296; };
  const n = 6, at = Array.from({ length: n }, (_, i) => [Math.round(7 + i * 6.8), Math.round(i % 2 ? 9 + next() * 13 : 25 + next() * 14)]), from = 1 + Math.floor(next() * 3); at.push([Math.min(42, at[from][0] + 6), at[from][1] > 24 ? 10 : 40]);
  return [at, [[0, 1, 2, 3, 4, 5], [from, n]]];
}
/** { stars: [[x, y]], lines: [[star, star, ...]] } for a category. */
export function constellation(category) { const w = category.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [], k = w.map((x) => NAMED.get(x)).find(Boolean), [stars, lines] = k ? SHAPES[k] : own(category || 'unread'); return { stars, lines }; }
