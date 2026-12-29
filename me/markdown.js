// The text of a page as plain data, which pages.jsx draws piece by piece. No HTML is made anywhere, so nothing written on a page can run.
// Every line to tick remembers its place in the text, so a tick on the page changes that line and nothing else.

export const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 60).replace(/-$/, '') || 'page';
export const freeSlug = (title, taken) => { const s = slugOf(title); let t = s; for (let n = 2; taken.includes(t); n++) t = `${s.slice(0, 59 - String(n).length).replace(/-$/, '')}-${n}`; return t; };

/* Words inside a line */
const LINK = /\[([^[\]]{1,300})\]\((https?:\/\/[^\s()<>]{1,1500}(?:\([^\s()<>]{0,200}\)[^\s()<>]{0,500})?)\)/iy, BARE = /https?:\/\/[^\s<>"`]{1,1500}/iy, BREAK = /<br ?\/?>/iy;
const PLAIN = /[^\\`<![hH*_~]+/y, MARKS = [['**', 'b'], ['__', 'b'], ['~~', 's'], ['*', 'i'], ['_', 'i']], WORD = /[\p{L}\p{M}\p{N}]/u, SPACE = /\s/, CODE = /`+/y;
const web = (s) => { try { const u = new URL(s); return ['http:', 'https:'].includes(u.protocol) ? u.href : null; } catch { return null; } };
const first = (re, s, i) => { re.lastIndex = i; return re.exec(s); };

/** Where a run of n backticks closes a piece of code, or -1. */
const shut = (s, from, n) => { const re = /`+/g; re.lastIndex = from; for (let m = re.exec(s); m; m = re.exec(s)) if (m[0].length === n) return m.index; return -1; };
/** Where bold and the like ends, or -1. A single mark counts only around whole words, so 3*10*60 stays a sum. */
function closing(s, mark, from) {
  const one = mark.length === 1;
  for (let e = s.indexOf(mark, from + 1); e >= 0; e = s.indexOf(mark, e + 1)) {
    if (SPACE.test(s[e - 1]) || (one && (s[e + 1] === mark || s[e - 1] === mark)) || ((one || mark === '__') && WORD.test(s[e + mark.length] ?? ''))) continue;
    if (!one) while (s[e + mark.length] === mark[0]) e++;
    return e;
  }
  return -1;
}
export function inline(s, depth = 0, linked = false) {
  const out = [], none = new Set(); let text = '', i = 0;
  const push = (x) => { if (text) out.push({ t: 'text', v: text }); text = ''; if (x) out.push(x); };
  next: while (i < s.length) {
    const c = s[i], run = first(PLAIN, s, i); if (run) { text += run[0]; i += run[0].length; continue; }
    if (c === '\\' && /[\\`*_~[\]()#+.!|{}<>-]/.test(s[i + 1] ?? '')) { text += s[i + 1]; i += 2; continue; }
    if (c === '`') { const n = first(CODE, s, i)[0].length, e = shut(s, i + n, n); if (e < 0) { text += s.slice(i, i + n); i += n; } else { push({ t: 'code', v: s.slice(i + n, e) }); i = e + n; } continue; }
    if (c === '<') { const m = first(BREAK, s, i); if (m) { push({ t: 'br' }); i += m[0].length; continue; } }
    // A picture is shown as a link to it: this page loads nothing from other sites.
    const j = c === '!' ? i + 1 : i;
    if (!linked && s[j] === '[') { const m = first(LINK, s, j), href = m && web(m[2]); if (href) { push({ t: 'a', href, of: inline(m[1], depth + 1, true) }); i = j + m[0].length; continue; } }
    if (!linked && /h/i.test(c) && !WORD.test(s[i - 1] ?? '')) {
      let u = first(BARE, s, i)?.[0] ?? ''; while (/[.,;:!?'*_~\]]$/.test(u) || (u.endsWith(')') && !u.includes('('))) u = u.slice(0, -1);
      const href = u && web(u);
      if (href) { const show = u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''); push({ t: 'a', href, of: [{ t: 'text', v: show.length > 48 ? `${show.slice(0, 47)}…` : show }] }); i += u.length; continue; }
    }
    if (depth < 5) for (const [mark, t] of MARKS) {
      if (!s.startsWith(mark, i) || none.has(mark)) continue;
      const from = i + mark.length, then = s[from] ?? ' ';
      if (SPACE.test(then) || (then === mark[0] && (mark.length === 1 || s[from + 1] === mark[0])) || (mark !== '**' && mark !== '~~' && WORD.test(s[i - 1] ?? ''))) continue;
      const e = closing(s, mark, from); if (e < 0) { none.add(mark); continue; }
      push({ t, of: inline(s.slice(from, e), depth + 1, linked) }); i = e + mark.length; continue next;
    }
    text += c; i++;
  }
  push(); return out;
}
/** The same words without any marks, for a card's first line and for screen readers. */
export const plain = (of) => of.map((x) => x.v ?? (x.t === 'br' ? ' ' : plain(x.of))).join('');

/* Live pieces, such as {{weight 90}} */
export const CHARTS = ['weight', 'waist', 'sleep', 'steps', 'calories', 'protein', 'running', 'workouts', 'spending', 'study'], LISTS = ['tasks', 'goals', 'learning'];
const NUM = '\\d{1,12}(?:,\\d{2,3}){0,6}(?:\\.\\d{1,3})?', PART = new RegExp(`^(₹?)\\s?(${NUM})\\s?(%?)\\s?(?:(?:of|/)\\s?₹?\\s?(${NUM}))?\\s?([^,]{0,40})(?:,(.*))?$`, 'is');
const day = (s) => { const t = new Date(s); return !Number.isNaN(+t) && t.toISOString().slice(0, 10) === s; }, number = (s) => Number(s.replaceAll(',', ''));
export function live(line) {
  const m = /^\{\{\s{0,9}([a-z]{1,20})(?![a-z])[\s:]{0,9}([^{}]{0,300})\}\}$/i.exec(line), name = m?.[1].toLowerCase(), rest = m?.[2].trim(); if (!m) return null;
  if (CHARTS.includes(name)) { const n = /^(?:last )?(\d{1,4})(?: ?days?)?$/i.exec(rest); return rest && !n ? null : { t: 'chart', name, days: n ? Math.min(400, Math.max(7, +n[1])) : 30 }; }
  if (LISTS.includes(name)) return rest ? null : { t: 'open', name };
  if (name === 'countdown') { const c = /^(\d{4}-\d\d-\d\d)(?:[\s,:]+(.*))?$/s.exec(rest); return c && day(c[1]) ? { t: 'countdown', day: c[1], label: c[2]?.trim() ?? '' } : null; }
  if (name === 'progress') {
    const p = PART.exec(rest); if (!p || (!p[3] && !p[4])) return null;
    const goal = p[4] ? number(p[4]) : 100; return goal > 0 ? { t: 'progress', now: number(p[2]), goal, unit: p[1] || (p[4] ? p[5].trim() : '%'), label: p[6]?.trim() ?? '' } : null;
  }
  return null;
}
/** The pieces on a line that holds nothing else, or null. */
const pieces = (line) => { const all = line.match(/\{\{[^{}]{0,330}\}\}/g); if (!all || line.replace(/\{\{[^{}]{0,330}\}\}/g, '').trim()) return null; const b = all.map(live); return b.every(Boolean) ? b : null; };

/* Lines */
const HEAD = /^ {0,3}(#{1,6})\s+(\S.*)$/s, MARK = /^(\s*)([-*+•]|\d{1,9}[.)])\s+(\S.*)$/s, CHECK = /^\[([ xX]?)\]\s+(\S.*)$/s, RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/, BAR = /^:?-+:?$/, AMOUNT = /^[-+₹$€£\s]{0,4}[\d,.]{1,20}\s?[%a-z]{0,5}$/i;
const TICK = /^(\s*(?:[-*+•]|\d{1,9}[.)])\s+)\[[ xX]?\](\s+)(\S.*)$/s, FENCE = /^\s{0,3}(`{3,}(?!.*`)|~{3,})/;
const lines = (body) => body.split(/\r\n|\r|\n/), deep = (s) => { let n = 0; for (const c of s) { if (c === '\t') n += 4; else if (SPACE.test(c)) n++; else break; } return n; };
const unhash = (s) => { let t = s.trimEnd(), e = t.length; while (t[e - 1] === '#') e--; if (e < t.length && (!e || SPACE.test(t[e - 1]))) t = t.slice(0, e).trimEnd(); return t; };
const cells = (s) => {
  const out = ['']; let t = s.trim(); if (t[0] === '|') t = t.slice(1);
  for (let i = 0; i < t.length; i++) { if (t[i] === '\\' && t[i + 1] === '|') { out[out.length - 1] += '|'; i++; } else if (t[i] === '|') out.push(''); else out[out.length - 1] += t[i]; }
  if (out.length > 1 && !out.at(-1).trim()) out.pop();
  return out.map((c) => c.trim());
};
const bars = (s) => Boolean(s?.includes('|') && s.includes('-') && cells(s).every((c) => BAR.test(c)));
const tabled = (all, i) => all[i].includes('|') && (bars(all[i + 1]) || (all[i].trim()[0] === '|' && !bars(all[i]) && all[i + 1]?.trim()[0] === '|'));
const listed = (s) => MARK.test(s) && !RULE.test(s);
const starts = (all, i) => HEAD.test(all[i]) || RULE.test(all[i]) || FENCE.test(all[i]) || listed(all[i]) || all[i].trim()[0] === '>' || (all[i].trimStart().startsWith('{{') && pieces(all[i])) || tabled(all, i);

function table(all, i) {
  const head = cells(all[i]), marks = bars(all[i + 1]) ? cells(all[i + 1]) : [], rows = [];
  for (i += marks.length ? 2 : 1; i < all.length && all[i].includes('|') && all[i].trim(); i++) rows.push(cells(all[i]));
  // A column of amounts goes to the right, unless the table says otherwise.
  const sums = []; for (const r of rows) r.forEach((x, k) => { if (x) sums[k] = sums[k] !== false && AMOUNT.test(x); });
  const side = (k) => { const m = marks[k] ?? ''; return m.endsWith(':') ? (m[0] === ':' ? 'center' : 'right') : m[0] !== ':' && sums[k] ? 'right' : 'left'; };
  // No row loses a cell when it's too long. A short one stays short, or a single very wide row would fill thousands of others with empty cells.
  const wide = rows.reduce((n, r) => Math.max(n, r.length), head.length), drawn = (r) => r.map((c) => inline(c));
  return [{ t: 'table', head: head.some(Boolean) ? drawn(head) : null, rows: rows.map(drawn), side: Array.from({ length: wide }, (_, k) => side(k)) }, i];
}
const entry = (s, line) => { const c = CHECK.exec(s); return c ? { line, done: c[1].toLowerCase() === 'x', text: c[2].trimEnd(), of: inline(c[2].trimEnd()) } : { of: inline(s.trimEnd()) }; };
const start = (mark) => ({ t: 'list', from: /\d/.test(mark) ? parseInt(mark, 10) : null, items: [] });
function list(all, i) {
  const base = deep(all[i]), out = start(MARK.exec(all[i])[2]); let last = null;
  for (; i < all.length; i++) {
    if (!all[i].trim()) { // an empty line ends the list, unless the list goes on behind it
      let k = i; while (k < all.length && !all[k].trim()) k++;
      if (k < all.length && listed(all[k]) && (deep(all[k]) >= base + 2 || /\d/.test(MARK.exec(all[k])[2]) === (out.from !== null))) { i = k - 1; continue; }
      break;
    }
    const m = listed(all[i]) ? MARK.exec(all[i]) : null, under = deep(all[i]) >= base + 2 && last !== null;
    if (m && under) { last = entry(m[3], i); (out.items.at(-1).under ??= start(m[2])).items.push(last); }
    else if (m && /\d/.test(m[2]) === (out.from !== null)) { last = entry(m[3], i); out.items.push(last); }
    else if (!m && under && !starts(all, i)) (last.more ??= []).push(inline(all[i].trim()));
    else break;
  }
  return [out, i];
}

/** Cards, each with a title or none, and what's on them. A first heading that only repeats the page's title is left out. */
export function parse(body, title = '') {
  const all = lines(String(body ?? '')), cards = [{ title: null, blocks: [] }]; let i = 0;
  while (i < all.length) {
    const line = all[i].trim(), on = cards.at(-1).blocks, head = HEAD.exec(all[i]); let b = null;
    if (!line) i++;
    else if (head) { const of = inline(unhash(head[2])); if (head[1].length > 2) on.push({ t: 'head', of }); else cards.push({ title: of, blocks: [] }); i++; }
    else if (RULE.test(all[i])) { on.push({ t: 'rule' }); i++; }
    else if (FENCE.test(all[i])) { const mark = FENCE.exec(all[i])[1], from = ++i; while (i < all.length && !all[i].trim().startsWith(mark)) i++; on.push({ t: 'pre', text: all.slice(from, i).join('\n') }); i++; }
    else if (line.startsWith('{{') && (b = pieces(line))) { on.push(...b); i++; }
    else if (tabled(all, i)) { [b, i] = table(all, i); on.push(b); }
    else if (listed(all[i])) { [b, i] = list(all, i); on.push(b); }
    else if (line[0] === '>') { b = { t: 'quote', lines: [] }; for (; i < all.length && all[i].trim()[0] === '>'; i++) b.lines.push(inline(all[i].trim().slice(1).trim())); on.push(b); }
    else { b = { t: 'text', lines: [] }; do b.lines.push(inline(all[i++].trim())); while (i < all.length && all[i].trim() && !starts(all, i)); on.push(b); }
  }
  if (cards[1]?.title && !cards[0].blocks.length && plain(cards[1].title).trim().toLowerCase() === title.trim().toLowerCase()) cards[1].title = null;
  return cards.filter((c) => c.title || c.blocks.length);
}

/** How many lines there are to tick, and how many are ticked. The page also counts ticks that are still being saved. */
export function ticked(blocks, on = (x) => x.done) {
  const n = { done: 0, total: 0 }, count = (l) => l.items.forEach((x) => { if (x.text !== undefined) { n.total++; if (on(x)) n.done++; } if (x.under) count(x.under); });
  blocks.forEach((b) => b.t === 'list' && count(b)); return n;
}
export function summary(body, title) {
  const cards = parse(body, title), all = cards.flatMap((c) => c.blocks), text = all.find((b) => ['text', 'quote'].includes(b.t)), item = all.find((b) => b.t === 'list');
  return { first: text ? plain(text.lines[0]) : item ? plain(item.items[0].of) : '', live: all.some((b) => ['chart', 'open', 'countdown', 'progress'].includes(b.t)), ...ticked(all) };
}

/** The lines to tick with these words. Each knows the heading above it and how many came before it there. */
function twins(part, text) {
  const all = []; let head = '', n = 0;
  for (let k = 0; k < part.length; k += 2) {
    const h = HEAD.exec(part[k]); if (h) { head = unhash(h[2]); n = 0; } else if (part[k].includes(text) && TICK.exec(part[k])?.[3].trimEnd() === text) all.push({ k, place: `${n++} ${head}` });
  }
  return all;
}
/**
 * Ticks one line of the text. The text may have changed since the page was drawn from `was`, so the line is found by its
 * words: at the same place under the same heading, or the same one of as many, or the nearest. Null when it's gone.
 */
export function tick(body, line, text, done, was = body) {
  const cut = (s) => s.split(/(\r\n|\r|\n)/), part = cut(body), all = twins(part, text); if (!all.length) return null;
  const old = was === body ? all : twins(cut(was), text), n = old.findIndex((x) => x.k === line * 2), same = n < 0 ? [] : all.filter((x) => x.place === old[n].place), far = (x) => Math.abs(x.k / 2 - line);
  const at = (same.length === 1 ? same[0] : n >= 0 && old.length === all.length ? all[n] : all.reduce((a, x) => (far(x) < far(a) ? x : a))).k;
  part[at] = part[at].replace(TICK, (_, a, gap, words) => `${a}[${done ? 'x' : ' '}]${gap}${words}`);
  return part.join('');
}

/** What Enter does on a list line: `put` starts the next line the same way, and `cut` first takes back an unused start. Null everywhere else. */
export function enter(text, at) {
  const from = text.lastIndexOf('\n', at - 1) + 1, line = text.slice(from, at), m = /^(\s*)([-*+•]|(\d{1,9})([.)]))(\s+)(\[[ xX]?\]\s+)?(.*)$/s.exec(line); if (!m) return null;
  const next = `\n${m[1]}${m[3] ? `${+m[3] + 1}${m[4]}` : m[2]}${m[5]}`, box = m[6] ? '[ ] ' : ''; if (m[7].trim()) return { put: next + box };
  // In front of the first word it makes room above, and the word keeps its box and its tick.
  return /^[^\S\n]*(?:\n|$)/.test(text.slice(at)) ? { cut: line.length } : { cut: line.length, put: `${m[1]}${m[2]}${m[5]}${box}${next}${m[6] ?? ''}` };
}
