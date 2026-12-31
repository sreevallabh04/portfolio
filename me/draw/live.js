// What is on the canvas right now, and window.hqDraw, through which Jarvis draws. No picture is made here, so it's there from the first moment:
// before the page's data, before anybody has signed in, and before the drawing part of the page has loaded.
import { apply, clean, cueAt, fill, simple, simpler, spoken, start, told, turned, values } from './scene.js';
import { has } from './sums.js';

const SPEED = 2.6, LATE = 5000, GONE = 25000; // words a second when it plays by itself, and how long it waits for a voice and for a drawing
const none = { open: false, n: 0, title: '', form: '', points: [], ghosts: null, scene: null, words: '', all: false, lit: [], step: 0, now: [], at: {}, note: '', tap: null, voice: false, playing: false, kept: false, since: 0, slow: false, touched: false };
let it = none, data = null, eyes = null, timer, clock; const ears = new Set();
export const now = () => it, watch = (f) => { ears.add(f); return () => ears.delete(f); };
const tell = () => { for (const f of ears) f(); }, turn = (o) => { it = { ...it, ...o }; tell(); };
/** The page's own rows, once they're there. */
export const feed = (d) => { data = d; tell(); }; export const rows = () => data;
/** The drawing part of the page tells here how it is going: frames, and labels that don't fit. */
export const look = (f) => { eyes = f; };
export const post = (o) => { try { window.jarvis?.postMessage(JSON.stringify(o)); } catch { /* nobody is listening */ } };
const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let heard = {}; // the last answer, because a finger on a slider asks for it again and again
/** What has to be visible by now. What was shown once stays, whatever is said after it. */
function lighten(o = {}) {
  const s = { ...it, ...o }; if (!s.scene) return s; if (heard.scene !== s.scene || heard.words !== s.words) heard = { scene: s.scene, words: s.words, cue: cueAt(s.scene, s.words) }; const c = heard.cue, all = s.all || !s.scene.steps.length, was = new Set(s.lit), ids = s.scene.parts.map((p) => p.id);
  return { ...s, lit: ids.filter((id) => all || was.has(id) || c.lit.includes(id)), step: Math.max(s.step, c.step), now: s.all ? [] : c.now };
}
const show = (o) => { it = lighten(o); tell(); };

/* Without a voice it tells itself, at reading speed */
const hush0 = () => { clearInterval(clock); clock = null; };
export function play(again = false) {
  hush0(); if (!it.scene) return; if (calm()) { show({ all: true, playing: false }); return; }
  const all = spoken(it.scene, data).join(' ').split(/\s+/), from = again || it.all ? 0 : it.words ? it.words.split(/\s+/).length : 0, t0 = Date.now(); if (again || it.all) it = { ...it, lit: [], step: 0, all: false, words: '' };
  show({ playing: true }); clock = setInterval(() => { const n = from + Math.floor(((Date.now() - t0) / 1000) * SPEED); if (n >= all.length + 4) { hush0(); show({ words: all.join(' '), all: true, playing: false }); } else if (n !== it.words.split(/\s+/).length) show({ words: all.slice(0, n).join(' ') }); }, 120);
}
export const pause = () => { hush0(); turn({ playing: false }); };
/** Nothing has come for long: say so, and in the end draw the plain one. */
function wait() {
  clearTimeout(timer); const step = () => {
    if (!it.open || it.over) return; const age = Date.now() - it.since;
    if (!it.scene && age > GONE) { plain('The drawing didn’t come through. This is a simple one.'); return; } if (!it.scene && age > 6000 && !it.slow) turn({ slow: true });
    if (it.scene?.done && !it.voice && !it.playing && !it.all && Date.now() - it.ready > (it.own ? 300 : LATE)) { play(); return; } if (!it.scene?.done || (!it.voice && !it.all && !it.playing)) timer = setTimeout(step, 400);
  }; timer = setTimeout(step, 400);
}
const plain = (note) => { const s = simple(it.title, it.form, it.points); show({ scene: s, ghosts: null, note, slow: false, ready: Date.now() }); wait(); };

