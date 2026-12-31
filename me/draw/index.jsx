// The drawing on the page: window.hqDraw from the first moment, and the canvas over everything while a drawing is open. The part that draws, with all the
// illustrations, is fetched on its own, so that opening the dashboard doesn't wait for it.
import React, { Suspense, lazy, useEffect, useSyncExternalStore } from 'react';
import * as live from './live.js';
import { READY } from './scene.js';
import './draw.css';

export { feed, open, close } from './live.js';
const fetching = () => import('./stage'), Stage = lazy(fetching);
if (typeof window !== 'undefined') {
  live.offer(); const soon = () => fetching().then((m) => m.warm()).catch(() => {});
  // On the tablet a drawing can be asked for at any moment, so there it's fetched as soon as the page has nothing to do. Anywhere else it waits until it's needed.
  if (window.jarvis || /\bJarvisTab\//.test(navigator.userAgent)) { if (window.requestIdleCallback) window.requestIdleCallback(soon, { timeout: 3000 }); else setTimeout(soon, 1500); }
}
/** Jarvis keeps a drawing himself, and any other browser asks the page to. */
const kept = async (keep, scene) => { if (window.jarvis) { live.keep(); live.post({ keep: true }); } else { const why = await keep?.(scene); if (why) live.line({ trouble: 'keep', say: why, only: true }); else live.keep(); } };
/** The canvas before the part that draws is there: the sky colour and the title. */
const Soon = ({ title }) => <div className="draw" role="dialog" aria-label={title || 'Drawing'}><header><h1>{title}</h1></header><div className="draw-foot d-bare"><div className="draw-say" role="status"><p className="d-wait">Drawing<i /><i /><i /></p></div></div></div>;
export function Drawing({ keep }) {
  const it = useSyncExternalStore(live.watch, live.now); useEffect(() => {
    if (!it.open) return undefined; const was = document.activeElement, main = document.querySelector('main'), root = document.documentElement; if (main) main.style.containIntrinsicHeight = `${main.offsetHeight}px`; root.classList.add('d-open'); // the page keeps its height, and so its place
    const away = () => { if (live.now().tied) live.close(); }; window.addEventListener('hashchange', away); // back leaves a drawing that came with an address
    return () => { root.classList.remove('d-open'); window.removeEventListener('hashchange', away); was?.focus?.({ preventScroll: true }); if (window.location.hash.startsWith('#draw/')) window.history.replaceState(null, '', '#today'); }; }, [it.open]);
  return it.open ? <Suspense fallback={<Soon title={it.title} />}><Stage key={it.n} keep={(s) => kept(keep, s)} page={it.page} /></Suspense> : null;
}
/** Opens one by its address: a ready one by its name, and any other with `get`, which gives its scene or nothing. */
export async function openSaved(id, get) {
  const r = READY.find((x) => x.id === id); if (r) { live.open({ scene: r.scene, tied: true }); return true; }
  live.open({ title: '' }); try { const scene = await get(id); if (scene) { live.open({ scene, tied: true }); return true; } live.line({ trouble: 'gone', say: 'This drawing isn’t there any more. They stay for two days, unless you keep them.', only: true }); } catch { live.line({ trouble: 'offline', say: 'No connection right now.', only: true }); } return false;
}
