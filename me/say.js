// "gym at 8, call Sam tomorrow at 9:30pm, plan the launch" becomes three tasks, right on this page.
import { dateIn, shift, the } from './hub-days.js';

const NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const two = (n) => String(n).padStart(2, '0');

/** Without am or pm: 1 to 6 is the afternoon, and later hours are the next time that clock comes round. */
function hour(h, half, today, now) {
  if (half) return { h: (h % 12) + (half[0] === 'p' ? 12 : 0), sure: true };
  if (h > 12 || h === 0) return { h, sure: true };
  if (h === 12) return { h, sure: false };
  return { h: h <= 6 || (today && h <= Number(now.slice(0, 2))) ? h + 12 : h, sure: false };
}
export function tasks(line, d, now) {
  // The comma in "rent 9,000" is part of the number. The one in "gym at 8,10 push ups" isn't.
  return line.split(/(?:(?<!\d),|,(?!(?:\d{2},)*\d{3}(?!\d))|[;\n])+|\s+then\s+/i).map((part) => {
    let t = ` ${part.trim()} `, day = d, time = null, sure = true; if (!t.trim()) return null;
    const cut = (re) => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
    if (cut(/\s(?:tomorrow|tmrw|tmr)\s/i)) day = shift(d, 1);
    else if (!cut(/\stoday\s/i)) {
      // "5th jan" and "on 5th" are the next such day. "3/4" is only a date after a word like "on".
      const date = dateIn(t, d, /\s(?:on|by|before)\s+\d{1,2}\/\d{1,2}/i.test(t)), next = date?.days.filter((x) => x >= d).sort()[0], nth = !date && t.match(/\s(?:on|by|before)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)(?=\s)(?!\s+(?:floor|class|main|cross|street|avenue|block|phase|stage|sector)\b)/i);
      if (next) { t = t.replace(date.said, ' ').replace(/\s(?:on|by|before)\s*$/i, ' '); day = next; } else if (nth) { t = t.replace(nth[0], ' '); day = the(Number(nth[1]), d, 1) ?? d; }
      const m = !next && !nth && cut(/\s(?:on\s+|next\s+|this\s+)?(sun|mon|tue|tues|wed|wednes|thu|thur|thurs|fri|sat|satur)(?:day)?\s/i);
      if (m) { const want = NAMES.findIndex((n) => n.startsWith(m[1].toLowerCase().slice(0, 3))); day = shift(d, (want - new Date(d).getUTCDay() + 7) % 7 || 7); }
    }
    const m = cut(/\s(?:at|@|by)\s*(\d{1,2})(?:[:.](\d\d))?\s*([ap]\.?m\.?)?\s/i) ?? cut(/\s(\d{1,2})(?:[:.](\d\d))?\s*([ap]\.?m\.?)\s/i) ?? cut(/\s(\d{1,2}):(\d\d)()\s/);
    if (m && +m[1] < 24 && +(m[2] ?? 0) < 60) { const x = hour(+m[1], m[3]?.toLowerCase(), day === d, now); time = `${two(x.h)}:${m[2] ?? '00'}`; sure = x.sure; }
    const title = t.replace(/\s+/g, ' ').trim().replace(/^(?:to|and|i need to|i have to|remind me to)\s+/i, '');
    return title && { title: title[0].toUpperCase() + title.slice(1), day, time, sure };
  }).filter(Boolean).slice(0, 12);
}
/** Swaps morning and evening, for a guess that went the wrong way. */
export const flip = (t) => ({ ...t, time: `${two((Number(t.time.slice(0, 2)) + 12) % 24)}:${t.time.slice(3)}`, sure: true });

/** Food, body numbers, runs, money, changes to the plan and questions need the coach, not a task. */
export const forCoach = (line) => /\?\s*$/.test(line) || /^\s*(how|what|why|when|which|should|can|could|is|am|are|do|does|did|i can.?t|i cannot|skip|swap|move|change|make|log|ate|had|i (ate|had|ran|did|weigh|slept)|ran|slept|weighed)\b/i.test(line) || /\b\d+\s*(kcal|calories|eggs?|rotis?|kg|km)\b/i.test(line);
