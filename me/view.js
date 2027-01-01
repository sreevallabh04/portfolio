// What a page of charts shows. Jarvis only picks the pieces: every number and every sentence is worked out here, from the owner's own data.
// The same file is on the server (supabase/functions/hub/view.js) and in the website (me/view.js), so the answer on WhatsApp and the charts agree.

export class Unclear extends Error {}

/* Days, as plain text */
const DAY = 86400000, shift = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10), between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const START = { day: (d) => d, week: (d) => shift(d, -((new Date(d).getUTCDay() + 6) % 7)), month: (d) => `${d.slice(0, 7)}-01` };
const NEXT = { day: (d) => shift(d, 1), week: (d) => shift(d, 7), month: (d) => START.month(shift(d, 31)) };
const pretty = (d) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d));
/** A number the way it's read here: 1,24,500. */
export const say = (n, digits = 1) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: digits });
const clock = (min) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const many = (n, one, more = `${one}s`) => `${say(n, 0)} ${n === 1 ? one : more}`;
const sum = (list) => list.reduce((a, b) => a + b, 0), mean = (list) => sum(list) / list.length;

/* Training, by Ballast's rules */
const SHARE = [1, 0.97, 0.94, 0.92, 0.89, 0.86, 0.83, 0.81, 0.78, 0.75, 0.73, 0.71, 0.7, 0.68, 0.67, 0.65, 0.64, 0.63, 0.61, 0.6];
/** The most they really had on the bar: 100 kg for 3. An estimate is never told in its place. */
const heaviest = (h, name, within) => { let top = null; for (const w of h.workouts) if (within(on(w))) for (const e of w.exercises) if (e.name === name) for (const s of e.sets ?? []) if (s.type !== "warmup" && s.kg > 0 && s.reps >= 1 && (!top || s.kg > top.kg || (s.kg === top.kg && s.reps > top.reps))) top = { kg: s.kg, reps: s.reps, day: on(w) }; return top && { ...top, say: `${say(top.kg, 1)} kg for ${top.reps}` }; };
const oneRm = (s) => (s.type !== "warmup" && s.kg > 0 && s.reps >= 1 && s.reps <= 20 ? s.kg / SHARE[s.reps - 1] : 0);
const on = (w) => w.started.slice(0, 10), sets = (w) => w.exercises.flatMap((e) => e.sets ?? []);
const moved = (w) => sum(sets(w).map((s) => (s.type === "warmup" ? 0 : (s.kg ?? 0) * (s.reps ?? 0))));
const runs = (h) => h.workouts.map((w) => { const s = sets(w).filter((x) => x.km > 0); return { day: on(w), km: sum(s.map((x) => Number(x.km))), min: sum(s.map((x) => Number(x.sec ?? 0))) / 60 }; }).filter((r) => r.km > 0);
const measured = (kind, by = 1) => (h) => h.measures.filter((m) => m.kind === kind).map((m) => [m.day, Number(m.value) * by]), eaten = (k) => (h) => h.foods.map((f) => [f.day, Number(f[k] ?? 0)]);
/** Every lift with a weight, and how often it was done. */
const lifts = (h) => { const n = new Map(); for (const w of h.workouts) for (const e of w.exercises) { const k = (e.sets ?? []).filter((s) => oneRm(s)).length; if (k) n.set(e.name, (n.get(e.name) ?? 0) + k); } return n; };
/** Cash taken out isn't spent yet: it only moved into a pocket. The Money page and the spending tool say the same. */
const under = (m) => (m.category || "").trim().toLowerCase() || "other", paid = (m) => m.kind === "spend" && under(m) !== "cash";

/**
 * What can be drawn over time. one: how several entries of one day come together. all: how the days of a week or a month do.
 * zero: a day without an entry is a day with none, not one that wasn't logged. kind: how it's told (peak, goal, trend or total).
 */
