import { createClient } from '@supabase/supabase-js';
import { shift } from './hub-days.js';

const url = import.meta.env.VITE_HUB_URL;
const key = import.meta.env.VITE_HUB_KEY;
export const configured = Boolean(url && key);
export const server = `${url}/functions/v1/hub`;
// The key is public by design. The database itself lets in one signed-in account and nobody else.
// Nothing it answers is kept in the browser's cache, where it would outlive signing out.
export const db = configured ? createClient(url, key, { auth: { flowType: 'pkce', storageKey: 'hub' }, global: { fetch: (to, how) => fetch(to, { ...how, cache: 'no-store' }) } }) : null;
/** Signs out this browser only, and leaves nothing of this page behind, even when the server can't be reached. */
export const leave = async () => {
  await Promise.race([db.auth.signOut({ scope: 'local' }).catch(() => {}), new Promise((done) => { setTimeout(done, 4000); })]);
  ['hub', 'hub-code-verifier', 'hub-user', 'focus'].forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); window.location.replace('/me/');
};

const ZONE = 'Asia/Kolkata';
/** The day in India at a moment. Cutting it out of the text would give the day before for anything done before 5:30 in the morning. */
export const dayAt = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date(at));
export const today = () => dayAt(Date.now());
export { shift };
export const nowIs = () => new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(new Date());
export const pretty = (day, o = { day: 'numeric', month: 'short' }) => new Date(day.slice(0, 10)).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

export const plain = (message) => (/failed to fetch|networkerror|load failed/i.test(message) ? 'No connection right now.' : message);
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

/** The latest changes that still stand, newest first. */
const changes = (n, gone) => { const q = db.from('changes').select('id,at,actor,tbl,op,after,before').eq('undone', false); return (gone ? q.eq('op', 'delete') : q).order('id', { ascending: false }).limit(n); };
export const history = async (n, gone) => ok(await changes(n, gone));

export const load = async () => {
  const d = today();
  const q = {
    // Without the routes, which are long. A run's page asks for its own.
    workouts: whole(() => db.from('workouts').select('id,key,title,started,ended,note,exercises,source').order('started', { ascending: false })),
    foods: whole(() => db.from('foods').select('*').gte('day', shift(d, -60)).order('eaten_at')),
    meals: db.from('meals').select('*').order('name'),
    measures: whole(() => db.from('measures').select('*').gte('day', shift(d, -400)).order('day', { ascending: false })),
    habits: whole(() => db.from('habits').select('*').gte('day', shift(d, -190)).order('day', { ascending: false })),
    earlier: whole(() => db.from('habits').select('day,habit').lt('day', shift(d, -190))), // only for the days shown up, which never start again
    goals: db.from('goals').select('*').order('created_at'),
    items: whole(() => db.from('items').select('*').order('created_at', { ascending: false })),
    money: whole(() => db.from('money').select('*').gte('day', shift(d, -400)).order('day', { ascending: false })),
    budgets: db.from('budgets').select('*').order('category'),
    studies: whole(() => db.from('studies').select('*').gte('day', shift(d, -400)).order('day', { ascending: false })),
    pages: db.from('pages').select('*').order('title'),
    people: db.from('people').select('*').order('name'),
    targets: db.from('targets').select('*'),
    plan: db.from('gym_plan').select('at,note,days'),
    asked: db.from('plan_changes').select('*').order('made'),
    devices: db.from('devices').select('id,name,scope,created_at,last_used,revoked').order('created_at'),
    changes: changes(30),
  };
  // These are newer than the rest, so the page also opens while the database doesn't have them yet.
  const late = (k, r) => (['plan', 'asked', 'budgets', 'studies', 'pages'].includes(k) && ['PGRST205', '42P01'].includes(r.error?.code) ? [] : ok(r));
  const got = Object.fromEntries(await Promise.all(Object.entries(q).map(async ([k, v]) => [k, late(k, await v)])));
  got.targets = Object.fromEntries(got.targets.map((t) => [t.key, Number(t.value)]));
  return got;
};

/** The number of the latest change, from any device. Tiny, so an open page can ask often. */
export const newest = async () => ok(await db.from('changes').select('id').eq('undone', false).order('id', { ascending: false }).limit(1))[0]?.id ?? 0;

/** Everything, page by page, for a backup file. */
export const everything = async () => {
  const out = { saved: new Date().toISOString() };
  for (const t of ['workouts', 'foods', 'meals', 'measures', 'habits', 'goals', 'items', 'money', 'budgets', 'studies', 'pages', 'people', 'targets', 'plan_changes', 'coach', 'coach_notes']) {
    out[t] = [];
    for (let from = 0; ; from += 1000) {
      const page = ok(await db.from(t).select('*').order(t === 'coach_notes' ? 'workout' : 'id').range(from, from + 999));
      out[t].push(...page);
      if (page.length < 1000) break;
    }
  }
  return out;
};

export const routeOf = async (id) => ok(await db.from('workouts').select('route').eq('id', id))[0]?.route ?? '';

/** One line to the coach. {} gives the talk so far, {say} an answer, {new: true} a fresh talk, {about: key} a comment on one workout. */
export const coach = async (body) => {
  const { data } = await db.auth.getSession();
  const r = await fetch(`${server}/coach`, { method: 'POST', headers: { authorization: `Bearer ${data.session?.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  const j = await r?.json().catch(() => null);
  if (!r?.ok || !j) throw new Error(j?.error ?? 'The coach can’t be reached. Check your connection.');
  return j;
};
