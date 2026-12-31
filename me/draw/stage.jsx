// The canvas: a full screen where a scene is drawn piece by piece while somebody talks. layout.js says where everything is, and this makes it appear, glide,
// light up and answer to a finger. Only transform and opacity move, so that a weak tablet keeps up.
import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { light } from '../sky';
import { roll } from '../shown.js';
import { worked } from '../muscles.js';
import { dust } from './dust.js';
import { layout } from './layout.js';
import * as live from './live.js';
import { MOVES, PROPS } from './all.js';
import { READY, clean, fill, told, values } from './scene.js';
import { has } from './sums.js';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, keep = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), px = (x, y, k) => `translate(${x}px,${y}px)${k === undefined ? '' : ` scale(${k})`}`, v = (t) => `var(--${t})`;

/* Illustrations: data from props/, turned into shapes here */
const SHAPE = (b) => (b.d ? ['path', { d: b.d }] : b.c ? ['circle', { cx: b.c[0], cy: b.c[1], r: b.c[2] }] : b.r ? ['rect', { x: b.r[0], y: b.r[1], width: b.r[2], height: b.r[3], rx: b.r[4] }] : b.l ? ['line', { x1: b.l[0], y1: b.l[1], x2: b.l[2], y2: b.l[3] }] : b.e ? ['ellipse', { cx: b.e[0], cy: b.e[1], rx: b.e[2], ry: b.e[3] }] : b.poly ? ['polygon', { points: b.poly.map((q) => q.join()).join(' ') }] : null);
/** How much of a bit is there at growth g. */
const share = (b, g) => (b.from === undefined ? 1 : keep((g - b.from) / Math.max(0.001, (b.to ?? b.from + 0.1) - b.from), 0, 1));
// Only the first lines of a picture draw themselves, and the others fade in: every line that moves costs time.
const RUNS = new WeakMap(), runs = (bits) => RUNS.get(bits) ?? (() => { const on = new Set(), walk = (l) => { for (const b of l) if (b.g) walk(b.g); else if (b.line && on.size < 10 && !(b.d?.length > 1400)) on.add(b); }; walk(bits); RUNS.set(bits, on); return on; })();
const DEEP = new WeakMap(), deep = (b) => DEEP.get(b) ?? (() => { const v = (b.g ?? []).some((x) => x.from !== undefined || deep(x)); DEEP.set(b, v); return v; })();
/** One bit. While something grows, only the bits that are growing at that moment are looked at again. */
const Bit = memo(({ b, g, k, turn, i, run }) => {
  const about = b.about ?? [0, 0]; let el;
  if (b.g) el = <g style={turn || b.turn ? { transform: `rotate(${b.turn ?? 0}deg)`, transformOrigin: `${about[0]}px ${about[1]}px` } : undefined} data-turn={turn ? i : undefined}><Bits bits={b.g} g={g} turn={turn} run={run} /></g>;
  else {
    const s = SHAPE(b); if (!s) return null; const [Tag, at] = s, on = run.has(b);
    el = <Tag {...at} className={b.line ? (on ? 'd-ink d-run' : 'd-ink') : undefined} pathLength={on ? 1 : undefined} fill={b.fill ? v(b.fill) : 'none'} stroke={b.line ? v(b.line) : undefined} data-part={turn && b.part && !b.line ? b.part : undefined} style={{ ...(b.line && { strokeWidth: `calc(var(--lw) * ${b.w ?? 1.6})` }), ...(b.o !== undefined && { opacity: b.o }) }} />;
  }
  // Something that grows swells out of the point where it hangs.
  return b.from === undefined ? el : <g className="d-bud" style={{ transform: `scale(${b.about ? Math.max(0.001, k) : 1})`, transformOrigin: `${about[0]}px ${about[1]}px`, opacity: k > 0.02 ? (b.about ? 1 : k) : 0 }}>{el}</g>;
}, (p, q) => p.b === q.b && p.k === q.k && (p.g === q.g || !deep(p.b)));
const Bits = ({ bits, g, turn, run = runs(bits) }) => bits.map((b, i) => <Bit key={i} b={b} g={g} k={share(b, g)} turn={turn} i={i} run={run} />);
const Prop = memo(({ of, g }) => { const p = PROPS[of]; return p ? <Bits bits={p.bits} g={g} /> : null; });
/** A figure in motion. `frames` has the turn of every joint at a few moments: there and back again, or round and round for a step. */
const Figure = memo(({ of, still, hot }) => {
  const ref = useRef(null), m = MOVES[of];
  useEffect(() => {
    if (still || !m) return undefined; const { frames, loop } = m, all = [...ref.current.querySelectorAll('[data-turn]')].map((el, i) => {
      let was = frames[0][i]; const turns = frames.map((f) => { let v = f[i]; while (v - was > 180) v -= 360; while (was - v > 180) v += 360; was = v; return v; }); if (loop) { let v = turns[0]; while (v - was > 180) v -= 360; while (was - v > 180) v += 360; turns.push(v); } if (turns.every((v) => Math.abs(v - turns[0]) < 0.2)) return null;
      return el.animate(turns.map((v) => ({ transform: `rotate(${v}deg)` })), loop ? { duration: 780, iterations: Infinity } : { duration: 1500, direction: 'alternate', iterations: Infinity, easing: 'cubic-bezier(.5,0,.4,1)' });
    }); return () => all.forEach((x) => x?.cancel());
  }, [of, still, m]);
  // The muscle that is being talked about lights up on the figure as well.
  useEffect(() => { for (const el of ref.current?.querySelectorAll('[data-part]') ?? []) el.classList.toggle('d-hot', hot.split(' ').includes(el.dataset.part)); }, [hot]);
  return m ? <g ref={ref}><Bits bits={m.poses[0]} g={1} turn /></g> : null;
});

