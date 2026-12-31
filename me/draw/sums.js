// The sums behind a drawing: tested formulas by name, a small reader for the AI's own, and how a number is written and said.
// Nothing here runs text as code. A sum that can't be worked out gives nothing, and never a wrong number.

export const has = (o, k) => Object.prototype.hasOwnProperty.call(o ?? {}, k);

/* Formulas. Rates are percent a year. */
// What a set of 1 to 20 reps is worth of the most for one, by Ballast's rules, the same as in view.js.
const SHARE = [1, 0.97, 0.94, 0.92, 0.89, 0.86, 0.83, 0.81, 0.78, 0.75, 0.73, 0.71, 0.7, 0.68, 0.67, 0.65, 0.64, 0.63, 0.61, 0.6];
/** Money put in every month, at the start of the month, the way the calculators of the fund houses count it. Between two months it goes in a straight line, so that a curve has no steps. */
const monthly = (years, of) => { const n = years * 12, a = Math.floor(n + 1e-9), k = n - a; return k < 1e-9 ? of(a) : of(a) + (of(a + 1) - of(a)) * k; };
export const USES = {
  sip: { needs: ['monthly', 'rate', 'years'], unit: '₹', of: (a) => monthly(a.years, (n) => { const i = a.rate / 1200; return i ? a.monthly * (((1 + i) ** n - 1) / i) * (1 + i) : a.monthly * n; }) },
  lump: { needs: ['amount', 'rate', 'years'], unit: '₹', of: (a) => a.amount * (1 + a.rate / 100) ** a.years },
  fd: { needs: ['amount', 'rate', 'years'], unit: '₹', of: (a) => a.amount * (1 + a.rate / 400) ** (4 * a.years) },
  rd: { needs: ['monthly', 'rate', 'years'], unit: '₹', of: (a) => monthly(a.years, (n) => { const k = (1 + a.rate / 400) ** (1 / 3); return k === 1 ? a.monthly * n : (a.monthly * k * (k ** n - 1)) / (k - 1); }) },
  paid: { needs: ['monthly', 'years'], unit: '₹', of: (a) => a.monthly * 12 * a.years },
  emi: { needs: ['amount', 'rate', 'years'], unit: '₹', of: (a) => { const i = a.rate / 1200, n = a.years * 12; return i ? (a.amount * i * (1 + i) ** n) / ((1 + i) ** n - 1) : a.amount / n; } },
  inflate: { needs: ['amount', 'rate', 'years'], unit: '₹', of: (a) => a.amount * (1 + a.rate / 100) ** a.years },
  pace: { needs: ['km', 'minutes'], unit: 'min/km', of: (a) => a.minutes / a.km },
  finish: { needs: ['km', 'pace'], unit: 'time', of: (a) => a.km * a.pace },
  one_rm: { needs: ['kg', 'reps'], unit: 'kg', of: (a) => (a.reps >= 1 && a.reps <= 20 ? a.kg / SHARE[Math.round(a.reps) - 1] : NaN) },
  bmi: { needs: ['kg', 'cm'], unit: '', of: (a) => a.kg / (a.cm / 100) ** 2 },
  kcal: { needs: ['protein', 'carbs', 'fat'], unit: 'kcal', of: (a) => 4 * a.protein + 4 * a.carbs + 9 * a.fat },
  percent: { needs: ['part', 'whole'], unit: '%', of: (a) => (a.part / a.whole) * 100 },
};
/** One formula with its numbers, or null. */
export function use(name, a) { const f = has(USES, name) && USES[name]; if (!f || f.needs.some((k) => !Number.isFinite(a[k]))) return null; const v = f.of(a); return Number.isFinite(v) ? v : null; }

