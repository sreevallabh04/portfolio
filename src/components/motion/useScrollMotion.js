import { useEffect } from 'react';

/**
 * Hero parallax: the photo drifts at a third of the scroll speed and the copy
 * lifts and fades as the hero leaves the screen. Transforms only, batched to
 * one write per animation frame.
 */
export function useHeroParallax(heroRef, mediaRef, copyRef, enabled = true) {
  useEffect(() => {
    if (!enabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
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