/** The canvas, at once. With points it already shows where things will be. `scene` is a drawing that is there already. */
export function open(o = {}) {
  hush0(); const title = typeof o.title === 'string' ? o.title.slice(0, 80) : '', points = Array.isArray(o.points) ? o.points : []; let scene = null; if (o.scene) { try { scene = { ...clean(o.scene), done: true }; } catch { /* then there is nothing in it */ } }
  it = lighten({ ...none, open: true, n: it.n + 1, title: scene?.title || title, form: scene?.form ?? o.form ?? 'flow', points, scene, ghosts: !scene && points.length ? { ...simple(title, o.form, points), done: false } : null, since: Date.now(), ready: Date.now(), own: Boolean(scene), busy: typeof o.busy === 'string' ? o.busy.slice(0, 60) : '', page: Boolean(o.page), tied: Boolean(o.page || o.tied), note: o.scene && !scene ? 'There is nothing to draw in it.' : '' }); tell(); wait();
}
/** One line of the stream, in any order, for a new drawing or for the one that is there. */
export function line(x) {
  if (!x || typeof x !== 'object') return; if (!it.open) open({ title: x.head?.title, form: x.head?.form }); let s = it.scene; const o = {};
  if (x.trouble) { const note = typeof x.say === 'string' && x.say ? x.say.slice(0, 200) : 'The drawing can’t be made right now.'; turn({ note, ...(x.only && { over: true }) }); if (!s && !x.only) { const n = it.n; setTimeout(() => { if (it.n === n && !it.scene) plain(note); }, 2500); } }
  const fresh = !s; if (!s && (x.head || x.part || x.put || x.link)) s = start(x.head ?? { title: it.title, form: it.form }); else if (x.head && s && s.parts.length === 0 && !s.done) s = { ...start({ ...s, ...x.head }) }; else if (x.head && s) { s = apply(s, { head: x.head }); if (x.head.steps?.length) { Object.assign(o, { words: '', step: 0, all: false, now: [], voice: false }); hush0(); o.playing = false; } }
  if (!s) return; const { head, ...more } = x; s = apply(s, more); if (fresh) o.slow = false; if (x.head) { o.title = s.title || it.title; o.form = s.form; }
  if (x.set) o.touched = true; if (x.set) o.at = { ...it.at, ...Object.fromEntries(s.dials.filter((d) => has(x.set, d.id)).map((d) => [d.id, d.value])) }; if (x.head?.dials) { o.at = { ...it.at }; for (const d of x.head.dials) if (has(d ?? {}, 'value')) delete o.at[d.id]; }
  if (has(x, 'focus')) Object.assign(o, timed(s, o.at ?? it.at)); if (x.end) { o.ghosts = null; o.ready = Date.now(); } show({ ...o, scene: s }); if (x.end || x.head) wait();
}
/** A close look at the tenth year is also the tenth year on the slider. */
const timed = (s, at) => { const m = s.focus && !s.parts.some((p) => p.id === s.focus) && /(\d+)$/.exec(s.focus), d = m && s.dials.find((x) => x.time); return d ? { at: { ...at, [d.id]: Number(m[1]) }, touched: true } : {}; };
/** All the words of this answer so far. It comes ten times a second, so the page only hears of it when something changes. */
export function said(words) {
  if (!it.open || typeof words !== 'string' || (words === it.words && it.voice)) return; if (it.playing) hush0(); const c = lighten({ words, voice: true, playing: false });
  if (it.voice && c.step === it.step && c.lit.length === it.lit.length && c.now.join() === it.now.join()) it.words = words; else { it = c; tell(); }
}
/** The voice has stopped: everything is there now. */
export const hush = () => { if (it.open) { hush0(); if (it.scene) show({ all: true, playing: false }); } };
export const dial = (id, v) => { const d = it.scene?.dials.find((x) => x.id === id); if (d) show({ at: { ...it.at, [id]: v }, touched: true }); };
export function act(o) {
  if (!it.scene || !o || typeof o !== 'object') return; let s = it.scene, at = it.at; if (o.set && typeof o.set === 'object') { s = { ...s, dials: s.dials.map((d) => (has(o.set, d.id) && Number.isFinite(Number(o.set[d.id])) ? turned(d, Number(o.set[d.id])) : d)) }; at = { ...at, ...Object.fromEntries(s.dials.filter((d) => has(o.set, d.id)).map((d) => [d.id, d.value])) }; }
  const next = o.set ? { touched: true } : {}; if (has(o, 'focus')) { s = apply(s, { focus: o.focus }); next.tap = null; Object.assign(next, timed(s, at)); at = next.at ?? at; } if (o.simpler) s = simpler(s); show({ ...next, scene: s, at });
}
export const tap = (id) => { const p = id && it.scene?.parts.find((x) => x.id === id); if (!p) { turn({ tap: null }); return; } const v = values(it.scene, it.at, data), t = { id, label: fill(p.label, v, it.scene), more: fill(p.more, v, it.scene) }; turn({ tap: t }); post({ tap: { ...t, more: fill(p.more, v, it.scene, 'speech') } }); };
export function close() { if (!it.open) return; hush0(); clearTimeout(timer); turn({ open: false, playing: false, tap: null }); post({ closed: true }); }
export const keep = (done = true) => turn({ kept: done });
/** The drawing with its sliders where they are, to send along with a question about it. */
export const scene = () => (it.scene ? { ...it.scene, dials: it.scene.dials.map((d) => (has(it.at, d.id) ? turned(d, it.at[d.id]) : d)) } : null);