/* A formula in text: + - * / ^ ( ), numbers, names and a few functions */
const FN = { min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log }, ONE = ['round', 'floor', 'sqrt', 'exp', 'ln'];
export class Wrong extends Error {}
/** The words of a formula. A name may have a hyphen in it, so the longest name that exists wins: in "worth-paid" that is two names and a minus. */
function words(text, names) {
  const out = []; let i = 0;
  while (i < text.length) {
    const rest = text.slice(i), n = rest.match(/^(?:\d+\.?\d*|\.\d+)/), w = !n && rest.match(/^[a-z][a-z0-9-]*/i);
    if (/^\s/.test(rest)) i += 1;
    else if (n) { out.push({ n: Number(n[0]) }); i += n[0].length; }
    else if (w) {
      const low = w[0].toLowerCase(), cuts = [low.length, ...[...low].flatMap((c, k) => (c === '-' ? [k] : [])).reverse()], end = cuts.find((k) => names.has(low.slice(0, k)) || (has(FN, low.slice(0, k)) && /^\s*\(/.test(rest.slice(k))));
      if (!end) throw new Wrong(`no "${w[0]}"`); const id = low.slice(0, end); out.push(!names.has(id) || (has(FN, id) && /^\s*\(/.test(rest.slice(end))) ? { fn: id } : { id }); i += end;
    } else if ('+-*/^(),'.includes(rest[0])) { out.push({ s: rest[0] }); i += 1; } else throw new Wrong(`what is "${rest[0]}"?`);
  }
  return out;
}
/** The formula as a tree. Throws Wrong when it isn't one. */
export function parse(text, names) {
  if (typeof text !== 'string' || !text.trim() || text.length > 120) throw new Wrong('no formula'); const t = words(text, names instanceof Set ? names : new Set(names)); let i = 0, deep = 0;
  const at = (s) => t[i]?.s === s, eat = (s) => { if (!at(s)) throw new Wrong(`"${s}" is missing`); i += 1; };
  const sum = () => { let a = term(); while (at('+') || at('-')) { const op = t[i++].s; a = { op, a, b: term() }; } return a; };
  const term = () => { let a = sign(); while (at('*') || at('/')) { const op = t[i++].s; a = { op, a, b: sign() }; } return a; };
  const sign = () => { if (++deep > 40) throw new Wrong('too deep'); try { if (at('-')) { i += 1; return { op: 'neg', a: sign() }; } if (at('+')) { i += 1; return sign(); } const a = atom(); if (at('^')) { i += 1; return { op: '^', a, b: sign() }; } return a; } finally { deep -= 1; } };
  const atom = () => {
    const x = t[i]; if (!x) throw new Wrong('it stops too early');
    if (x.n !== undefined || x.id) { i += 1; return x; }
    if (x.fn) { i += 1; eat('('); const of = [sum()]; while (at(',')) { i += 1; of.push(sum()); } eat(')'); if (ONE.includes(x.fn) && of.length !== 1) throw new Wrong(`${x.fn} takes one`); return { fn: x.fn, of }; }
    eat('('); const a = sum(); eat(')'); return a;
  };
  const tree = sum(); if (i < t.length) throw new Wrong('something is left over'); return tree;
}
/** Works a tree out. `get(id)` gives { v, unit }, and the answer has a unit too where it's clear: money less money is money, money by money is a plain number. */
export function work(x, get) {
  if (x.n !== undefined) return { v: x.n, unit: '' };
  if (x.id) return get(x.id);
  const same = (l) => l.map((q) => q.unit).find(Boolean) ?? '';
  if (x.fn) { const l = x.of.map((q) => work(q, get)); return { v: FN[x.fn](...l.map((q) => q.v)), unit: ['exp', 'ln', 'sqrt'].includes(x.fn) ? '' : same(l) }; }
  const a = work(x.a, get); if (x.op === 'neg') return { v: -a.v, unit: a.unit }; const b = work(x.b, get);
  switch (x.op) {
    case '+': return { v: a.v + b.v, unit: same([a, b]) }; case '-': return { v: a.v - b.v, unit: same([a, b]) };
    case '*': return { v: a.v * b.v, unit: a.unit && b.unit ? (a.unit === '₹' || b.unit === '₹' ? '₹' : '') : a.unit || b.unit };
    case '/': return { v: a.v / b.v, unit: a.unit && b.unit ? (a.unit === '₹' && b.unit !== '₹' ? '₹' : '') : b.unit ? '' : a.unit };
    default: return { v: a.v ** b.v, unit: b.v === 1 ? a.unit : '' };
  }
}

/* How a number is written, and how it's said */
const formats = [0, 1, 2].map((n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: n })), plain = (n, digits) => formats[digits].format(Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n);
const digitsOf = (n) => (Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2);
const two = (n) => String(n).padStart(2, '0'), MONEY = { '₹': 'rupee', $: 'dollar', '€': 'euro', '£': 'pound' };
const SAID = { kg: 'kilo', g: 'gram', mg: 'milligram', km: 'kilometre', m: 'metre', cm: 'centimetre', mm: 'millimetre', h: 'hour', min: 'minute', sec: 'second', s: 'second', l: 'litre', ml: 'millilitre', kcal: 'calorie', '%': 'percent', 'km/h': 'kilometres an hour', '°': 'degree', '°c': 'degree', w: 'watt', gb: 'gigabyte', mb: 'megabyte', hz: 'hertz', mp: 'megapixel', bpm: 'beats a minute', mah: 'milliamp hours' }, STAY = ['percent', 'hertz', 'kilometres an hour', 'beats a minute', 'milliamp hours'];
const more = (word, n) => (Math.abs(n) === 1 || STAY.includes(word) ? word : `${word}s`);
/** The one way a unit is written here. */
export const unitOf = (u) => { const t = typeof u === 'string' ? u.trim().slice(0, 12) : '', low = t.toLowerCase(); return ['rs', 'rs.', 'inr', 'rupee', 'rupees'].includes(low) ? '₹' : ['percent', 'per cent', 'pct'].includes(low) ? '%' : ['yr', 'yrs', 'year', 'y'].includes(low) ? 'years' : ['kgs', 'kilos'].includes(low) ? 'kg' : ['kms', 'kilometres', 'kilometers'].includes(low) ? 'km' : ['minutes', 'mins'].includes(low) ? 'min' : ['hours', 'hrs', 'hr'].includes(low) ? 'h' : t; };
/** 124500 rupees is "₹1.2 lakh" on the screen and "1.2 lakh rupees" when it's said. */
export function written(n, unit = '', how = 'screen') {
  if (!Number.isFinite(n)) return how === 'speech' ? '' : '–';
  const u = unitOf(unit), talk = how === 'speech';
  if (has(MONEY, u)) {
    const a = Math.abs(n), sign = n < 0 && a >= 0.005 ? '−' : ''; let t;
    if (u === '₹' && Math.round(a) >= 1e5) { const crore = Math.round(a / 1e4) / 10 >= 100, k = crore ? a / 1e7 : a / 1e5; t = `${plain(k, k >= 100 ? 0 : 1)} ${crore ? 'crore' : 'lakh'}`; } else t = plain(a, a < 100 && Math.abs(a - Math.round(a)) > 0.004 ? 2 : 0);
    return talk ? `${sign && 'minus '}${t} ${more(MONEY[u], t === '1' ? 1 : 2)}` : `${sign}${u}${t}`;
  }
  if (u === 'min/km') { const s = Math.round(n * 60), m = Math.floor(s / 60); return talk ? `${m} ${more('minute', m)}${s % 60 ? ` ${s % 60}` : ''} a kilometre` : `${m}:${two(s % 60)} min/km`; }
  if (u === 'time') { const s = Math.round(n * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return talk ? [h && `${h} ${more('hour', h)}`, m && `${m} ${more('minute', m)}`, !h && s % 60 && `${s % 60} ${more('second', s % 60)}`].filter(Boolean).join(' ') || '0 minutes' : h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`; }
  const t = plain(n, digitsOf(n)); if (!u) return t;
  if (talk) { const w = has(SAID, u.toLowerCase()) ? more(SAID[u.toLowerCase()], t === '1' ? 1 : 2) : t === '1' ? u.replace(/s$/, '') : u; return `${t} ${w}`; }
  return u === '%' || u.startsWith('°') ? `${t}${u}` : `${t} ${t === '1' && /[a-z]{4,}s$/.test(u) ? u.slice(0, -1) : u}`;
}
