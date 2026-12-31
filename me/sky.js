// The light over a page: the last 26 weeks of its numbers, drawn as an aurora. A week with more in it stands taller and brighter.
// It is drawn small and stretched, at most 30 times a second, and not at all while nobody can see it.
const N = 26, PIXELS = 350000, GAP = 1000 / 30 - 4, START = 12;

/** Every week against the best one, from 0 to 1. */
export const tall = (weeks) => { const list = weeks.slice(-N).map((w) => Math.max(0, Number(w.y) || 0)), top = Math.max(0, ...list); return [...Array(N - list.length).fill(0), ...list].map((y) => (top ? y / top : 0)); };
/** Where each month begins, as a part of the width. */
export const months = (weeks) => { const f = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }); return weeks.map((w, i) => ({ at: (i + 0.5) / weeks.length, on: Number(w.x.slice(8)) <= 7, name: f.format(new Date(w.x)) })).filter((m) => m.on).map(({ at, name }) => ({ at, name })); };
/** The height between two weeks, the same way the shader reads it. */
export const between = (L, x) => { const k = Math.min(N - 1, Math.max(0, x * N - 0.5)), i = Math.floor(k), f = k - i, s = f * f * (3 - 2 * f); return L[i] + (L[Math.min(N - 1, i + 1)] - L[i]) * s; };
/** One step of the glide from what is shown to what should be, after `ms`. */
export const glide = (now, want, ms) => { const k = 1 - Math.exp(-ms / 320); return now.map((v, i) => (Math.abs(want[i] - v) < 0.002 ? want[i] : v + (want[i] - v) * k)); };
/** How large to draw a box: sharp when it's small, and never more dots than a weak tablet can fill. */
export const sizeOf = (w, h, dpr, q = 1, most = PIXELS) => { const k = Math.min(dpr, Math.sqrt(most / (w * h || 1))) * q; return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };

/* room: [where week 1 starts, where week 26 ends, how high the light stands, how much darker the left side is], as parts of the box */
// The noise counts in whole numbers, because every graphics chip rounds those the same way. Otherwise there are seams in the light.
const VERT = `#version 300 es
in vec2 a; out vec2 u; void main() { u = a * .5 + .5; gl_Position = vec4(a, 0, 1); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 u; out vec4 c; uniform float L[26]; uniform float t, f; uniform vec4 r; uniform vec2 p;
float h(vec2 q) { uvec2 k = uvec2(ivec2(q)); k = 1103515245u * ((k >> 1u) ^ k.yx); return float(1103515245u * (k.x ^ (k.y >> 3u))) / 4294967296.; }
float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float load(float x) { float k = clamp(x * 26. - .5, 0., 25.); int i = int(k); float f = fract(k); f = f * f * (3. - 2. * f); return mix(L[i], L[min(25, i + 1)], f); }
vec3 curtain(vec2 q, float s, float lift) {
  float w = load(q.x + (n(vec2(q.x * 5. + s, t * .1)) - .5) * .018), o = (q.x - p.x) * 26.; w += p.y * .14 * exp(-o * o);
  float y0 = r.z + lift + .035 * sin(q.x * 7. + s + t * .1) + .03 * n(vec2(q.x * 9., s + t * .05)), v = (q.y - y0) / ((1. - r.z) * (.125 + .825 * w)); if (v < -.04) return vec3(0);
  float ray = .45 + .55 * n(vec2(q.x * 130. * f + s * 9., t * .2 + q.y * .7)) * (.6 + .6 * n(vec2(q.x * 34. * f - s, t * .08))), I = smoothstep(-.03, .05, v) * exp(-2.6 * max(v, 0.)) * (.1 + 1.05 * w) * ray;
  return I * mix(vec3(.30, .98, .74), vec3(.12, .46, .78), smoothstep(.1, .95, v)); }
void main() {
  vec2 q = vec2((u.x - r.x) / (r.y - r.x), u.y); vec3 s = mix(vec3(.022, .05, .075), vec3(.012, .02, .045), q.y);
  vec2 z = gl_FragCoord.xy / 3., m = floor(z), e = fract(z) - .5; vec3 l = curtain(q, 0., 0.) * 1.05 + curtain(q, 4.7, .05) * .5 + curtain(q, 9.1, -.03) * .35;
  s += l + step(.9984, h(m + 7.)) * smoothstep(.42, .0, length(e)) * (.15 + .75 * h(m + 3.)) * smoothstep(r.z, r.z + .3, q.y) * smoothstep(.3, .02, l.g);
  float hill = r.z - .08 + .05 * n(vec2(q.x * 4., 2.)) + .018 * n(vec2(q.x * 21., 7.)); s = mix(vec3(.012, .022, .03), s, smoothstep(hill - .004, hill + .004, q.y)); s *= mix(1. - r.w, 1., smoothstep(-.1, .55, q.x));
  c = vec4(1. - exp(-1.35 * s) + (h(gl_FragCoord.xy) - .5) / 255., 1); }`;

