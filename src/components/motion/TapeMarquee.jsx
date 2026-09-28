import React, { useEffect, useRef } from 'react';

/**
 * Two crossing tapes of scrolling type. They drift on their own, speed up with
 * scroll velocity and flip direction when you scroll back up.
 *
 * The drift is a Web Animation per track (compositor-driven translate), so the
 * scroll handler only ever adjusts `playbackRate`. Each track holds its words
 * twice and loops at -50%, which makes the seam invisible at any width.
 *
 * Decorative: the same words appear elsewhere on the page as real content.
 */
const BASE_MS = [42000, 56000];
const MAX_BOOST = 7;
// A group must be wider than the widest screen or the loop shows a gap.
const MIN_WORDS = 10;

const fill = (words) => {
  const out = [...words];
  while (out.length && out.length < MIN_WORDS) out.push(...words);
  return out;
};

function Group({ words, hidden }) {
  return (
    <div className="tape-group" aria-hidden={hidden || undefined}>
      {words.map((word, i) => (
        <React.Fragment key={`${word}-${i}`}>
          <span className={`tape-item ${i % 2 ? 'is-outline' : ''}`}>{word}</span>
          <span className="tape-sep" />
        </React.Fragment>
      ))}
    </div>
  );
}

export default function TapeMarquee({ lines }) {
  const stage = useRef(null);
  const tracks = [useRef(null), useRef(null)];

  useEffect(() => {
    const els = tracks.map((t) => t.current);
    if (!stage.current || els.some((el) => !el || typeof el.animate !== 'function')) return undefined;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const anims = els.map((el, i) =>
      el.animate(
        i === 0
          ? [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(-50%, 0, 0)' }]
          : [{ transform: 'translate3d(-50%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }],
        { duration: BASE_MS[i], iterations: Infinity }
      )
    );

    let frame = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let boost = 0;
    let direction = 1;
    let rate = 1;

    const tick = (now) => {
      const y = window.scrollY;
      const velocity = (y - lastY) / Math.max(1, now - lastT); // px per ms
      lastY = y;
      lastT = now;
      if (Math.abs(velocity) > 0.02) direction = velocity > 0 ? 1 : -1;
      boost = Math.max(boost * 0.95, Math.min(Math.abs(velocity) * 6, MAX_BOOST));
      const next = direction * (1 + boost);
      if (Math.abs(next - rate) > 0.005) {
        rate = next;
        anims.forEach((a) => {
          a.playbackRate = rate;
        });
      }
      frame = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        anims.forEach((a) => a.play());
        lastY = window.scrollY;
        lastT = performance.now();
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        anims.forEach((a) => a.pause());
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    io.observe(stage.current);

    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      anims.forEach((a) => a.cancel());
    };
    // The refs are stable for the component's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={stage} className="tape-stage" aria-hidden="true">
      {lines.map((words, i) => (
        <div key={i} className={`tape ${i === 0 ? 'tape-a' : 'tape-b'}`}>
          <div ref={tracks[i]} className="tape-track">
            <Group words={fill(words)} />
            <Group words={fill(words)} hidden />
          </div>
        </div>
      ))}
    </div>
  );
}
