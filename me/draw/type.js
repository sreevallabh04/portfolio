// How wide a text comes out in Figtree, without asking the browser: the same answer in a test, on the tablet and before the font has loaded.
const W4 = [25, 30, 32, 63, 56, 79, 64, 20, 35, 35, 48, 62, 23, 42, 21, 39, 64, 41, 56, 54, 62, 58, 57, 54, 61, 57, 25, 26, 62, 62, 62, 50, 99, 68, 61, 72, 69, 59, 54, 76, 75, 27, 52, 61, 52, 85, 77, 78, 58, 78, 63, 61, 55, 71, 69, 96, 61, 60, 64, 32, 39, 32, 55, 44, 22, 51, 59, 54, 59, 55, 37, 59, 56, 23, 27, 49, 22, 85, 56, 58, 59, 58, 34, 47, 38, 56, 52, 78, 48, 53, 49, 39, 26, 39, 57];
const W6 = [24, 31, 38, 63, 56, 80, 65, 23, 37, 37, 49, 63, 25, 41, 23, 42, 65, 42, 57, 55, 63, 58, 57, 55, 61, 57, 28, 29, 63, 63, 63, 51, 99, 70, 61, 72, 70, 59, 55, 75, 75, 28, 54, 64, 53, 85, 77, 78, 59, 79, 64, 61, 57, 71, 71, 98, 65, 63, 64, 34, 42, 34, 57, 44, 25, 52, 59, 54, 59, 55, 38, 60, 57, 25, 28, 52, 24, 86, 56, 58, 60, 59, 36, 47, 39, 56, 54, 82, 51, 56, 48, 39, 26, 39, 63];
const REST = { '\u00a0': 25, '₹': 50, '–': 55, '−': 63, '’': 20, '‘': 20, '“': 34, '”': 34, '…': 67, '°': 37, '·': 26, '→': 100, '×': 63 };
let ctx; const asked = new Map();
/** A letter that isn't in the table: the browser knows, and without one it's taken to be a wide one. */
const other = (c, weight) => { const k = weight + c; if (asked.has(k)) return asked.get(k); let v = /\p{M}/u.test(c) ? 0 : 72; if (typeof document !== 'undefined') { ctx ??= document.createElement('canvas').getContext('2d'); if (ctx) { ctx.font = `${weight} 100px Figtree, system-ui, sans-serif`; v = ctx.measureText(c).width; } } asked.set(k, v); return v; };
/** The width in pixels. A little more than it is, never less. Light text is as wide as normal text. */
export const wide = (text, size, weight = 400) => { let n = 0; for (const c of text) { const i = c.charCodeAt(0) - 32; n += c.length === 1 && i >= 0 && i < 95 ? (weight >= 550 ? W6 : W4)[i] : REST[c] ?? other(c, weight); } return (n * size * 1.01) / 100 + 1; };
/** A text in lines that fit, as even as they can be. Null when it takes more than `most` lines. */
export function lines(text, size, weight, width, most = 2) {
  const words = String(text).split(' ').filter(Boolean); if (!words.length) return ['']; if (wide(text, size, weight) <= width) return [text];
  const fill = (w) => { const out = [words[0]]; for (const x of words.slice(1)) { const t = `${out.at(-1)} ${x}`; if (wide(t, size, weight) <= w) out[out.length - 1] = t; else out.push(x); } return out; };
  const first = fill(width); if (first.length > most || first.some((l) => wide(l, size, weight) > width)) return null;
  // The narrowest width that needs no more lines makes them about the same length.
  let lo = width / 2, hi = width; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2, l = fill(m); if (l.length <= first.length && l.every((x) => wide(x, size, weight) <= m)) hi = m; else lo = m; } return fill(hi);
}
