// A drawing as words: what an AI may say, cleaned and worked out here. Nothing in it is ever run, and nobody's numbers are made up.
// No page and no browser in this file: the server has the same one (with sums.js, names.js and ready.js), so both agree on what a scene is.
import { METRICS, clean as cleanView, make } from '../view.js';
import { MOVES, NAMES, OTHER, WORKS } from './names.js';
import { READY as SCENES } from './ready.js';
import { USES, has, parse, unitOf, use, work, written } from './sums.js';

export { NAMES, MOVES };
/** Nothing in it can be drawn. */
export class Unclear extends Error {}

export const FORMS = ['flow', 'cycle', 'road', 'compare', 'map', 'parts', 'body', 'grow', 'chart', 'layers', 'scale', 'scene'];
export const TONES = ['mint', 'sky', 'gold', 'rose', 'ink', 'dim'], MOTIONS = ['draw', 'pop', 'grow', 'rise', 'flow', 'pulse', 'orbit', 'sway', 'spin', 'none'];
export const MUSCLES = ['traps', 'front-delts', 'side-delts', 'rear-delts', 'chest', 'upper-back', 'lats', 'lower-back', 'biceps', 'triceps', 'forearms', 'core', 'obliques', 'hip-flexors', 'glutes', 'abductors', 'adductors', 'quads', 'hamstrings', 'tibialis', 'calves'];
const TAKES = ['last', 'best', 'avg', 'sum', 'first'], SHAPES = ['circle', 'rect', 'line', 'arc', 'polygon'], BITS = ['dot', 'coin', 'spark', 'rain'], MOST = { parts: 40, links: 40, steps: 8, dials: 4, sums: 12, bytes: 24000 };

