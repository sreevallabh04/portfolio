/**
 * The site's AI helper. The key and the prompts stay on the server, in
 * netlify/functions/chat.mjs, so nothing secret reaches the browser.
 */
export const isAiConfigured = true;

export const askAI = async (body) => {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`AI error ${res.status}`);
  return (await res.json()).text;
};

const extractJson = (text) => {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Model did not return JSON');
  return JSON.parse(match[0]);
};

/** Given a draft, suggests a title, excerpt and tags. It doesn't write the post. */
export const suggestPostMeta = async ({ title, content }) => {
  const parsed = extractJson(await askAI({ post: { title, content } }));

  return {
    title: typeof parsed.title === 'string' ? parsed.title.trim() : '',
    excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt.trim().slice(0, 240) : '',
    tags: Array.isArray(parsed.tags)
      ? parsed.tags.filter((t) => typeof t === 'string').map((t) => t.toLowerCase().trim()).slice(0, 4)
      : [],
  };
};
