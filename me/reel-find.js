// Finding a saved reel from plain words. The website has the same file (me/reel-find.js), so a search there and a question to Jarvis give the same reels.
import { daysOf } from "./view.js";

export const CATEGORIES = ["AI", "Prompting", "Fitness", "Running", "Food", "Room decor", "Style", "Money", "Career"];

/** What people also call these. Each line is one meaning. */
const SAME = [
  ["fitness", "gym", "workout", "exercise", "training", "lifting", "muscle"], ["running", "run", "runner", "marathon", "5k", "10k", "jog", "cardio"], ["food", "recipe", "cook", "cooking", "meal", "diet", "eat", "dish"],
  ["room", "bedroom", "decor", "decoration", "interior", "desk", "setup", "home"], ["style", "fashion", "clothes", "outfit", "wear", "grooming", "dress"], ["money", "finance", "invest", "investing", "investment", "saving", "budget", "stock", "sip"],
  ["career", "job", "work", "interview", "resume", "office"], ["prompting", "prompt", "chatgpt", "claude", "gemini"], ["ai", "artificial", "llm", "agent", "ml", "gpt"], ["rag", "retrieval"], ["legs", "leg", "squat", "quads", "quad", "lunge"], ["abs", "core", "ab"], ["chest", "bench", "push"], ["back", "pull", "row"],
  ["lamp", "light", "lighting", "lights", "led", "bulb"], ["cheap", "budget", "affordable"], ["protein", "paneer", "egg", "whey"], ["sleep", "bedtime"], ["skin", "skincare", "face", "acne"], ["hair", "haircut"],
];
const MEANS = new Map(); SAME.forEach((line, i) => line.forEach((w) => MEANS.set(w, [...(MEANS.get(w) ?? []), i])));
const SMALL = new Set(("a an the my me i you your it its is are was were be been do did does have has had of for to in on at with from about by and or not no that this these those there any some all what which who when where how why can could would show tell give find get list open see search look want need again please jarvis hey ok "
  + "reel reels video videos clip clips insta instagram saved save saves post posts idea ideas thing things one ones something stuff tip tips library ever last week month year day days today yesterday recent recently lately new newest latest under below less than within upto up more over rs rupees inr k just also guy girl man woman person somebody someone creator explain explains explained talk talks talking said says show showed shows made makes called about regarding").split(" "));

const plain = (t) => String(t ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['\u2019]s\b/g, "");
/** A word without its ending, so that "lamps", "lamp" and "squats", "squatting" meet. */
const stem = (w) => (w.length > 5 && /(?:tting|nning|pping)$/.test(w) ? w.slice(0, -4) : w.length > 5 && w.endsWith("ing") ? w.slice(0, -3) : w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 4 && /(?:ches|shes|xes|sses)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !/(?:ss|us|is)$/.test(w) ? w.slice(0, -1) : w);
export const wordsOf = (t) => (plain(t).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map(stem);
const meaning = (w) => MEANS.get(w) ?? [];
/** One letter wrong, missing, too many or swapped. Only for longer words, where that isn't another word. */
export function close(a, b) {
  if (a === b) return true; if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

const PRICE = /\b(?:under|below|less than|within|up ?to|max(?:imum)?|cheaper than|not more than)\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakh|l)?\b/i;
const price = (m) => Math.round(Number(m[1].replace(/,/g, "")) * ({ k: 1e3, thousand: 1e3, lakh: 1e5, l: 1e5 }[m[2]?.toLowerCase()] ?? 1));
/** What someone asks for: { find, words, category, under, from, to, many }; words are those of find as they were written. `known` are the categories there are, and today is the day it is. */
export function wanted(said, { known = CATEGORIES, today }) {
  let t = String(said ?? "").slice(0, 300); const out = { find: [], words: [], category: null, under: null, from: null, to: null, many: false }, m = t.replace(/₹\s*/g, "₹").match(PRICE); if (m) { out.under = price(m); t = t.replace(/₹\s*/g, "₹").replace(m[0], " "); }
  const when = /\b(?:today|yesterday|this (?:week|month|year)|(?:last|past|previous) (?:\d+ )?(?:week|month|year|day)s?|(?:since|in|on) (?:\d{1,2} )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)\w*(?: \d{4})?)\b/i.exec(t);
  if (when) { const d = daysOf(when[0], today); if (d) { out.from = d.from; out.to = d.to < today ? d.to : today; t = t.replace(when[0], " "); } }
  out.many = Boolean(m || out.from) || /\b(?:reels|ideas|videos|tips|posts|all|list|everything|what (?:did|have) i|which ones?|any)\b/i.test(t);
  const low = ` ${wordsOf(t).join(" ")} `; for (const c of [...known].sort((a, b) => b.length - a.length)) { const w = wordsOf(c).join(" "); if (w && low.includes(` ${w} `)) { out.category = c; break; } }
  const own = new Set(out.category ? wordsOf(out.category) : []); for (const x of plain(t).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []) { const w = stem(x); if (!SMALL.has(x) && !SMALL.has(w) && !own.has(w) && (w.length > 1 || /\d/.test(w)) && !out.find.includes(w)) { out.find.push(w); out.words.push(x); } }
  return out;
}

const list = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined) : []);
const parts = (r) => [[6, r.title], [5, list(r.tags).join(" ")], [4, r.category], [4, list(r.things).map((x) => x.name).join(" ")], [5, r.creator], [4, r.note], [3, r.summary], [2, [...list(r.points), ...list(r.steps)].join(" ")], [1, [r.caption, r.seen, r.heard].join(" ").slice(0, 6000)]];
/** The prices a reel names, in rupees. */
export const pricesOf = (r) => list(r.things).map((x) => Number(x.price)).filter((n) => n > 0);

