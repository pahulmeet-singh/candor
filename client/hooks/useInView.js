import { useEffect, useRef, useState } from 'react';

// true once the element has scrolled into view (and stays true). IntersectionObserver lets the browser tell us
// when an element becomes visible, so nothing runs on every scroll event.
// Usage: const [ref, inView] = useInView();  <div ref={ref} className={inView ? 'opacity-100' : 'opacity-0'} />
export function useInView({ threshold = 0.2, rootMargin = '0px 0px -10% 0px' } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true); // very old browsers (and the test runner): just show it
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect(); // animate once, then stop watching
        }
      },
      { threshold, rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  return [ref, inView];
}
