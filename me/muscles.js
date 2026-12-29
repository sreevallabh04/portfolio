import data from './muscles.json' with { type: 'json' };

/** The muscles that can be seen from each side. Each has a mask in public/me/body. */
export const SIDES = {
  front: ['traps', 'front-delts', 'side-delts', 'chest', 'biceps', 'triceps', 'forearms', 'core', 'obliques', 'lats', 'hip-flexors', 'abductors', 'adductors', 'quads', 'tibialis', 'calves'],
  back: ['traps', 'rear-delts', 'side-delts', 'upper-back', 'lats', 'lower-back', 'obliques', 'triceps', 'forearms', 'abductors', 'glutes', 'adductors', 'hamstrings', 'quads', 'calves'],
};

const words = (s) => [...new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)))];
const known = Object.entries(data.names).map(([name, parts]) => [words(name), parts]);
/** The exact name, or else the closest one where every word of the shorter name is in the longer. */
const find = (name) => {
  if (Object.hasOwn(data.names, name)) return data.names[name];
  const a = words(name); let best, least = Infinity;
  if (a.length) for (const [b, parts] of known) { const far = Math.abs(a.length - b.length); if (far < least && (a.length < b.length ? a.every((w) => b.includes(w)) : b.every((w) => a.includes(w)))) { least = far; best = parts; } }
  return best;
};
/** Working sets, from what was logged or from a plan such as "1 x 5-7 at 70 kg, 2 x 8-10 at 70 kg". */
const count = (sets) => (typeof sets === 'string' ? [...sets.matchAll(/(\d+) ?[x×] /g)].reduce((n, m) => n + Number(m[1]), 0) : (sets ?? []).filter((s) => s.type !== 'warmup').length);

/** Sets per muscle. A muscle that only helps gets part of a set. */
export function worked(exercises) {
  const out = {};
  for (const e of exercises ?? []) { const n = count(e.sets); if (n) for (const [m, share] of Object.entries(find(e.name ?? '') ?? {})) out[m] = Math.round(((out[m] ?? 0) + n * share) * 100) / 100; }
  return out;
}
/** "Chest 3 sets, triceps 2", most first. Empty when nothing reaches one set. */
export const spoken = (sets) => {
  const s = Object.entries(sets).map(([m, n]) => [m.replace('-', ' '), Math.round(n)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([m, n], i) => `${m} ${n}${i ? '' : n === 1 ? ' set' : ' sets'}`).join(', ');
  return s && s[0].toUpperCase() + s.slice(1);
};
