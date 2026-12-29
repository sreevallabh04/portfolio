import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_HUB_URL;
const key = import.meta.env.VITE_HUB_KEY;
export const configured = Boolean(url && key);
export const server = `${url}/functions/v1/hub`;
// The key is public by design. The database itself lets in one signed-in account and nobody else.
export const db = configured ? createClient(url, key, { auth: { flowType: 'pkce', storageKey: 'hub' } }) : null;

const ZONE = 'Asia/Kolkata';
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date());
export const shift = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const pretty = (day, o = { day: 'numeric', month: 'short' }) => new Date(day.slice(0, 10)).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

const ok = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
export const rpc = async (name, args) => ok(await db.rpc(name, args));
export const add = async (table, row) => ok(await db.from(table).insert(row));
export const put = async (table, row, onConflict) => ok(await db.from(table).upsert(row, { onConflict }));
export const edit = async (table, id, row) => ok(await db.from(table).update(row).eq('id', id));
export const remove = async (table, id) => ok(await db.from(table).delete().eq('id', id));

export const load = async () => {
  const d = today();
  const q = {
    workouts: db.from('workouts').select('*').order('started', { ascending: false }),
    foods: db.from('foods').select('*').gte('day', shift(d, -60)).order('eaten_at'),
    meals: db.from('meals').select('*').order('name'),
    measures: db.from('measures').select('*').gte('day', shift(d, -400)).order('day', { ascending: false }),
    habits: db.from('habits').select('*').gte('day', shift(d, -190)).order('day', { ascending: false }),
    goals: db.from('goals').select('*').order('created_at'),
    items: db.from('items').select('*').order('created_at', { ascending: false }),
    money: db.from('money').select('*').gte('day', shift(d, -190)).order('day', { ascending: false }),
    people: db.from('people').select('*').order('name'),
    targets: db.from('targets').select('*'),
    devices: db.from('devices').select('id,name,scope,created_at,last_used,revoked').order('created_at'),
    changes: db.from('changes').select('id,at,actor,tbl,op,after,before').eq('undone', false).order('id', { ascending: false }).limit(30),
  };
  const got = Object.fromEntries(await Promise.all(Object.entries(q).map(async ([k, v]) => [k, ok(await v)])));
  got.targets = Object.fromEntries(got.targets.map((t) => [t.key, Number(t.value)]));
  return got;
};

/** Everything, page by page, for a backup file. */
export const everything = async () => {
  const out = { saved: new Date().toISOString() };
  for (const t of ['workouts', 'foods', 'meals', 'measures', 'habits', 'goals', 'items', 'money', 'people', 'targets']) {
    out[t] = [];
    for (let from = 0; ; from += 1000) {
      const page = ok(await db.from(t).select('*').order('id').range(from, from + 999));
      out[t].push(...page);
      if (page.length < 1000) break;
    }
  }
  return out;
};