/* One of each thing the layout knows */
const D = (o) => <path {...o} />; // a change of `d` glides by itself, see draw.css
/** A number that counts on from the old one. With a finger on the slider it's there at once. */
function Num({ text, quick, ...o }) {
  const ref = useRef(null), was = useRef(text);
  useLayoutEffect(() => {
    const el = ref.current, from = was.current; was.current = text; if (from === text || quick || calm()) { el.textContent = text; return undefined; } let next; const t0 = performance.now();
    const step = (t) => { const k = keep((t - t0) / 700, 0, 1); el.textContent = roll(from, text, 1 - (1 - k) ** 3); if (k < 1) next = requestAnimationFrame(step); }; step(t0); return () => { cancelAnimationFrame(next); el.textContent = text; };
  }, [text, quick]);
  return <tspan ref={ref} {...o}>{text}</tspan>;
}
const Aura = ({ x, y, r, tone = 'mint' }) => <circle className="d-aura" cx={x} cy={y} r={r} fill={`url(#aura-${tone === 'ink' || tone === 'dim' ? 'sky' : tone})`} />;
const TINT = { mint: null, ink: null, dim: null };
/** Where a thing stands and how large. It sits on the thing's own picture, so that the graphics chip can move it without drawing it again. */
const at0 = (i) => px(i.x, i.y), AT = { pic: (i) => px(i.x, i.y, i.k), move: (i) => px(i.x, i.y, i.k), orb: (i) => px(i.x, i.y, i.r / 20), post: (i) => px(i.x, i.y, i.k), txt: at0, bar: at0, mark: at0, here: at0, slab: at0, plot: at0, stand: at0, ground: (i) => px(0, i.y), now: (i) => px(i.x, 0), shape: (i) => `${at0(i)} rotate(${i.turn}deg)`, path: (i) => px(i.x - i.w / 2, i.y - i.h / 2, i.w / 100) };
/** Thin lines stay thin however large a picture is, and its mint can be another colour. */
const dress = (i) => ({ ...(AT[i.t] && { transform: AT[i.t](i) }), ...(['pic', 'move'].includes(i.t) && { '--lw': `${1.15 / Math.sqrt(i.k)}px`, ...(i.tone && !has(TINT, i.tone) && { '--mint': v(`${i.tone}-0`) }) }) });
const IS = {
  pic: ({ i, quick }) => <><Aura x={i.w / i.k / 2} y={i.h / i.k / 2} r={(Math.max(i.w, i.h) / i.k) * 0.72} tone={i.tone} /><g className={`d-in d-${i.motion ?? ''}`} style={{ transformOrigin: `${i.w / i.k / 2}px ${i.h / i.k}px` }}><Prop of={i.of} g={quick ? Math.round(i.g * 30) / 30 : i.g} /></g></>,
  move: ({ i, hot }) => <><Aura x={i.w / i.k / 2} y={i.h / i.k / 2} r={(Math.max(i.w, i.h) / i.k) * 0.62} /><g className="d-in"><Figure of={i.of} still={calm()} hot={hot ?? ''} /></g></>,
  orb: ({ i }) => <><Aura x={0} y={0} r={44} tone={i.tone} /><g className={`d-in d-${i.motion ?? 'pop'}`}><circle r="19" fill={v('deep')} stroke={v(i.tone)} strokeWidth="1.6" /><circle r="12.5" fill="none" stroke={v(i.tone)} strokeWidth="1" opacity=".5" /><circle r="5" fill={v(i.tone)} /></g></>,
  txt: ({ i, quick }) => <><text className={`d-in d-say d-${i.tone}`} textAnchor={i.align} style={{ fontSize: i.size, fontWeight: i.weight, ...(i.size > 34 && { letterSpacing: '-0.02em' }) }}>{i.lines.map((l, k) => (i.count && i.lines.length === 1 ? <Num key={k} text={l} quick={quick} /> : <tspan key={k} x="0" y={k * i.size * 1.18}>{l}</tspan>))}</text></>,
  link: ({ i }) => <g className="d-in" data-tone={i.tone}><D d={i.d} className="d-wire d-run" pathLength="1" stroke={v(i.tone)} /><g className="d-at" style={{ transform: `${px(i.tip[0], i.tip[1])} rotate(${i.tip[2]}deg)` }}><path className="d-tip" d="M-9,-6L0,0L-9,6" stroke={v(i.tone)} /></g></g>,
  arm: ({ i }) => <g className="d-in"><D d={i.d} className="d-wire d-run" pathLength="1" stroke={v(i.tone)} strokeWidth={i.level === 1 ? 3 : 1.6} opacity={i.level === 1 ? 0.75 : 0.6} /></g>,
  lead: ({ i }) => <g className="d-in"><D d={i.d} className="d-wire d-run d-thin" pathLength="1" stroke={v(i.tone)} /><g className="d-at" style={{ transform: px(i.x, i.y) }}><circle r="9" fill={v(i.tone)} opacity=".22" /><circle r="3.6" fill={v(i.tone)} /></g></g>,
  bar: ({ i }) => <><g className="d-in"><line x2={i.side * i.w} className="d-track" strokeWidth={i.thick} /><g className="d-fill" style={{ transform: `scaleX(${i.k})` }}><rect className="d-sweep" x={i.side < 0 ? -i.w : 0} y={-i.thick / 2} width={i.w} height={i.thick} rx={Math.min(3, i.thick / 2)} fill={v(i.tone)} opacity={i.dim ? 0.42 : 1} style={{ transformOrigin: '0 0' }} /></g></g></>,
  curve: ({ i }) => <g className="d-in"><D d={i.area} className="d-hill" fill={`url(#hill-${i.tone})`} /><D d={i.rest} className="d-ahead" stroke={v(i.tone)} /><D d={i.d} className="d-line d-run" pathLength="1" stroke={v(i.tone)} /><g className="d-at" style={{ transform: px(i.x, i.y) }}><circle r="12" fill={v(i.tone)} opacity=".2" /><circle r="5" fill={v(i.tone)} stroke={v('deep')} strokeWidth="2" /></g></g>,
  mark: ({ i }) => <><g className="d-in"><line y1="8" y2={Math.max(8, i.y1 - i.y)} className="d-stem" /><circle r="13" fill={v(i.tone)} opacity=".18" /><circle r="5" fill={v('deep')} stroke={v(i.tone)} strokeWidth="2.2" /></g></>,
  post: ({ i }) => { const s = i.side; return <><g className="d-in d-pop" style={{ transformOrigin: '0 0' }}><ellipse rx="13" ry="4" fill={v(i.tone)} opacity=".25" /><line y2={-i.h / i.k} stroke={v(i.tone)} strokeWidth="2.4" strokeLinecap="round" /><path d={`M0,${-i.h / i.k}L${s * 25},${-i.h / i.k + 8}L0,${-i.h / i.k + 17}Z`} fill={v(i.tone)} fillOpacity={i.done ? 0.9 : 0.28} stroke={v(i.tone)} strokeWidth="1.8" strokeLinejoin="round" /><circle cy={-i.h / i.k - 4} r="3.4" fill={v(i.tone)} /></g></>; },
  here: ({ i }) => <><g className="d-ping"><ellipse rx={i.r} ry={i.r * 0.42} fill="none" stroke={v('mint')} strokeWidth="2" /></g><ellipse rx={i.r * 0.42} ry={i.r * 0.18} fill={v('mint')} /></>,
  slab: ({ i }) => { const { w, h, thick: t } = i; return <><Aura x={0} y={0} r={w} tone={i.tone} /><g className="d-in d-rise"><path d={`M${-w},0L0,${h}L${w},0L${w},${t}L0,${h + t}L${-w},${t}Z`} fill={v('deep')} stroke={v(i.tone)} strokeWidth="1.4" strokeLinejoin="round" /><path d={`M0,${h}L${w},0L${w},${t}L0,${h + t}Z`} fill={v(i.tone)} opacity=".16" /><path d={`M0,${-h}L${w},0L0,${h}L${-w},0Z`} fill={v('deep')} stroke={v(i.tone)} strokeWidth="1.8" strokeLinejoin="round" /><path d={`M0,${-h}L${w},0L0,${h}L${-w},0Z`} fill={v(i.tone)} opacity=".2" /><path d={`M0,${-h * 0.72}L${w * 0.72},0L0,${h * 0.72}L${-w * 0.72},0Z`} fill="none" stroke={v(i.tone)} opacity=".35" /></g></>; },
  web: ({ i }) => <g className="d-in"><path d={i.d} className="d-web" stroke={v(i.tone)} /></g>,
  cells: ({ i }) => <g className="d-in">{i.at.map((q, k) => <g key={k} className="d-at" style={{ transform: px(q[0], q[1], i.r / 10), '--n': k }}><circle r="17" fill={v(i.tone)} opacity=".14" className="d-beat" /><circle r="10" fill={v('deep')} stroke={v(i.tone)} strokeWidth="1.6" /><circle r="4.6" fill={v(i.tone)} opacity={i.last && k ? 0.25 : 0.85} /></g>)}</g>,
  body: ({ i }) => <image className="d-in" href={`/me/body/${i.view}.webp`} x={i.x} y={i.y} width={i.w} height={i.h} />,
  lit: ({ i }) => <Muscle i={i} />,
  plot: ({ i }) => <><g className="d-in">{i.g.axis.map((q, k) => <line key={k} x1={i.g.l} x2={i.w - i.g.r} y1={q.y} y2={q.y} className="d-hair" />)}{i.g.goal !== null && <line x1={i.g.l} x2={i.w - i.g.r} y1={i.g.goal} y2={i.g.goal} className="d-goal" />}{i.g.line && <D d={i.g.area} className="d-hill" fill={`url(#hill-${i.tone})`} />}{i.g.bars.map((d, k) => d && <D key={k} d={d} className="d-stick" fill={v(i.tone)} opacity={i.on[k] ? 1 : 0.45} />)}{i.g.line && <D d={i.g.line} className="d-line d-run" pathLength="1" stroke={v(i.tone)} />}{i.g.says.map((s) => <g key={s.i}>{i.g.line && <><circle cx={s.x} cy={s.y} r="12" fill={v(i.tone)} opacity=".2" /><circle cx={s.x} cy={s.y} r="5" fill={v(i.tone)} /></>}{s.stem && <line x1={s.x} x2={s.x} y1={s.stem[0]} y2={s.stem[1]} className="d-stem" />}</g>)}</g></>,
  shape: ({ i }) => {
    const w = i.w / 2, h = i.h / 2, own = { fill: i.fill ? v(i.tone) : 'none', fillOpacity: 0.2, stroke: v(i.tone), strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round', className: 'd-run', pathLength: 1 }, P = (a) => [Math.cos((a * Math.PI) / 180) * w, Math.sin((a * Math.PI) / 180) * h];
    const el = i.of === 'circle' ? <ellipse rx={w} ry={h} {...own} /> : i.of === 'rect' ? <rect x={-w} y={-h} width={2 * w} height={2 * h} rx="6" {...own} /> : i.of === 'line' ? <line x2={i.to ? i.to[0] - i.x : i.w} y2={i.to ? i.to[1] - i.y : 0} {...own} /> : i.of === 'arc' ? (() => { const [a, b] = i.arc ?? [-180, 0], p = P(a), q = P(b); return <path d={`M${p}A${w} ${h} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${q}`} {...own} fill="none" />; })() : <polygon points={[...Array(i.sides ?? 6)].map((_, k) => P(-90 + (k * 360) / (i.sides ?? 6)).join()).join(' ')} {...own} />;
    return <g className="d-in">{el}</g>;
  },
  path: ({ i }) => <><path className="d-run" pathLength="1" d={i.d} fill={i.fill ? v(i.tone) : 'none'} fillOpacity=".2" stroke={v(i.tone)} strokeWidth={200 / i.w} strokeLinecap="round" strokeLinejoin="round" /></>,
  // What is there from the first moment, so that the canvas is never empty.
  ground: ({ i }) => <><line x1={i.x0} x2={i.x1} className="d-ground" stroke="url(#fade)" /></>,
  stand: ({ i }) => <><ellipse rx={i.rx * 1.12} ry={i.rx * 0.2} fill="url(#aura-mint)" opacity=".55" /><ellipse rx={i.rx} ry={i.rx * 0.13} className="d-stand" /></>,
  ring: ({ i }) => <ellipse cx={i.x} cy={i.y} rx={i.rx} ry={i.ry} className="d-ring" />,
  now: ({ i }) => <><D d={`M0,${i.y0}L0,${i.y1}`} className="d-tick" /><circle cy={i.y1} r="4.5" fill={v('ink')} /></>,
  hills: ({ i }) => { const w = i.x1, y = i.y, k = i.k; return <g className="d-hills"><path d={`M0,${y}L${w * 0.08},${y - 34 * k}L${w * 0.15},${y - 12 * k}L${w * 0.26},${y - 66 * k}L${w * 0.35},${y - 22 * k}L${w * 0.44},${y - 48 * k}L${w * 0.55},${y - 8 * k}L${w * 0.66},${y - 58 * k}L${w * 0.77},${y - 96 * k}L${w * 0.88},${y - 40 * k}L${w * 0.95},${y - 62 * k}L${w},${y - 30 * k}L${w},${y}Z`} fill="url(#far)" className="d-range" /><path d={`M0,${y}L${w},${y}`} className="d-ground" stroke="url(#fade)" /></g>; },
  land: ({ i }) => <g><rect x="-400" y={i.y} width={i.w + 800} height={i.h} fill="url(#land)" /><line x1="-400" x2={i.w + 400} y1={i.y} y2={i.y} className="d-ground" stroke="url(#fade)" /></g>,
  water: ({ i }) => { const d = i.left ? -1 : 1, far = i.x + d * (i.w + 200), n = Math.ceil(Math.abs(far - i.x) / 74), wave = (y, off, h, from) => { let t = `M${i.x + d * from},${y}`; for (let k = 0; k < n; k++) { const x = i.x + d * (from + k * 74 + off); t += `Q${x + d * 20},${y - h} ${x + d * 40},${y}T${x + d * 74},${y}`; } return t; }; return <g className="d-in"><path d={`${wave(i.y, 0, 9, 0)}L${far},${i.y + i.h}L${i.x + d * 210},${i.y + i.h}C${i.x + d * 120},${i.y + i.h * 0.7} ${i.x + d * 96},${i.y + 40} ${i.x},${i.y}Z`} fill="url(#water)" /><path d={wave(i.y, 0, 9, 0)} className="d-line d-run" pathLength="1" stroke={v('sky')} /><path d={wave(i.y + 74, 14, 6, 118)} className="d-wire" stroke={v('sky')} opacity=".5" /><path d={wave(i.y + 112, 30, 5, 150)} className="d-wire" stroke={v('mint')} opacity=".32" /></g>; },
  road: ({ i }) => <g><D d={i.d} fill="url(#tar)" /><D d={i.l} className="d-kerb" /><D d={i.r} className="d-kerb" /><D d={i.mid} className="d-dashes" /></g>,
  trail: ({ i, lit }) => { const at = i.stops.reduce((m, [id, t]) => (lit.has(id) ? Math.max(m, t) : m), 0); return <path d={i.d} className="d-trail" pathLength="1" style={{ strokeDashoffset: 1 - at }} />; },
};
/** A muscle on the body, in its colour. The mask is a white picture, so it's coloured once and kept. */
const DYED = new Map(), HUE = { mint: '#5eead4', sky: '#7cc3f5', gold: '#f5cc68', rose: '#ff9a92', ink: '#e6f4f3', dim: '#7f9aa6' };
const dyed = (name, tone) => { const k = `${name} ${tone}`; if (!DYED.has(k)) DYED.set(k, new Promise((ok) => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = HUE[tone]; g.fillRect(0, 0, c.width, c.height); c.toBlob((b) => ok(b ? URL.createObjectURL(b) : '')); }; img.onerror = () => ok(''); img.src = `/me/body/${name}.webp`; })); return DYED.get(k); };
function Muscle({ i }) { const [src, set] = useState(''); useEffect(() => { let on = true; dyed(`${i.view}-${i.name}`, i.tone).then((x) => on && set(x)); return () => { on = false; }; }, [i.view, i.name, i.tone]); return src ? <g className="d-in"><image className="d-glowing" href={src} x={i.x} y={i.y} width={i.w} height={i.h} style={{ opacity: 0.28 + 0.6 * i.level }} /></g> : null; }

