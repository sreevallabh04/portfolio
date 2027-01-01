import React, { useEffect, useRef, useState } from 'react';
import { pretty } from './hub';

const DRAWN = {
  today: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  week: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  training: 'M6.5 6v12M3.5 9v6M17.5 6v12M20.5 9v6M6.5 12h11',
  coach: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7h-3V8c0-3 1.5-5 3-5v11',
  money: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v3M20 11.5h-4a2 2 0 0 0 0 4h4',
  learn: 'M12 6.5C10 5 7 4.5 3.5 4.5v13C7 17.5 10 18 12 19.5c2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5zM12 6.5v13',
  library: 'M7 3.5h10a1 1 0 0 1 1 1V21l-6-4.5L6 21V4.5a1 1 0 0 1 1-1zM12 7v5M9.5 9.5h5',
  pages: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9.5 13h6M9.5 17h4',
  goals: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  life: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 7M18 14.5a6 6 0 0 1 4 5.5v1',
  setup: 'M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  more: 'M4 7h16M4 12h16M4 17h16',
  run: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7',
  rest: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
  done: 'm5 12.5 4.5 4.5L19 7.5',
  missed: 'M6 6l12 12M18 6 6 18',
  send: 'M12 20V4M5 11l7-7 7 7',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
};
/** Always beside a word, or on a button that has its own name. */
export const Icon = ({ of, size = 24 }) => <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={DRAWN[of]} /></svg>;
export const Stats = ({ of }) => <dl className="stats">{of.filter((x) => x[1]).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
export const Top = ({ title, sub, children }) => <div className="top"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children}</div>;
export const Panel = ({ title, side, wide, kind, children }) => (
  <section className={`panel${wide ? ' wide' : ''}${kind ? ` ${kind}` : ''}`}>
    {title && <header><h2>{title}</h2>{side}</header>}
    {children}
  </section>
);
export const Row = ({ children, sub, end }) => <div className="row"><div><div>{children}</div>{sub && <small>{sub}</small>}</div>{end}</div>;
export const Meter = ({ label, now, goal, unit = '' }) => {
  const left = Math.round(goal - now);
  return (
    <div className="meter">
      <div><strong>{Math.round(now).toLocaleString('en-IN')}</strong> of {goal.toLocaleString('en-IN')}{unit} {label}</div>
      <div className="track" role="img" aria-label={`${Math.round((now / goal) * 100)}% of ${label}`}><i style={{ width: `${Math.min(100, (now / goal) * 100)}%` }} /></div>
      <small>{left > 0 ? `${left.toLocaleString('en-IN')}${unit} left` : left === 0 ? 'Exactly there' : `${-left}${unit} over`}</small>
    </div>
  );
};

/** Lets one save run at a time, so a second tap on a slow connection can't add the same thing twice. `free` lets the next one start before `work` is over. */
export const useOnce = () => {
  const [busy, setBusy] = useState(false), on = useRef(null);
  return [busy, async (work) => {
    if (on.current) return false;
    const mine = {}, free = () => { if (on.current === mine) { on.current = null; setBusy(false); } }; on.current = mine; setBusy(true);
    try { return await work(free); } finally { free(); }
  }];
};
/** What is left in a box once `sent` is saved: nothing, or what was typed in the meantime without the part that is saved. */
export const rest = (now, sent) => (now === sent ? '' : now.startsWith(sent) && /^\s*[,;\s]/.test(now.slice(sent.length)) ? now.slice(sent.length).replace(/^[\s,;]+/, '') : now);
/** Makes the boxes of a new form follow what is saved elsewhere, until someone types in them. */
export const settle = (form) => form?.reset();
/** What was changed in a form, by name. Only that is saved, so a correction sent from WhatsApp in the meantime stays. */
export const changed = (form) => Object.fromEntries([...form.elements].filter((x) => x.name && (x.options ? !x.selectedOptions[0]?.defaultSelected : x.value !== x.defaultValue)).map((x) => [x.name, x.type === 'password' ? x.value : x.value.trim()]));

/**
 * One form for every kind of entry. A field is [name, label, type or list of choices, extra attributes].
 * `go` gets what is filled in. With `keep` the form is about something that is there already: `go` gets only what was
 * changed, null for what was emptied, and the boxes stay filled.
 */