/**
 * The reels that fit, the best first: [{ reel, score, cheap }]. A reel has to have more than half of the words asked for, one of them in what it is about and not only somewhere in what was
 * said. A word that no reel has counts half. Otherwise it's no answer, and saying that there is none is better than a wrong one.
 */
export function search(reels, w) {
  const day = (r) => new Date(Date.parse(r.at) + 330 * 60000).toISOString().slice(0, 10), pool = reels.filter((r) => (!w.from || (day(r) >= w.from && day(r) <= (w.to ?? "9999"))) && (!w.category || r.category.toLowerCase() === w.category.toLowerCase()));
  const index = pool.map((r) => parts(r).map(([n, t]) => [n, new Set(wordsOf(t))])), rare = new Map(w.find.map((q) => [q, 1 + Math.log((pool.length + 1) / (1 + index.filter((p) => p.some(([, s]) => s.has(q))).length))]));
  const worth = (i, q) => {
      let best = 0; for (const [n, s] of index[i]) { if (s.has(q)) best = Math.max(best, n); else if (best < n) { const near = meaning(q); if ([...s].some((x) => close(x, q))) best = Math.max(best, n * 0.8); else if (n > 1 && near.length && [...s].some((x) => meaning(x).some((g) => near.includes(g)))) best = Math.max(best, n * 0.5); } }
      return best;
  }, got = pool.map((_, i) => w.find.map((q) => worth(i, q))), need = 0.6 * w.find.reduce((n, _, k) => n + (got.some((g) => g[k]) ? 1 : 0.5), 0);
  const hits = pool.map((reel, i) => {
    const met = got[i].filter(Boolean).length, strong = got[i].some((b) => b >= 1.5), score = got[i].reduce((n, b, k) => n + b * rare.get(w.find[k]), 0);
    const ps = pricesOf(reel), cheap = w.under === null ? null : ps.length ? ps.some((p) => p <= w.under) : null;
    return { reel, score: w.find.length ? score : 1, cheap, fits: !w.find.length || (strong && met >= need), dear: w.under !== null && ps.length > 0 && !cheap };
  }).filter((h) => h.fits && !h.dear);
  return hits.sort((a, b) => (b.cheap ? 1 : 0) - (a.cheap ? 1 : 0) || b.score - a.score || Date.parse(b.reel.at) - Date.parse(a.reel.at)).map(({ reel, score, cheap }) => ({ reel, score, cheap }));
}

/** How alike two reels are in what they're about, 0 to 1: for finding the one that says the same again. */
export function alike(a, b) {
  const of = (r) => new Set([...wordsOf(r.title), ...wordsOf(list(r.tags).join(" ")), ...wordsOf(list(r.things).map((x) => x.name).join(" "))].filter((w) => !SMALL.has(w))), x = of(a), y = of(b); if (!x.size || !y.size) return 0;
  const both = [...x].filter((w) => y.has(w)).length; return both / Math.min(x.size, y.size) * (a.category && b.category && a.category !== b.category ? 0.6 : 1);
}