export const METRICS = {
  load: { name: "Kilos lifted", unit: "kg", digits: 0, of: (h) => h.workouts.map((w) => [on(w), moved(w)]).filter((x) => x[1] > 0), one: "sum", all: "sum", zero: true, bars: true, kind: "total", told: (n) => `You lifted ${say(n, 0)} kg`, re: /\b(?:training load|load|volume|tonnage|kilos lifted|kg lifted)\b/, how: "log a workout in Ballast" },
  workouts: { name: "Workouts", unit: "", digits: 0, of: (h) => h.workouts.map((w) => [on(w), 1]), one: "sum", all: "sum", zero: true, bars: true, kind: "total", told: (n) => `You trained ${n === 1 ? "once" : n === 2 ? "twice" : `${say(n, 0)} times`}`, re: /\b(?:workouts?|gym (?:days|visits|sessions)|sessions|how often .*train\w*|training days|consistency)\b/, how: "log a workout in Ballast" },
  running: { name: "Kilometres run", unit: "km", digits: 1, of: (h) => runs(h).map((r) => [r.day, r.km]), one: "sum", all: "sum", zero: true, bars: true, kind: "total", told: (n) => `You ran ${say(n)} km`, re: /\b(?:runs?|running|ran|kilomet(?:er|re)s?|km|mileage|distance)\b/, how: "log a run in Ballast" },
  pace: { name: "Running pace", unit: "min/km", digits: 2, less: true, of: (h) => runs(h).filter((r) => r.min > 0 && r.km >= 1).map((r) => [r.day, r.min / r.km]), one: "min", all: "min", kind: "peak", best: "fastest", write: clock, re: /\b(?:pace|speed|how fast)\b/, how: "log a run in Ballast" },
  weight: { name: "Body weight", unit: "kg", digits: 1, of: measured("weight_kg"), one: "last", all: "avg", kind: "trend", smooth: true, re: /\b(?:(?:body ?)?weight|weigh(?:ed|t|-?ins?)?|scale)\b/, how: "text Jarvis “weight 79.4”" },
  waist: { name: "Waist", unit: "cm", digits: 1, of: measured("waist_cm"), one: "last", all: "avg", kind: "trend", re: /\bwaist\b/, how: "text Jarvis “waist 84”" },
  sleep: { name: "Sleep", unit: "h", digits: 1, of: measured("sleep_h"), one: "last", all: "avg", kind: "goal", goal: "sleep_h", each: "night", told: (n) => `You slept ${say(n)} h a night`, re: /\b(?:sleep|slept|sleeping)\b/, how: "text Jarvis “slept 7 hours”" },
  steps: { name: "Steps", unit: "", digits: 0, of: measured("steps"), one: "last", all: "avg", bars: true, kind: "goal", told: (n) => `You walked ${say(n, 0)} steps a day`, re: /\b(?:steps|walk(?:ed|ing)?)\b/, how: "text Jarvis “8,000 steps”" },
  water: { name: "Water", unit: "l", digits: 1, of: measured("water_ml", 0.001), one: "last", all: "avg", bars: true, kind: "goal", goal: "water_ml", by: 0.001, told: (n) => `You drank ${say(n)} l a day`, re: /\b(?:water|hydration)\b/, how: "text Jarvis “2 glasses of water”" },
  calories: { name: "Calories", unit: "kcal", digits: 0, of: eaten("kcal"), one: "sum", all: "avg", bars: true, kind: "goal", goal: "kcal", less: true, food: true, told: (n) => `You ate ${say(n, 0)} kcal a day`, re: /\b(?:calories|calorie|kcal|cals)\b/, how: "text Jarvis what you eat" },
  protein: { name: "Protein", unit: "g", digits: 0, of: eaten("protein"), one: "sum", all: "avg", bars: true, kind: "goal", goal: "protein", food: true, told: (n) => `You ate ${say(n, 0)} g of protein a day`, re: /\bprotein\b/, how: "text Jarvis what you eat" },
  carbs: { name: "Carbs", unit: "g", digits: 0, of: eaten("carbs"), one: "sum", all: "avg", bars: true, kind: "goal", food: true, told: (n) => `You ate ${say(n, 0)} g of carbs a day`, re: /\bcarb(?:s|ohydrates?)?\b/, how: "text Jarvis what you eat" },
  fat: { name: "Fat eaten", unit: "g", digits: 0, of: eaten("fat"), one: "sum", all: "avg", bars: true, kind: "goal", food: true, told: (n) => `You ate ${say(n, 0)} g of fat a day`, re: /\bfats?\b(?! loss)/, how: "text Jarvis what you eat" },
  spending: { name: "Money spent", unit: "₹", digits: 0, private: "money", of: (h) => h.money.filter(paid).map((m) => [m.day, Number(m.amount)]), one: "sum", all: "sum", zero: true, bars: true, kind: "total", told: (n) => `You spent ₹${say(n, 0)}`, re: /\b(?:spending|spent|spend|expenses?|money|cost)\b/, how: "text Jarvis “spent 250 on lunch”" },
  study: { name: "Time studied", unit: "min", digits: 0, of: (h) => h.studies.map((s) => [s.day, Number(s.minutes)]), one: "sum", all: "sum", zero: true, bars: true, kind: "total", told: (n) => `You studied ${n >= 120 ? `${say(n / 60)} hours` : many(n, "minute")}`, re: /\b(?:stud(?:y|ied|ying|ies)|learn(?:ing|ed|t)?)\b/, how: "text Jarvis “studied 30 minutes of agents”" },
  habits: { name: "Habits done", unit: "", digits: 1, of: (h) => h.habits.map((x) => [x.day, 1]), one: "sum", all: "avg", zero: true, bars: true, kind: "goal", top: 5, told: (n) => `You did ${say(n)} of your 5 habits a day`, re: /\b(?:habits?|streaks?|discipline|routine)\b/, how: "text Jarvis “skin done”" },
  tasks: { name: "Tasks finished", unit: "", digits: 0, of: (h) => h.items.filter((i) => i.area === "task" && i.status === "done" && i.done_at).map((i) => [new Date(Date.parse(i.done_at) + 5.5 * 3600000).toISOString().slice(0, 10), 1]), one: "sum", all: "sum", zero: true, bars: true, kind: "total", told: (n) => `You finished ${many(n, "task")}`, re: /\b(?:tasks?|to-?dos?)\b/, how: "text Jarvis “done with …”" },
};

const title = (t) => t[0].toUpperCase() + t.slice(1), top = (rows, n = 8) => rows.filter((x) => x.y > 0).sort((a, b) => b.y - a.y).slice(0, n);
const adds = (pairs) => { const m = new Map(); for (const [k, v] of pairs) m.set(k, (m.get(k) ?? 0) + v); return [...m].map(([name, y]) => ({ name, y })); };
/** Things that come from the same entries. That they go together is no news, so they aren't compared. */
const SAME = { load: "gym", workouts: "gym", running: "run", pace: "run", calories: "food", protein: "food", carbs: "food", fat: "food" }, kin = (k) => (k.startsWith(LIFT) ? "gym" : SAME[k] ?? k);
/** What is a list and not a line over time. */
export const LISTS = {
  muscles: { name: "Sets per muscle", unit: "sets", digits: 0, re: /\bmuscles?(?: groups?)?\b/, told: (r) => `${title(r[0].name)} got the most work: ${many(Math.round(r[0].y), "set")}.`, how: "log a workout in Ballast",
    of: (h, within, { worked }) => (worked ? top(Object.entries(worked(h.workouts.filter((w) => within(on(w))).flatMap((w) => w.exercises))).map(([name, y]) => ({ name: name.replace("-", " "), y })), 10) : []) },
  categories: { name: "Spent, by category", unit: "₹", digits: 0, private: "money", re: /\b(?:categor(?:y|ies)|where .*money)\b/, told: (r) => (r[0].name === "other" ? `Most of your money isn’t sorted yet: ₹${say(r[0].y, 0)}.` : `Most of your money went to ${r[0].name}: ₹${say(r[0].y, 0)}.`), how: "text Jarvis “spent 250 on lunch”",
    of: (h, within) => top(adds(h.money.filter((m) => paid(m) && within(m.day)).map((m) => [under(m), Number(m.amount)]))) },
  foods: { name: "Where your protein comes from", unit: "g", digits: 0, food: true, re: /\b(?:protein sources?|which foods?|foods|best foods?)\b/, told: (r) => `Most of your protein comes from ${r[0].name}: ${say(r[0].y, 0)} g.`, how: "text Jarvis what you eat",
    of: (h, within) => top(adds(h.foods.filter((f) => within(f.day)).map((f) => [f.name, Number(f.protein ?? 0)]))) },
  records: { name: "Best estimated one-rep max", unit: "kg", digits: 0, re: /\b(?:records?|prs?|pbs?|personal bests?|strongest)\b/, told: (r) => `Your highest estimated one-rep max is ${say(r[0].y, 0)} kg, on ${r[0].name}.${r[0].set ? ` The heaviest set was ${r[0].set}.` : ""}`, how: "log a workout in Ballast",
    of: (h, within) => { const m = new Map(); for (const w of h.workouts) if (within(on(w))) for (const e of w.exercises) for (const s of e.sets ?? []) m.set(e.name, Math.max(m.get(e.name) ?? 0, oneRm(s))); return top([...m].map(([name, y]) => ({ name, y }))).map((r) => { const s = heaviest(h, r.name, within); return s ? { ...r, set: s.say } : r; }); } },
};