export const Form = ({ fields, go, label = 'Save', keep }) => {
  const [busy, once] = useOnce();
  const submit = (e) => {
    e.preventDefault();
    const form = e.currentTarget, box = (name) => form.elements[name], now = keep && changed(form), v = {}, all = () => fields.map(([name]) => [name, box(name).value]), sent = Object.fromEntries(all());
    for (const [name, , type] of fields) { const raw = box(name).value, t = type === 'password' ? raw : raw.trim(); if (now ? name in now : t !== '') v[name] = t === '' ? null : type === 'number' ? Number(t) : t; }
    once(async () => {
      if (!(await go(v))) return;
      // What was typed while this was being saved isn't saved yet, so it stays in its box and counts as changed.
      const later = all().filter(([name, x]) => x !== sent[name]);
      if (keep) Object.keys(now).forEach((name) => { box(name).defaultValue = sent[name]; });
      form.reset(); later.forEach(([name, x]) => { if (box(name).value !== x) box(name).value = x; });
    });
  };
  return (
    <form onSubmit={submit} ref={settle}>
      {fields.map(([name, text, type = 'text', more = {}]) => (
        <label key={name}><span>{text}</span>
          {Array.isArray(type) ? <select name={name} {...more}>{type.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            : <input name={name} type={type} {...(type === 'number' ? { step: 'any', inputMode: 'decimal', min: 0 } : {})} autoComplete="off" {...more} defaultValue={more.defaultValue ?? ''} />}
        </label>
      ))}
      <button className="solid" disabled={busy}>{busy ? 'Saving' : label}</button>
    </form>
  );
};

const useWidth = () => {
  const ref = useRef(null), [w, setW] = useState(0);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width))); o.observe(ref.current); return () => o.disconnect(); }, []);
  return [ref, w];
};
const ticks = (lo, hi) => {
  const raw = (hi - lo || 1) / 3, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw), out = [];
  for (let v = Math.floor(lo / step) * step; ; v += step) { out.push(Math.round(v * 1000) / 1000); if (v >= hi) return out; }
};
/** One series, as a line over dates or as bars. A goal is drawn as a dashed line. */
export const Chart = ({ points, unit = '', bars, goal, name }) => {
  const [ref, w] = useWidth(), [on, setOn] = useState(null), h = 206, r = 14, t = 22, b = 26;
  // The same box with and without numbers, so its width is known when the first one arrives.
  if (!points.length) return <div className="chart" ref={ref}><p className="none">Nothing logged yet.</p></div>;
  const ys = points.map((p) => p.y).concat(goal ?? []), marks = ticks(bars ? 0 : Math.min(...ys), Math.max(...ys, bars ? 1 : -Infinity)), lo = marks[0], hi = marks.at(-1);
  const l = Math.max(44, 14 + 7.5 * Math.max(...marks.map((v) => v.toLocaleString('en-IN').length))); // room for the longest number on the left
  const first = Date.parse(points[0].x), span = Date.parse(points.at(-1).x) - first || 1, slot = (w - l - r) / points.length;
  const X = (p, i) => (bars ? l + slot * (i + 0.5) : points.length === 1 ? l + (w - l - r) / 2 : l + ((Date.parse(p.x) - first) / span) * (w - l - r)), Y = (v) => t + (1 - (v - lo) / (hi - lo || 1)) * (h - t - b);
  const near = (e) => { const x = e.clientX - ref.current.getBoundingClientRect().left; let k = 0; points.forEach((p, i) => { if (Math.abs(X(p, i) - x) < Math.abs(X(points[k], k) - x)) k = i; }); setOn(k); };
  const last = points.length - 1, p = points[on], bw = Math.min(28, Math.max(2, slot - 2));
  return (
    <div className="chart" ref={ref}>
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={`${name}. Latest ${points[last].y}${unit} on ${pretty(points[last].x)}.`} onPointerMove={near} onPointerDown={near} onPointerLeave={() => setOn(null)}>
          {marks.map((v) => <g key={v}><line x1={l} x2={w - r} y1={Y(v)} y2={Y(v)} className="grid" /><text x={l - 8} y={Y(v) + 4} textAnchor="end">{v.toLocaleString('en-IN')}</text></g>)}
          {[0, last].filter((v, i, a) => a.indexOf(v) === i).map((i) => <text key={i} x={i ? w - r : l} y={h - 6} textAnchor={i ? 'end' : 'start'}>{pretty(points[i].x)}</text>)}
          {bars ? points.map((q, i) => q.y > 0 && <path key={q.x} className={on === null || on === i ? 'bar' : 'bar dim'} d={`M${X(q, i) - bw / 2},${Y(0)}V${Math.min(Y(0), Y(q.y) + 4)}q0,-4 4,-4h${Math.max(0, bw - 8)}q4,0 4,4V${Y(0)}Z`} />)
            : <><polyline className="line" points={points.map((q, i) => `${X(q, i)},${Y(q.y)}`).join(' ')} /><circle className="dot" r="4" cx={X(points[last], last)} cy={Y(points[last].y)} /></>}
          {goal != null && <><line x1={l} x2={w - r} y1={Y(goal)} y2={Y(goal)} className="goal" /><text x={w - r} y={11} textAnchor="end">dashed line: target {goal.toLocaleString('en-IN')}</text></>}
          {p && !bars && <><line x1={X(p, on)} x2={X(p, on)} y1={t} y2={h - b} className="cross" /><circle className="dot" r="5" cx={X(p, on)} cy={Y(p.y)} /></>}
        </svg>
      )}
      {p && <div className="tip" style={{ left: Math.min(Math.max(X(p, on), 70), w - 70) }}><strong>{p.y.toLocaleString('en-IN')}{unit}</strong> {pretty(p.x)}</div>}
      <details><summary>Show as a table</summary><table><tbody>{[...points].reverse().map((q) => <tr key={q.x}><td>{pretty(q.x, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>{q.y.toLocaleString('en-IN')}{unit}</td></tr>)}</tbody></table></details>
    </div>
  );
};
