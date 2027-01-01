import { createClient } from '@supabase/supabase-js';
import { shift } from './hub-days.js';
import { since } from './year.js';

const url = import.meta.env.VITE_HUB_URL;
const key = import.meta.env.VITE_HUB_KEY;
export const configured = Boolean(url && key);
export const server = `${url}/functions/v1/hub`;
/** A way into the server, run next to its database (Singapore). Left to itself it runs near the visitor, and every look-up crosses the sea: two seconds more. */
const at = (path) => `${server}${path}?forceFunctionRegion=ap-southeast-1`;
// The key is public by design. The database itself lets in one signed-in account and nobody else.
// Nothing it answers is kept in the browser's cache, where it would outlive signing out.
export const db = configured ? createClient(url, key, { auth: { flowType: 'pkce', storageKey: 'hub' }, global: { fetch: (to, how) => fetch(to, { ...how, cache: 'no-store' }) } }) : null;
/** Signs out this browser only, and leaves nothing of this page behind, even when the server can't be reached. */
export const leave = async () => {
  await Promise.race([db.auth.signOut({ scope: 'local' }).catch(() => {}), new Promise((done) => { setTimeout(done, 4000); })]);
  ['hub', 'hub-code-verifier', 'hub-user', 'focus'].forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); window.location.replace('/me/');
};

/** Jarvis shows this page on the tablet, and says so in the browser's name. */
export const TABLET = /\bJarvisTab\//.test(navigator.userAgent);
/** A page asked for as a still picture, /me/?still=1#pages/its-name: nothing to press and nothing that moves. */
export const STILL = new URLSearchParams(globalThis.location?.search).get('still') === '1';
let opened = 0;
/**
 * There nobody types the password. The page asks the hub for a one-time pass, and Jarvis catches that request and sends it on with its own key,
 * which the page never sees. Any other browser has no such key. '' when it let the page in, otherwise why it didn't.
 */
export const letIn = async () => {
  if (Date.now() - opened < 60000) return 'later'; // a sign-in that doesn't hold must not go round in circles
  const r = await fetch(`${server}/open`, { cache: 'no-store' }).catch(() => null), got = await r?.json().catch(() => null);
  if (!got?.pass) return [401, 403].includes(r?.status) ? 'refused' : 'later';
  const { error } = await db.auth.verifyOtp({ token_hash: got.pass, type: 'magiclink' });
  if (error) return 'later';
  opened = Date.now(); return '';
};