/* Finding what is meant */
const LIFT = "lift:", PLAIN = new Set("press machine cable barbell dumbbell weighted weight arm single seated close grip plates smith lying standing iso the and with for per this last from show compare chart graph page make what how did".split(" "));
const tokens = (s) => s.toLowerCase().replace(/\b(?:ohp|military press)\b/g, "overhead press").replace(/\brdls?\b/g, "romanian deadlift").replace(/pull-?ups?\b/g, "pull up").replace(/push-?downs?\b/g, "pushdown").split(/[^a-z0-9]+/).filter((w) => w.length > 1).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
/** The lift someone names: that very one, or the one that shares the most words with what they said, has the fewest others, and is done the most. */
function lift(typed, h) {
  const all = lifts(h), t = new Set(tokens(typed)), low = typed.trim().toLowerCase(); if (!all.size || !t.size) return null; const same = [...all.keys()].find((n) => n.toLowerCase() === low); if (same) return LIFT + same; let best = null;
  for (const [name, n] of all) { const own = tokens(name), hit = own.filter((w) => t.has(w)); if (!hit.some((w) => !PLAIN.has(w))) continue; const x = { name, hit: hit.length, more: own.filter((w) => !t.has(w) && !PLAIN.has(w)).length, n }; if (!best || (x.hit - best.hit || best.more - x.more || x.n - best.n) > 0) best = x; }
  return best && LIFT + best.name;
}
/** One piece by the name Jarvis or the owner gives it. */
export function find(typed, h) {
  const t = String(typed ?? "").trim(), low = t.toLowerCase(); if (!t) return null;
  if (METRICS[low] || LISTS[low]) return low;
  if (low.startsWith(LIFT)) return lift(t.slice(LIFT.length), h);
  const by = (of) => Object.keys(of).find((k) => of[k].re.test(low)); const l = lift(t, h);
  // "bench press volume" is about the bench, "weight" alone about the scale
  return by(LISTS) ?? (l && tokens(low).some((w) => !PLAIN.has(w) && tokens(l).includes(w)) ? l : null) ?? by(METRICS) ?? null;
}
const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12 }, UNIT = { day: 1, week: 7, month: 30, year: 365 };
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const NAMED = /(?:\b(\d{1,2})(?:st|nd|rd|th)? +(?:of +)?)?\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b(?: +(\d{1,2})(?:st|nd|rd|th)?\b)?(?:,? +(20\d\d)\b)?/g;
const real = (x) => /^\d{4}-\d\d-\d\d$/.test(x ?? "") && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x, ends = (x) => shift(NEXT.month(START.month(x)), -1);
/** The days someone names on the calendar: "since April", "in November", "from July to September", "last week". d is today. */
function dates(t, d) {
  const m = t.match(/(?<!\b(?:the|past|this|over) )\blast (week|month)\b/); if (m) { const to = shift(START[m[1]](d), -1); return { from: START[m[1]](to), to }; }
  const w = t.match(/\bsince (?:last )?(\w+day)\b/), n = w ? WEEKDAYS.indexOf(w[1]) : -1; if (n >= 0) return { from: shift(d, -(((new Date(d).getUTCDay() - n + 6) % 7) + 1)) };
  // "may" and "march" are also words of their own: they're months only after one of these
  const found = [...t.matchAll(NAMED)].filter((x) => !/^(?:may|march|mar)$/.test(x[2]) || x[1] || x[4] || /\b(?:in|for|of|since|from|during|until|till|to|and|between|with|vs|against|than|last|about|only|just|me) +$/.test(t.slice(0, x.index))).map((x) => {
    const month = MONTHS.findIndex((k) => k.startsWith(x[2].slice(0, 3))) + 1, no = x[1] ?? x[3], on = (y) => `${y}-${String(month).padStart(2, "0")}-${String(no ?? 1).padStart(2, "0")}`, y = x[4] ?? (on(d.slice(0, 4)) > d ? d.slice(0, 4) - 1 : d.slice(0, 4));
    return { x: on(y), no, before: t.slice(0, x.index) };
  }).filter((x) => real(x.x) && x.x <= d);
  if (!found.length) return null;
  const [a] = found, b = found.at(-1), open = found.length === 1 && /\b(?:since|from|starting(?: in)?) +$/.test(a.before);
  if (open) return { from: a.x }; if (found.length === 1 && a.no) return null; // one single day is no chart
  if (a.x > b.x) a.x = `${a.x.slice(0, 4) - 1}${a.x.slice(4)}`;
  const to = b.no ? b.x : ends(b.x); return { from: a.x, to, ...(found.length > 1 && !a.no && /\b(?:compare\w*|versus|vs|against|than)\b/.test(t) && { by: "month" }) };
}
/** How long and in which steps, from someone's own words. Only what they said. d is today. */
export function range(ask, d) {
  const t = ask.toLowerCase(), out = {}, named = dates(t, d); let m;
  // "the last 3 months" and "for a week" say how long; "3 times a week" and "a day" say in which steps.
  if ((m = t.match(/\b(?:(?:last|past|previous|for|over) +(?:the +)?(?:last +|past +)?an? +|(\d{1,3}|one|two|three|four|five|six|eight|ten|twelve)[\s-]+)(day|week|month|year)s?\b/))) out.days = Math.min(400, (Number(m[1]) || NUMBER[m[1]] || 1) * UNIT[m[2]]);
  else if (named) Object.assign(out, named);
  else if ((m = t.match(/\bthis (week|month|year)\b/))) out.span = m[1];
  else if ((m = t.match(/\b(?:last|past) (week|month|year)\b/))) out.days = m[1] === "year" ? 365 : UNIT[m[1]];
  else if (/\b(?:all time|ever|since (?:the )?(?:start|beginning))\b/.test(t)) out.days = 400;
  const rest = out.days && m ? t.replace(m[0], " ") : t; // so that "for a week" isn't read twice
  if ((m = rest.match(/\b(dai|week|month)ly\b|\b(?:per|a|each|every|by) (day|week|month)\b/))) out.by = m[1] ? { dai: "day", week: "week", month: "month" }[m[1]] : m[2];
  return out;
}
/** The first and the last day of what someone calls "last week", "in November", "yesterday", "on Monday" or "on 5 November". Null when it names no days. */
export function daysOf(said, d) {
  const t = said.toLowerCase(), r = range(said, d), one = (x) => ({ from: x, to: x });
  if (r.from) return { from: r.from, to: r.to < d ? r.to : d }; if (r.span) return { from: r.span === "year" ? `${d.slice(0, 4)}-01-01` : START[r.span](d), to: d }; if (r.days) return { from: shift(d, 1 - r.days), to: d };
  if (/\byesterday\b/.test(t)) return one(shift(d, -1)); if (/\btoday\b/.test(t)) return one(d);
  const n = WEEKDAYS.findIndex((x) => t.includes(x)); if (n >= 0) return one(shift(d, -((new Date(d).getUTCDay() - n + 7) % 7)));
  const x = dates(`from ${t.replace(/^.*?\bon (?:the )?/, "")}`, d); return x ? one(x.from) : null;
}
/** A page from nothing but what was asked, for when no AI is there to pick. Null when nothing in it can be drawn. */
export function guess(ask, h, d) {
  const low = ask.toLowerCase(), at = (re) => { const i = low.search(re); return i < 0 ? Infinity : i; }, seen = [];
  for (const [k, m] of [...Object.entries(LISTS), ...Object.entries(METRICS)]) { const i = at(m.re); if (i < Infinity) seen.push([i, k]); }
  let from = 0; for (const part of low.split(/(\b(?:and|against|versus|vs|with|to|or|by)\b|[,&+])/)) { const l = lift(part, h); if (l) { const w = tokens(part).find((x) => !PLAIN.has(x) && tokens(l).includes(x)); seen.push([from + Math.max(0, part.indexOf(w)), l]); } from += part.length; }
  const show = [...new Set(seen.sort((a, b) => a[0] - b[0]).map((x) => x[1]))].filter((k, _, all) => !(k === "spending" && all.includes("categories")) && !(k === "protein" && all.includes("foods")) && !(k === "running" && all.includes("pace") && !/\b(?:km|distance|far|kilomet\w+|mileage)\b/.test(low)) && !(k === "weight" && all.some((x) => x.startsWith(LIFT)) && !/body ?weight|my weight|weigh/.test(low)));
  return show.length ? { show: show.slice(0, 6), ...range(ask, d) } : null;
}