const Defs = memo(() => <defs>
  {['mint', 'sky', 'gold', 'rose'].map((t) => <React.Fragment key={t}><radialGradient id={`aura-${t}`}><stop offset="0" stopColor={v(t)} stopOpacity=".34" /><stop offset=".45" stopColor={v(t)} stopOpacity=".12" /><stop offset="1" stopColor={v(t)} stopOpacity="0" /></radialGradient></React.Fragment>)}
  {['mint', 'sky', 'gold', 'rose', 'ink', 'dim'].map((t) => <linearGradient key={t} id={`hill-${t}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={v(t)} stopOpacity=".26" /><stop offset="1" stopColor={v(t)} stopOpacity=".02" /></linearGradient>)}
  <linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" x2="1400" y1="0" y2="0"><stop offset="0" stopColor={v('mint')} stopOpacity=".12" /><stop offset=".5" stopColor={v('mint')} stopOpacity=".65" /><stop offset="1" stopColor={v('mint')} stopOpacity=".12" /></linearGradient>
  <linearGradient id="tar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c3b4d" stopOpacity=".55" /><stop offset="1" stopColor="#0d2130" stopOpacity=".96" /></linearGradient>
  <linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f5a66" stopOpacity=".5" /><stop offset="1" stopColor="#0b1a29" stopOpacity=".2" /></linearGradient>
  <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f6f96" stopOpacity=".72" /><stop offset="1" stopColor="#0b2438" stopOpacity=".55" /></linearGradient>
  <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f3038" stopOpacity=".75" /><stop offset="1" stopColor="#070b11" stopOpacity=".2" /></linearGradient>
</defs>);

/** One thing on the canvas. It's put down when its part is told, and from then on it glides. Each is a picture of its own, so that the browser paints again only the ones that change. */
const Item = memo(({ i, quick, look, lit, hot }) => { const Is = IS[i.t]; return Is ? <svg className={`d-it d-at d-${i.t} d-${look}`} style={dress(i)} width="1" height="1" aria-hidden="true"><Is i={i} quick={quick} lit={lit} hot={hot} /></svg> : null; }, (a, b) => (a.quick === b.quick || !['txt', 'pic'].includes(a.i.t)) && a.hot === b.hot && a.look === b.look && a.sig === b.sig && (a.i.t !== 'trail' || a.lit === b.lit));

/** The skeleton and the real thing together: a part that has come takes the place that was kept for it. */
function blend(s, ghosts, title, form) {
  if (!s && !ghosts) return { v: 1, title, form: form || 'flow', dials: [], sums: [], steps: [], parts: [], links: [] }; if (!s) return { ...ghosts, parts: ghosts.parts.map((p) => ({ ...p, id: `ghost-${p.id}`, ghost: true, under: p.under && `ghost-${p.under}` })), links: ghosts.links.map((l) => ({ ...l, from: `ghost-${l.from}`, to: `ghost-${l.to}` })), title, form: form ?? ghosts.form };
  if (s.done || !ghosts || ghosts.form !== s.form) return s; const low = (t) => (t ?? '').toLowerCase(), kind = ghosts.parts.at(-1)?.is, mine = s.parts.filter((p) => p.is === kind), taken = new Set(), at = new Map();
  ghosts.parts.forEach((g) => { const m = mine.find((p) => !taken.has(p) && low(p.label) === low(g.label)); if (m) { taken.add(m); at.set(g, m); } }); const rest = mine.filter((p) => !taken.has(p)); ghosts.parts.filter((g) => g.is === kind && !at.has(g)).forEach((g) => { const m = rest.shift(); if (m) at.set(g, m); });
  const used = new Set(at.values()), left = ghosts.parts.filter((g) => at.has(g) || g.is === kind).map((g) => at.get(g) ?? { ...g, id: `ghost-${g.id}`, ghost: true, label: '', under: s.parts.find((p) => p.is === 'node')?.id }); return { ...s, parts: [...s.parts.filter((p) => !used.has(p)), ...left] };
}

/** While it's being told, time goes along: the years begin at nothing and arrive with the last sentence. A hand on the slider ends that. */
function untold(s, { all, touched, step, at }) {
  const d = s?.form === 'grow' && !all && !touched && !calm() && s.dials.find((x) => x.time), n = s?.steps.length ?? 0; if (!d || n < 2 || step >= n - 1 || typeof d.value !== 'number') return null;
  const v = has(at, d.id) ? at[d.id] : d.value, k = 0.14 + (0.86 * step) / (n - 1); return { ...at, [d.id]: d.min + Math.round(((v - d.min) * k) / d.step) * d.step };
}
const useSize = (ref) => { const [size, set] = useState([0, 0]); useLayoutEffect(() => { const el = ref.current, fit = () => set([Math.round(el.clientWidth), Math.round(el.clientHeight)]), o = new ResizeObserver(fit); fit(); o.observe(el); return () => o.disconnect(); }, [ref]); return size; };
/* The light behind it: low and steady, so that what is drawn stands out */
const WEEKS = [0.34, 0.3, 0.38, 0.46, 0.42, 0.5, 0.6, 0.52, 0.44, 0.36, 0.3, 0.34, 0.42, 0.38, 0.3, 0.26, 0.32, 0.42, 0.55, 0.66, 0.72, 0.62, 0.5, 0.44, 0.5, 0.4];
let sky = null;
/** It's made once and kept, out of sight, for the next drawing: making it takes a while on a tablet. */
const skies = () => { if (!sky) { const el = document.createElement('div'), off = document.createElement('div'); off.className = 'draw-off'; el.className = 'draw-light'; off.append(el); document.body.append(off); sky = { el, off, light: light(el, () => [0, 1, 0.16, 0.12], 12) }; sky.light.set(WEEKS); } return sky; };
const Sky = memo(() => { const ref = useRef(null); useEffect(() => { let on = null; const t = setTimeout(() => { on = skies(); ref.current?.append(on.el); on.light.fit(); }, sky ? 0 : 1200); return () => { clearTimeout(t); if (on) on.off.append(on.el); }; }, []); return <div className="draw-sky" ref={ref} aria-hidden="true" />; });
/** Everything that takes time, before anybody asks for a drawing. */
export const warm = () => { skies(); for (const view of ['front', 'back']) new Image().src = `/me/body/${view}.webp`; const s = clean(READY.find((x) => x.id === 'compound').scene); for (const years of [20, 3]) layout(s, { w: 1333, h: 800, at: { years } }); };

/** Moves the view: two fingers, the wheel, a drag, and a close look at one part. It works on the element itself, so React has nothing to do while a finger moves. */
function useView(host, cam, w, h, target, frame, onTap) {
  const at = useRef({ x: 0, y: 0, z: 1 }), rest = useRef();
  const put = useCallback((n, glide) => {
    const el = cam.current; if (!el) return; const z = keep(n.z, 0.8, 5), mx = w * 0.5 * Math.max(1, z), my = h * 0.5 * Math.max(1, z); at.current = { z, x: keep(n.x, w * 0.5 - mx * 1.5 - w * 0.25 * z, w * 0.75), y: keep(n.y, h * 0.5 - my * 1.5 - h * 0.25 * z, h * 0.75) };
    // While it moves it's one picture that the graphics chip shifts. Afterwards it's drawn sharp again.
    el.style.willChange = 'transform'; el.style.transition = glide && !calm() ? 'transform 800ms cubic-bezier(.3,.05,.15,1)' : 'none'; el.style.transform = `translate(${at.current.x}px,${at.current.y}px) scale(${z})`; host.current.dataset.near = z > 1.04 || Math.abs(at.current.x) + Math.abs(at.current.y) > 20 ? 'yes' : ''; clearTimeout(rest.current); rest.current = setTimeout(() => { el.style.willChange = ''; }, glide ? 900 : 260);
  }, [cam, host, w, h]);
  const home = useCallback(() => put({ x: 0, y: 0, z: 1 }, true), [put]);
  const box = target && [target.x, target.y, target.w, target.h].map(Math.round).join(), last = useRef('');
  useEffect(() => { if (!w || !frame) return; if (!box) { if (last.current) home(); last.current = ''; return; } last.current = box; const [bx, by, bw, bh] = box.split(',').map(Number), fw = frame.x1 - frame.x0, fh = frame.y1 - frame.y0, z = keep(Math.min((fw * 0.62) / bw, (fh * 0.62) / bh), 1, 2.6); put({ z, x: (frame.x0 + frame.x1) / 2 - (bx + bw / 2) * z, y: (frame.y0 + frame.y1) / 2 - (by + bh / 2) * z }, true); }, [box, w, h, home, put]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(rest.current), []);
  useEffect(() => {
    const el = host.current, on = new Map(); let start = null, moved = false, down = 0, tapped = 0, spot = null;
    const zoom = (z, cx, cy, from = at.current) => { const k = keep(z, 0.8, 5) / from.z; put({ z: from.z * k, x: cx - (cx - from.x) * k, y: cy - (cy - from.y) * k }); }, mid = () => { const p = [...on.values()]; return p.length < 2 ? { x: p[0].x, y: p[0].y, d: 0 } : { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; }, again = () => { start = on.size ? { ...mid(), from: { ...at.current } } : null; };
    const pd = (e) => { if (e.target.closest('.draw-ui')) return; on.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (on.size === 1) { moved = false; down = performance.now(); spot = e.target; } else moved = true; again(); };
    const pm = (e) => { if (!on.has(e.pointerId)) return; on.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mid(); if (!moved && Math.hypot(m.x - start.x, m.y - start.y) < 9) return; if (!moved) { moved = true; again(); try { el.setPointerCapture(e.pointerId); } catch { /* it's gone already */ } return; } const k = start.d ? m.d / start.d : 1, z = keep(start.from.z * k, 0.8, 5), r = z / start.from.z; put({ z, x: m.x - (start.x - start.from.x) * r, y: m.y - (start.y - start.from.y) * r }); };
    const pu = (e) => { if (!on.delete(e.pointerId)) return; if (!on.size && !moved && performance.now() - down < 600 && e.type === 'pointerup') { const t = performance.now(), id = spot?.closest?.('[data-id]')?.dataset.id; if (t - tapped < 320) { tapped = 0; if (at.current.z > 1.04) home(); else { put({ ...at.current }, true); const z = 2; put({ z, x: e.clientX - e.clientX * z, y: e.clientY - e.clientY * z }, true); } } else { tapped = t; onTap(id ?? null); } } if (!on.size && at.current.z < 1) home(); again(); };
    const wheel = (e) => { if (e.target.closest('.draw-ui')) return; e.preventDefault(); zoom(at.current.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX, e.clientY); };
    el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu); el.addEventListener('pointercancel', pu); el.addEventListener('wheel', wheel, { passive: false });
    return () => { el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu); el.removeEventListener('pointercancel', pu); el.removeEventListener('wheel', wheel); };
  }, [host, put, home, onTap]);
  return { home, by: (dx, dy, k = 1) => { const p = at.current; put({ z: p.z * k, x: w / 2 - (w / 2 - p.x) * k + dx, y: h / 2 - (h / 2 - p.y) * k + dy }, true); }, at };
}

let took = 0, free = 0; // how long the drawing needed for its last change, and when it may be asked for the next
/** One slider. It follows the finger by itself, and tells the drawing once for each frame, or less often where that takes longer. */
function Slider({ d, now, text, held }) {
  const [mine, setMine] = useState(null), next = useRef(0), want = useRef(0), at = mine ?? now, share = ((at - d.min) / (d.max - d.min || 1)) * 100;
  useEffect(() => { setMine(null); }, [now]); useEffect(() => () => cancelAnimationFrame(next.current), []);
  const go = (e) => { want.current = Number(e.target.value); setMine(want.current); held(); const tell = (t) => { if (t < free) { next.current = requestAnimationFrame(tell); return; } next.current = 0; const t0 = performance.now(); flushSync(() => live.dial(d.id, want.current)); took = performance.now() - t0; free = took > 5 ? t0 + took * 3 : 0; }; if (!next.current) next.current = requestAnimationFrame(tell); }, done = (e) => live.post({ dial: { id: d.id, value: Number(e.target.value) } });
  return <label className="draw-dial"><span>{d.label}<b>{text}</b></span><input type="range" min={d.min} max={d.max} step={d.step} value={at} aria-valuetext={text} style={{ '--at': `${share}%` }} onChange={go} onPointerUp={done} onKeyUp={(e) => /^(Arrow|Page|Home|End)/.test(e.key) && done(e)} /></label>;
}
const PEN = { close: 'M6 6l12 12M18 6L6 18', keep: 'M7 4h10v16l-5-4-5 4z', kept: 'M5 12.5l4.5 4.5L19 7.5', play: 'M8 5.5v13l10.5-6.5z', pause: 'M9 6v12M15 6v12', again: 'M5 12a7 7 0 1 0 2.2-5.1M5 4.5v4h4', home: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5' };
const Btn = ({ of, name, ...o }) => <button type="button" aria-label={name} title={name} {...o}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d={PEN[of]} /></svg>{o.children}</button>;

/** `keep` puts the drawing on a page of its own, `page` is true when it's on one already. */
export default function Stage({ keep: save, page }) {
  const it = useSyncExternalStore(live.watch, live.now), data = live.rows(), host = useRef(null), cam = useRef(null), sand = useRef(null), svg = useRef(null), [w, h] = useSize(host), [quick, setQuick] = useState(false), lift = useRef(), { scene, at, now, tap } = it;
  const own = useMemo(() => (data && !data.worked ? { ...data, worked } : data), [data]), merged = useMemo(() => blend(scene, it.ghosts, it.title, it.form), [scene, it.ghosts, it.title, it.form]), unfold = useMemo(() => untold(merged, it), [merged, it.all, it.touched, it.step, at]), L = useMemo(() => (merged && w ? layout(merged, { w, h, at: unfold ?? at, data: own }) : null), [merged, w, h, at, own, unfold]), vals = L?.vals ?? {}, final = useMemo(() => (unfold && scene ? values(scene, at, own) : vals), [unfold, scene, at, own, vals]);
  // With a finger on a slider everything follows at once, and afterwards things glide again.
  const held = useCallback(() => { setQuick(true); clearTimeout(lift.current); lift.current = setTimeout(() => setQuick(false), 350); }, []); useEffect(() => () => clearTimeout(lift.current), []);
  const lit = useMemo(() => new Set(it.lit), [it.lit]), ghost = useMemo(() => new Set(merged?.parts.filter((p) => p.ghost).map((p) => p.id)), [merged]), about = tap ? [tap.id] : now, there = (i) => (i.id === null ? (i.ends ? i.ends.every((e) => lit.has(e)) && (i.step ?? 0) <= Math.max(it.step, it.all ? 99 : 0) : true) : lit.has(i.id) || ghost.has(i.id));
  const seen = L ? L.items.filter((i) => IS[i.t] && there(i)) : [], sigs = new Map(seen.map((i) => [`${i.t} ${i.key}`, i]));
  // What is taken away fades first.
  const hot = scene ? scene.parts.filter((p) => p.is === 'muscle' && about.includes(p.id)).map((p) => p.name).join(' ') : '';
  const [gone, setGone] = useState([]), before = useRef(new Map()); useEffect(() => { const left = [...before.current].filter(([k, i]) => !sigs.has(k) && !i.decor && !String(i.id).startsWith('ghost-')).map(([, i]) => i); before.current = sigs; if (!left.length) return undefined; setGone(left); const t = setTimeout(() => setGone([]), 420); return () => clearTimeout(t); }, [L, it.lit]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = (i) => (ghost.has(i.id) ? 'ghost' : i.decor && i.t !== 'txt' ? 'decor' : !about.length || about.includes(i.id) || (i.ends && i.ends.some((e) => about.includes(e))) ? (about.length && i.id !== null ? 'now' : 'lit') : 'back');
  const onTap = useCallback((id) => live.tap(id), []), view = useView(host, cam, w, h, scene?.focus && L ? L.focus : null, L?.frame, onTap);
  /* Moving lights: along the lines, into a thing, out of a cloud */
  const paint = useRef(null); useEffect(() => { paint.current = dust(sand.current); return () => paint.current.end(); }, []);
  const flows = seen.filter((i) => (i.t === 'link' && i.flow) || i.t === 'dust' || i.t === 'web'); useEffect(() => { if (w) paint.current.size(w, h); }, [w, h]);
  const grains = L ? [...flows, ...L.items.filter((i) => i.t === 'dust' && lit.has(i.id))] : [], gkey = grains.map((i) => i.key + (i.d ?? '') + JSON.stringify([i.a, i.b, i.o, about.length && i.ends ? i.ends.some((e) => about.includes(e)) : 0])).join('|'); useEffect(() => { paint.current.set(calm() ? [] : grains.map((i) => ({ ...i, hot: !about.length || !i.ends || i.ends.some((e) => about.includes(e)) }))); }, [gkey]); // eslint-disable-line react-hooks/exhaustive-deps
  // What is asked about it is answered from what is really on the screen, and not from the plan.
  const parts = useRef(null); parts.current = { L, lit };
  useEffect(() => {
    live.look(() => {
      const all = [...svg.current.querySelectorAll('.d-it:not(.d-ghost) text')].filter((t) => t.textContent).map((t) => ({ t: t.textContent, b: t.getBoundingClientRect() })), ui = [...host.current.querySelectorAll('[data-chrome]')].map((e) => ({ t: e.dataset.chrome, b: e.getBoundingClientRect() })).filter((x) => x.b.width), near = view.at.current.z > 1.02, hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4, overlaps = [];
      all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (hit(a.b, b.b)) overlaps.push([a.t, b.t]); if (!near) for (const u of ui) if (hit(a.b, u.b)) overlaps.push([a.t, u.t]); });
      ui.forEach((a, i) => { for (const b of ui.slice(i + 1)) if (hit(a.b, b.b)) overlaps.push([a.t, b.t]); }); const cut = ui.filter((u) => u.b.left < -1 || u.b.right > w + 1 || u.b.bottom > h + 1 || u.b.top < -1).map((u) => u.t); return { fps: paint.current?.fps() ?? null, overlaps, clipped: [...(near ? [] : all.filter((a) => a.b.left < -1 || a.b.right > w + 1 || a.b.top < -1 || a.b.bottom > h + 1).map((a) => a.t)), ...cut, ...(parts.current.L?.clipped ?? []).filter((id) => parts.current.lit.has(id))] };
    }); return () => live.look(null);
  }, [w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { host.current?.focus({ preventScroll: true }); }, [it.n]);
  const keys = (e) => { if (e.target.matches?.('input')) { if (e.key === 'Escape') live.close(); return; } const go = { Escape: () => (tap ? live.tap(null) : live.close()), '+': () => view.by(0, 0, 1.3), '=': () => view.by(0, 0, 1.3), '-': () => view.by(0, 0, 1 / 1.3), 0: view.home, ArrowLeft: () => view.by(90, 0), ArrowRight: () => view.by(-90, 0), ArrowUp: () => view.by(0, 90), ArrowDown: () => view.by(0, -90) }[e.key]; if (go) { e.preventDefault(); go(); } };
  // On the window, because a button that has just been pressed and switched off has the focus of nobody.
  const press = useRef(null); press.current = keys; useEffect(() => { const f = (e) => press.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const say = tap ? [tap.label, tap.more].filter(Boolean) : scene?.steps.length && !it.all ? [fill(scene.steps[it.step]?.say, final, scene)] : [], tag = scene?.example ? 'Example' : scene?.source ? `From ${scene.source}` : '', wait = !scene ? (it.note ? '' : it.busy ? it.busy : it.slow ? 'Still drawing. This one takes a little longer.' : 'Drawing') : !scene.done && !it.lit.length ? 'Drawing' : '';
  const hits = L && scene ? scene.parts.filter((p) => lit.has(p.id) && (p.label || p.more) && L.boxes.has(p.id)).map((p) => ({ p, b: L.boxes.get(p.id) })).sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h) : [], started = it.scene && !page;
  return (
    <div className={`draw${quick ? ' d-quick' : unfold ? ' d-slow' : ''}${L?.frame.up ? ' d-up' : ''}`} ref={host} role="dialog" aria-label={it.title || 'Drawing'} tabIndex={-1}>
      <Sky />
      <div className="draw-cam" ref={cam}>
        <svg className="d-defs" width="0" height="0" aria-hidden="true"><Defs /></svg>
        <div ref={svg}>{[...gone.map((i) => ({ ...i, gone: true })), ...seen].map((i) => <Item key={`${i.t} ${i.key}`} i={i} quick={quick} look={i.gone ? 'gone' : look(i)} lit={i.t === 'trail' ? lit : null} hot={i.t === 'move' ? hot : undefined} sig={sign(i)} />)}</div>
        <svg className="d-hits" width={w} height={h} role="group" aria-label={it.title || 'Drawing'}>{hits.map(({ p, b }) => { const pad = 6, x = b.x - pad, y = b.y - pad, bw = Math.max(44, b.w + 2 * pad), bh = Math.max(44, b.h + 2 * pad); return <rect key={p.id} data-id={p.id} className="d-hit" x={x} y={y} width={bw} height={bh} rx="10" tabIndex={0} role="button" aria-label={[fill(p.label, vals, scene), p.value !== undefined && typeof p.value === 'string' ? told(scene, vals, has(vals, p.id) ? p.id : p.value) : '', fill(p.more, vals, scene)].filter(Boolean).join('. ')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); live.tap(p.id); } }} />; })}</svg>
        <canvas ref={sand} aria-hidden="true" />
      </div>
      <header data-chrome="title"><h1>{it.title}</h1>{tag && <p>{tag}</p>}</header>
      <div className={`draw-foot${scene?.dials.length > 2 ? ' d-many' : scene?.dials.length ? '' : ' d-bare'}`}>
        <div className="draw-say" data-chrome="sentence" role="status" key={say.join() || wait || it.note}>{it.note && <p className="d-note">{it.note}</p>}{wait ? <p className="d-wait">{wait}<i /><i /><i /></p> : say.length > 0 && <p>{tap && say.length > 1 ? <><strong>{say[0]}</strong> {say[1]}</> : say[0]}</p>}</div>
        {scene?.dials.length > 0 && <div className="draw-ui draw-dials" data-chrome="sliders">{scene.dials.map((d) => <Slider key={d.id} d={d} now={vals[d.id] ?? d.min} text={told(scene, vals, d.id)} held={held} />)}</div>}
        <div className="draw-ui draw-does" data-chrome="buttons"><Btn of="home" name="Show all of it" className="round d-far" onClick={() => { if (scene?.focus) live.act({ focus: null }); view.home(); }} />{scene?.steps.length > 0 && !it.voice && scene.done && <Btn of={it.playing ? 'pause' : it.all ? 'again' : 'play'} name={it.playing ? 'Pause' : it.all ? 'Tell it again' : 'Go on'} className="round" onClick={() => (it.playing ? live.pause() : live.play())} />}
          {started && <Btn of={it.kept ? 'kept' : 'keep'} name={it.kept ? 'Kept on a page' : 'Keep this on a page'} disabled={it.kept} className="d-keep" onClick={() => save?.(live.scene())}><span>{it.kept ? 'Kept' : 'Keep'}</span></Btn>}<Btn of="close" name="Close the drawing" className="round" onClick={live.close} /></div>
      </div>
    </div>
  );
}
/** What an item looks like, in short. When it's the same, nothing is drawn again. */
const SIGNS = new WeakMap(), sign = (i) => SIGNS.get(i) ?? (() => { const { box, ...o } = i, t = JSON.stringify(o); SIGNS.set(i, t); return t; })();
/** The numbers of a scene, for those who can't see it. */
export const inWords = (s, data) => { const vals = values(s, {}, data); return s.parts.filter((p) => p.label).map((p) => fill(p.label, vals, s)); };
