/**
 * Synthetic thermal rendering of a photo, in WebGL.
 *
 * The recruiter hero illustrates the idea behind the first-author paper
 * (RGB in, synthetic thermal out). A fragment shader estimates a heat value
 * per pixel from colour, adds hand-placed body-heat regions for the people in
 * the shot, softens it the way a microbolometer does, and maps it through an
 * ironbow palette. It is an illustration, not the paper's model.
 *
 * The canvas sits exactly over the <img> (same box, same object-fit mapping)
 * and is transparent wherever nothing is thermal, so the photo underneath
 * stays the real, crisp image and the page never depends on WebGL. Three
 * things can draw thermal: a one-off scan band on load, a lens that follows a
 * mouse, and a full-frame wave toggled from the page. The loop only runs while
 * one of them is moving; otherwise the GPU is idle.
 */

const MAX_BLOBS = 8;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec4 uMap;      // canvas 0..1 -> image uv (object-fit: cover)
uniform vec2 uTexel;    // one image pixel in uv
uniform vec2 uRes;      // canvas size in device px
uniform vec3 uLens;     // lens centre (device px) and radius
uniform float uZoom;
uniform float uFront;   // full-frame wave front, thermal below it
uniform float uScan;    // scan band leading edge, < -0.5 when off
uniform float uTime;
uniform float uDpr;
uniform vec4 uBlob[${MAX_BLOBS}];      // centre.xy, radius.zw (image uv)
uniform vec2 uBlobHeat[${MAX_BLOBS}];  // base heat, gain on luminance

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Ironbow: black, indigo, violet, crimson, orange, amber, straw, white.
vec3 ironbow(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.0, 0.0, 0.02), vec3(0.10, 0.04, 0.26), smoothstep(0.0, 0.16, t));
  c = mix(c, vec3(0.33, 0.05, 0.43), smoothstep(0.16, 0.32, t));
  c = mix(c, vec3(0.66, 0.15, 0.37), smoothstep(0.32, 0.48, t));
  c = mix(c, vec3(0.93, 0.40, 0.14), smoothstep(0.48, 0.64, t));
  c = mix(c, vec3(0.99, 0.70, 0.10), smoothstep(0.64, 0.80, t));
  c = mix(c, vec3(1.0, 0.95, 0.62), smoothstep(0.80, 0.93, t));
  return mix(c, vec3(1.0), smoothstep(0.93, 1.0, t));
}

// Ambient heat from colour alone: cool skies and water, warm light sources.
void tap(vec2 uv, float w, inout float amb, inout float lum, inout float rb) {
  vec3 c = texture2D(uTex, clamp(uv, 0.0, 1.0)).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  float warm = clamp((c.r - c.b) * 1.4 - 0.1, 0.0, 1.0);
  amb += w * (0.06 + l * 0.22 + warm * 0.5 + smoothstep(0.55, 0.95, l) * warm * 0.8);
  lum += w * l;
  rb += w * (c.r - c.b);
}

float heat(vec2 uv) {
  // A soft 9-tap kernel: thermal sensors are low resolution.
  vec2 r = uTexel * 2.6;
  float amb = 0.0;
  float lum = 0.0;
  float rb = 0.0;
  tap(uv, 0.2, amb, lum, rb);
  tap(uv + vec2(r.x, 0.0), 0.1, amb, lum, rb);
  tap(uv - vec2(r.x, 0.0), 0.1, amb, lum, rb);
  tap(uv + vec2(0.0, r.y), 0.1, amb, lum, rb);
  tap(uv - vec2(0.0, r.y), 0.1, amb, lum, rb);
  tap(uv + r * 0.7, 0.1, amb, lum, rb);
  tap(uv - r * 0.7, 0.1, amb, lum, rb);
  tap(uv + vec2(r.x, -r.y) * 0.7, 0.1, amb, lum, rb);
  tap(uv + vec2(-r.x, r.y) * 0.7, 0.1, amb, lum, rb);

  // Body heat only lands on things that could be a body: warm-toned or dark
  // (skin, hair, clothing), never the bright blue sky behind a head.
  float bodyness = max(smoothstep(-0.03, 0.06, rb), 1.0 - smoothstep(0.2, 0.34, lum));
  float h = amb;
  for (int i = 0; i < ${MAX_BLOBS}; i++) {
    vec4 b = uBlob[i];
    if (b.z <= 0.0) continue;
    float m = 1.0 - smoothstep(0.4, 1.0, length((uv - b.xy) / b.zw));
    h = max(h, mix(h, uBlobHeat[i].x + lum * uBlobHeat[i].y, m * bodyness));
  }
  return clamp(h, 0.0, 0.96);
}