const BY = ["day", "week", "month"], SPAN = ["week", "month", "year"], DRAW = ["line", "bars"];
/** A page's pieces as they're kept: known names only, in order, each once. Says what isn't clear. */
export function clean(v, h) {
  const show = []; for (const x of [v.show ?? []].flat()) { const k = find(x, h); if (!k) throw new Unclear(`I can't draw "${x}". There is: ${[...Object.keys(METRICS), ...Object.keys(LISTS)].join(", ")}, or the name of an exercise they've done.`); if (!show.includes(k)) show.push(k); }
  if (!show.length) throw new Unclear("Say what to show."); if (show.length > 6) throw new Unclear("A page shows up to 6 things. Choose the ones that matter most.");
  const out = { show }, days = Math.round(Number(v.days)); if (real(v.from)) { out.from = v.from; if (real(v.to) && v.to >= v.from) out.to = v.to; } else if (SPAN.includes(v.span)) out.span = v.span; else if (days > 0) out.days = Math.min(400, Math.max(7, days)); if (BY.includes(v.by)) out.by = v.by;
  const draw = Object.fromEntries(Object.entries(v.draw ?? {}).map(([k, d]) => [find(k, h), d]).filter(([k, d]) => show.includes(k) && !LISTS[k] && DRAW.includes(d))); if (Object.keys(draw).length) out.draw = draw;
  return out;
}
/** The page after a change: "add protein", "make it weekly", "the last 90 days". */
export function change(v, a, h) {
  const names = (x) => [x ?? []].flat().filter((t) => String(t).trim()), gone = names(a.drop).map((x) => { const k = find(x, h); if (!k || !v.show.includes(k)) throw new Unclear(`"${x}" isn't on that page. It shows: ${v.show.map((s) => called(s)).join(", ")}.`); return k; });
  const show = names(a.show).length ? names(a.show) : v.show.filter((k) => !gone.includes(k)), next = { ...v, show: [...show, ...names(a.add)] };
  if (a.days || a.span || a.from) { for (const k of ["days", "span", "from", "to"]) delete next[k]; if (a.from) Object.assign(next, { from: a.from, to: a.to }); else if (a.span) next.span = a.span; else next.days = a.days; } if (a.by) next.by = a.by; if (a.draw) next.draw = { ...v.draw, ...a.draw };
  return clean(next, h);
}

