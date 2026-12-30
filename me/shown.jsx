// A page made of charts. `view` on the page says which pieces, view.js works them out from the live data, and this draws them.
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { STILL, edit } from './hub';
import { summary } from './markdown';
import { Icon, Panel, useOnce } from './parts';
import { amount, isShown, kept, nearest, plain, plot, point, roll, shown, spark, spot, target, unitOf, ways } from './shown.js';
import { light, months, picture, tall } from './sky';
import { METRICS } from './view.js';
import './shown.css';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const useShown = (view, h, d) => useMemo(() => shown(view, h, d), [view, h, d]);

/** A value that counts on from the old one when the data changes. It doesn't when the page opens. */
function Count({ of }) {
  const ref = useRef(null), was = useRef(of);
  useLayoutEffect(() => {
    const el = ref.current, from = was.current; was.current = of; if (from === of || STILL || calm() || document.hidden) return undefined;
    let next; const start = performance.now(), step = (t) => { const k = Math.min(1, Math.max(0, (t - start) / 600)); el.textContent = roll(from, of, 1 - (1 - k) ** 4); if (k < 1) next = requestAnimationFrame(step); };
    step(start); next = requestAnimationFrame(step); return () => { cancelAnimationFrame(next); el.textContent = of; };
  }, [of]);
  return <span ref={ref}>{of}</span>;
}

/** Points at one of many: with a mouse, a finger that slides, or the arrow keys. */
const usePoint = (xs) => {
  const [at, set] = useState(null), n = xs.length, on = at !== null && at < n ? at : null, off = () => set(null);
  const near = (e) => set(nearest(xs, e.clientX - e.currentTarget.getBoundingClientRect().left));
  const key = (e) => {
    const to = { ArrowLeft: (on ?? n) - 1, ArrowRight: (on ?? n - 2) + 1, Home: 0, End: n - 1, Escape: null }[e.key]; if (to === undefined || (to === null && on === null)) return;
    e.preventDefault(); set(to === null ? null : Math.min(n - 1, Math.max(0, to)));
  };
  return [on, STILL || !n ? {} : { onPointerMove: near, onPointerDown: near, onPointerLeave: (e) => e.pointerType !== 'touch' && off(), onPointerCancel: off, onBlur: off, onKeyDown: key }];
};
/** What one point says, near it and always inside the box. */
const Tip = ({ x, w, says: [value, ...more] }) => <div className="says" aria-hidden="true" style={{ left: x, transform: `translateX(-${Math.round((x / w) * 100)}%)` }}><strong>{value}</strong>{more.filter(Boolean).map((t) => <span key={t}>{t}</span>)}</div>;
const slider = (n, on, name, text) => (STILL ? { role: 'img', 'aria-label': `${name}. ${text}` } : { tabIndex: 0, role: 'slider', 'aria-label': name, 'aria-valuemin': 1, 'aria-valuemax': n, 'aria-valuenow': (on ?? n - 1) + 1, 'aria-valuetext': text });

const useWidth = () => {
  const ref = useRef(null), [w, setW] = useState(0);
  useLayoutEffect(() => { const fit = () => setW(Math.floor(ref.current.clientWidth)); if (STILL) { fit(); const t = setInterval(fit, 200); return () => clearInterval(t); } const o = new ResizeObserver(fit); fit(); o.observe(ref.current); return () => o.disconnect(); }, []);
  return [ref, w];
};
/** Starts a chart's one drawing when it comes into view, so it isn't over before anybody has seen it. */
const useSeen = (ref) => useEffect(() => { if (STILL) return undefined; const el = ref.current, o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.dataset.seen = ''; o.disconnect(); } }, { threshold: 0.2 }); o.observe(el); return () => o.disconnect(); }, [ref]);
// The shape of a mark, also as a style, so that it can glide to a new one. A browser that can't do that uses the attribute.
const D = ({ d, ...o }) => <path d={d} style={{ d: `path("${d}")`, ...o.style }} {...o} />;