const ZONE = 'Asia/Kolkata';
/** The day in India at a moment. Cutting it out of the text would give the day before for anything done before 5:30 in the morning. */
export const dayAt = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date(at));
export const today = () => dayAt(Date.now());
export { shift };
/** The time in India at a moment, like 14:05. */
export const timeAt = (at) => new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(new Date(at));
export const nowIs = () => timeAt(Date.now());
const ways = new Map();
/** Making one of these takes far longer than using it, and a long list needs one on every line, so each is made once. */
const way = (o) => { const k = JSON.stringify(o); return ways.get(k) ?? ways.set(k, new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' })).get(k); };
export const pretty = (day, o = { day: 'numeric', month: 'short' }) => { const at = new Date(day.slice(0, 10)); return Number.isNaN(at.getTime()) ? String(at) : way(o).format(at); };

/** Something in the way can answer with a page of its own instead of an error. */
export const plain = (message) => (/failed to fetch|networkerror|load failed|^\s*</i.test(message) ? 'No connection right now.' : message);
const ok = ({ data, error }) => {
  if (error) throw new Error(plain(error.message));
  return data;
};
export const rpc = async (name, args) => ok(await db.rpc(name, args));
export const add = async (table, row) => ok(await db.from(table).insert(row));
/** Adds rows and gives back their ids, so the whole lot can be taken out again. */
export const addAll = async (table, rows) => ok(await db.from(table).insert(rows).select('id')).map((r) => r.id);
export const put = async (table, row, onConflict) => ok(await db.from(table).upsert(row, { onConflict }));
export const edit = async (table, id, row) => ok(await db.from(table).update(row).eq('id', id));
export const remove = async (table, id) => ok(await db.from(table).delete().eq('id', id));
/** Takes out again what was just typed in. An expense that an email has joined by now is that email's payment as well, so it stays. */
export const unadd = async (table, ids) => {
  const mine = db.from(table).delete().in('id', ids), gone = ok(await (table === 'money' ? mine.eq('source', '') : mine).select('id'));
  if (table === 'money' && gone.length < ids.length && ok(await db.from(table).select('id').in('id', ids)).length) throw new Error('your email has that payment too now, so it stays. If it isn’t yours, delete it in the list.');
};
/** One row as it is right now, or null. */
export const one = async (table, match) => ok(await db.from(table).select('*').match(match).limit(1))[0] ?? null;
/** Writes a page only if its text is still the one that was read. False means someone else was quicker. */
export const swapPage = async (page, was, body, { title = null, icon = null, slug = null } = {}) => ok(await db.rpc('swap_page', { page, was, body, title, icon, slug }));

/** A list in full. The database hands out at most 1,000 rows at a time and doesn't say when there were more. */
const whole = async (make) => {
  const data = [];
  for (let from = 0; ; from += 1000) {
    const r = await make().order('id').range(from, from + 999); if (r.error) return r;
    data.push(...r.data); if (r.data.length < 1000) return { data };
  }
};

/** The latest changes that still stand, newest first. Those of a bank statement are left to `statement`. */
const changes = (n, gone) => { const q = db.from('changes').select('id,at,actor,tbl,op,after,before').eq('undone', false).neq('actor', 'statement'); return (gone ? q.eq('op', 'delete') : q).order('id', { ascending: false }).limit(n); };
export const history = async (n, gone) => ok(await changes(n, gone));
/** The latest bank statement. It arrives as hundreds of changes of one moment, which are told as one. */
const statement = async () => {
  const last = ok(await db.from('changes').select('id,at').eq('undone', false).eq('actor', 'statement').order('id', { ascending: false }).limit(1))[0];
  if (!last) return null;
  const { count, error } = await db.from('changes').select('id', { count: 'exact', head: true }).eq('undone', false).eq('actor', 'statement').eq('at', last.at).eq('tbl', 'money').eq('op', 'insert');
  if (error) throw new Error(error.message);
  return { ...last, payments: count ?? 0 };
};
/**
 * Takes back the save that gave a row these values, and what the database changed by itself along with it: all of that carries the same moment.
 * The row itself comes last, so a try that breaks off halfway can be repeated.
 */
export const takeBack = async (tbl, id, now) => {
  const undo = (c) => rpc('undo_change', { change: c.id });
  for (const n of [20, 100, 1000]) {
    const list = await history(n), mine = list.find((c) => c.tbl === tbl && (c.after ?? c.before).id === id && c.actor !== 'email'); // what an email has added since stays
    if (list.length === n && (!mine || list.at(-1).at === mine.at)) continue; // part of it may be further back
    if (mine?.op !== 'update' || Object.entries(now).some(([k, v]) => mine.after[k] !== v) || Object.entries(now).every(([k, v]) => mine.before[k] === v)) break; // a newer save, or one of something else
    await Promise.all(list.filter((x) => x.at === mine.at && x.actor === mine.actor && x !== mine).map(undo));
    const r = await undo(mine); if (r !== 'undone') throw new Error(r);
    return;
  }
  throw new Error('it was changed again since then. Undo that first, in Setup.');
};

const missing = (r) => ['PGRST205', '42P01'].includes(r.error?.code);
const linked = async () => {
  const of = (cols) => db.from('devices').select(cols).order('created_at'), base = 'id,name,scope,created_at,last_used,revoked', r = await of(`${base},opens`);
  return r.error?.code === '42703' ? of(base) : r; // a database without the newest column still opens the page
};
/** What may use the hub besides this page, and when it last did. Small, so an open page can ask often. */
export const devices = async () => ok(await linked());

/** The number of the latest change, from any device. Tiny, so an open page can ask often. */
export const newest = async () => ok(await db.from('changes').select('id').eq('undone', false).order('id', { ascending: false }).limit(1))[0]?.id ?? 0;

export const load = async () => {
  // Asked first: something saved while the tables are on their way may be missing from them, and then the next look must find a newer number.
  const d = today(), upTo = await newest();
  const q = {
    // Without the routes, which are long. A run's page asks for its own.
    workouts: whole(() => db.from('workouts').select('id,key,title,started,ended,note,exercises,source').order('started', { ascending: false })),
    foods: whole(() => db.from('foods').select('*').gte('day', shift(d, -60)).order('eaten_at')),
    meals: db.from('meals').select('*').order('name'),
    measures: whole(() => db.from('measures').select('*').gte('day', shift(d, -400)).order('day', { ascending: false })),
    habits: whole(() => db.from('habit_days').select('*').gte('day', shift(d, -190)).lte('day', d).order('day', { ascending: false }).order('habit')),
    earlier: whole(() => db.from('habit_days').select('day,habit').lt('day', shift(d, -190)).order('day').order('habit')), // only for the days shown up, which never start again
    goals: db.from('goals').select('*').order('created_at'),
    items: whole(() => db.from('items').select('*').order('created_at', { ascending: false })),
    money: whole(() => db.from('money').select('*').gte('day', since(d)).order('day', { ascending: false })),
    budgets: db.from('budgets').select('*').order('category'),
    studies: whole(() => db.from('studies').select('*').gte('day', shift(d, -400)).order('day', { ascending: false })),
    pages: db.from('pages').select('*').order('title'),
    people: db.from('people').select('*').order('name'),
    reels: whole(() => db.from('reels').select('id,key,link,creator,came,at,state,note,category,title,summary,points,steps,things,fits,suits,next,doubts,tags,also,used').order('at', { ascending: false })), // what was said in them is long, so library.jsx asks for that
    targets: db.from('targets').select('*'),
    plan: db.from('gym_plan').select('at,note,days'),
    asked: db.from('plan_changes').select('*').order('made'),
    devices: linked(),
    changes: changes(30),
  };
  // These are newer than the rest, so the page also opens while the database doesn't have them yet.
  const late = (k, r) => (['plan', 'asked', 'budgets', 'studies', 'pages', 'reels'].includes(k) && missing(r) ? [] : ok(r));
  const [bank, ...rows] = await Promise.all([statement(), ...Object.entries(q).map(async ([k, v]) => [k, late(k, await v)])]);
  const got = Object.fromEntries(rows); got.statement = bank;
  got.targets = Object.fromEntries(got.targets.map((t) => [t.key, Number(t.value)])); got.upTo = upTo; got.at = Date.now(); // so that it's known how old a time in it was
  return got;
};

/** The brain: the rules, and what Jarvis remembers. With {forget: [ref]} it forgets those first. */
export const brain = async (body = {}) => {
  const { data } = await db.auth.getSession();
  const r = await fetch(at('/know'), { method: 'POST', headers: { authorization: `Bearer ${data.session?.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error(r.status === 404 ? 'The server doesn’t have this part yet.' : j?.error ?? 'No connection right now.');
  return j;
};
/** Questions to the AI today, for each device. */
export const used = async () => ok(await db.from('ai_usage').select('device, calls, failed').eq('day', today()).eq('kind', 'all').order('calls', { ascending: false }));

/** Everything, page by page, for a backup file. */
export const everything = async () => {
  // the server's own copy has every table, what the coach goes by and what Jarvis remembers; one from before it could do that is read table by table
  const { data } = await db.auth.getSession(), whole = await fetch(at('/export'), { headers: { authorization: `Bearer ${data.session?.access_token}` } }).catch(() => null);
  if (whole?.ok) return whole.json();
  const out = { saved: new Date().toISOString() };
  for (const t of ['workouts', 'foods', 'meals', 'measures', 'habits', 'goals', 'items', 'money', 'merchants', 'budgets', 'studies', 'pages', 'people', 'reels', 'targets', 'plan_changes', 'coach', 'coach_notes']) {
    out[t] = [];
    for (let from = 0; ; from += 1000) {
      const r = await db.from(t).select('*').order(t === 'coach_notes' ? 'workout' : 'id').range(from, from + 999);
      if (['merchants', 'reels'].includes(t) && missing(r)) break; // the newest table, which the database may not have yet
      const page = ok(r); out[t].push(...page);
      if (page.length < 1000) break;
    }
  }
  return out;
};

export const routeOf = async (id) => ok(await db.from('workouts').select('route').eq('id', id))[0]?.route ?? '';

/** One line to the coach. {} gives the talk so far, {say} an answer, {new: true} a fresh talk, {about: key} a comment on one workout. */
export const coach = async (body) => {
  const { data } = await db.auth.getSession();
  const r = await fetch(at('/coach'), { method: 'POST', headers: { authorization: `Bearer ${data.session?.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  const j = await r?.json().catch(() => null);
  if (!r?.ok || !j) throw new Error(j?.error ?? 'The coach can’t be reached. Check your connection.');
  return j;
};