const short = (name) => title(name.replace(/\s*\((?:barbell|weighted)\)$/i, "").toLowerCase().replace(/\bez\b/g, "EZ"));
const called = (k) => (k.startsWith(LIFT) ? short(k.slice(LIFT.length)) : (METRICS[k] ?? LISTS[k]).name);
function metric(k) {
  if (!k.startsWith(LIFT)) return METRICS[k];
  const name = k.slice(LIFT.length), word = short(name);
  return { name: `${word}, estimated one-rep max`, word, unit: "kg", digits: 0, one: "max", all: "max", kind: "peak", best: "best", how: "log a workout in Ballast", times: "days", 
    of: (h) => h.workouts.map((w) => [on(w), Math.max(0, ...w.exercises.filter((e) => e.name === name).flatMap((e) => (e.sets ?? []).map(oneRm)))]).filter((x) => x[1] > 0) };
}
/** A title for a page nobody named. */
export const entitled = (v) => { const names = v.show.map((k) => (k.startsWith(LIFT) ? metric(k).word : called(k))); return title(`${names.slice(0, 3).map((x, i) => (i ? x.toLowerCase() : x)).join(names.length > 2 ? ", " : " and ")}`).slice(0, 100); };
/** The parts of the dashboard a page needs that not every device may see. */
export const secret = (v) => [...new Set(v.show.map((k) => (METRICS[k] ?? LISTS[k])?.private).filter(Boolean))];

/* Working it out */
const TOGETHER = { sum, avg: mean, max: (l) => Math.max(...l), min: (l) => Math.min(...l), last: (l) => l.at(-1) };
const round = (n) => Math.round(n * 100) / 100;
/** The difference between two numbers as they are shown, so that a sentence never disagrees with the numbers in it. */
const apart = (m, a, b) => { const k = m.write ? 60 : 10 ** (m.digits ?? 1); return Math.abs(Math.round(a * k) - Math.round(b * k)) / k; };
/** One value for every day that has any, oldest first. */
function daily(m, h) {
  const by = new Map(); for (const [d, v] of m.of(h)) if (Number.isFinite(v)) by.set(d, [...(by.get(d) ?? []), v]);
  return [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([x, l]) => ({ x, y: TOGETHER[m.one](l) }));
}
/** The days from a to b in steps. A step without an entry is 0 when that means none, and otherwise null. Before the first entry ever it's always null. */
function steps(m, days, a, b, by) {
  const first = days[0]?.x, out = [];
  for (let s = START[by](a); s <= b; s = NEXT[by](s)) {
    const end = NEXT[by](s), l = days.filter((p) => p.x >= s && p.x < end && p.x >= a && p.x <= b);
    let y = l.length ? TOGETHER[m.all](l.map((p) => p.y)) : m.zero && first && end > first ? 0 : null;
    // an average of days that count as 0 when empty takes those days in
    if (y !== null && m.zero && m.all === "avg" && by !== "day") { const from = [s, a, first].sort().at(-1), to = [shift(end, -1), b].sort()[0]; y = sum(l.map((p) => p.y)) / (between(from, to) + 1); }
    out.push({ x: s, y: y === null ? null : round(y), ...(end > shift(b, 1) && by !== "day" && { part: true }) });
  }
  return out;
}
const LONG = { 7: "7 days", 14: "2 weeks", 30: "30 days", 60: "2 months", 90: "3 months", 180: "6 months", 365: "12 months", 400: "13 months" };
/** The time as it's said: "since April", "in November", "in the week of 21 Dec". The year only when it isn't this one. */
function spelled(a, b, d) {
  const year = (x) => (x.slice(0, 4) === d.slice(0, 4) ? "" : ` ${x.slice(0, 4)}`), month = (x) => title(MONTHS[x.slice(5, 7) - 1]), whole = a.endsWith("-01"), day = (x) => pretty(x) + year(x);
  if (!b) return `since ${whole ? month(a) + year(a) : day(a)}`;
  if (whole && b === ends(b)) return a.slice(0, 7) === b.slice(0, 7) ? `in ${month(a)}${year(a)}` : `from ${month(a)}${year(a) === year(b) ? "" : year(a)} to ${month(b)}${year(b)}`;
  return b === shift(a, 6) && a === START.week(a) ? `in the week of ${day(a)}` : `from ${day(a)} to ${day(b)}`;
}
const during = (v, days, d) => (v.from ? spelled(v.from, v.to, d) : v.span ? `this ${v.span}` : `in the last ${LONG[days] ?? (days % 30 === 0 ? `${days / 30} months` : days % 7 === 0 ? `${days / 7} weeks` : `${days} days`)}`);

const withUnit = (m, y, digits = m.digits) => (m.write ? `${m.write(y)} ${m.unit}` : m.unit === "₹" ? `₹${say(y, digits)}` : `${say(y, digits)}${m.unit ? ` ${m.unit}` : ""}`);
const per = (m) => (m.each === "night" ? "nights" : "days");