/* Illustrations */
const single = (w) => (w.length > 3 ? w.replace(/(?<=[^s])s$/, '') : w), WORDS = [...NAMES.map((n) => [n.replace(/-/g, ' '), n]), ...Object.entries(OTHER).filter(([, n]) => NAMES.includes(n))], LOOK = new Map(WORDS.flatMap(([k, n]) => [[k, n], [k.split(' ').map(single).join(' '), n]]).reverse());
/** An illustration by its name or by another word for it. */
export const known = (v) => { const t = typeof v === 'string' ? v.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 40) : ''; if (!t) return null; const w = t.split(' '), q = w.map(single).join(' '); return LOOK.get(t) ?? LOOK.get(q) ?? LOOK.get(single(w.at(-1))) ?? LOOK.get(single(w[0])) ?? null; };
// Words that are too common to stand for a thing.
const VAGUE = new Set('day someone token training like love best good better new old big small run rest row press light file save back point right key set start end step stop head hand change time work use cut top open close turn good'.split(' '));
/** The first illustration that a sentence names, or null. */
export const pick = (t) => { const w = (typeof t === 'string' ? t.slice(0, 400) : '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 60).map(single); for (const n of [3, 2, 1]) for (let i = 0; i + n <= w.length; i++) { const k = w.slice(i, i + n).join(' '); if (k.length > 2 && !VAGUE.has(k) && LOOK.has(k)) return LOOK.get(k); } return null; };

/* Cleaning. Every field is taken over by name, so anything else is gone. */
const list = (v) => (Array.isArray(v) ? v : []), num = (v) => { const n = typeof v === 'string' && v.trim() ? Number(v.replace(/[,₹\s]/g, '')) : v; return typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e13 ? n : null; };
const within = (v, lo, hi) => { const n = num(v); return n === null ? null : Math.min(hi, Math.max(lo, n)); };
const id = (v) => { const t = String(typeof v === 'number' || typeof v === 'string' ? v : '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32); return /^\d/.test(t) ? `p${t}`.slice(0, 32) : t; };
/** Plain words: no markup, no address, one line, and never cut in the middle of a word or of a {number}. */
export function text(v, most) {
  let t = typeof v === 'number' ? String(v) : typeof v === 'string' ? v.slice(0, 2000) : ''; t = t.replace(/<\/?[a-z!][^>]*>/gi, ' ').replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(/[\u2010\u2011\u00ad]/g, '-').replace(/[\u202f\u2009]/g, ' ').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\*\*|__|`|^#+ /g, '').replace(/\{\s*([^{}]*?)\s*\}/g, (_, k) => `{${id(k)}}`).replace(/\s+/g, ' ').trim();
  if (t.length <= most) return t; t = t.slice(0, most + 1); const open = t.lastIndexOf('{'); if (open > t.lastIndexOf('}')) t = t.slice(0, open); else { const s = t.lastIndexOf(' '); t = s > most * 0.5 ? t.slice(0, s) : t.slice(0, most); } return t.replace(/[\s,;:(–-]+$/, '').replace(/(?: (?:of|the|an?|and|or|to|in|on|at|by|for|with|from|is|are|that|as|its))+$/i, '');
}
const only = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false)), one = (v, of) => (of.includes(v) ? v : null);
/** Something about the owner that view.js works out. */
const mine = (v) => { if (!v || typeof v !== 'object' || typeof v.data !== 'string') return null; const data = text(v.data, 60); return data ? { data, take: one(v.take, TAKES) ?? 'last', days: Math.round(within(v.days, 7, 400) ?? 90) } : null; };
/** A number, the name of a sum or a slider, or something about the owner. */
const ref = (v) => mine(v) ?? num(v) ?? (typeof v === 'string' ? id(v.replace(/[{}]/g, '')) || null : null);
const spot = (v, w = 16, h = 9) => (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null ? [within(v[0], 0, w), within(v[1], 0, h)] : null);
/** A path as numbers and seven letters, inside a box of 100. Null when it's anything else. */
export function path(v) {
  if (typeof v !== 'string' || v.length > 400 || /[^MLCQAZ\d\s,.\-]/.test(v)) return null; const NEED = { M: 2, L: 2, C: 6, Q: 4, A: 7, Z: 0 }, out = [];
  for (const [, c, rest] of v.matchAll(/([A-Z])([^A-Z]*)/g)) { const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number), k = NEED[c]; if (k ? !n.length || n.length % k : n.length) return null; out.push(c + n.map((x, i) => (c === 'A' && [3, 4].includes(i % 7) ? (x ? 1 : 0) : Math.round(Math.min(100, Math.max(0, x)) * 10) / 10)).join(' ')); }
  return out.length > 1 && out[0][0] === 'M' && !/^\s*[^M\s]/.test(v) ? out.join('') : null;
}

/* The body, by the words people use for it */
const CALLED = [['front-delts', /\bfront[- ]?(?:delt|shoulder)/], ['rear-delts', /\b(?:rear|back)[- ]?(?:delt|shoulder)/], ['side-delts', /\b(?:(?:side|lateral)[- ]?)?(?:delt|shoulder)/], ['lower-back', /\blower[- ]?back|\bspinal? erector|\berector/], ['upper-back', /\bupper[- ]?back|\bmid(?:dle)?[- ]?back|\brhomboid/], ['hip-flexors', /\bhip[- ]?flexor/], ['hamstrings', /\bhamstring|\bback(?: of (?:the |your )?)?[- ]?thigh/], ['adductors', /\badductor|\binner[- ]?thigh|\bgroin/], ['abductors', /\babductor|\bouter[- ]?(?:thigh|hip)/], ['quads', /\bquad|\bthigh/], ['glutes', /\bglut|\bbutt/], ['calves', /\bcal(?:f|ves)\b/], ['tibialis', /\btibialis|\bshins?\b/], ['obliques', /\boblique/], ['core', /\bcore\b|\babs\b|\babdominal/], ['chest', /\bchest\b|\bpecs?\b|\bpectoral/], ['triceps', /\btricep/], ['biceps', /\bbicep/], ['forearms', /\bforearm|\bgrip\b/], ['lats', /\blats?\b|\blatissimus/], ['traps', /\btraps?\b|\btrapezius/]];
const muscle = (t) => { const x = (typeof t === 'string' ? t : '').toLowerCase().replace(/[_-]+/g, ' ').replace(/lowerback/, 'lower back').replace(/upperback/, 'upper back'); return MUSCLES.find((m) => m.replace('-', ' ') === x.trim()) ?? CALLED.find(([, re]) => re.test(x))?.[0] ?? (x.trim() === 'back' ? 'upper-back' : null); };
const muscles = (t) => { let x = String(t ?? '').toLowerCase(); const out = []; for (const [m, re] of CALLED) if (re.test(x)) { out.push(m); x = x.replace(new RegExp(re, 'g'), ' '); } return out; };
const MOVED = [['squat', /\bsquat/], ['bench', /\bbench(?:[- ]?press)?\b/], ['deadlift', /\bdead ?lift/], ['pullup', /\bpull[- ]?ups?\b|\bchin[- ]?ups?\b/], ['press', /\b(?:overhead|shoulder|military)[- ]?press/], ['row', /\b(?:barbell |cable |bent[- ]?over )rows?\b|\browing\b/], ['curl', /\b(?:bicep |biceps |dumbbell )?curls?\b/], ['lunge', /\blunge/], ['plank', /\bplank/], ['run', /\brunn?(?:ing)?\b/]];
/** The movement that a text names, or null. */
const moveIn = (t) => { const x = (typeof t === 'string' ? t : '').toLowerCase(), k = id(x); return one(k, MOVES) ?? one(OTHER[k.replace(/-/g, ' ')], MOVES) ?? MOVED.find(([, re]) => re.test(x))?.[0] ?? null; };

/** How hard a muscle works, 0 to 1. Models also write 4 of 5, 9 of 10 or 95 of 100. */
const hard = (v) => { const n = num(v); return n === null ? 1 : within(n > 10 ? n / 100 : n > 5 ? n / 10 : n > 1 ? n / 5 : n, 0.05, 1); };

/** What each kind of part may say besides what they all may. */
// Without a name, or with one that doesn't exist, what it says on it decides (seenIn). Otherwise a name this list doesn't have stays: the page may have a newer list, and otherwise draws a plain shape.
const picture = (p) => known(p.of) ?? (id(p.of) || null), seenIn = (p) => known(p.of) ?? pick(p.label) ?? (id(p.of) || null), amount = (p) => ({ value: ref(p.value), unit: unitOf(p.unit) }), grown = (v) => (typeof v === 'number' ? within(v, 0, 1) : ref(v));
export const KINDS = {
  node: (p) => ({ of: seenIn(p), ...amount(p) }),
  thing: (p) => ({ of: picture(p), grow: grown(p.grow), count: Math.round(within(p.count, 1, 24) ?? 0) || null, ...amount(p) }),
  label: (p) => ({ when: text(p.when, 16), by: id(p.by) }),
  number: (p) => ({ ...amount(p), when: text(p.when, 16), by: id(p.by) }),
  milestone: (p) => ({ when: text(p.when, 18), done: p.done === true, here: p.here === true, of: picture(p) }),
  column: (p) => ({ of: seenIn(p), grow: grown(p.grow) }),
  row: (p) => ({ values: list(p.values && typeof p.values === 'object' ? Object.values(p.values) : null).slice(0, 3).map((v) => mine(v) ?? num(v) ?? text(v, 22)), better: one(p.better, ['high', 'low', 'none']) ?? 'none', unit: unitOf(p.unit) }),
  branch: (p) => ({ under: id(p.under), of: seenIn(p) }),
  callout: (p) => ({ to: id(p.to), by: id(p.by) }),
  muscle: (p) => { const m = muscle(p.muscle ?? '') ?? muscle(p.name ?? p.of ?? '') ?? muscle(p.id ?? '') ?? muscle(p.label ?? ''); return m ? { name: m, level: hard(p.level) } : null; },
  move: (p) => { const m = moveIn(p.of ?? p.name ?? p.label); return m && { of: m }; },
  curve: (p) => ({ sum: id(p.sum ?? p.value) || null }),
  series: (p) => { const m = mine({ data: p.data ?? p.name ?? p.of, days: p.days }); return m && { data: m.data, days: m.days, by: one(p.by, ['day', 'week', 'month']), draw: one(p.draw, ['line', 'bars']) }; },
  layer: (p) => ({ of: p.count > 1 ? picture(p) : seenIn(p), count: Math.round(within(p.count, 1, 9) ?? 0) || null, ...amount(p) }),
  shape: (p) => { const of = one(p.of ?? p.shape, SHAPES); return of && { of, to: spot(p.to), turn: within(p.turn, -360, 360), sides: Math.round(within(p.sides, 3, 12) ?? 6), arc: list(p.arc).length === 2 ? p.arc.map((x) => within(x, -360, 720) ?? 0) : null, fill: p.fill === true }; },
  path: (p) => { const d = path(p.d ?? p.path); return d && { d, fill: p.fill === true }; },
  particles: (p) => ({ kind: one(p.kind, BITS) ?? 'dot', from: id(p.from), to: id(p.to), around: id(p.around) }),
};
/** One part, or null. */
function part(p, steps) {
  if (p?.is === 'move' && muscle(p.muscle ?? '')) p = { ...p, is: 'muscle' }; // "is":"move","of":"squat","muscle":"quads" is what the squat does to the quads
  if (!p || typeof p !== 'object' || !has(KINDS, p.is)) return null; const own = KINDS[p.is](p), key = id(p.id ?? p.label); if (!own || !key) return null;
  const size = Array.isArray(p.size) ? spot(p.size) : within(p.size, 0.2, 16), st = Math.round(num(p.step) ?? 0);
  const out = only({ id: key, is: p.is, cue: text(p.cue, 40), label: text(p.label, 28), more: text(p.more, 200), tone: one(p.tone, TONES), motion: one(p.motion, MOTIONS), at: spot(p.at), size, depth: within(p.depth, 0, 2), ...own });
  // -1: it was there before the talk that is going on now
  out.step = st < 0 ? -1 : Math.min(st, Math.max(0, steps - 1)); return p.is === 'curve' && !out.sum ? null : out;
}
const link = (l) => { const from = id(l?.from), to = id(l?.to); return from && to && from !== to ? only({ from, to, label: text(l.label, 28), step: num(l.step) === null ? null : Math.max(-1, Math.round(num(l.step))), flow: l.flow === true }) : null; };
const NICE = [1, 2, 5, 10];
function dial(d) {
  const key = id(d?.id ?? d?.label), own = mine(d?.value); let min = num(d?.min), max = num(d?.max), v = num(d?.value); if (!key || (v === null && min === null && !own)) return null;
  v ??= min ?? 0; min ??= Math.min(0, v); max ??= Math.max(v * 3, min + 1); if (min > max) [min, max] = [max, min]; if (min === max) max = min + 1; if (!own) { min = Math.min(min, v); max = Math.max(max, v); }
  let step = num(d.step); if (!(step > 0) || step > max - min) { const raw = (max - min) / 50, p = 10 ** Math.floor(Math.log10(raw)); step = NICE.find((k) => k * p >= raw * 0.999) * p; }
  return { id: key, label: text(d.label, 28) || key.replace(/-/g, ' '), min, max, step, value: own ?? v, unit: unitOf(d.unit), ...(d.time === true && { time: true }), ...(num(d.base) !== null && { base: num(d.base) }) };
}
function sum(s, time) {
  const key = id(s?.id); if (!key) return null; const said = only({ label: text(s.label, 28), unit: unitOf(s.unit) }), own = mine(s); if (own) return { id: key, ...own, ...said };
  if (has(USES, s.use)) { const w = {}; for (const k of USES[s.use].needs) { const v = ref(s.with?.[k]) ?? (k === 'years' ? time : null); if (v === null || v === undefined) return null; w[k] = v; } return { id: key, use: s.use, with: w, ...said }; }
  const expr = typeof s.expr === 'string' ? s.expr.replace(/[{}]/g, '').trim() : ''; return expr && expr.length <= 120 ? { id: key, expr, ...said } : null;
}
const step = (s) => { const say = text(typeof s === 'string' ? s : s?.say, 220); return say ? only({ say, cue: text(s?.cue, 40) }) : null; };
/** One of each name: the last one said wins, in the place of the first. */
const merged = (l) => [...new Map(l.map((x) => [x.id, x])).values()];

/** A number that claims something, not "step 2", "year 10", "H2O" or 2027. */
const CLAIMS = /(?:₹|\$)\s*\d|\d(?:[\d,.]*\d)?\s*(?:%|percent\b|lakh|crore|kg\b|km\b|g\b|h\b|kcal|hours?\b|minutes?\b|years?\b|days?\b|weeks?\b|months?\b|times\b|x\b)|\d[\d,]*\.\d|\d{3,}/i;
/** About the owner's own days "the last 30 days" is no claim. */
const OWNS = /\b\d+ (?:day|week|month|year)s?\b/gi, claims = (t) => typeof t === 'number' || (typeof t === 'string' && CLAIMS.test(t.replace(/\{[^}]*\}/g, ' ').replace(/\b(?:19|20)\d\d\b/g, ' ').replace(/\b[a-z]+-?\d+[a-z]*\b|\b(?:step|year|week|day|month|top|part|phase|level|zone|layer|stage|round) \d+\b/gi, ' ')));
/** Whether an AI's own numbers are in it. Then it says "Example", unless it says where they come from. */
const guessed = (s) => { const mineToo = s.parts.some((p) => p.data || p.value?.data) || s.sums.some((x) => x.data), said = (t) => claims(mineToo && typeof t === 'string' ? t.replace(OWNS, ' ') : t); return s.steps.some((x) => said(x.say)) || s.parts.some((p) => said(p.label) || said(p.more) || typeof p.value === 'number' || (p.values ?? []).some(claims)) || s.sums.some((x) => claims(x.expr) || Object.values(x.with ?? {}).some((v) => typeof v === 'number')) || (s.sums.length > 0 && s.dials.some((d) => typeof d.value === 'number' && !d.time)); };

/** Which form it really is. A model may call "which muscles does a squat use" a flow: when the title and the sentences are about muscles, it's a body. */
const about = (h) => { const f = one(h?.form, FORMS) ?? 'flow', t = text(h?.title, 60), all = [t, ...list(h?.steps).slice(0, MOST.steps).map((x) => (typeof x === 'string' ? x : x?.say))].join(' '), n = muscles(all).length; return ['flow', 'map', 'parts', 'cycle', 'layers', 'scene'].includes(f) && ((n > 1 && (/\bmuscles?\b/i.test(t) || moveIn(t))) || n > 3) && !/\b(?:grow|build|repair|sleep|recover)\w*\b/i.test(t) ? 'body' : f; };
const FITS = { flow: ['node', 'thing', 'layer', 'milestone'], cycle: ['node', 'thing', 'milestone'], road: ['milestone', 'node'], compare: ['column', 'row'], map: ['branch', 'node'], parts: ['callout', 'thing'], body: ['muscle', 'move'], grow: ['curve', 'thing', 'number'], chart: ['series', 'number'], layers: ['layer', 'node'], scale: ['thing', 'node'], scene: Object.keys(KINDS) }, SURE = { muscle: 'body', series: 'chart', curve: 'grow', row: 'compare', callout: 'parts', branch: 'map', milestone: 'road', layer: 'layers' };
/** The form for these parts, when the one it says it is has no place for most of them. */
const fitting = (s) => { const main = s.parts.filter((p) => !['label', 'shape', 'path', 'particles'].includes(p.is)); if (!main.length || main.filter((p) => FITS[s.form].includes(p.is)).length * 2 >= main.length) return s.form; const n = {}; for (const p of main) if (SURE[p.is]) n[SURE[p.is]] = (n[SURE[p.is]] ?? 0) + 1; const [f, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] ?? []; return k * 2 >= main.length && (f !== 'grow' || s.dials.some((d) => d.time)) ? f : s.form; };
/** In a body every part that is a muscle is drawn as one, as bright as the exercise works it, and the exercise is shown. */
function bodied(raw) {
  // One figure is enough: when the scene brings its own after one was added here, its own stays, in the first one's place.
  const twice = raw.parts.filter((p) => p.is === 'move' && raw.parts.some((q) => q !== p && q.is === 'move' && q.of === p.of)), s = !twice.length ? raw : { ...raw, parts: raw.parts.flatMap((p) => (p === twice[0] ? [twice.at(-1)] : p.is === 'move' && p.of === twice[0].of ? [] : [p])) };
  const mv = s.parts.find((p) => p.is === 'move')?.of ?? moveIn(s.title) ?? moveIn(s.steps.map((x) => x.say).join(' ')), works = WORKS[mv] ?? {}, seen = new Set(s.parts.filter((p) => p.is === 'muscle').map((p) => p.name)); const parts = s.parts.map((p) => (p.is === 'muscle' && mv ? { ...p, level: works[p.name] ?? Math.min(p.level, 0.4) } : p)).flatMap((p) => { if (!['node', 'thing', 'branch', 'callout', 'layer'].includes(p.is)) return [p]; const m = muscle(p.id) ?? muscle(p.label), { of, value, unit, under, to, by, count, grow, ...rest } = p; if (m && !seen.has(m)) { seen.add(m); const { tone, ...q } = rest; return [{ ...q, is: 'muscle', name: m, level: works[m] ?? 0.3 }]; } return m || moveIn(p.label) === mv ? [] : [p]; });
  if (mv && !parts.some((p) => p.is === 'move')) parts.unshift({ id: parts.some((p) => p.id === mv) ? `the-${mv}` : mv, is: 'move', of: mv, step: s.done && !s.steps.length ? -1 : 0 });
  // Nothing came but the sentences: then the muscles that they name light up.
  if (s.done && !parts.some((p) => p.is === 'muscle')) s.steps.forEach((x, i) => { for (const m of muscles(x.say)) if (!seen.has(m)) { seen.add(m); parts.push({ id: m, is: 'muscle', label: text(m.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), 28), name: m, level: works[m] ?? 0.6, step: i }); } });
  return { ...s, parts };
}

/** The top of a scene, without its parts. */
function top(h) {
  const dials = merged(list(h?.dials).slice(0, 12).map(dial).filter(Boolean)).slice(0, MOST.dials); let seen = false; for (const d of dials) if (d.time) { if (seen) delete d.time; seen = true; }
  if (!seen && h?.form === 'grow') { const d = dials.find((x) => /^(?:year|month|week|day)s?$/i.test(x.unit)); if (d) d.time = true; } const clock = dials.find((d) => d.time), time = clock?.id;
  if (h?.form === 'grow' && clock && clock.min > 0 && clock.min <= clock.max / 2) clock.min = 0; // growth is told from its beginning, also when a model lets the years start at five
  const sums = merged(list(h?.sums).slice(0, 36).map((s) => sum(s, time)).filter(Boolean)).filter((s) => !dials.some((d) => d.id === s.id)).slice(0, MOST.sums);
  const out = { v: 1, title: text(h?.title, 60), form: about(h), dials, sums, steps: list(h?.steps).slice(0, MOST.steps).map(step).filter(Boolean) }, source = text(h?.source, 80), ground = within(h?.ground, 0, 9);
  return { ...out, ...(source && { source }), ...(h?.example === true && { example: true }), ...(ground !== null && { ground }) };
}
/** Something to look at from the first sentence on: a model now and then begins to draw with the second one. In a comparison that is what is compared. */
function early(s) {
  if (!s.done || s.steps.length < 2 || !s.parts.length || s.parts.some((p) => p.step < 1)) return s; const cols = s.form === 'compare' ? s.parts.filter((p) => p.is === 'column') : [], first = cols.length ? cols : [s.parts.reduce((a, b) => (b.step < a.step ? b : a))];
  return { ...s, parts: s.parts.map((p) => { if (!first.includes(p)) return p; const { cue: _, ...q } = p; return { ...q, step: 0 }; }) };
}
/** Everything checked together: names that lead nowhere go, and so does what is too much. */
function whole(raw) {
  const f = raw.parts.length > 1 || raw.done ? fitting(raw) : raw.form, s = f === 'body' ? bodied({ ...raw, form: f }) : f === raw.form ? raw : { ...raw, form: f }, out = early({ ...s, parts: merged(s.parts).slice(0, MOST.parts) }); while (out.parts.length && JSON.stringify(out).length > MOST.bytes) out.parts = out.parts.slice(0, -1);
  if (out.focus && !place(out, out.focus)) delete out.focus; if (!out.example && !out.source && guessed(out)) out.example = true; return out;
}
/** What a focus may be: a part, or "y10", the tenth year on the time slider. */
export function place(s, f) { const p = s.parts.find((x) => x.id === f); if (p) return { part: p }; const m = /^[a-z]*-?(\d+)$/.exec(f ?? ''), d = m && s.dials.find((x) => x.time); return d && Number(m[1]) >= d.min && Number(m[1]) <= Math.max(d.max, 100) ? { time: Number(m[1]) } : null; }
/** A whole scene, strictly cleaned. Throws Unclear only when nothing is left to draw. */
export function clean(s) {
  const h = top(s), parts = list(s?.parts).slice(0, 200).map((p) => part(p, h.steps.length)).filter(Boolean); if (!parts.length) throw new Unclear('There is nothing to draw in it.');
  return whole({ ...h, parts, links: list(s?.links).slice(0, 200).map(link).filter(Boolean).slice(0, MOST.links), ...(s.focus && { focus: id(s.focus) }), ...(s.done === true && { done: true }) });
}

/* As it comes in, line by line */
export const start = (head) => ({ ...top(head), parts: [], links: [] });
const put = (s, raw, now) => {
  const key = id(raw?.id ?? raw?.label), was = s.parts.find((p) => p.id === key), p = part(was ? { ...was, ...raw, is: raw.is ?? was.is } : raw, s.steps.length); if (!p) return s;
  // On a drawing that was already there, something new without a step of its own is there at once.
  if (was && num(raw.step) === null) p.step = was.step; else if (now && num(raw.step) === null) p.step = -1;
  return whole({ ...s, parts: was ? s.parts.map((x) => (x === was ? p : x)) : [...s.parts, p] });
};
const HEAD = { title: (v) => text(v, 60), form: (v) => one(v, FORMS), source: (v) => text(v, 80), example: (v) => v === true };
/** The scene after one more line. What it doesn't know changes nothing. */
export function apply(s, line) {
  if (!line || typeof line !== 'object') return s; let out = s;
  if (line.head && typeof line.head === 'object') {
    const h = line.head, t = top({ ...h, dials: [...s.dials, ...list(h.dials).map((d) => ({ ...s.dials.find((x) => x.id === id(d?.id)), ...d }))], sums: [...s.sums, ...list(h.sums)] }), next = { ...out, dials: t.dials, sums: t.sums };
    for (const k of Object.keys(HEAD)) if (has(h, k)) { const v = HEAD[k](h[k]); if (v) next[k] = v; else if (k !== 'form') delete next[k]; }
    // New sentences are about what comes now. What was drawn before stays, and isn't told again.
    if (t.steps.length) { next.steps = t.steps; if (s.done) { next.parts = s.parts.map((p) => (p.step === -1 ? p : { ...p, step: -1 })); next.links = s.links.map((l) => ({ ...l, step: -1 })); } else next.parts = s.parts.map((p) => (p.step < t.steps.length ? p : { ...p, step: t.steps.length - 1 })); }
    out = whole(next);
  }
  if (line.part) out = put(out, line.part, false); if (line.put) out = put(out, line.put, s.done);
  if (line.link) { const l = link(line.link); if (l) { if (s.done && l.step === undefined) l.step = -1; const rest = out.links.filter((x) => x.from !== l.from || x.to !== l.to); if (rest.length < MOST.links) out = { ...out, links: [...rest, l] }; } }
  if (Array.isArray(line.unlink)) { const [a, b] = line.unlink.map(id); out = { ...out, links: out.links.filter((l) => !((l.from === a && l.to === b) || (l.from === b && l.to === a))) }; }
  if (line.drop !== undefined) { const gone = new Set([line.drop].flat().map(id)); out = { ...out, parts: out.parts.filter((p) => !gone.has(p.id)), links: out.links.filter((l) => !gone.has(l.from) && !gone.has(l.to)) }; if (gone.has(out.focus)) delete out.focus; }
  if (line.set && typeof line.set === 'object') out = { ...out, dials: out.dials.map((d) => { const v = has(line.set, d.id) ? num(line.set[d.id]) : null; return v === null ? d : turned(d, v); }) };
  if (has(line, 'focus')) { const f = line.focus === null ? '' : id(line.focus); out = { ...out }; if (f && place(out, f)) out.focus = f; else delete out.focus; }
  if (line.end === true) out = whole({ ...out, done: true });
  return out;
}
/** A slider on a new value. Asked for more than it has, it gets longer. `base` is where it began: what has grown is measured against that. */
export const turned = (d, v) => { const x = Math.min(1e12, Math.max(-1e12, v)); return { ...d, base: d.base ?? (typeof d.value === 'number' ? d.value : x), value: x, min: Math.min(d.min, x), max: Math.max(d.max, x) }; };

/* Numbers. `data` is what the dashboard loads: { h, d }, the rows and today. */
const OWN = new WeakMap(), LIFT = 'lift:', metric = (k) => (k.toLowerCase().startsWith(LIFT) ? { unit: 'kg' } : has(METRICS, k.toLowerCase()) ? METRICS[k.toLowerCase()] : null);
/** One number about the owner, worked out by view.js from their rows. Null when nothing is logged. */
function own(q, data) {
  if (!data?.h || !data?.d) return null; const all = OWN.get(data) ?? OWN.set(data, new Map()).get(data), key = `${q.data} ${q.take} ${q.days}`; if (all.has(key)) return all.get(key); let v = null;
  try {
    const page = make(cleanView({ show: [q.data], days: q.days, by: 'day' }, data.h), data.h, data.d, data.worked ? { worked: data.worked } : {}), c = page.blocks.find((b) => b.t === 'chart'), y = (c && !c.empty ? c.points : []).map((p) => p.y).filter((n) => n !== null);
    if (y.length) v = { last: () => y.at(-1), first: () => y[0], best: () => (c.less && c.clock ? Math.min(...y) : Math.max(...y)), avg: () => y.reduce((a, b) => a + b, 0) / y.length, sum: () => y.reduce((a, b) => a + b, 0) }[q.take]();
  } catch { /* nothing by that name */ }
  all.set(key, v); return v;
}
const TREES = new WeakMap(), PREP = new WeakMap(), none = { v: NaN, unit: '' };
/** The parts of a scene that have a number, by name. Looked up once for each scene, because a finger on a slider asks for all of it sixty times a second. */
function prepared(s) { if (PREP.has(s)) return PREP.get(s); const dials = new Map(s.dials.map((d) => [d.id, d])), sums = new Map(s.sums.map((x) => [x.id, x])), shown = new Map(s.parts.filter((p) => p.value !== undefined && !dials.has(p.id) && !sums.has(p.id)).map((p) => [p.id, p])), out = { dials, sums, shown, names: new Set([...dials.keys(), ...sums.keys()]) }; PREP.set(s, out); return out; }
/** Works numbers out as they're asked for: get(name) gives { v, unit }, and turn(slider, value) starts again from there. */
function solver(s, at, data) {
  const { dials, sums, shown, names } = prepared(s), out = new Map(), busy = new Set();
  const of = (v) => (v && typeof v === 'object' ? { v: own(v, data) ?? NaN, unit: metric(v.data)?.unit ?? '' } : typeof v === 'number' ? { v, unit: '' } : get(v));
  const get = (k) => {
    if (out.has(k)) return out.get(k); if (busy.has(k)) return none; busy.add(k); let r = none; const d = dials.get(k), x = sums.get(k), p = shown.get(k);
    if (d) { const now = has(at, k) ? num(at[k]) : null, q = now === null ? of(d.value) : { v: now, unit: '' }; r = { v: Number.isFinite(q.v) ? q.v : d.min, unit: d.unit || q.unit }; } else if (x?.use) { const a = {}; for (const n of USES[x.use].needs) a[n] = of(x.with[n]).v; r = { v: use(x.use, a) ?? NaN, unit: USES[x.use].unit }; }
    else if (x?.expr) { try { if (!TREES.has(x)) TREES.set(x, parse(x.expr, names)); r = work(TREES.get(x), of); } catch { r = none; } } else if (x) r = of(x); else if (p) r = of(p.value);
    const u = (x ?? p)?.unit; if (u) r = { v: r.v, unit: u }; busy.delete(k); out.set(k, r); return r;
  };
  return { get, turn(k, v) { at = { ...at, [k]: v }; out.clear(); } };
}
/** Every number with its unit: the sliders, the sums and the numbers that are drawn. */
export function measured(s, at = {}, data, all = false) {
  const { dials, sums, shown } = prepared(s), { get } = solver(s, at, data), out = new Map(); for (const m of [dials, sums, shown]) for (const k of m.keys()) { const r = get(k); if (all || Number.isFinite(r.v)) out.set(k, r); } return out;
}
/** What some of them are at each of many places of one slider: [[a, b], …]. */
export function over(s, at, data, slider, places, ids) { const z = solver(s, at, data); return places.map((v) => { z.turn(slider, v); return ids.map((k) => z.get(k).v); }); }
/** Every number by its name. What can't be worked out isn't in it. */
export const values = (s, at, data) => Object.fromEntries([...measured(s, at, data)].map(([k, r]) => [k, r.v]));
const UNITS = new WeakMap(), units = (s) => UNITS.get(s) ?? UNITS.set(s, new Map([...measured(s, {}, null, true)].map(([k, r]) => [k, r.unit]))).get(s);
/** The unit of something with a name, also when its value isn't known here. */
const unit = (s, k) => { const u = units(s).get(k); if (u !== undefined) return u; const x = s.sums.find((y) => y.id === k) ?? s.parts.find((p) => p.id === k), q = x?.data ? x : x?.value; return x?.unit || (q?.data ? metric(q.data)?.unit : typeof q === 'string' ? s.dials.find((d) => d.id === q)?.unit : '') || (x?.use ? USES[x.use].unit : ''); };
/** One value the way it's read or said. */
export const told = (s, vals, k, how = 'screen') => written(has(vals, k) ? vals[k] : NaN, unit(s, k), how);
/** A text with its numbers in it. A number nobody knows leaves its place empty. */
/** A model writes "after {years} years", and the value brings its unit along. */
const ONCE = /\b(years?|months?|weeks?|days?|hours?|minutes?|kg|km|kilos|kilometres|rupees|percent)[ \u00a0]+\1\b/gi;
export const fill = (t, vals, s, how = 'screen') => String(t ?? '').replace(/\{([a-z0-9-]+)\}/g, (_, k) => (has(vals, k) ? told(s, vals, k, how).replace(/ /g, how === 'speech' ? ' ' : '\u00a0') : how === 'speech' ? '' : '–')).replace(/ {2,}/g, ' ').replace(/ ([,.!?])/g, '$1').trim().replace(ONCE, '$1').replace(/%[ \u00a0]+percent\b/gi, '%').replace(/(₹[\d,.]+(?:[ \u00a0](?:lakh|crore))?)[ \u00a0]+rupees\b/gi, '$1');
/** What Jarvis says, one sentence for each step. */
export function spoken(s, data) { const v = values(s, {}, data); return s.steps.map((x) => fill(x.say, v, s, 'speech')); }

/* In step with the voice */
const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }, BIG = { hundred: 100, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, million: 1e6, crore: 1e7, crores: 1e7 };
const STOP = new Set('a an the and or but so of to in on at by for from with as is are was were be been being it its this that these those there here you your yours i my me we our us they them their he she his her do does did have has had can could will would should may might just then than after before also very really about into out up down over under now well okay ok yeah let lets see look rupee rupees what which who how when where why if not no all each every some any more most much many'.split(' '));
const stem = (w) => { if (w.length < 4 || /\d/.test(w)) return w; const t = w.replace(/(?:ings?|edly|ed|es|s|ly)$/, ''), u = t.length < 3 ? w : t; return u.replace(/([b-df-hj-np-tv-z])\1$/, '$1').replace(/e$/, ''); };
/** Words the way they're compared: endings off, and "five thousand", "5,000" and "5 thousand" all the same. */
export function heard(t) {
  const raw = String(t ?? '').toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/[₹$]/g, ' ').replace(/%/g, ' percent ').replace(/per cent/g, 'percent').replace(/['’](?=\p{L})/gu, '').split(/[^\p{L}\p{M}\d.]+/u).map((w) => w.replace(/^\.+|\.+$/g, '')).filter(Boolean).flatMap((w) => w.split(/(?<=[^\d.])\.|\.(?=[^\d.])/)), out = []; let i = 0;
  while (i < raw.length) {
    const isNo = (w) => w !== undefined && (has(SMALL, w) || /^\d+(?:\.\d+)?$/.test(w)); if (!isNo(raw[i])) { const w = raw[i++]; out.push({ w: stem(w), stop: STOP.has(w) || w.length < 2 }); continue; }
    let all = 0, now = 0, last = 1e9; for (; i < raw.length; i++) {
      const w = raw[i];
      if (has(BIG, w)) { if (BIG[w] === 100) now = (now || 1) * 100; else { all += (now || 1) * BIG[w]; now = 0; } last = 1e9; continue; }
      if (w === 'point' && isNo(raw[i + 1]) && Number(raw[i + 1]) !== 0) { let k = 0.1; while (has(SMALL, raw[i + 1]) && SMALL[raw[i + 1]] < 10) { now += SMALL[raw[++i]] * k; k /= 10; } last = 0; continue; }
      if (!isNo(w)) break; const v = has(SMALL, w) ? SMALL[w] : Number(w); if (now && !(last >= 20 && last % 10 === 0 && last < 1e9 && v < 10) && !(last === 1e9 && now >= 100 && v < 100)) break; now += v; last = v;
    }
    out.push({ w: String(Math.round((all + now) * 1000) / 1000), stop: false });
  }
  return out;
}
const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && Math.abs(a.length - b.length) <= 3 && !/\d/.test(a + b) && (a.startsWith(b) || b.startsWith(a)));
/** Whether these words come one after the other, with at most `gap` others among them. Gives the place of the last one. */
const follows = (all, some, from, to, gap = 2) => { for (let i = from; i <= to - some.length; i++) { let k = 0, last = i; for (let j = i; j < to && j - i < some.length + gap; j++) if (same(all[j].w, some[k].w)) { last = j; if (++k === some.length) return last; } } return -1; };
const SCRIPT = new WeakMap();
/** What will be said, in words to compare with, and where in it each part belongs. */
function script(s) {
  if (SCRIPT.has(s)) return SCRIPT.get(s); const v = values(s, {}, null), steps = s.steps.map((x) => heard(fill(x.say, v, s, 'speech')));
  const parts = s.parts.filter((p) => p.step >= 0).map((p) => {
    const say = steps[p.step] ?? [], find = (t) => { const c = heard(fill(t, v, s, 'speech')).filter((x) => !x.stop); return c.length ? { c, at: follows(say, c, 0, say.length) } : null; }, cue = p.cue && find(p.cue), own = !p.cue && p.label && find(p.label);
    // Without a cue, the words on it do, when they are in the sentence. Otherwise it gets its turn.
    return { id: p.id, step: p.step, cue: cue?.c ?? (own && own.at >= 0 ? own.c : null), at: cue ? cue.at : own ? own.at : -1 };
  });
  steps.forEach((say, i) => { const free = parts.filter((p) => p.step === i && p.at < 0); free.forEach((p, k) => { p.share = p.cue ? 0.75 : k / Math.max(1, free.length); }); for (const p of parts) if (p.step === i && p.at >= 0) p.share = Math.min(0.95, (p.at + 1) / say.length + 0.18); });
  const names = s.parts.map((p) => ({ id: p.id, words: [p.cue, p.label].filter(Boolean).map((t) => heard(fill(t, v, s, 'speech')).filter((x) => !x.stop)).filter((c) => c.length) })), out = { steps, parts, names }; SCRIPT.set(s, out); return out;
}
/**
 * What must be there once these words have been said: { step, lit: [ids], now: [ids] }. `now` is what is being talked about.
 * The words are read from the first to the last, and nothing is ever taken back, so more words never show less. A voice that says it differently is
 * followed by its cues and by the words it shares with the script, and one that says something else entirely by how much it has said.
 */
export function cueAt(s, said) {
  const { steps, parts, names } = script(s), t = heard(said), lit = new Set(s.parts.filter((p) => p.step < 0).map((p) => p.id)); const own = []; let at = 0, pos = 0, n = 0, from = 0, hits = 0, began = false;
  if (parts[0]?.step === 0) lit.add(parts[0].id); // something is there before the first word
  const show = () => { const say = steps[at] ?? [], len = say.length || 1, share = Math.max(pos / len, hits > 2 && hits / Math.max(1, n) > 0.4 ? 0 : (n / len) * 0.85); for (const p of parts) if (p.step < at || (p.step === at && p.share <= share)) lit.add(p.id); };
  const go = (to, where, i) => { at = to; pos = where; n = 1; hits = 1; from = i; };
  for (let i = 0; i < t.length; i++) {
    const w = t[i], say = steps[at] ?? []; if (!began && (i > 12 || (!w.stop && steps.some((x) => x.some((y) => same(y.w, w.w)))))) began = true; if (!began) continue; n += 1;
    const next = say.findIndex((x, k) => k >= pos && k < pos + (w.stop ? 3 : 14) && same(x.w, w.w)); if (next >= 0) { pos = next + 1; hits += 1; own[i] = true; }
    for (const p of parts) if (p.step === at && p.cue && !lit.has(p.id) && follows(t, p.cue, Math.max(from, i - p.cue.length - 2), i + 1) === i) lit.add(p.id);
    // On to a later sentence: two of its own words close together, or three when one is skipped. Or this one is long over.
    if (at < steps.length - 1) {
      const rest = say.slice(pos), far = Math.max(pos, n) / (say.length || 1); let to = 0;
      for (let k = at + 1; k <= Math.min(steps.length - 1, at + 2) && !to; k++) {
        const seen = new Map(); for (let j = Math.max(from, i - 6); j <= i; j++) if (!t[j].stop && !own[j] && !rest.some((x) => same(x.w, t[j].w)) && !(k > at + 1 && steps[at + 1].some((x) => same(x.w, t[j].w)))) { const q = steps[k].findIndex((x) => !x.stop && same(x.w, t[j].w)); if (q >= 0) seen.set(q, j); }
        const cue = parts.some((p) => p.step === k && p.cue && p.cue.length && !rest.some((x) => same(x.w, p.cue[0].w)) && follows(t, p.cue, Math.max(from, i - p.cue.length - 2), i + 1) === i);
        if (seen.size >= (k > at + 1 ? 3 : 2) || (cue && far >= 0.6 && k === at + 1)) { to = k; show(); go(k, Math.max(0, ...seen.keys()) + 1, Math.max(from, i - 6)); for (const p of parts) if (p.step === k && p.cue && follows(t, p.cue, from, i + 1) >= 0) lit.add(p.id); }
      }
      if (!to && n > (hits > 2 ? say.length * 1.25 + 4 : say.length * 1.1 + 1)) { show(); go(at + 1, 0, i); n = 0; hits = 0; }
    }
    show();
  }
  show(); let now = [], best = -1; const last = t.length; for (const q of names) if (lit.has(q.id)) for (const c of q.words) for (let i = Math.max(0, last - 9); i < last; i++) if (follows(t, c, Math.max(0, i - c.length - 1), i + 1) === i) { if (i > best) { best = i; now = []; } if (i === best && !now.includes(q.id)) now.push(q.id); }
  return { step: at, lit: s.parts.filter((p) => lit.has(p.id)).map((p) => p.id), now };
}

/* Without any AI */
const words = (t) => id(t).slice(0, 24) || 'p';
/** A plain drawing of a few points, for when no AI answers. */
export function simple(title, form = 'flow', points = []) {
  const all = list(points).map((p) => (typeof p === 'string' ? { label: p } : p ?? {})).filter((p) => text(p.label ?? p.title, 200)).slice(0, 7), t = text(title, 60) || 'Drawing', f = ['flow', 'cycle', 'road', 'compare', 'map', 'layers'].includes(form) ? form : 'map', used = new Set();
  const seen = all.map((p, i) => { const said = text(p.label ?? p.title, 220), short = text(said.split(/[:.;,(–—]/)[0], 28); let key = words(short); while (used.has(key)) key += i; used.add(key); return { id: key, label: short, say: said, more: text(p.more ?? (said.length > short.length ? said : ''), 200), of: known(p.of) ?? pick(said), when: text(p.when, 18), step: i }; });
  const steps = seen.map((p) => ({ say: /[.!?]$/.test(p.say) ? p.say : `${p.say}.` })), base = (p, is, o = {}) => ({ id: p.id, is, label: p.label, more: p.more, step: p.step, ...(p.of && { of: p.of }), ...o }), chain = (loop) => seen.flatMap((p, i) => (i < seen.length - 1 || (loop && i > 0) ? [{ from: p.id, to: seen[(i + 1) % seen.length].id, flow: true }] : []));
  if (!seen.length) return clean({ title: t, form: 'map', steps: [], parts: [{ id: 'topic', is: 'node', label: t, of: pick(t) }], done: true });
  const middle = { id: used.has('topic') ? 'the-topic' : 'topic', is: 'node', label: t, step: 0, ...(pick(t) && { of: pick(t) }) };
  const parts = { flow: () => seen.map((p) => base(p, 'node')), cycle: () => seen.map((p) => base(p, 'node')), road: () => seen.map((p) => base(p, 'milestone', { when: p.when })), compare: () => seen.slice(0, 3).map((p) => base(p, 'column', { step: 0 })), layers: () => seen.map((p) => base(p, 'layer')), map: () => [middle, ...seen.map((p) => base(p, 'branch', { under: middle.id }))] }[f]();
  return clean({ title: t, form: f, steps, parts, links: f === 'flow' ? chain(false) : f === 'cycle' ? chain(true) : [], done: true });
}
/** The same drawing with less in it: what comes first and what the rest hangs on stays. */
export function simpler(s) {
  const LESS = ['label', 'shape', 'path', 'particles', 'callout'], top3 = (is, n) => s.parts.filter((p) => p.is === is).slice(0, n).map((p) => p.id), keep = new Set([...top3('node', 4), ...top3('milestone', 4), ...top3('branch', 4), ...top3('row', 3), ...top3('muscle', 3), ...top3('layer', 4), ...top3('callout', 3), ...top3('curve', 2)]), full = s.parts.length <= 4;
  const many = ['node', 'milestone', 'branch', 'row', 'muscle', 'layer', 'callout', 'curve'], parts = full ? s.parts : s.parts.filter((p) => keep.has(p.id) || (!many.includes(p.is) && !LESS.includes(p.is))), left = new Set(parts.map((p) => p.id));
  // A chain that lost a piece closes up again.
  const links = []; for (const l of s.links) { let to = l.to; for (let i = 0; i < 40 && !left.has(to); i++) to = s.links.find((x) => x.from === to)?.to ?? ''; if (left.has(l.from) && left.has(to) && l.from !== to && !links.some((x) => x.from === l.from && x.to === to)) links.push({ ...l, to, label: '' }); }
  return { ...s, parts: parts.filter((p) => p.is !== 'branch' || left.has(p.under)), links: links.map((l) => only(l)).map((l) => ({ ...l, from: l.from, to: l.to })), steps: s.steps };
}

/* The ones that are ready */
export const READY = SCENES;
const cleaned = new Map();
/** A finished drawing for a question that comes often, or null. The most words of its own that the question has win. */
export function ready(ask) {
  const t = ` ${String(ask ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `; let best = null; for (const r of READY) for (const re of r.ask) { const m = t.match(re); if (m && (!best || m[0].length > best.n)) best = { r, n: m[0].length }; }
  if (!best) return null; const { id: key, scene } = best.r; if (!cleaned.has(key)) cleaned.set(key, clean({ ...scene, done: true })); return cleaned.get(key);
}
