// Reads the runs Ballast records. The same sums as Track.kt in the app, so both show the same numbers.
const RAD = Math.PI / 180;
const metres = (a, b) => {
  const p = ((b.lat - a.lat) * RAD) / 2, q = ((b.lon - a.lon) * RAD) / 2;
  const h = Math.sin(p) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(q) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
};

/** "1;start;letters" to points: seconds since the start, place, height, and whether a pause came first. */
export function read(s) {
  const [kind, , ...rest] = (s || '').split(';'), t = rest.join(';');
  if (kind !== '1' || !t) return [];
  let i = 0; const was = [0, 0, 0, 0], out = [];
  const next = () => { let v = 0, by = 1, b; do { b = t.charCodeAt(i++) - 63; if (!(b >= 0)) throw new Error('This run can’t be read.'); v += (b & 0x1f) * by; by *= 32; } while (b >= 0x20); return v % 2 ? -(v + 1) / 2 : v / 2; };
  while (i < t.length) { for (let k = 0; k < 4; k++) was[k] += next(); out.push({ lat: was[0] / 1e5, lon: was[1] / 1e5, s: was[2], ele: was[3], gap: next() === 1 }); }
  return out;
}

/** Distance and moving time from the start to every point. Standing still and pauses don't count. */
function sums(f) {
  const d = [0], t = [0];
  for (let i = 1; i < f.length; i++) {
    const m = f[i].gap ? 0 : metres(f[i - 1], f[i]), s = f[i].s - f[i - 1].s;
    d.push(d[i - 1] + m); t.push(t[i - 1] + (!f[i].gap && s > 0 && m / s >= 0.5 ? s : 0));
  }
  return [d, t];
}

export function climb(f) {
  if (f.length < 10) return 0;
  const s = f.map((_, i) => { const w = f.slice(Math.max(0, i - 7), i + 8); return w.reduce((n, x) => n + x.ele, 0) / w.length; });
  let low = s[0], up = 0;
  for (const e of s) { if (e < low) low = e; else if (e - low >= 3) { up += e - low; low = e; } }
  return up;
}

export function facts(f) {
  if (f.length < 2) return { km: 0, sec: 0, up: 0, splits: [], marks: [] };
  const [d, t] = sums(f), splits = [], marks = []; let from = 0, t0 = 0, d0 = 0;
  for (let i = 1; i < f.length; i++) while (d[i] - d0 >= 1000) {
    const part = d[i] > d[i - 1] ? (d0 + 1000 - d[i - 1]) / (d[i] - d[i - 1]) : 1, at = t[i - 1] + (t[i] - t[i - 1]) * part;
    splits.push({ km: 1, sec: at - t0, up: climb(f.slice(from, i + 1)) }); marks.push(f[i]); from = i; t0 = at; d0 += 1000;
  }
  if (d.at(-1) - d0 >= 50) splits.push({ km: (d.at(-1) - d0) / 1000, sec: t.at(-1) - t0, up: climb(f.slice(from)) });
  return { km: d.at(-1) / 1000, sec: t.at(-1), up: climb(f), splits, marks };
}

/** The route as line pieces that fit a box, one piece per stretch without a pause. North is up. */
export function draw(f, w, h, pad = 18) {
  const lat = f.map((p) => p.lat), lon = f.map((p) => p.lon), mid = Math.cos(((Math.min(...lat) + Math.max(...lat)) / 2) * RAD);
  const x0 = Math.min(...lon), y1 = Math.max(...lat), wide = (Math.max(...lon) - x0) * mid || 1e-6, tall = y1 - Math.min(...lat) || 1e-6;
  const k = Math.min((w - 2 * pad) / wide, (h - 2 * pad) / tall), ox = (w - wide * k) / 2, oy = (h - tall * k) / 2;
  const at = (p) => [ox + (p.lon - x0) * mid * k, oy + (y1 - p.lat) * k], pieces = [[]];
  f.forEach((p) => { if (p.gap && pieces.at(-1).length) pieces.push([]); pieces.at(-1).push(at(p).map((n) => n.toFixed(1)).join(',')); });
  return { pieces: pieces.map((p) => p.join(' ')), at };
}

export const clock = (sec) => { const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`; };
export const pace = (sec, km) => (km > 0 && sec > 0 ? `${clock(sec / km)} /km` : '');
