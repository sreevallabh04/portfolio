// "250 lunch", "uber 180 yesterday" or "spent 1,200 on groceries" becomes one expense. Also the sums for the Money page.
import { dateIn, shift, the } from './hub-days.js';

/** The words that give a category away. The owner's own earlier entries come before these. */
const KINDS = {
  food: 'food lunch dinner breakfast brunch snack coffee chai tea juice shake smoothie swiggy zomato restaurant cafe canteen mess biryani dosa idli vada samosa thali pizza burger momo maggi sandwich roll dessert icecream starbucks dominos kfc mcdonalds subway',
  groceries: 'groceries grocery milk curd dahi egg vegetable veggies fruit banana apple paneer tofu soya rice atta dal oats bread blinkit zepto instamart bigbasket dmart kirana supermarket ration',
  travel: 'travel uber ola rapido auto cab taxi metro bus train flight petrol diesel fuel parking toll fastag irctc redbus bike scooter hotel hostel',
  rent: 'rent',
  bills: 'bills bill electricity gas wifi broadband internet recharge airtel jio bsnl emi insurance maintenance laundry maid',
  gym: 'gym membership straps gloves dumbbell hyrox marathon race',
  supplements: 'supplements whey creatine preworkout multivitamin vitamin omega fishoil zma muscleblaze trubasics',
  skin: 'skin skincare sunscreen facewash cleanser moisturiser moisturizer serum shampoo haircut salon barber trimmer perfume deodorant',
  health: 'health doctor dentist dermatologist medicine tablet pharmacy apollo hospital clinic physio checkup',
  shopping: 'shopping amazon flipkart myntra ajio meesho clothes shirt tshirt jeans trousers shoes sneakers jacket watch headphones charger',
  fun: 'fun movie cinema pvr cricket concert game party trip netflix spotify hotstar youtube pub bowling',
  learning: 'learning course udemy coursera kindle workshop conference stationery',
  family: 'family mom mum dad mother father sister brother parents gift donation',
  friends: 'friends',
};
/** Cash taken out. In a note these words mostly say how something was paid, so they only count when nothing else does. */
const CASH = new Set(['cash', 'atm', 'withdrawal']);
export const CATEGORIES = [...Object.keys(KINDS), 'cash', 'other'];
export const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const stem = (w) => (w.length > 3 ? w.replace(/s$/, '') : w);
const KNOWN = new Map(Object.entries(KINDS).flatMap(([k, list]) => list.split(' ').map((w) => [stem(w), k])));
// In a list of things to do these can be a workout, a person or a plan, so they need a bigger number beside them.
const VAGUE = new Set('gym gas maid race marathon bike party game trip skin health learning fun course mess roll cricket'.split(' ').map(stem));