void main() {
  vec2 px = vUv * uRes;

  float d = distance(px, uLens.xy);
  float lensOn = step(1.0, uLens.z);
  float inLens = lensOn * (1.0 - smoothstep(uLens.z - 1.5 * uDpr, uLens.z, d));
  vec2 spx = mix(px, uLens.xy + (px - uLens.xy) / uZoom, inLens);
  vec2 uv = (spx / uRes) * uMap.xy + uMap.zw;

  // Wavefronts get a little turbulence so they read as a sensor, not a wipe.
  float y = vUv.y + (noise(vec2(vUv.x * 9.0, uTime * 0.7)) - 0.5) * 0.035;
  float full = smoothstep(uFront - 0.003, uFront + 0.003, y);
  float fullGlow = step(-0.05, uFront) * step(uFront, 1.05) * exp(-abs(y - uFront) * 160.0);
  float scanOn = step(-0.5, uScan);
  float t = (uScan - y) / 0.3;
  float scan = scanOn * smoothstep(0.0, 0.02, t) * (1.0 - smoothstep(0.25, 1.0, t));
  float scanGlow = scanOn * exp(-abs(y - uScan) * 200.0);

  float mask = max(max(full, scan), inLens);
  vec3 col = vec3(0.0);
  if (mask > 0.001) {
    col = ironbow(heat(uv));
    col += (hash(px + fract(uTime) * 97.0) - 0.5) * 0.045;  // sensor grain
  }

  float q = (d - uLens.z) / (1.1 * uDpr);  // pow() is undefined for negative bases
  float ring = lensOn * exp(-q * q);
  float glow = clamp(fullGlow + scanGlow, 0.0, 1.0);
  vec3 gc = vec3(1.0, 0.86, 0.62) * glow + vec3(ring * 0.7);
  float ga = clamp(glow + ring * 0.7, 0.0, 1.0);

  // Premultiplied alpha: transparent wherever nothing is thermal.
  vec3 outCol = col * mask * (1.0 - ga) + gc;
  float a = mask + ga * (1.0 - mask);
  gl_FragColor = vec4(outCol, a);
}`;

const TEMP_MIN = 14;
const TEMP_SPAN = 24;
export const THERMAL_RANGE = [TEMP_MIN, TEMP_MIN + TEMP_SPAN];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function parsePosition(value) {
  const words = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
  const parts = String(value || '50% 50%').trim().split(/\s+/);
  const read = (p) => (p in words ? words[p] : p.endsWith('%') ? parseFloat(p) / 100 : 0.5);
  return [read(parts[0] || '50%'), read(parts[1] || parts[0] || '50%')];
}

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas  sits exactly over `img`
 * @param {HTMLImageElement} o.img      the photo (object-fit: cover)
 * @param {HTMLElement} o.host          receives pointer events (the hero)
 * @param {HTMLElement} o.hud           crosshair + readout, positioned at the lens
 * @param {HTMLElement} o.readout       element whose text is the temperature
 * @param {Array} o.blobs               body-heat ellipses in image uv
 * @returns {{ setFull(on: boolean): void, destroy(): void } | null}
 */
export function createThermal({ canvas, img, host, hud, readout, blobs = [], onReady }) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  // Any failure leaves the canvas hidden, so the plain photo is all that shows.
  const fail = () => {
    canvas.style.display = 'none';
    return null;
  };
  if (!gl || gl.isContextLost()) return fail();

  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return fail();
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fail();
  gl.useProgram(program);
  canvas.style.display = '';

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const name of ['uTex', 'uMap', 'uTexel', 'uRes', 'uLens', 'uZoom', 'uFront', 'uScan', 'uTime', 'uDpr', 'uBlob', 'uBlobHeat']) {
    u[name] = gl.getUniformLocation(program, name);
  }

  const blobData = new Float32Array(MAX_BLOBS * 4);
  const blobHeat = new Float32Array(MAX_BLOBS * 2);
  blobs.slice(0, MAX_BLOBS).forEach((b, i) => {
    blobData.set([b.x, b.y, b.rx, b.ry], i * 4);
    blobHeat.set([b.base, b.gain], i * 2);
  });
  gl.uniform4fv(u.uBlob, blobData);
  gl.uniform2fv(u.uBlobHeat, blobHeat);
  gl.uniform1i(u.uTex, 0);
  gl.uniform1f(u.uZoom, 1.18);
  gl.clearColor(0, 0, 0, 0);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  let texture = null;
  let probe = null; // small CPU copy of the photo for the temperature readout
  let map = [1, 1, 0, 0];
  let size = { w: 1, h: 1, dpr: 1 };
  let lensRadius = 120;
  let visible = true;
  let destroyed = false;
  let raf = 0;
  let last = 0;
  let lastRender = 0;
  let lastReadout = 0;
  let pointer = null;

  const lens = { x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, tx: 0, ty: 0, tr: 0 };
  let front = 1.12;
  let frontAnim = null;
  let scan = -1;
  let scanAnim = null;

  function measure() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    size = { w, h, dpr };
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    lensRadius = Math.round(Math.min(150, Math.max(92, Math.min(w, h) * 0.2)));
    if (img.naturalWidth) {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      const [px, py] = parsePosition(getComputedStyle(img).objectPosition);
      map = [w / dw, h / dh, (-(w - dw) * px) / dw, (-(h - dh) * py) / dh];
    }
  }

  function heatAt(cx, cy) {
    if (!probe) return 0;
    const uu = (cx / size.w) * map[0] + map[2];
    const vv = (cy / size.h) * map[1] + map[3];
    const x = Math.min(probe.w - 1, Math.max(0, Math.round(uu * (probe.w - 1))));
    const y = Math.min(probe.h - 1, Math.max(0, Math.round(vv * (probe.h - 1))));
    const i = (y * probe.w + x) * 4;
    const r = probe.data[i] / 255;
    const g = probe.data[i + 1] / 255;
    const b = probe.data[i + 2] / 255;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    const warm = clamp01((r - b) * 1.4 - 0.1);
    const smooth = clamp01((l - 0.55) / 0.4);
    let h = 0.06 + l * 0.22 + warm * 0.5 + smooth * smooth * (3 - 2 * smooth) * warm * 0.8;
    const step = (e0, e1, v) => {
      const t = clamp01((v - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    };
    const bodyness = Math.max(step(-0.03, 0.06, r - b), 1 - step(0.2, 0.34, l));
    for (const blob of blobs) {
      const e = Math.hypot((uu - blob.x) / blob.rx, (vv - blob.y) / blob.ry);
      const s = clamp01((e - 0.4) / 0.6);
      const m = 1 - s * s * (3 - 2 * s);
      h = Math.max(h, h + (blob.base + l * blob.gain - h) * m * bodyness);
    }
    return Math.min(0.96, clamp01(h));
  }

  function render(now) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!texture) return;
    const { dpr } = size;
    gl.uniform4f(u.uMap, map[0], map[1], map[2], map[3]);
    gl.uniform2f(u.uTexel, 1 / img.naturalWidth, 1 / img.naturalHeight);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform3f(u.uLens, lens.x * dpr, lens.y * dpr, lens.r > 0.5 ? lens.r * dpr : 0);
    gl.uniform1f(u.uFront, front);
    gl.uniform1f(u.uScan, scan);
    gl.uniform1f(u.uTime, reduced ? 0 : now / 1000);
    gl.uniform1f(u.uDpr, dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function updateHud(now) {
    const presence = clamp01(lens.r / lensRadius);
    hud.style.opacity = presence.toFixed(3);
    hud.style.transform = `translate3d(${lens.x.toFixed(1)}px, ${lens.y.toFixed(1)}px, 0)`;
    hud.style.setProperty('--r', `${lens.r.toFixed(1)}px`);
    if (presence > 0.05 && now - lastReadout > 90) {
      lastReadout = now;
      const temp = TEMP_MIN + heatAt(lens.x, lens.y) * TEMP_SPAN + (Math.random() - 0.5) * 0.12;
      readout.textContent = temp.toFixed(1);
    }
  }

  // Critically damped springs: fast, no overshoot, no wobble.
  function spring(value, velocity, target, omega, dt) {
    const accel = omega * omega * (target - value) - 2 * omega * velocity;
    const v = velocity + accel * dt;
    return [value + v * dt, v];
  }

  function animating() {
    const lensMoving =
      Math.abs(lens.tx - lens.x) > 0.2 ||
      Math.abs(lens.ty - lens.y) > 0.2 ||
      Math.abs(lens.tr - lens.r) > 0.2 ||
      Math.abs(lens.vx) + Math.abs(lens.vy) + Math.abs(lens.vr) > 0.5;
    return { lensMoving, busy: lensMoving || !!frontAnim || !!scanAnim };
  }

  function frame(now) {
    raf = 0;
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    [lens.x, lens.vx] = spring(lens.x, lens.vx, lens.tx, 20, dt);
    [lens.y, lens.vy] = spring(lens.y, lens.vy, lens.ty, 20, dt);
    [lens.r, lens.vr] = spring(lens.r, lens.vr, lens.tr, 16, dt);
    if (lens.r < 0.3 && lens.tr === 0) lens.r = 0;

    if (frontAnim) {
      const p = frontAnim.dur ? clamp01((now - frontAnim.t0) / frontAnim.dur) : 1;
      front = frontAnim.from + (frontAnim.to - frontAnim.from) * easeInOut(p);
      if (p >= 1) frontAnim = null;
    }
    if (scanAnim) {
      const p = clamp01((now - scanAnim.t0) / scanAnim.dur);
      scan = p > 0 ? -0.3 + 1.65 * easeInOut(p) : -1;
      if (p >= 1) {
        scanAnim = null;
        scan = -1;
      }
    }

    const { busy } = animating();
    // Grain keeps a visible thermal view alive; it only needs ~24 fps.
    const grainOnly = !busy && !reduced && (lens.r > 0.5 || front < 1.05);
    if (!grainOnly || now - lastRender > 40) {
      render(now);
      lastRender = now;
    }
    updateHud(now);
    if ((busy || grainOnly) && visible) raf = requestAnimationFrame(frame);
  }

  function wake() {
    if (raf || destroyed || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function aimAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    if (lens.r < 1 && inside) {
      lens.x = x;
      lens.y = y;
      lens.vx = 0;
      lens.vy = 0;
    }
    lens.tx = x;
    lens.ty = y;
    lens.tr = inside ? lensRadius : 0;
    wake();
  }

  const onMove = (e) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    pointer = { x: e.clientX, y: e.clientY };
    aimAt(pointer.x, pointer.y);
  };
  const onLeave = () => {
    pointer = null;
    lens.tr = 0;
    wake();
  };
  // The photo moves under a still cursor while the page scrolls (parallax).
  const onScroll = () => {
    if (pointer && lens.tr > 0) aimAt(pointer.x, pointer.y);
  };

  const onLost = (e) => {
    e.preventDefault();
    destroyed = true;
    cancelAnimationFrame(raf);
    canvas.style.display = 'none';
    hud.style.opacity = '0';
  };

  const resize = new ResizeObserver(() => {
    measure();
    if (pointer) aimAt(pointer.x, pointer.y);
    render(performance.now());
  });

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });

  function start() {
    if (destroyed) return;
    texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    const pw = 320;
    const ph = Math.max(1, Math.round((pw * img.naturalHeight) / img.naturalWidth));
    const scratch = document.createElement('canvas');
    scratch.width = pw;
    scratch.height = ph;
    const ctx = scratch.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, pw, ph);
    probe = { w: pw, h: ph, data: ctx.getImageData(0, 0, pw, ph).data };

    measure();
    resize.observe(canvas);
    io.observe(host);
    if (fine) {
      host.addEventListener('pointermove', onMove, { passive: true });
      host.addEventListener('pointerleave', onLeave);
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (!reduced) {
      scanAnim = { t0: performance.now() + 350, dur: 2100 };
      wake();
    }
    onReady?.(true);
  }

  canvas.addEventListener('webglcontextlost', onLost);
  if (img.complete && img.naturalWidth) start();
  else img.addEventListener('load', start, { once: true });

  return {
    setFull(on) {
      frontAnim = { from: front, to: on ? -0.12 : 1.12, t0: performance.now(), dur: reduced ? 0 : 1250 };
      wake();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      io.disconnect();
      img.removeEventListener('load', start);
      canvas.removeEventListener('webglcontextlost', onLost);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      if (texture) gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      // A canvas keeps one context for life, and React may remount onto the
      // same element (StrictMode does), so only release the context once the
      // canvas has actually left the page.
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext();
      }, 0);
    },
  };
}