/** The light itself. Null when this browser or tablet has no WebGL 2. */
function shader() {
  const canvas = document.createElement('canvas'), g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!g) return null;
  const p = g.createProgram();
  for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); g.deleteShader(s); }
  g.linkProgram(p); const end = () => { g.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); }; if (!g.getProgramParameter(p, g.LINK_STATUS)) { end(); return null; }
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const at = Object.fromEntries(['L', 't', 'f', 'r', 'p'].map((k) => [k, g.getUniformLocation(p, k)]));
  /** Whether anything came out: even an empty sky isn't quite black. */
  const lit = () => { const px = new Uint8Array(4); return [0.25, 0.5, 0.75].some((k) => { g.readPixels(Math.floor(canvas.width * k), Math.floor(canvas.height * 0.9), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return px[0] + px[1] + px[2] > 0; }); };
  return { canvas, moves: true, end, lit,
    size: (w, h) => { canvas.width = w; canvas.height = h; g.viewport(0, 0, w, h); },
    draw: (L, t, room, fine, on) => { g.uniform1fv(at.L, L); g.uniform1f(at.t, t); g.uniform1f(at.f, fine); g.uniform4fv(at.r, room); g.uniform2fv(at.p, on); g.drawArrays(g.TRIANGLES, 0, 3); } };
}
/** The same weeks without WebGL: soft columns, drawn once and again when the numbers change. */
function flat() {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), W = 312, H = 160; canvas.width = W; canvas.height = H;
  return { canvas, moves: false, size: () => {}, end: () => canvas.remove(),
    draw: (L, t, room) => {
      const back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#04070f'); back.addColorStop(1, '#070f16'); g.globalCompositeOperation = 'source-over'; g.fillStyle = back; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let x = 0; x < W; x++) {
        const q = (x / W - room[0]) / (room[1] - room[0]), w = between(L, q), foot = H * (1 - room[2] - 0.035 * Math.sin(q * 7 + 1.2)), high = H * (1 - room[2]) * (0.125 + 0.825 * w), ray = 0.72 + 0.16 * Math.sin(q * 61) + 0.12 * Math.sin(q * 143 + 2), a = Math.min(1, (0.1 + 1.25 * w) * ray * (1 - room[3] * (1 - Math.min(1, Math.max(0, (q + 0.1) / 0.65)))));
        const c = g.createLinearGradient(0, foot, 0, foot - high); c.addColorStop(0, `rgba(94, 226, 184, ${a * 0.8})`); c.addColorStop(0.35, `rgba(48, 150, 150, ${a * 0.45})`); c.addColorStop(1, 'rgba(24, 80, 140, 0)'); g.fillStyle = c; g.fillRect(x, foot - high, 1, high);
      }
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#04080c'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, H * (1 - room[2] + 0.05 - 0.02 * Math.sin(x / 23) - 0.012 * Math.sin(x / 7))); g.lineTo(W, H); g.fill();
    } };
}

