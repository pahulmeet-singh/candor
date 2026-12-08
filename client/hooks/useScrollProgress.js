import { useEffect, useState } from 'react';

// How far the user has scrolled THROUGH an element, from 0 (its top reaches the top of the screen) to 1 (its
// bottom reaches the bottom of the screen). Used by the Home page's pinned "one session" story.
//
// Scroll events fire many times per frame, so the work is batched with requestAnimationFrame: at most one
// measurement per screen refresh. Listeners are removed in the cleanup, like every effect in the app.
export function useScrollProgress(ref) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref]);

  return progress;
}
