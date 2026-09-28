import { useEffect, useLayoutEffect } from 'react';

const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Scroll-triggered entrances for everything under `rootRef`.
 *
 * `[data-reveal]` elements rise in the first time they enter the viewport, and
 * their `[data-reveal-child]` descendants follow in a stagger. `[data-live]`
 * elements get `is-live` while they are on screen, so looping effects can
 * pause when nobody can see them.
 *
 * The hidden starting state only exists under `.motion-armed`, which is added
 * here, before paint, and only when IntersectionObserver is available. If this
 * never runs, nothing is ever hidden.
 */
export function useScrollReveal(rootRef, enabled = true) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root || typeof IntersectionObserver === 'undefined') return undefined;

    const live = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.classList.toggle('is-live', entry.isIntersecting);
    });
    root.querySelectorAll('[data-live]').forEach((el) => live.observe(el));

    if (prefersReducedMotion()) return () => live.disconnect();

    root.classList.add('motion-armed');
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          reveal.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }
    );
    root.querySelectorAll('[data-reveal]').forEach((el) => reveal.observe(el));

    return () => {
      live.disconnect();
      reveal.disconnect();
      root.classList.remove('motion-armed');
    };
  }, [rootRef, enabled]);
}

/**
 * Hero parallax: the photo drifts at a third of the scroll speed and the copy
 * lifts and fades as the hero leaves the screen. Transforms only, batched to
 * one write per animation frame.
 */
export function useHeroParallax(heroRef, mediaRef, copyRef, enabled = true) {
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return undefined;
    let frame = 0;

    const update = () => {
      frame = 0;
      const hero = heroRef.current;
      const media = mediaRef.current;
      const copy = copyRef.current;
      if (!hero || !media || !copy) return;
      const height = hero.offsetHeight || 1;
      const y = Math.min(Math.max(window.scrollY, 0), height);
      media.style.transform = `translate3d(0, ${(y * 0.35).toFixed(1)}px, 0)`;
      copy.style.transform = `translate3d(0, ${(y * -0.12).toFixed(1)}px, 0)`;
      copy.style.opacity = String(1 - Math.min(1, Math.max(0, (y - height * 0.25) / (height * 0.6))));
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [heroRef, mediaRef, copyRef, enabled]);
}