/**
 * Puts the light into `host` and keeps it alive until end(). `room()` says where the weeks and the words are.
 * Words are never waited for: the light is behind them, and starts low and rises to its height.
 * `rate`: how often it's drawn in a second, less behind something else that moves.
 */
export function light(host, room, rate = 30) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paint, want = null, now = null, on = [0, 0], to = 0, q = 1, t = START, last = 0, next = 0, seen = true, slow = [], tired = false, box = [0, 0], place = room();
  const draw = () => paint.draw(now, t, place, Math.min(1, Math.max(0.42, box[0] / 1150)), on);
  const fit = () => { const r = host.getBoundingClientRect(); if (!r.width) return; box = [r.width, r.height]; place = room(); paint.size(...sizeOf(r.width, r.height, window.devicePixelRatio || 1, q)); if (now) draw(); };
  const busy = () => now.some((v, i) => v !== want[i]) || on[1] !== to;
  /** Late frames make it draw fewer dots. When even that is too much, it stands still. */
  const watch = (ms) => {
    slow.push(ms); if (slow.length < 24) return; const avg = slow.reduce((a, b) => a + b, 0) / slow.length; slow = [];
    if (avg > 44) { if (q > 0.45) { q *= 0.75; fit(); } else if (avg > 60) tired = true; }
  };
  const step = (at) => {
    next = 0; const ms = last ? at - last : 1000 / 30; if (ms < GAP * (30 / rate)) { ask(); return; } last = at;
    if (ms < 400) watch((ms * rate) / 30); else slow = [];
    const dt = Math.min(ms, 100); t += dt / 1000; now = glide(now, want, dt); on = [on[0], Math.abs(to - on[1]) < 0.02 ? to : on[1] + (to - on[1]) * (1 - Math.exp(-dt / 90))]; draw();
    ask();
  };
  const ask = () => { if (!next && now && seen && !document.hidden && !calm.matches && ((paint.moves && !tired) || busy())) next = requestAnimationFrame(step); };
  const stop = () => { cancelAnimationFrame(next); next = 0; last = 0; };
  const put = (p) => { paint = p; host.prepend(p.canvas); p.canvas.addEventListener('webglcontextlost', lost); };
  const lost = (e) => { e.preventDefault(); stop(); paint.canvas.remove(); put(flat()); fit(); ask(); };
  const wake = () => { if (document.hidden) stop(); else ask(); }, quiet = () => { stop(); if (calm.matches && now) { now = want; draw(); } else ask(); };
  put(shader() ?? flat()); fit();
  const size = new ResizeObserver(fit), view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) ask(); else stop(); }); size.observe(host); view.observe(host);
  document.addEventListener('visibilitychange', wake); calm.addEventListener('change', quiet);
  return {
    /** New numbers. The first time the light rises, and after that it glides over. */
    set(L) { want = L; if (calm.matches || tired) now = L; else now ??= L.map((v) => v * 0.45); draw(); ask(); },
    /** Lifts the light over one week. */
    point(x) { if (x === null) to = 0; else { on = [x, on[1]]; to = 1; } if (!calm.matches) ask(); },
    fit, end() { stop(); size.disconnect(); view.disconnect(); document.removeEventListener('visibilitychange', wake); calm.removeEventListener('change', quiet); paint.canvas.removeEventListener('webglcontextlost', lost); paint.end(); },
  };
}

/** One frame as a picture, for where a live canvas would come out empty. When WebGL gives nothing there, it's the plain drawing. */
export function picture(L, w, h, room) {
  const one = (p) => { p.size(...sizeOf(w, h, Math.min(2, window.devicePixelRatio || 1), 1, 1200000)); p.draw(L, START, room, Math.min(1, Math.max(0.42, w / 1150)), [0, 0]); const url = !p.lit || p.lit() ? p.canvas.toDataURL('image/png') : ''; p.end(); return url.length > 1000 ? url : ''; };
  try { const p = shader(), url = p && one(p); if (url) return url; } catch { /* the plain one is still there */ }
  return one(flat());
}