/** The sentence at the top about one thing, a second one under it, and the numbers beside its chart. */
function tell(m, { days, now, was, points, by: unit, goal, when, from, d, past }) {
  const f = (y, n) => withUnit(m, y, n), name = m.word ?? m.name;
  if (!now.length) {
    const last = days.at(-1);
    return { say: `Nothing to show for ${name.toLowerCase()} ${when}.`, sub: last ? `The last one was on ${pretty(last.x)}: ${f(last.y)}.` : `Nothing is logged yet. To start, ${m.how}.`, facts: [] };
  }
  const ys = now.map((p) => p.y), last = now.at(-1), first = now[0];
  if (m.kind === "peak") {
    // worked out from the sets, not a weight they had in their hands: 90 kg for 5 is a max of about 101
    const who = m.times ? `Your estimated ${name.toLowerCase()} max` : name;
    const top = m.less ? Math.min(...ys) : Math.max(...ys), pk = now.find((p) => p.y === top), gap = apart(m, last.y, top), seen = `${many(now.length, m.times ? "day" : "run")}${m.times ? ` with ${name.toLowerCase()}` : ""}`, same = f(last.y) === f(top), ever = days.reduce((b, p) => ((m.less ? p.y < b.y : p.y > b.y) ? p : b)), beaten = f(ever.y) !== f(top);
    const facts = [[title(m.best), f(top), pretty(pk.x)], ["Latest", f(last.y), pretty(last.x)], now.length > 1 && ["First", f(first.y), pretty(first.x)], [m.times ? "Days" : "Runs", `${now.length}`, when], beaten && ["Best ever", f(ever.y), pretty(ever.x)]].filter(Boolean).slice(0, 4);
    if (now.length === 1) return { say: m.times ? `${who} is ${f(last.y)}.` : `${name}: ${f(last.y)}.`, sub: `The only one ${when}, on ${pretty(last.x)}.${beaten ? ` Your best ever is ${f(ever.y)}, on ${pretty(ever.x)}.` : ""}`, facts };
    if (last.y === top || same) { const more = apart(m, last.y, first.y); return { say: beaten ? `${who} ${past ? "was" : "is"} at ${f(last.y)}, the ${m.best} ${when}.` : `${who} is at its ${m.best} ever: ${f(last.y)}.`, sub: beaten ? `Your ${m.best} ever is ${f(ever.y)}, on ${pretty(ever.x)}. ${title(seen)} ${when}.` : f(first.y) === f(last.y) ? `The same as on ${pretty(first.x)}. ${title(seen)} ${when}.` : `That is ${m.write ? `${m.write(more)} min/km` : f(more)} better than on ${pretty(first.x)}. ${title(seen)} ${when}.`, facts }; }
    return { say: m.write ? `${who} was fastest at ${f(top)}, and ${past ? `ended at ${m.write(last.y)}.` : `is ${m.write(last.y)} now.`}` : `${who} peaked at ${f(top)} and ${past ? `ended at ${say(last.y, m.digits)}.` : `is at ${say(last.y, m.digits)} now.`}`, sub: `The ${m.write ? "fastest" : "peak"} was on ${pretty(pk.x)}. The latest, on ${pretty(last.x)}, is ${m.write ? `${m.write(gap)} min/km slower` : `${f(gap)} below it`}. ${title(seen)} ${when}.`, facts };
  }
  if (m.kind === "trend") {
    const lately = days.filter((p) => p.x > shift(last.x, -7)), early = days.filter((p) => p.x <= shift(first.x, 6) && p.x >= first.x), a = mean(early.map((p) => p.y)), z = mean(lately.map((p) => p.y)), far = between(first.x, last.x), by = z - a;
    const facts = [[past ? "End" : "Now", f(z), "7-day average"], ["Lowest", f(Math.min(...ys)), pretty(now.find((p) => p.y === Math.min(...ys)).x)], ["Highest", f(Math.max(...ys)), pretty(now.find((p) => p.y === Math.max(...ys)).x)], ["Logged", many(now.length, "day"), when]];
    if (far < 7) return { say: `${name}: ${f(last.y)}.`, sub: `${many(now.length, "day")} logged ${when}, too few for a trend.`, facts };
    return { say: Math.abs(by) < 0.15 ? `${name} ${past ? "was" : "is"} steady at ${f(z)}.` : `${name} ${past ? "was" : "is"} ${by < 0 ? "down" : "up"} ${f(apart(m, z, a))} ${when}.`, sub: `The average of the last 7 days is ${f(z)}, and of the first 7 it was ${f(a)}.`, facts };
  }
  if (m.kind === "goal") {
    // Today isn't over: it counts once the target is reached, and for a limit from tomorrow on.
    const over = goal ? now.filter((p) => past || p.x < d || (!m.less && p.y >= goal)) : now, full = over.length ? over : now, avg = m.zero ? sum(ys) / (between([days[0].x, from].sort()[1], d) + 1) : mean(full.map((p) => p.y)), hit = goal ? full.filter((p) => (m.less ? p.y <= goal : p.y >= goal)).length : 0, best = m.less ? null : Math.max(...ys);
    if (goal && !over.length && !m.zero) return { say: `${name}: ${f(last.y)} so far today.`, sub: `The target is ${f(goal)}${m.less ? " at most" : ""}. Nothing else is logged ${when}, so there is no full day to judge yet.`, facts: [["Today", f(last.y), "so far"], ["Target", f(goal), m.less ? "at most" : "at least"]] };
    const facts = [["Average", f(avg), `a ${m.each ?? "day"}`], goal && ["Target", f(goal), m.less ? "at most" : "at least"], goal && ["On target", `${hit} of ${full.length}`, `logged ${per(m)}`], best !== null && ["Best", m.top ? `${say(best, 0)} of ${m.top}` : f(best), pretty(now.find((p) => p.y === best).x)]].filter(Boolean);
    const few = !m.zero && now.length < between(from, d) ? ` ${title(many(now.length, m.each ?? "day"))} logged ${when}.` : "";
    if (!goal) return { say: `${m.told(avg)} ${when}.`, sub: `The most was ${m.top ? say(best, 0) : f(best)}, on ${pretty(now.find((p) => p.y === best).x)}.${few}`, facts };
    return { say: `${name}: on target ${hit} of ${full.length} ${full.length === 1 ? m.each ?? "day" : per(m)}.`, sub: `${m.told(avg)}. The target is ${f(goal)}${m.less ? " at most" : ""}.${few}`, facts };
  }
  const all = sum(ys), full = points.filter((p) => !p.part && p.y !== null), big = points.reduce((a, p) => ((p.y ?? 0) > (a?.y ?? 0) ? p : a), null), month = big && new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(big.x)), diff = was > 0 ? Math.round(((all - was) / was) * 100) : null;
  const facts = [["Total", f(all), when], full.length > 1 && [`Average`, f(mean(full.map((p) => p.y)), m.digits || (m.unit ? 0 : 1)), `a ${unit}`], big && ["Most", f(big.y), unit === "day" ? pretty(big.x) : unit === "month" ? month : `week of ${pretty(big.x)}`], was !== null && ["Before", f(was), `the same time before`]].filter(Boolean);
  return { say: `${m.told(all)} ${when}.`, sub: diff === null ? (big ? `The most was ${f(big.y)}, ${unit === "day" ? `on ${pretty(big.x)}` : unit === "month" ? `in ${month}` : `in the week of ${pretty(big.x)}`}.` : "") : Math.abs(diff) < 3 ? "About the same as the time before." : `That is ${Math.abs(diff)}% ${diff > 0 ? "more" : "less"} than in the same time before.`, facts };
}