/** One series, as a line over days or as bars. Only what `marks` names is called out. The rest is for whoever points at it. */
function Plot({ c }) {
  const [ref, w] = useWidth(), id = useId(), [high, setHigh] = useState(0), { points } = c, last = points.length - 1;
  useLayoutEffect(() => setHigh(Math.round(ref.current.getBoundingClientRect().height)), [ref, w]); useSeen(ref);
  const g = useMemo(() => (w > 0 && high > 0 ? (STILL ? plot(c, w, high, 11.5, false) : plot(c, w, high)) : null), [c, w, high]), [on, hands] = usePoint(useMemo(() => g?.at.map((q) => q.x) ?? [], [g])), i = on ?? last, q = on !== null && g?.at[on], named = new Set(c.marks.map((m) => m.x));
  const says = [...point(points[i], c), c.goal !== null && target(c)];
  return (
    <div className="plot" ref={ref}>
      {g && <svg width={w} height={high} key={`${c.by} ${c.when} ${c.draws}`} className={on === null ? undefined : 'on'} {...slider(points.length, on, `${c.name}, ${c.when}`, says.filter(Boolean).join(', '))} {...hands}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--mint)" stopOpacity="0.2" /><stop offset="1" stopColor="var(--mint)" stopOpacity="0" /></linearGradient></defs>
        {g.axis.map((v, k) => <g key={k}><line x1={g.l} x2={w - g.r} y1={v.y} y2={v.y} className="hair" /><text x={g.l - 10} y={v.y + 5} textAnchor="end">{v.t}</text></g>)}
        {g.names.map((m) => <text key={m.t + m.x} x={m.x} y={high - 6} textAnchor="middle">{m.t}</text>)}
        {g.line && <D d={g.area} className="wash" fill={`url(#${id})`} />}
        {g.bars.map((d, k) => d && <D key={points[k].x} d={d} className={`bar${named.has(points[k].x) ? ' mark' : ''}${on === k ? ' at' : ''}`} style={{ '--n': k / last || 0, transformOrigin: `0 ${g.floor}px` }} />)}
        {g.goal !== null && <><line x1={g.l} x2={w - g.r} y1={g.goal} y2={g.goal} className="goal" />{!STILL && <text x={w - g.r} y={g.t - 32} textAnchor="end">dashed line: {target(c)}</text>}</>}
        {g.line && <D d={g.line} className="line" pathLength="1" />}
        {q && !g.bars.length && <line x1={q.x} x2={q.x} y1={g.t - 8} y2={g.floor} className="cross" />}
        {g.says.map((s) => <React.Fragment key={points[s.i].x}>{g.line && <circle cx={s.x} cy={s.y} r="5" className="dot" />}{s.stem && <line x1={s.x} x2={s.x} y1={s.stem[0]} y2={s.stem[1]} className="stem" />}{!s.hide && <text x={s.tx} y={s.ty} textAnchor="middle" className="named">{s.say}</text>}</React.Fragment>)}
        {q && g.line && <circle cx={q.x} cy={q.y} r="6" className="dot" />}
      </svg>}
      {q && <Tip x={q.x} w={w} says={says} />}
    </div>
  );
}
const upper = (s) => s[0].toUpperCase() + s.slice(1);
const Table = ({ c }) => <details><summary>Show as a table</summary><div className="long"><table>{c.goal !== null && <caption>{upper(target(c))}</caption>}<tbody>{[...c.points].reverse().map((p) => { const [value, when] = point(p, c); return <tr key={p.x}><td>{upper(when)}</td><td>{value}</td></tr>; })}</tbody></table></div></details>;

const Head = ({ name, sub }) => <header><h2>{name}</h2>{sub && <small>{sub}</small>}</header>;
const Chart = ({ b, when }) => <><Head name={b.name} sub={[!b.empty && unitOf(b), STILL && !b.empty && b.goal !== null && `dashed line: ${target(b)}`, b.when !== when && b.when].filter(Boolean).join(', ')} />{b.empty ? <p className="blank">{b.empty}</p> : <><Plot c={b} />{!STILL && <Table c={b} />}</>}</>;
const Facts = ({ b }) => <><Head name={b.name} /><dl className={`facts ${b.of.some(([, v]) => v.length > 9) ? 'lengthy' : ''}`}>{b.of.map(([name, value, small]) => <div key={name}><dt>{name}</dt><dd><strong><Count of={value} /></strong><small>{small}</small></dd></div>)}</dl></>;
/** Bars that lie down, for things and not for days. The longest one is what the page is about. */
const Bars = ({ of, c }) => { const top = Math.max(...of.map((x) => x.y)); return <ul className="lying">{of.map((x, i) => <li key={x.name} className={i ? undefined : 'mark'}><span>{upper(x.name)}</span><i><b style={{ width: `${Math.max(1, (x.y / top) * 100)}%`, '--n': i / of.length }} /></i><strong><Count of={amount(x.y, c)} /></strong></li>)}</ul>; };
const Rank = ({ b }) => <><Head name={b.name} sub={b.empty ? '' : b.when} />{b.empty ? <p className="blank">{b.empty}</p> : <Bars of={b.of} c={b} />}</>;
const Link = ({ b }) => <><Head name={b.name} /><p className="claim">{kept(b.say)}</p>{b.bars && <Bars of={b.bars} c={b} />}<p className="soft">{kept(b.sub)}</p></>;
const Rows = ({ b }) => <><Head name={b.name} sub={unitOf({ ...b, by: 'day' })} /><ul className="rows" style={{ '--n': b.rows.length }}>{b.rows.map((p) => <li key={p.x}><span>{upper(spot(p.x, b.by))}{p.part && <small> so far</small>}</span><strong>{plain(p.y, b)}</strong></li>)}</ul></>;
const KIND = { chart: Chart, facts: Facts, link: Link, rank: Rank, table: Rows };
const Block = ({ b, i, when }) => { const Is = KIND[b.t]; return Is && <section className={`panel is-${b.t} s${b.size}`} style={{ '--i': i }}><Is b={b} when={when} /></section>; };

