// The small lights that move over a drawing: packets on a line, coins that fall, rain. One canvas, few dots, each a ready-made picture,
// and only the spots where something was are wiped. It also counts the frames.
const HUE = { mint: '94,234,212', sky: '124,195,245', gold: '245,204,104', rose: '255,154,146', ink: '230,244,243', dim: '127,154,166' }, S = 26, made = new Map();
function sprite(kind, tone) {
  const key = kind + tone; if (made.has(key)) return made.get(key); const c = document.createElement('canvas'), g = c.getContext('2d'), rgb = HUE[tone] ?? HUE.mint; c.width = S; c.height = S; const m = S / 2;
  if (kind === 'coin') { g.fillStyle = '#2a2614'; g.strokeStyle = `rgb(${HUE.gold})`; g.lineWidth = 1.8; g.beginPath(); g.arc(m, m, 8, 0, 7); g.fill(); g.stroke(); g.fillStyle = `rgba(${HUE.gold},.3)`; g.fill(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(m - 3, m - 3.6); g.lineTo(m + 3, m - 3.6); g.moveTo(m - 3, m - 1); g.lineTo(m + 3, m - 1); g.moveTo(m - 1, m - 3.6); g.quadraticCurveTo(m + 3.4, m - 2, m - 2, m + 1); g.lineTo(m + 1.8, m + 4.4); g.stroke(); }
  else if (kind === 'rain') { g.strokeStyle = `rgba(${HUE.sky},.85)`; g.lineWidth = 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(m + 1.5, m - 7); g.lineTo(m - 1.5, m + 7); g.stroke(); }
  else { const r = g.createRadialGradient(m, m, 0, m, m, m); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.2, `rgba(${rgb},.95)`); r.addColorStop(0.42, `rgba(${rgb},.32)`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, S, S); if (kind === 'spark') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(m, 5); g.lineTo(m, S - 5); g.moveTo(5, m); g.lineTo(S - 5, m); g.stroke(); } }
  made.set(key, c); return c;
}
const bez = ([a, b, c, d], t) => { const m = 1 - t, f = (k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]; return [f(0), f(1)]; };
/** The same number for the same grain every time, so that nothing jumps when the drawing changes. */
const any = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** What one source has in the air at time t (seconds): [x, y, alpha, size] for each grain. */
function grains(i, t, out) {
  if (i.t === 'link') { const c = i.c, len = Math.hypot(c[3][0] - c[0][0], c[3][1] - c[0][1]) + 20, n = Math.max(1, Math.min(4, Math.round(len / 95))), time = Math.max(1.1, len / 105); for (let k = 0; k < n; k++) { const q = (t / time + k / n) % 1, fade = Math.min(1, q * 6, (1 - q) * 6) * (i.hot ? 1 : 0.3); for (let j = 0; j < 3; j++) { const at = q - j * 0.022; if (at > 0) { const [x, y] = bez(c, at); out.push([x, y, fade * [1, 0.45, 0.2][j], [0.9, 0.7, 0.55][j]]); } } } }
  else if (i.t === 'web') { const n = i.hot ? 5 : 2, time = 1.15; for (let k = 0; k < n; k++) { const u = t / time + k / n, turn = Math.floor(u), q = u - turn, a = i.a[Math.floor(any(turn * 7 + k) * i.a.length)], b = i.b[Math.floor(any(turn * 13 + k + 5) * i.b.length)]; out.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, Math.min(1, q * 5, (1 - q) * 5) * (i.hot ? 1 : 0.35), 0.7]); } }
  else if (i.kind === 'rain') { const [x, y, w, h] = i.o ? [i.o.x, i.o.y + i.o.h * 0.7, i.o.w, i.o.h] : [(i.a ?? i.b)[0] - 60, (i.a ?? i.b)[1], 120, 160]; for (let k = 0; k < 16; k++) { const u = t / 0.9 + any(k), turn = Math.floor(u), q = u - turn; out.push([x + w * (0.12 + 0.76 * any(k * 3 + turn)) - q * 14, y + q * Math.max(90, h), Math.min(1, q * 6, (1 - q) * 3) * 0.8, 1]); } }
  else if (i.a && i.b) { const n = 5; for (let k = 0; k < n; k++) { const q = (t / 1.9 + k / n) % 1, lift = Math.min(160, Math.abs(i.b[0] - i.a[0]) * 0.35 + 30); out.push([i.a[0] + (i.b[0] - i.a[0]) * q, i.a[1] + (i.b[1] - i.a[1]) * q - lift * 4 * q * (1 - q), Math.min(1, q * 6, (1 - q) * 6), 1]); } }
  else if (i.b && i.kind === 'coin') { for (let k = 0; k < 6; k++) { const u = t / 2.4 + k / 6, turn = Math.floor(u), q = u - turn, w = Math.min(i.b[2] * 0.42, 130); out.push([i.b[0] + (any(turn * 5 + k) - 0.5) * 2 * w, i.b[1] - (1 - q * q) * Math.min(i.b[3] * 0.9, 330), Math.min(1, q * 5, (1 - q) * 7), 0.95]); } }
  else { const o = i.o ?? { x: (i.b ?? i.a)[0] - 60, y: (i.b ?? i.a)[1] - 60, w: 120, h: 120 }; for (let k = 0; k < 9; k++) { const a = t * (0.25 + 0.2 * any(k)) + k * 2.4, r = 0.5 + 0.16 * any(k + 3); out.push([o.x + o.w / 2 + Math.cos(a) * o.w * r, o.y + o.h / 2 + Math.sin(a) * o.h * r, 0.35 + 0.5 * Math.abs(Math.sin(t * 1.4 + k)), 0.8]); } }
}
/** The canvas, alive until end(). */
export function dust(canvas) {
  const g = canvas.getContext('2d'), times = []; let list = [], next = 0, last = 0, wiped = [], quiet = 0, box = [0, 0], t = 0, since = 0;
  const frame = (at) => {
    next = 0; const ms = last ? at - last : 0; last = at; if (ms > 0 && ms < 500) { times.push(ms); if (times.length > 120) times.shift(); } t += Math.min(ms, 60) / 1000;
    // Every other frame is enough for a dot, and leaves the time to what glides.
    since += ms; if (since < 30 && list.length) { ask(); return; } since = 0;
    for (const [x, y] of wiped) g.clearRect(x, y, S + 2, S + 2); wiped = [];
    if (list.length) { quiet = 0; for (const i of list) { const out = []; grains(i, t, out); const p = sprite(i.t === 'dust' ? i.kind : 'dot', i.tone ?? (i.kind === 'coin' ? 'gold' : 'mint')); for (const [x, y, a, k] of out) if (a > 0.02) { g.globalAlpha = a; const z = S * k, l = x - z / 2, m = y - z / 2; g.drawImage(p, l, m, z, z); wiped.push([Math.floor(l) - 1, Math.floor(m) - 1]); } } } else quiet += ms;
    if (quiet < 6000) ask(); else last = 0;
  };
  const ask = () => { if (!next && !document.hidden) next = requestAnimationFrame(frame); }, wake = () => { last = 0; quiet = 0; ask(); }; document.addEventListener('visibilitychange', wake); ask();
  return {
    size(w, h) { box = [w, h]; canvas.width = w; canvas.height = h; wiped = []; wake(); }, set(l) { list = l; wake(); }, at: () => box,
    /** Frames a second over the last two seconds that something moved. */
    fps: () => (times.length > 10 ? Math.round(1000 / (times.reduce((a, b) => a + b, 0) / times.length)) : null), times: () => [...times], end() { cancelAnimationFrame(next); document.removeEventListener('visibilitychange', wake); },
  };
}