const ENOUGH = 8;
/** How one thing goes with another: the days with more of the second against the days with less. Nothing is claimed from a handful. */
function linked(a, b, pa, pb, by) {
  const other = new Map(pb.filter((p) => p.y !== null).map((p) => [p.x, p.y])), both = pa.filter((p) => p.y !== null && other.has(p.x)).map((p) => [other.get(p.x), p.y]), A = (a.word ?? a.name).toLowerCase(), B = (b.word ?? b.name).toLowerCase();
  if (both.length < ENOUGH) return { name: `${title(A)} and ${B}`, say: both.length ? `Only ${many(both.length, by)} ${both.length === 1 ? "has" : "have"} both.` : `No ${by} has both yet.`, sub: `From ${ENOUGH} ${by}s on, this compares your ${A} on ${by}s with more and with less ${B}.`, n: both.length };
  const mid = [...both.map((x) => x[0])].sort((x, y) => x - y)[Math.floor(both.length / 2)], more = both.filter((x) => x[0] >= mid).map((x) => x[1]), less = both.filter((x) => x[0] < mid).map((x) => x[1]);
  if (less.length < 3) return { name: `${title(A)} and ${B}`, say: `Your ${B} hardly changes.`, sub: `So it can't show what it does to your ${A}.`, n: both.length };
  const hi = mean(more), lo = mean(less), pct = Math.round(((hi - lo) / Math.abs(lo || 1)) * 100);
  return { name: `${title(A)} and ${B}`, n: both.length, bars: [{ name: `${withUnit(b, mid)} or more`, y: round(hi) }, { name: "Less than that", y: round(lo) }], unit: a.unit, digits: a.digits,
    say: Math.abs(pct) < 3 ? `No clear link with ${B}.` : `${Math.abs(pct)}% ${pct > 0 ? "higher" : "lower"} with more ${B}.`,
    sub: `${title(A)} on ${many(more.length, by)} with ${withUnit(b, mid)} or more, against ${many(less.length, by)} with less.${Math.abs(pct) < 3 ? "" : " That they go together doesn't prove one causes the other."}` };
}

const TRAINS = ["load", "workouts", "muscles", "records"], WEEKS = 26;
/** The light at the top: the last 26 weeks of what the page is about, or of the training when that has too little to show. */
function sky(v, h, d) {
  const k = v.show[0], from = shift(START.week(d), -7 * (WEEKS - 1)), of = (key) => { const m = metric(key); return steps(m, daily(m, h).filter((p) => p.x <= d), from, d, "week").map((p) => ({ x: p.x, y: p.y ?? 0 })); };
  const WHAT = { load: "more kilos lifted", running: "more kilometres run", spending: "more money spent", study: "more time studied", protein: "more protein a day", calories: "more calories a day", sleep: "more sleep a night", steps: "more steps a day", habits: "more habits a day", tasks: "more tasks done", water: "more water a day" };
  const own = k.startsWith(LIFT) || TRAINS.includes(k) ? "load" : k === "pace" ? "running" : { categories: "spending", foods: "protein" }[k] ?? k;
  for (const key of [own, "load", "running"]) if (WHAT[key]) { const weeks = of(key); if (weeks.filter((p) => p.y > 0).length >= 4) return { key, weeks, say: `Taller light, ${WHAT[key]} that week` }; }
  return { key: "load", weeks: of("load"), say: "The light grows with every week you train" };
}

/** Sizes on 12 columns, so that every row is full: the first chart with its numbers, and the rest by how many are left. */
function sized(blocks) {
  const [lead, side, ...others] = blocks; if (!side) return blocks.map((b) => ({ ...b, size: 12 }));
  const out = [{ ...lead, size: 8 }, { ...side, size: 4 }]; let left = others;
  if (left[0]?.t === "chart" && ["link", "facts"].includes(left[1]?.t)) { out.push({ ...left[0], size: 8 }, { ...left[1], size: 4 }); left = left.slice(2); }
  return [...out, ...left.map((b, i) => ({ ...b, size: left.length % 2 && i === left.length - 1 ? 12 : 6 }))];
}

/** From which day on. Nobody said: long enough for what it's about, and longer when there would be next to nothing in it. Whole weeks or months begin on their first day. */
function time(v, h, d, today) {
  if (v.from) { const a = [v.from, shift(today, -399)].sort().at(-1); return { wanted: between(a, d) + 1, a }; }
  if (v.span) return { wanted: 0, a: v.span === "year" ? `${d.slice(0, 4)}-01-01` : START[v.span](d) };
  const k = v.show[0], m = metric(k), days = m ? daily(m, h).filter((p) => p.x <= d) : [], enough = (n) => days.filter((p) => p.x > shift(d, -n)).length >= 3;
  let wanted = v.days ?? (k.startsWith(LIFT) || k === "records" ? 180 : v.by === "week" ? 84 : v.by === "month" ? 365 : 30); if (m?.food) { if (!v.days && !v.by && !enough(30) && days.some((p) => p.x > shift(d, -60))) wanted = 60; } else if (!v.days && days.length && !enough(wanted)) wanted = [30, 90, 180, 365].find((n) => n >= wanted && enough(n)) ?? (enough(400) ? 400 : [wanted, 90, 180, 365, 400].find((n) => n >= wanted && days.at(-1).x > shift(d, -n)) ?? wanted);
  if (v.by === "week" && wanted % 7 === 0) return { wanted, a: shift(START.week(d), 7 - wanted) };
  if (v.by === "month" && (wanted === 365 || wanted % 30 === 0)) return { wanted, a: START.month(shift(d, 1 - wanted)) }; // whole months, and never fewer days than were asked for: on the 1st, this month is only a day
  return { wanted, a: shift(d, 1 - wanted) };
}

/**
 * Everything on the page, worked out: { say, sub, when, hero, blocks }. h is the owner's data as the dashboard loads it, d is today.
 * worked: sets per muscle, for whoever has the list of muscles.
 */
