import React, { useEffect, useRef, useState } from 'react';
import { pretty } from './hub';

export const Panel = ({ title, side, wide, children }) => (
  <section className={wide ? 'panel wide' : 'panel'}>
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

/** One form for every kind of entry. A field is [name, label, type or list of choices, extra attributes]. */
export const Form = ({ fields, go, label = 'Save' }) => {
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget, v = {};
    for (const [name, , type] of fields) { const t = String(new FormData(form).get(name) ?? '').trim(); if (t !== '') v[name] = type === 'number' ? Number(t) : t; }
    setBusy(true);
    if (await go(v)) form.reset();
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      {fields.map(([name, text, type = 'text', more = {}]) => (
        <label key={name}><span>{text}</span>
          {Array.isArray(type) ? <select name={name} {...more}>{type.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            : <input name={name} type={type} {...(type === 'number' ? { step: 'any', inputMode: 'decimal', min: 0 } : {})} autoComplete="off" {...more} />}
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
  const [ref, w] = useWidth(), [on, setOn] = useState(null), h = 206, l = 44, r = 14, t = 22, b = 26;
  if (!points.length) return <p className="none" ref={ref}>Nothing logged yet.</p>;
  const ys = points.map((p) => p.y).concat(goal ?? []), marks = ticks(bars ? 0 : Math.min(...ys), Math.max(...ys, bars ? 1 : -Infinity)), lo = marks[0], hi = marks.at(-1);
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
