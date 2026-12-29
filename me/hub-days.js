// Days as plain text, so nothing shifts with the time zone of the device.
export const shift = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);

const two = (n) => String(n).padStart(2, '0'), real = (t) => { const x = new Date(t); return !Number.isNaN(+x) && x.toISOString().slice(0, 10) === t ? t : null; };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DATES = [[new RegExp(String.raw`\b(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?${MONTH}\b(?:\s+(20\d\d))?`, 'i'), 1, 2], [new RegExp(String.raw`\b(?:on\s+)?${MONTH}\s+(\d{1,2})(?:st|nd|rd|th)?\b(?![,.]\d|\s*(?:k\b|₹|rs\b|inr\b))(?:\s+(20\d\d))?`, 'i'), 2, 1]];
const SLASH = [/(?<![\d/])(?:on\s+)?(\d{1,2})\/(\d{1,2})(?:\/(20\d\d))?(?![\d/]|\s*(?:kg|g|l|lit|plate|dozen)\w*\b)/i, 1, 2];

/**
 * A date written in a line: "5th jan", "jan 5", "24/12". Gives the words that say it and the days it can mean, the one
 * nearest to d first, or null when there is none. Without a year, "28 dec" in January was last week and "5 jan" in
 * December is still to come. A day that doesn't exist gives no days.
 */
export function dateIn(line, d, slash = true) {
  for (const [re, at, of] of slash ? [...DATES, SLASH] : DATES) {
    const m = line.match(re); if (!m) continue;
    const month = Number(m[of]) || MONTHS.indexOf(m[of].slice(0, 3).toLowerCase()) + 1, far = (t) => Math.abs(Date.parse(t) - Date.parse(d)), on = (y) => real(`${y}-${two(month)}-${two(m[at])}`), y = Number(d.slice(0, 4));
    return { said: m[0], days: (m[3] ? [on(Number(m[3]))] : [on(y - 1), on(y), on(y + 1)]).filter(Boolean).sort((a, b) => far(a) - far(b)) };
  }
  return null;
}
/** "The 5th": the last one that has been (way -1) or the next one (way 1), counting today. Months without that day are skipped. */
export function the(n, d, way) {
  for (let i = 0, y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)); i < 13; i++, m += way) {
    if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
    const t = real(`${y}-${two(m)}-${two(n)}`); if (t && (way < 0 ? t <= d : t >= d)) return t;
  }
  return null;
}