export function make(v, h, d, o = {}) {
  const page = made(v, h, d, o), bare = (p) => p.blocks.every((b) => (b.t === "chart" || b.t === "rank" ? b.empty : b.t !== "link")), few = { week: 14, month: 31 }[v.span];
  // On the first days of a month nothing may be there yet. The weeks before say more than an empty page.
  if (!few || between(START[v.span](d), d) > 2 || !bare(page)) return page; const { span, ...rest } = v, wide = made({ ...rest, days: few }, h, d, o); if (bare(wide)) return page;
  wide.sub = `Nothing is logged this ${span} yet, so these are the last ${few} days. ${wide.sub}`.trim(); return wide;
}
function made(v, h, d, { worked } = {}) {
  const today = d; if (v.to && v.to < d) d = v.to; const past = d < today, { wanted, a } = time(v, h, d, today), floor = shift(today, -59), GONE = "A page only looks at food from the last 60 days.";
  const charts = [], lists = [], told = [];
  for (const k of v.show) {
    const m = metric(k), food = (m ?? LISTS[k]).food, gone = food && d < floor, from = food && !gone ? [a, floor].sort().at(-1) : a, len = between(from, d) + 1, when = during(v.from ? { from, to: past && d } : v.span && from === a ? v : {}, from === a ? wanted : len, today);
    if (!m) { const l = LISTS[k], of = l.of(h, (x) => x >= from && x <= d, { worked }), empty = of.length ? null : gone ? GONE : `Nothing logged ${when}. To start, ${l.how}.`; lists.push({ t: "rank", key: k, name: l.name, unit: l.unit, digits: l.digits, when, of, empty }); told.push({ k, say: of.length ? l.told(of) : `Nothing to show for ${l.name.toLowerCase()} ${when}.`, sub: of.length > 1 ? `Then ${of.slice(1, 3).map((x) => `${x.name} (${l.unit === "₹" ? `₹${say(x.y, 0)}` : `${say(x.y, l.digits)} ${l.unit}`}${x.set ? `, heaviest set ${x.set}` : ""})`).join(" and ")}, ${when}.` : empty ?? "", facts: [] }); continue; }
    const draws = v.draw?.[k] ?? (m.bars ? "bars" : "line"), by = v.by ?? (draws === "bars" ? (len <= 31 ? "day" : len <= 200 ? "week" : "month") : "day"), days = daily(m, h).filter((p) => p.x <= d), now = days.filter((p) => p.x >= from);
    const all = steps(m, days, from, d, by), points = draws === "bars" ? all : all.filter((p) => p.y !== null), goal = m.goal && h.targets?.[m.goal] ? h.targets[m.goal] * (m.by ?? 1) : null;
    const before = shift(from, -len), then = days.filter((p) => p.x >= before && p.x < from), was = days.length && days[0].x <= before && then.length && then[0].x <= shift(before, Math.ceil(len / 3)) ? sum(then.map((p) => p.y)) : null, t = tell(m, { days, now, was, points, by, goal, when, from, d, past }), logged = points.filter((p) => p.y !== null && (p.y > 0 || !m.zero));
    const best = m.kind === "peak" && logged.length > 1 ? logged.find((p) => p.y === (m.less ? Math.min : Math.max)(...logged.map((x) => x.y))) : null, last = logged.at(-1), marks = [...new Set([best, last])].filter(Boolean).map((p) => ({ x: p.x, y: p.y, say: m.write ? m.write(p.y) : say(p.y, m.digits) }));
    if (m.times && now.length) { const s = heaviest(h, k.slice(LIFT.length), (x) => x >= from && x <= d); if (s) t.sub += ` The heaviest set was ${s.say}, on ${pretty(s.day)}.`; }
    if (gone) t.sub = GONE; if (past) for (const p of points) delete p.part;
    charts.push({ t: "chart", key: k, name: m.name, word: m.word ?? m.name, unit: m.unit, digits: m.digits, clock: Boolean(m.write), draws, by, when, points, goal, less: Boolean(m.less), marks, how: m.kind === "total" || by === "day" ? "" : m.all === "avg" ? "average a day" : m.best ?? "", zero: Boolean(m.zero),
      empty: now.length ? null : t.sub, facts: t.facts, m, all });
    told.push({ k, ...t });
  }
  const lead = told[0], first = charts.find((c) => c.key === v.show[0]), second = first && charts.find((c) => c !== first), link = first && second && kin(first.key) !== kin(second.key) && (() => {
    const by = v.by && v.by !== "day" ? v.by : first.m.all === "sum" || second.m.all === "sum" ? "week" : "day", of = (c) => steps(c.m, daily(c.m, h).filter((p) => p.x <= d), a, d, by).filter((p) => !p.part); return { t: "link", ...linked(first.m, second.m, of(first), of(second), by) }; })();
  const bare = ({ m, all, facts, ...c }) => c, side = (c) => ({ t: "facts", name: c.word, of: c.facts });
  const table = first && first.points.some((p) => p.y) && { t: "table", name: `Latest: ${first.word.toLowerCase()}`, unit: first.unit, digits: first.clock ? 2 : first.digits, clock: first.clock, by: first.by, rows: first.points.filter((p) => p.y !== null && (p.y > 0 || !first.zero)).slice(-6).reverse() };
  const blocks = first ? [bare(first), first.facts.length ? side(first) : link || side(first), ...(second ? [bare(second), ...(first.facts.length || !link ? [link || side(second)] : [])] : []), ...charts.filter((c) => c !== first && c !== second).map(bare), ...lists, table].filter((b) => b && !(b.t === "facts" && !b.of.length)) : [...lists, ...charts.map(bare)];
  return { say: lead.say, sub: lead.sub, when: during(v.from ? { from: a, to: past && d } : v, wanted, today), hero: sky(v, h, today), blocks: sized(blocks), link: link || null, told: told.map(({ k, say, sub }) => ({ k, say, sub })), facts: Object.fromEntries(charts.map((c) => [c.key, c.facts ?? []])) };
}
/** The short answer for a message: the headline, what's under it, and what the page says about the second thing. About `added` alone when something was put on it. */
export function answer(page, added = []) {
  const now = page.told.filter((x) => added.includes(x.k)); if (now.length) return now.slice(0, 3).map((x, _, all) => (all.length > 1 ? x.say : `${x.say} ${x.sub}`.trim())).join(" ");
  if (!page.link && page.told.length > 1) return [page.say, ...page.told.slice(1, 4).map((x) => x.say)].join(" ");
  const other = page.link && (page.link.n >= ENOUGH || page.link.say) ? ` ${page.link.name}: ${page.link.say[0].toLowerCase()}${page.link.say.slice(1)}` : "";
  return `${page.say} ${page.sub}`.trim() + other;
}
