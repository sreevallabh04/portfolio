import { supabase } from '@/lib/supabase';

/**
 * A visitor's own chat. The tables are locked, so all of it goes through three
 * functions in the database, which know a chat only by its id. No answer
 * within five seconds counts as none, so the AI can go on without it.
 */
const ask = async (name, args) => {
  let timer;
  const late = new Promise((done) => {
    timer = setTimeout(done, 5000, { error: new Error('The database did not answer') });
  });
  const { data, error } = await Promise.race([supabase.rpc(name, args), late]);
  clearTimeout(timer);
  if (error) throw error;
  return data;
};

/** Opens a chat and gives back its id. */
export const openChat = () => ask('open_chat', { visitor: 'Visitor' });

/** Keeps a message: { id, owner }, where owner says whether Sreevallabh has joined. Null when the chat was closed. */
export const sayInChat = (chat, said, byAI = false) => ask('say_in_chat', { chat, said, by_ai: byAI });

/** The chat so far: { owner, messages }. Null when there is no such chat. */
export const readChat = (chat) => ask('read_chat', { chat });
