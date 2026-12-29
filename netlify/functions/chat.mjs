import { SYSTEM_PROMPT } from '../../src/lib/knowledgeBase.js';

/**
 * The site's AI calls, with the Groq key kept on the server (GROQ_API_KEY in Netlify's settings, without VITE_).
 * The prompts live here too, so this can't be used as a free general-purpose AI by strangers.
 */
export const config = { path: '/api/chat', method: 'POST', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };

const PROMPT = (title, content) => `You are helping tag a personal blog post for an AI engineer's portfolio.

Return ONLY a JSON object, no prose, no code fences, with exactly these keys:
  "title"   - a short, specific title (reuse the given one if it is already good)
  "excerpt" - one or two plain sentences, max 200 characters, no marketing voice
  "tags"    - 2 to 4 lowercase topic tags as an array of strings

Existing title: ${title || '(none)'}

Post:
${content.slice(0, 6000)}`;

// Groq retires models now and then (llama-3.3-70b went that way), so there is a second one to ask.
const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export default async (req) => {
  const key = process.env.GROQ_API_KEY;
  if (!key) return reply(503, { error: 'Chat is switched off.' });
  const body = await req.json().catch(() => null);
  let messages;
  if (typeof body?.post?.content === 'string') {
    messages = [{ role: 'user', content: PROMPT(String(body.post.title ?? '').slice(0, 200), body.post.content) }];
  } else {
    const said = (Array.isArray(body?.messages) ? body.messages : [])
      .filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string')
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
    if (said.at(-1)?.role !== 'user') return reply(400, { error: 'Nothing to answer.' });
    messages = [{ role: 'system', content: SYSTEM_PROMPT }, ...said];
  }
  for (const model of MODELS) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, temperature: 0.7, max_completion_tokens: 1000, top_p: 0.9, reasoning_effort: 'low', include_reasoning: false }),
    }).catch(() => null);
    const text = r?.ok ? (await r.json().catch(() => null))?.choices?.[0]?.message?.content?.trim() : '';
    if (text) return reply(200, { text });
  }
  return reply(502, { error: 'The AI service did not answer.' });
};