/** The sliders and every sum that can be seen, for Jarvis to say. */
export function numbers() {
  const s = it.scene; if (!s) return []; const v = values(s, it.at, data), used = (id) => { const t = `{${id}}`; return s.parts.some((p) => [p.sum, p.value, p.grow].includes(id) || p.values?.includes(id) || [p.label, p.more].some((x) => x?.includes(t))) || s.steps.some((x) => x.say.includes(t)); };
  const name = (x) => x.label || fill(s.parts.find((p) => p.label && !p.label.includes(`{${x.id}}`) && [p.sum, p.value].includes(x.id))?.label ?? '', v, s) || fill(s.parts.find((p) => p.is === 'row' && p.values?.includes(x.id))?.label ?? '', v, s) || x.id.replace(/-/g, ' ');
  return [...s.dials, ...s.sums.filter((x) => used(x.id)), ...s.parts.filter((p) => p.is === 'number' && p.value && typeof p.value === 'object')].filter((x) => has(v, x.id)).map((x) => ({ id: x.id, label: name(x), text: told(s, v, x.id), speech: told(s, v, x.id, 'speech') }));
}
export function state() {
  const s = it.scene, v = s ? values(s, it.at, data) : {}, e = eyes?.() ?? {}; if (!it.open) return { open: false, title: '', form: '', step: 0, dials: {}, parts: [], numbers: [], fps: null, clipped: [], overlaps: [] };
  return { open: true, title: s?.title || it.title, form: s?.form ?? it.form, step: it.step, dials: Object.fromEntries((s?.dials ?? []).map((d) => [d.id, v[d.id]])), parts: s ? s.parts.filter((p) => it.lit.includes(p.id)).map((p) => ({ id: p.id, label: fill(p.label ?? '', v, s) })) : [], numbers: numbers(), fps: e.fps ?? null, clipped: e.clipped ?? [], overlaps: e.overlaps ?? [], playing: it.playing, note: it.note };
}
export const hqDraw = { open, line, said, hush, act, close, state, scene };
/** Puts it where Jarvis finds it. */
export const offer = () => { window.hqDraw = hqDraw; post({ ready: true }); };