/** The light behind the headline: the last 26 weeks. It keeps its place on the page and only its shape changes. */
function Light({ weeks, words, line, on }) {
  const host = useRef(null), sky = useRef(null), [still, setStill] = useState(''), L = useMemo(() => tall(weeks), [weeks]), key = L.join(' ');
  // Weeks begin and end where the text does. On a narrow page the light stands above the words, on a wide one behind them.
  const room = () => {
    const a = host.current.getBoundingClientRect(), b = line.current.getBoundingClientRect(), c = words.current.firstElementChild.getBoundingClientRect(), narrow = a.width < 1000;
    return [(b.left - a.left) / a.width, (b.right - a.left) / a.width, narrow ? Math.min(0.74, Math.max(0.24, (a.bottom - c.top + 24) / a.height)) : 0.21, narrow ? 0.12 : 0.45];
  };
  useEffect(() => { if (STILL) return undefined; sky.current = light(host.current, room); return () => { sky.current.end(); sky.current = null; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!STILL) { sky.current.set(L); return undefined; }
    let gone = false; fonts().then(() => { if (gone || !host.current) return; const r = host.current.getBoundingClientRect(); setStill(picture(L, r.width || 720, r.height || 400, r.width ? room() : [0.03, 0.97, 0.5, 0.12])); }); return () => { gone = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => sky.current?.point(on === null ? null : (on + 0.5) / weeks.length), [on, weeks.length]);
  return <div className="light" ref={host} aria-hidden="true">{still && <img src={still} alt="" />}</div>;
}
function Hero({ title, page }) {
  const { hero, say, sub } = page, words = useRef(null), line = useRef(null), n = hero.weeks.length, [w, setW] = useState(0);
  useLayoutEffect(() => { if (STILL) return undefined; const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(line.current); return () => o.disconnect(); }, []);
  const [on, hands] = usePoint(useMemo(() => hero.weeks.map((_, i) => ((i + 0.5) / n) * w), [hero.weeks, n, w])), i = on ?? n - 1, x = hero.weeks[i], says = [x.y > 0 ? amount(x.y, METRICS[hero.key]) : 'Nothing', spot(x.x, 'week')];
  return (
    <header className="hero">
      <Light weeks={hero.weeks} words={words} line={line} on={on} />
      <div className="head">{!STILL && <a className="back" href="#pages"><Icon of="back" size={20} />Pages</a>}<strong>{title}</strong><p>{hero.say}</p></div>
      <div className={`over${say.length > 64 ? ' long' : ''}`} ref={words}><h1>{kept(say)}</h1>{sub && <p>{kept(sub)}</p>}</div>
      <div className="weeks" ref={line} {...slider(n, on, hero.say, says.join(', '))} {...hands}>{months(hero.weeks).map((m) => <span key={m.at} style={{ left: `${m.at * 100}%` }}>{m.name}</span>)}{on !== null && <><i style={{ left: `${((on + 0.5) / n) * 100}%` }} /><Tip x={((on + 0.5) / n) * w} w={w} says={says} /></>}</div>
    </header>
  );
}

const PIN = 'M12 16.5V21.5M8.5 3h7l-1 6.5 3.5 3.5v3H6v-3l3.5-3.5z';
/** What fits in a picture: the numbers beside a chart give way when there are more than two charts. */
const pictured = (all) => { const of = all.filter((b) => b.t !== 'table'); return (of.filter((b) => b.t === 'chart' || b.t === 'rank').length > 2 ? of.filter((b) => b.t !== 'facts') : of).slice(0, 4); };
/** Keeps a page on Today. Says so for a moment when it's done. A database without that column yet has no button. */
export function Pin({ p, act }) {
  const [busy, once] = useOnce(), [done, setDone] = useState('');
  useEffect(() => { if (!done) return undefined; const t = setTimeout(() => setDone(''), 1800); return () => clearTimeout(t); }, [done]);
  if (p.pinned === undefined) return null;
  const go = () => once(async () => { const to = !p.pinned; if (await act(() => edit('pages', p.id, { pinned: to }))) setDone(to ? 'On Today' : 'Taken off'); });
  return <button className={`quiet pin${done ? ' yes' : ''}`} disabled={busy} onClick={go}>{done ? <Icon key="done" of="done" size={20} /> : <svg className="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d={PIN} /></svg>}<span role="status">{done || (p.pinned ? 'Unpin' : 'Pin')}</span></button>;
}
const Choice = ({ name, of, go }) => of.length > 0 && <div className="tabs" role="group" aria-label={name}>{of.map((x) => <button key={x.name} aria-pressed={x.on} onClick={() => !x.on && go(x.view)}>{x.name}</button>)}</div>;

/** The whole page. `notes` is what is written on it, and `children` are the buttons that every page has. */
export function Shown({ p, h, d, act, notes, children }) {
  // A choice shows at once and is saved after that. If it can't be saved, the page goes back.
  const [mine, setMine] = useState(null), page = useShown(mine ?? p.view, h, d), turn = useRef(0);
  const go = async (view) => { const n = ++turn.current; setMine(view); await act(() => edit('pages', p.id, { view })); if (turn.current === n) setMine(null); };
  const root = useRef(null), blocks = STILL && page.blocks ? pictured(page.blocks) : page.blocks; useStill(root, page);
  if (page.why) return <div className="shown lost" ref={root}><div className="bits"><a className="back" href="#pages"><Icon of="back" />Pages</a><Panel title={p.title} kind="lone"><p>{page.why}</p><div className="does">{children}</div></Panel>{notes}</div></div>;
  const { time, by } = ways(page);
  return (
    <div className={`shown${STILL ? ' still' : ''}`} ref={root}>
      <Hero title={p.title} page={page} />
      <div className="bits">
        {!STILL && <div className="ways"><Choice name="How long" of={time} go={go} /><Choice name="In steps of" of={by} go={go} /><div className="does">{children}</div></div>}
        <div className="twelve">{blocks.map((b, i) => <Block key={b.t + (b.key ?? b.name)} b={b} i={i} when={page.when} />)}</div>
        {!STILL && notes}
      </div>
    </div>
  );
}

/* The picture that goes with a message. It's drawn in a window nobody sees, where the browser may never paint: so nothing here waits for a frame, only for a clock. */
const tell = (what, high) => { const { dataset } = document.documentElement; if (dataset.still === 'ready') return; if (high) dataset.high = high; dataset.still = what; };
const highOf = (el) => Math.ceil(el.getBoundingClientRect().height);
const LATEST = 14000, late = (ms) => new Promise((done) => { setTimeout(done, ms); });
const fonts = () => Promise.race([Promise.all([300, 400, 600].map((w) => document.fonts.load(`${w} 20px Figtree`))).catch(() => {}), late(3000)]);
// Whatever happens, there is an answer in time.
if (STILL) setTimeout(() => { const el = document.querySelector('.still h1')?.closest('.still'); if (el) tell('ready', highOf(el)); else tell('missing'); }, Math.max(0, LATEST - performance.now()));
/** Says when everything is drawn, and how high it came out. */
function useStill(root, page) {
  useEffect(() => {
    if (!STILL) return undefined; if (page.why) { tell('missing'); return undefined; } let t;
    const look = () => { const el = root.current, img = el.querySelector('.light img'); if (img?.complete && img.naturalWidth && [...el.querySelectorAll('.plot')].every((x) => x.firstChild)) tell('ready', highOf(el)); else t = setTimeout(look, 50); };
    look(); return () => clearTimeout(t);
  }, [root, page]);
}

/* On other pages */
const Spark = ({ of }) => { const at = of.map(([x, y]) => [2 + x * 116, 30 - y * 26]), end = at.at(-1); return <svg className="spark" viewBox="0 0 126 34" aria-hidden="true"><polyline points={at.map((q) => q.join()).join(' ')} /><circle cx={end[0]} cy={end[1]} r="3.5" /></svg>; };
const Card = ({ p, say, line }) => <a className="panel card glance" href={`#pages/${p.slug}`}><div><strong>{p.title}</strong><p>{say}</p></div>{line && <Spark of={line} />}</a>;
const Glance = ({ p, h, d }) => { const page = useShown(p.view, h, d); return <Card p={p} say={kept(page.say ?? page.why)} line={spark(page)} />; };
const Written = ({ p }) => { const s = summary(p.body, p.title); return <Card p={p} say={s.first || 'A page of your own'} />; };
/** The headline of a page as it is now, for the list of pages. */
export const Headline = ({ p, h, d }) => { const page = useShown(p.view, h, d); return page.say ?? page.why; };
/** The pinned pages, small, for Today. */
export const Pinned = ({ h, d }) => { const all = h.pages.filter((p) => p.pinned); return all.length > 0 && <div className="grid glances">{all.map((p) => (isShown(p) ? <Glance key={p.id} p={p} h={h} d={d} /> : <Written key={p.id} p={p} />))}</div>; };