const NUMBER = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`, RS = String.raw`₹|rs\b\.?|inr\b|rupees?\b|bucks\b|/-`;
const AMOUNT = new RegExp(String.raw`(?<![\w.,:/#])(₹|rs\.?|inr|rupees?)?\s*(?<![\w.,:/#])(${NUMBER})\s*(k|thousand|lakhs?|lacs?)?(?![\w:]|[.,/]\d)\s*(${RS})?`, 'gi');
// "450rs" and "Rs450" stick together, so they are pulled apart first.
const loosen = (s) => s.replace(/(\d)(rs|inr|rupees?)\b/gi, '$1 $2').replace(/\b(rs\.?|inr)(?=\d)/gi, '$1 ');
const COUNTED = /^\s*(?:km|kms|kgs?|g|gms?|grams?|mg|mcg|iu|ml|l|lt?rs?|lit(?:re|er)s?|m|min|mins|minutes?|h|hrs?|hours?|secs?|seconds?|kcal|cals?|calories|reps?|sets?|steps?|pages?|eggs?|rotis?|chapatis?|slices?|scoops?|cups?|glass(?:es)?|pieces?|pcs|packs?|packets?|bottles?|plates?|days?|weeks?|months?|years?|people|persons?|friends?|times|x|%|percent|degrees?|°|push-?\s?ups?|pull-?\s?ups?|squats?|papers?|chapters?|lessons?|videos?|tickets?|tasks?|emails?|calls?|[ap]\.?m|st|nd|rd|th)(?![a-z])/i;
// A number after one of these is a name or a size, not an amount: "sunscreen spf 50 649".
const LABEL = /(?:\b(?:spf|no\.?|number|gate|platform|size|season|episode|sector)|#)\s*$/i;
const PAST = /\b(?:spent|paid|bought|costs?|gave|lent|donated|ordered|recharged|tipped|got)\b/i;
// "Got train 12627 at 9 pm" is a plan, but "paid 300 for a movie at 9 pm" isn't.
const GONE = /\b(?:spent|paid|bought|costs?)\b/i;
const NOT_SPENT = /\b(?:salary|stipend|income(?!\s+tax)|earned|received|refund(?:ed)?|cashback|credited|bonus|sold|saved|savings?|invested|investment|sip|fd|ppf|nps|elss|(?:fixed|recurring)\s+deposits?|mutual\s+funds?|deposited|budget|(?:gave|paid|sent|returned|lent|transferred|gifted)\s+(?:me|us)|got\s+paid|got\s+(?:₹|rs\.?|inr)?\s*[\d.,]+k?\s+(?:rs\s+|rupees\s+)?(?:back\s+)?from)\b/i;
// "Mom gave 2000" is money coming in, and "returned shoes 2499" is money coming back.
const GIVEN = /^\s*(?:i\s+)?returned\b(?!.*\bto\b)|^\s*(?!(?:i|we|just|also|already|have|had|then|and|finally|today|yesterday|tonight|last|spent|paid|bought|gave)\b)\p{L}+\s+(?:gave|sent|transferred|lent)\s+(?:₹|rs\b|inr\b|\d)/iu;
const coming = (line) => NOT_SPENT.test(line) || GIVEN.test(line);
const LATER = /\b(?:tomorrow|tmrw|tmr|later|next\s+(?:week|month|year|time|\w+day)|upcoming|remind(?:er)?|needs?\s+to|ha(?:ve|s)\s+to|must|should|i(?:['’]|\s+wi)ll|will\s+(?:pay|buy|get|spend|order|go|be|need)|gonna|going\s+to|want\s+to|plan(?:ning)?\s+to)\b/i, DUE = /\b(?:due|pending)\b/i;
const TO_DO = /^\s*(?:please\s+)?(?:(?:log|add|put)(?!\s+(?:₹|rs\b|inr\b|\d))|train(?!\s+(?:tickets?|to|from|home)\b)|call|email|mail|text|message|msg|ping|send|pay|buy|get|book|order|pick|bring|collect|return|renew|cancel|check|clean|cook|make|prepare|prep|plan|read|write|finish|start|do|go|meet|visit|watch|study|learn|practi[sc]e|review|fix|submit|apply|schedule|wash|ask|tell|try|find|take|set|update|join|attend|run|walk|lift|eat|drink|sleep|move|swap|skip|change|how|what|why|when|which|who|can|could|is|am|are|did|does)\b/i;
const CLOCK = String.raw`(?<![\w,.])(?:(?:(?:at|@|by|till|until|around|before|after)\s*)?(?:\d{1,2}:\d{2}(?:\s*[ap]\.?m\b\.?)?|\d{1,2}(?:\.\d{2})?\s*[ap]\.?m\b\.?)|(?:at|@|by|till|until|around|before|after)\s*(?:1?\d|2[0-4])(?:\.\d{2})?(?!\d|:|[,.]\d|\s*(?:k\b|₹|rs\b|inr\b|rupees?\b|bucks\b|/-)))`;
const HAS_CLOCK = new RegExp(CLOCK, 'i'), CLOCKS = new RegExp(CLOCK, 'gi');

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], FEW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

/** Takes the day out of a line. Gives { rest, day, said, weekday }, or null for a day that is still to come or doesn't exist. */
function dayOf(line, d) {
  let rest = line, m; const cut = (re) => { const x = rest.match(re); if (x) rest = rest.replace(x[0], ' '); return x; }, is = (day, weekday = false) => ({ rest, day, said: true, weekday });
  if (cut(/\b(?:the\s+)?day before yesterday\b/i)) return is(shift(d, -2));
  if (cut(/\b(?:yesterday(?:\s+(?:morning|afternoon|evening|night))?|last night)\b/i)) return is(shift(d, -1));
  if (cut(/\b(?:today|tonight|this (?:morning|afternoon|evening)|just now)\b/i)) return is(d);
  if ((m = cut(/\b(\d{1,2}|an?|one|two|three|four|five|six) (day|week)s? (?:ago|back)\b/i))) return is(shift(d, -(Number(m[1]) || FEW[m[1].toLowerCase()]) * (/week/i.test(m[2]) ? 7 : 1)));
  const date = dateIn(rest, d); if (date) { rest = rest.replace(date.said, ' '); return date.days[0] && date.days[0] <= d ? is(date.days[0]) : null; }
  if ((m = cut(/\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b(?!\s+(?:floor|class|main|cross|street|avenue|block|phase|stage|sector|birthday|anniversary)\b)/i))) { const day = the(Number(m[1]), d, -1); return day ? is(day, true) : null; }
  // "Tickets for friday" were bought today.
  m = cut(/(?<!\bfor\s+)\b(on|last|this)\s+(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?\b/i) ?? cut(/(?<!\bfor\s+(?:this\s+|the\s+)?)\b()(sun|mon|tues|wednes|thurs|fri|satur)day\b/i);
  if (m) { const back = (new Date(d).getUTCDay() - DAYS.indexOf(m[2].slice(0, 3).toLowerCase()) + 7) % 7; return is(shift(d, -(back || (/last/i.test(m[1]) ? 7 : 0))), !/last/i.test(m[1])); }
  return { rest, day: d, said: false, weekday: false };
}

const words = (s) => (s.toLowerCase().replace(/ice cream/g, 'icecream').replace(/fish oil/g, 'fishoil').replace(/pre-? ?workout/g, 'preworkout').replace(/face wash/g, 'facewash').replace(/t-shirt/g, 'tshirt').match(/\p{L}{2,}/gu) ?? []).map(stem);
const SMALL = new Set('with and the for from some new bill cash'.split(' '));
export const categoryOf = (m) => (m.category || '').trim().toLowerCase() || 'other';
const kept = new WeakMap();
/** The words in the note of an earlier expense, and those in the name of who was paid. Every letter that is typed asks for them again, so they're kept. */
const wordsOf = (m) => kept.get(m) ?? kept.set(m, [m.note, m.merchant].map((s) => new Set(words(s ?? '')))).get(m);

/** A category said outright, then what the owner chose before for the same words or shop, then the word list. */
export function guess(note, past = []) {
  const all = words(note), names = [...new Set([...past.filter((m) => m.kind === 'spend').map(categoryOf), ...CATEGORIES])].filter((c) => c !== 'other' && c !== 'cash'), low = ` ${note.toLowerCase()} `;
  const said = names.find((c) => (c.includes(' ') ? low.includes(` ${c} `) : all.includes(stem(c)))); if (said) return said;
  // Who was paid only counts when no other word is clearer: "chai with Asha" isn't rent because the rent goes to Asha.
  const key = all.filter((w) => w.length > 2 && !SMALL.has(w)), clear = all.some((w) => KNOWN.has(w)); let top = 0, from = null;
  for (const m of past) { if (m.kind !== 'spend' || categoryOf(m) === 'other') continue; const [noted, name] = wordsOf(m), n = key.filter((w) => noted.has(w) || (name.has(w) && (!clear || KNOWN.has(w)))).length; if (n > top) { top = n; from = m; } }
  return from ? categoryOf(from) : KNOWN.get(all.find((w) => KNOWN.has(w))) ?? (all.some((w) => CASH.has(w)) ? 'cash' : 'other');
}

const LITTLE = 10;
const ready = (line) => loosen(String(line ?? '').slice(0, 400).normalize('NFKC').replace(/\s+/g, ' ').trim());
/** Questions, plans and money that comes in are not expenses. Outside the Money page, things to do aren't either. */
const closed = (whole, verb, sure) => !whole || whole.length > 300 || /\?$/.test(whole) || coming(whole) || LATER.test(whole) || (!verb && DUE.test(whole)) || (!sure && (TO_DO.test(whole) || (!GONE.test(whole) && HAS_CLOCK.test(whole))));
/** Every number in a text that can be an amount. */
const scan = (text) => [...text.matchAll(AMOUNT)].map((m) => {
  const at = m.index + m[0].indexOf(m[2]), before = text.slice(0, m.index), after = text.slice(at + m[2].length), big = (m[3] ?? '').toLowerCase()[0];
  return { m, n: Math.round(Number(m[2].replace(/,/g, '')) * (big === 'l' ? 1e5 : big ? 1e3 : 1) * 100) / 100, marked: Boolean(m[1] || m[4]), k: big === 'k', exact: Boolean(big || /[.,]/.test(m[2])), counted: COUNTED.test(after) || LABEL.test(before), said: /\b(?:for|spent|paid|costs?|gave|lent|tipped|donated)\s*$/i.test(before), leads: !before.trim() && /^\s*(?!(?:on|for|at|in|to)\b)\p{L}/iu.test(after) };
}).filter((x) => x.n > 0 && x.n <= 1e7 && (x.marked || !x.counted));

/** One expense. `least` is the smallest amount that counts without a rupee sign or a word like "spent". `behind` is for a later part of a line that began with such a word. */
function read(line, d, past, sure, least = 25, behind = false) {
  const whole = ready(line), verb = PAST.test(whole); if (closed(whole, verb, sure)) return null;
  const when = dayOf(whole, d); if (!when) return null;
  // A plain weekday is usually the coming one, unless the money is clearly gone.
  if (when.weekday && !verb && !sure) return null;
  let text = when.rest.replace(CLOCKS, ' '), found = scan(text);
  if (sure && !found.length) { text = when.rest; found = scan(text); }
  const best = found.find((x) => x.marked) ?? (verb ? found.find((x) => x.said) : undefined) ?? [...found].sort((a, b) => b.n - a.n)[0];
  if (!best || found.filter((x) => x.marked).length > 1) return null;
  // In "spent 300 on 2 dosas and 1 coffee" the 1 is a count, and with two amounts nobody can say which one was meant.
  if (!best.marked && ((behind && best.leads && best.n < 10 && !best.exact) || (!(sure && best.said) && found.some((x) => x !== best && x.n >= 25)))) return null;
  const note = tidy(text.replace(best.m[0], ' ')), category = guess(note, past);
  if (found.length > 1 && !/\p{L}/u.test(note)) return null;
  if (!sure && !best.marked) {
    if (verb) { if (best.n < 10 && !best.exact) return null; }
    else {
      const mine = note && past.some((m) => m.kind === 'spend' && (m.note ?? '').toLowerCase() === note.toLowerCase()), known = words(note).some((w) => KNOWN.has(w) && (!VAGUE.has(w) || best.n >= 100));
      const year = !best.exact && best.n >= Number(d.slice(0, 4)) - 1 && best.n <= Number(d.slice(0, 4)) + 2;
      if (!(mine || known) || best.n < least || year || (best.k && /\b(?:run|ran|race|jog|steps|marathon)\b/i.test(whole))) return null;
    }
  }
  return { said: when.said, x: { kind: 'spend', amount: best.n, category, note: note.toLowerCase() === category ? '' : note, day: when.day } };
}

function tidy(s) {
  let t = s.replace(/\s+/g, ' ').replace(/ ([,;.])/g, '$1').trim(), was;
  do {
    was = t;
    t = t.replace(/^(?:i|i['’]ve|have|just|also|and|then|log|add|put|spent|paid|pay|paying|bought|buy|gave|lent|tipped|donated|ordered|got|on|for|to|at|of|in|a|an|the|about|around|approx)\s+/i, '').replace(/\s+(?:on|for|to|at|of|in|costs?|was|is|and|about|around|approx)$/i, '')
      .replace(/^(?:on|for|to|at|of|in|spent|paid|pay|bought|buy|costs?|and|log|add)$/i, '').replace(/^[\s,;:.\-–=+*]+|[\s,;:.\-–=+*]+$/g, '');
  } while (t !== was);
  return t ? t[0].toUpperCase() + t.slice(1, 200) : '';
}

/**
 * One expense in a line, or null. `past` is the owner's money rows, newest first.
 * `sure` is for a place where everything typed is about money. Without it the line has to look like an expense,
 * so "gym at 8", "run 5 km" and "pay rent" stay tasks.
 */
export const spent = (line, d, past = [], sure = false) => read(line, d, past, sure)?.x ?? null;
/** Several in one line, "250 lunch, 180 uber", when every part is one. Otherwise the line is one expense or none. */
export function spends(line, d, past = [], sure = false) {
  const parts = String(line ?? '').split(/,\s+|[;\n]+|\s+(?:and|then)\s+/i).map((s) => s.trim()).filter(Boolean).slice(0, 12);
  if (parts.length > 1) {
    // Next to a real expense a small amount is one too: "chai 20 and auto 60". Below 10 it's more often a time, as in "dinner 250, movie 9".
    const verb = PAST.test(parts[0]), open = sure || (verb && Boolean(read(parts[0], d, past, false))), beside = !open && parts.some((p) => read(p, d, past, false)), each = parts.map((p, i) => read(p, d, past, open, beside ? LITTLE : 25, verb && i > 0));
    if (each.every((r) => r && (r.x.note || r.x.category !== 'other'))) {
      // One day said at either end is meant for all of them.
      const days = each.filter((r) => r.said), all = days.length === 1 && (days[0] === each[0] || days[0] === each.at(-1)) ? days[0].x.day : null;
      return each.map((r) => (all ? { ...r.x, day: all } : r.x));
    }
  }
  const one = spent(line, d, past, sure); return one ? [one] : apart(line, d, past, sure);
}
/** "250 lunch 180 uber" or "lunch 250 + uber 180": one expense for each amount, when each has a word that is known. */
function apart(line, d, past, sure) {
  const whole = ready(line), when = closed(whole, PAST.test(whole), sure) ? null : dayOf(whole, d); if (!when) return [];
  const text = when.rest.replace(CLOCKS, ' '), found = scan(text); if (found.length < 2 || found.length > 12) return [];
  for (const cuts of [found.slice(1).map((x) => x.m.index), found.slice(0, -1).map((x) => x.m.index + x.m[0].length)]) {
    const parts = [0, ...cuts].map((from, i) => text.slice(from, cuts[i])), each = parts.map((p) => read(p, d, past, sure, LITTLE));
    if (each.every((r) => r && r.x.category !== 'other') && (sure || parts.some((p) => read(p, d, past, false)))) return each.map((r) => ({ ...r.x, day: when.day }));
  }
  return [];
}
/** Money that came in, was saved or is a budget. There's no box for it on Today, but the coach can write it down. */
export const incoming = (line) => /^\s*(?:set|change|raise|lower|increase|reduce|make)\b.*\bbudget\b.*\d/i.test(line) || (coming(line) && !TO_DO.test(line) && scan(loosen(line).replace(CLOCKS, ' ')).some((x) => x.n >= 25));
/** Why a line on the Money page isn't an expense yet, in words. */
export function why(line, d) {
  if (/\bbudget\b/i.test(line)) return 'Budgets are set below, next to the month and each category.';
  if (coming(line)) return 'That sounds like money saved or received. Use the full form for it.';
  if (/\?\s*$/.test(line) || LATER.test(line) || DUE.test(line) || !dayOf(loosen(line), d)) return 'Only what you’ve already spent goes here.';
  if (scan(dayOf(loosen(line), d).rest.replace(CLOCKS, ' ')).filter((x) => x.n >= 25).length > 1) return 'There are two amounts in that. Put a comma between them, or ₹ before the right one.';
  return 'Add the amount and what it was for, like 250 lunch.';
}

// Making one of these takes far longer than using it, and a long list needs one on every line, so they're made once.
const [WHOLE, PAISE] = [0, 2].map((n) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: n, maximumFractionDigits: 2 }));
export const rupees = (n) => { const v = Math.round(Number(n) * 100) / 100; return `₹${(v % 1 ? PAISE : WHOLE).format(v)}`; };
export const about = (n) => rupees(Math.round(Number(n)));
/** ₹950, ₹9.4k, ₹12k, ₹1.2L, ₹1Cr: for the top of a narrow bar. */
export const short = (n) => (n < 999.5 ? about(n) : n < 9950 ? `₹${Math.round(n / 100) / 10}k` : n < 99500 ? `₹${Math.round(n / 1000)}k` : n < 9950000 ? `₹${Math.round(n / 1e4) / 10}L` : `₹${(Math.round(n / 1e6) / 10).toLocaleString('en-IN')}Cr`);

export const total = (rows) => Math.round(rows.reduce((n, m) => n + Number(m.amount), 0) * 100) / 100;
export const monthBefore = (month, n = 1) => { const [y, m] = month.split('-').map(Number), i = y * 12 + m - 1 - n; return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`; };
const daysIn = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();

/** Cash taken out isn't spent yet: it only moved from the bank into a pocket. */
export const isCash = (m) => m.kind === 'spend' && categoryOf(m) === 'cash';
const BACK = new Set(['refund', 'friends', 'cashback']);
/** What a shop or friends gave back. It's no income, and it doesn't make smaller what was spent. */
export const cameBack = (m) => m.kind === 'income' && BACK.has(categoryOf(m));
/** What some entries come to. */
export const sums = (rows) => ({ spent: total(rows.filter((m) => m.kind === 'spend' && !isCash(m))), saved: total(rows.filter((m) => m.kind === 'save')), earned: total(rows.filter((m) => m.kind === 'income' && !cameBack(m))), back: total(rows.filter(cameBack)), cash: total(rows.filter(isCash)) });

/** One month in numbers. `d` is today: the days left and the amount per day only make sense in the running month. */
export const monthOf = (money, budgets, month, d) => partOf(money.filter((m) => m.day.startsWith(month)), budgets, month, d);
/** The same for any entries. Without a month there are no days left and no amount per day. */
export function partOf(rows, budgets = [], month = '', d = '') {
  const spend = rows.filter((m) => m.kind === 'spend' && !isCash(m)), sum = sums(rows), out = sum.spent, limit = new Map(budgets.map((b) => [b.category, b])), all = limit.get('') ?? null;
  const minus = (b, n) => Math.round((Number(b.amount) - n) * 100) / 100, days = month && month === d.slice(0, 7) ? daysIn(month) - Number(d.slice(8)) + 1 : 0, left = all ? minus(all, out) : null, by = new Map(budgets.filter((b) => b.category).map((b) => [b.category, []]));
  for (const m of spend) { const c = categoryOf(m); if (!by.has(c)) by.set(c, []); by.get(c).push(m); }
  const cats = [...by].map(([name, list]) => { const amount = total(list), budget = limit.get(name) ?? null; return { name, amount, budget, count: list.length, share: out ? amount / out : 0, left: budget ? minus(budget, amount) : null }; }).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  return { rows, ...sum, budget: all, left, days, perDay: left > 0 && days ? left / days : null, cats };
}
export const lastMonths = (money, month, n = 6) => Array.from({ length: n }, (_, i) => monthBefore(month, n - 1 - i)).map((x) => { const { spent, saved, earned } = sums(money.filter((m) => m.day.startsWith(x))); return { month: x, spent, saved, earned }; });

/** Newest first. What came from email knows the moment it was paid, the rest only when it was written down. */
export const latest = (a, b) => b.day.localeCompare(a.day) || (b.at ?? b.created_at ?? '').localeCompare(a.at ?? a.created_at ?? '') || a.id.localeCompare(b.id);
/** A payment from email that has no category yet. In the sums it counts as other. */
export const unsorted = (m) => m.kind === 'spend' && Boolean(m.source) && !(m.category ?? '').trim();
/** How an amount that was typed goes with one that was paid: 3 the same, 2 only the paise left out, 1 the round number next to it, like 350 for 349, 0 another one. */
const rounded = (typed, was) => { const a = Math.round(typed * 100), b = Math.round(was * 100), off = Math.abs(a - b); return !off ? 3 : a % 100 === 0 && b % 100 !== 0 && off < 100 ? 2 : a % 1000 === 0 && off <= 100 ? 1 : 0; };
const fromMail = (m) => m.kind === 'spend' && m.source && !(m.note ?? '').trim();
/** For each expense in a line, the payment of that amount and day that came from email, if nothing is noted on it yet. Two expenses never get the same one. */
export function already(list, money) {
  const free = money.filter(fromMail), got = list.map(() => null);
  const named = (x, m) => { const said = words(x.note); return words(m.merchant ?? '').some((w) => said.includes(w)); }, alike = (x, m) => !unsorted(m) && categoryOf(m) === x.category;
  // The amount itself decides first. Among those, what names the shop goes first, then what has the same category, then the rest. A round number needs a reason to be another one.
  for (const how of [3, 2, 1]) {
    for (const fits of [named, alike, (x, m) => how > 1 || (unsorted(m) && x.category !== 'other')]) {
      list.forEach((x, i) => { const k = got[i] ? -1 : free.findIndex((m) => m.day === x.day && rounded(x.amount, m.amount) === how && fits(x, m)); if (k >= 0) [got[i]] = free.splice(k, 1); });
    }
  }
  return got;
}
/** The payment of the day before that this may be: last night's dinner, written down in the morning. */
export const lastNight = (x, money) => money.find((m) => fromMail(m) && m.day === shift(x.day, -1) && rounded(x.amount, m.amount) === 3) ?? null;
/** What a typed expense adds to the payment that is here already: its words, and a category if it has none yet. A category goes to the whole shop, so one only guessed from a note never replaces its own. */
export function adds(x, m, picked) {
  const same = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' '), note = same(x.note) === same(m.merchant) ? '' : x.note, category = picked ?? (x.category === 'other' || (x.note && !unsorted(m)) ? '' : x.category);
  return { ...(note && { note }), ...(category && category !== m.category && { category }) };
}
/**
 * The same where nobody is asked first, in the box on Today. What is sorted keeps its category. A lone word like "food" is the note as well: with a note, the database
 * takes a payment to a person for that one lunch, and doesn't put everything they ever get under food.
 */
export function quietly(x, m) {
  const { note, category } = adds(x, m), word = note || (category && !x.note ? category[0].toUpperCase() + category.slice(1) : '');
  return { ...(word && { note: word }), ...(category && unsorted(m) && { category }) };
}
/** "just now", "3 minutes ago", "2 hours ago" or "4 days ago". */
export function ago(ms) {
  const min = Math.floor(ms / 60000), [n, unit] = min < 60 ? [min, 'minute'] : min < 2880 ? [Math.floor(min / 60), 'hour'] : [Math.floor(min / 1440), 'day'];
  return n < 1 ? 'just now' : `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

/** For Excel or Sheets. A cell that starts like a formula gets an apostrophe, so opening the file can't run anything. */
export function csv(rows) {
  const cell = (v) => { const s = String(v ?? ''), safe = /^\s*[=+\-@]|^[\t\r]/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const KIND = { spend: 'Spent', save: 'Saved', income: 'Received' };
  return `\uFEFF${[['Day', 'Type', 'Category', 'Note', 'Rupees', 'Shop or person', 'Came from'], ...[...rows].sort((a, b) => a.day.localeCompare(b.day)).map((m) => [m.day, KIND[m.kind], m.category, m.note, Number(m.amount), m.merchant, { shop: 'Email', bank: 'Bank' }[m.source] ?? ''])].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
