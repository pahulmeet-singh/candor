'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { createFrameStore, FILM } from './introFrames';
import SCREEN from './introScreenQuads.json';

// The homepage intro: a short pre-rendered film (a student walks into his room, sits down and opens Mockroom on his
// laptop) that plays as you scroll.
//
// The handover is exact, not a crossfade between two pictures: for the last frames of the film the REAL header and
// hero are pinned onto the laptop screen (a perspective transform built from the screen's corners, which Blender
// exported per frame into introScreenQuads.json). As the camera pushes in, it is the live page that grows; at the end
// it simply settles into its normal place, and its copy of the header hands over to the real, identical site header.
//
// Smoothness:
//  - Nothing re-renders in React while scrolling. One requestAnimationFrame loop reads the scroll position, glides
//    towards the matching frame (so jerky wheels and trackpads still look fluid) and draws only when the frame changes.
//  - The canvas never has more pixels than the film, so each draw is a near 1:1 copy.
//  - Frames load in passes (see introFrames.js) and the nearest loaded frame stands in for missing ones.
//  - The loop runs only while the intro is on screen.
// People who ask for reduced motion (and browsers without canvas support) get the normal hero with no film.

const SCROLL_SCREENS = 5.2; // how many screen heights of scrolling the film takes
const SETTLE_FROM = 0.93; // after this share of the scroll the film holds its last frame and the page settles into place
const PAGE_IN_FROM = 414; // film frame where the live page takes over the laptop screen (the boy's hands are out of shot)
const PAGE_IN_TO = 418; // ... fully visible by this frame
const LAST_FILM_FRAME = 420;
const BACKDROP = '#0d1417';
// A soft vignette over the film: the middle stays exactly as rendered, and from about halfway out it darkens
// gradually towards the corners so the eye rests on the centre. It fades away as the camera pushes into the laptop
// (VIGNETTE_OUT_FROM to PAGE_IN_FROM), so the film's corners match the live page when it takes over.
const VIGNETTE =
  'radial-gradient(ellipse farthest-corner at 50% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.12) 58%, rgba(0,0,0,0.3) 72%, rgba(0,0,0,0.52) 86%, rgba(0,0,0,0.7) 100%)';
const VIGNETTE_OUT_FROM = 396;
// The laptop screen in the film shows this homepage as laid out in a 1524 px wide browser (see the capture script).
// The page content is a fixed-width centred column, so on wide windows the matching part of the live page is the
// 1524 px wide window around its centre; narrower windows use their own layout and map their full width instead.
const CAPTURE_WIDTH = 1524;
const CENTRED_FROM = 1100; // matches the darkest tones of the film, for the bars on tall phone screens

// Short lines that appear over the film at each step of the story (decorative: the real headline is in the page).
// Each has a heading and a description; the description sits under the heading at the top of the screen and above it
// at the bottom (`atBottom`), so it always lies between the heading and the middle of the picture.
const CAPTIONS = [
  {
    from: 0.0,
    to: 0.12,
    text: 'Every interview starts somewhere.',
    body: 'For most people it is a quiet room, a laptop and a lot of nerves. Mockroom lets you rehearse it first.',
    place: 'left-6 top-24 sm:left-12 sm:top-28',
  },
  {
    from: 0.2,
    to: 0.38,
    text: 'Walk in. Sit down. Breathe.',
    body: 'Book a 45-minute slot at a time that suits you, and pay with UPI, card or net banking.',
    place: 'left-6 bottom-24 sm:left-12 sm:bottom-28',
    atBottom: true,
  },
  {
    from: 0.48,
    to: 0.64,
    text: 'Open Mockroom.',
    body: 'Pick one of six topics, from frontend to behavioural rounds, at the level you want, and start when your slot opens.',
    place: 'right-6 top-24 items-end text-right sm:right-12 sm:top-28',
  },
  {
    from: 0.7,
    to: 0.86,
    text: 'Five questions, written for your role.',
    body: 'Answer in your own words, then get a scorecard that shows exactly where the marks went.',
    place: 'left-6 bottom-24 sm:left-12 sm:bottom-28',
    atBottom: true,
  },
];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => t * t * (3 - 2 * t);
// Opacity of a caption: fades in over the first 25% of its range and out over the last 25%.
// A caption that starts at 0 is fully visible from the first frame (nothing to fade in from).
const captionOpacity = (p, { from, to }) => {
  const edge = (to - from) * 0.25;
  const fadeIn = from === 0 ? 1 : (p - from) / edge;
  return clamp01(Math.min(fadeIn, (to - p) / edge));
};

// Laptop screen corners [TLx, TLy, TRx, TRy, BRx, BRy, BLx, BLy] at a film frame, as fractions of the frame.
function screenQuadAt(frame) {
  const f = Math.min(LAST_FILM_FRAME, Math.max(PAGE_IN_FROM - 14, frame));
  const lo = SCREEN.frames[Math.floor(f)];
  const hi = SCREEN.frames[Math.ceil(f)] ?? lo;
  const t = f - Math.floor(f);
  return lo.map((v, i) => v + (hi[i] - v) * t);
}

// CSS matrix3d that maps the box (0,0)-(w,h) onto the quad q (TL, TR, BR, BL in pixels): a perspective transform,
// so the page lies flat on the laptop screen even while the camera still sees the screen at an angle.
function boxToQuad(w, h, q) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const affine = (Math.abs(dx3) < 1e-6 && Math.abs(dy3) < 1e-6) || Math.abs(det) < 1e-9;
  const g = affine ? 0 : (dx3 * dy2 - dx2 * dy3) / det;
  const k = affine ? 0 : (dx1 * dy3 - dx3 * dy1) / det;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + k * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + k * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}

// The film needs a real browser: image decoding, a 2D canvas and IntersectionObserver. Anything else (very old
// browsers, test environments) and anyone who prefers reduced motion gets the plain hero instead.
function canPlayFilm() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  if (!('IntersectionObserver' in window) || typeof HTMLImageElement.prototype.decode !== 'function') return false;
  return Boolean(document.createElement('canvas').getContext?.('2d'));
}

// `header` is the site header, rendered again on the laptop screen so the live page there looks exactly like the page
// it hands over to. `children` is the hero.
export function IntroFilm({ header, children }) {
  const [enabled] = useState(canPlayFilm);
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const filmLayerRef = useRef(null);
  const vignetteRef = useRef(null);
  const pageLayerRef = useRef(null);
  const headerCopyRef = useRef(null);
  const matteRef = useRef(null);
  const chromeRef = useRef(null);
  const hintRef = useRef(null);
  const captionRefs = useRef([]);
  const handedOver = useRef(false); // true once the live page has settled into place
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const page = pageLayerRef.current;
    const ctx = canvas.getContext('2d', { alpha: false });

    // Phones and small screens get the lighter half-resolution, half-frame-count film.
    const film = window.matchMedia('(max-width: 767px)').matches ? FILM.mobile : FILM.desktop;
    const filmFrameOf = (index) => (film.count === LAST_FILM_FRAME ? index + 1 : index * 2 + 1); // mobile holds every 2nd frame
    const store = createFrameStore(film, { onFirstFrame: () => setReady(true) });
    // Development only: numbers for checking smoothness from the browser console (window.__introFilm).
    const stats = process.env.NODE_ENV === 'development' ? { draws: 0, film: film.dir, loaded: () => store.loadedCount(), total: store.count } : null;
    if (stats) window.__introFilm = stats;

    let width = 0;
    let height = 0;
    let fx = 0; // where the film frame sits on screen (it may be cropped on wide screens)
    let fy = 0;
    let fw = 0;
    let fh = 0;
    // The part of the live page that maps onto the laptop screen (in page pixels) and the page layer's height.
    let srcX = 0;
    let srcW = 0;
    let srcH = 0;
    let pageH = 0;
    let drawnImg = null; // the image currently on the canvas
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      // Never give the canvas more pixels than the film has: drawing then copies the frame almost 1:1 (cheap), and
      // the graphics card stretches the canvas to the screen for free. Sharper screens than the film gain nothing.
      const px = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, film.width / width));
      canvas.width = Math.round(width * px);
      canvas.height = Math.round(height * px);
      ctx.setTransform(px, 0, 0, px, 0, 0);
      // Landscape screens: fill the screen (crop the edges). Portrait screens: fit most of the width so the boy stays in view.
      const s = width / height >= film.width / film.height ? width / film.width : Math.max(width / film.width, (height * 0.6) / film.height);
      fw = film.width * s;
      fh = film.height * s;
      fx = (width - fw) / 2;
      fy = (height - fh) / 2;
      srcW = width >= CENTRED_FROM ? CAPTURE_WIDTH : width;
      srcX = (width - srcW) / 2;
      srcH = srcW / SCREEN.screenAspect;
      pageH = Math.max(height, srcH);
      page.style.height = `${pageH}px`;
      // Background behind the page across the whole captured width, so a window narrower than the capture still
      // covers the laptop screen edge to edge.
      Object.assign(matteRef.current.style, { left: `${srcX}px`, width: `${srcW}px`, height: `${srcH}px` });
      drawnImg = null; // force a redraw at the new size
      lastPageState = '';
    };

    const draw = (img) => {
      ctx.fillStyle = BACKDROP;
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, fx, fy, fw, fh);
    };

    let current = 0; // smoothed frame position (fractional)
    let raf = 0;
    let last = performance.now();
    let visible = true;
    let lastPageState = '';

    const progressNow = () => {
      const rect = section.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      return scrollable > 0 ? clamp01(-rect.top / scrollable) : 0;
    };

    // Places the live page on the laptop screen (or, while settling, between the screen and its normal place).
    const placePage = (filmFrame, settle) => {
      // Phones and tablets lay the page out completely differently from the desktop page on the laptop screen, so
      // nothing could line up: there the film dips to dark and the page then fades in, already in its place.
      if (srcW !== CAPTURE_WIDTH) {
        const state = `fade|${settle}`;
        if (state === lastPageState) return;
        lastPageState = state;
        page.style.opacity = String(smooth(clamp01((settle - 0.45) / 0.55)));
        page.style.transform = 'none';
        page.style.clipPath = 'none';
        return;
      }
      const appear = clamp01((filmFrame - PAGE_IN_FROM) / (PAGE_IN_TO - PAGE_IN_FROM));
      const opacity = settle > 0 ? 1 : appear;
      if (opacity === 0) {
        if (lastPageState !== 'hidden') {
          page.style.opacity = '0';
          lastPageState = 'hidden';
        }
        return;
      }
      const t = smooth(settle);
      const q = screenQuadAt(filmFrame);
      const x1 = srcX + srcW;
      const home = [srcX, 0, x1, 0, x1, srcH, srcX, srcH]; // where that part of the page sits normally
      const quad = q.map((v, i) => {
        const onScreen = i % 2 === 0 ? fx + v * fw : fy + v * fh;
        return onScreen + (home[i] - onScreen) * t;
      });
      // Until settled, show only the part that is on the laptop screen.
      const keep = 1 - t;
      // (Negative insets on narrow windows let the background strip reach the screen's edges.)
      const clip = [0, (width - x1) * keep, Math.max(0, pageH - srcH) * keep, srcX * keep];
      const state = `${quad.join(',')}|${clip.join(',')}|${opacity}`;
      if (state === lastPageState) return;
      lastPageState = state;
      page.style.opacity = String(opacity);
      // Map that part of the page (translated to the origin) onto the screen's corners.
      page.style.transform = t >= 1 ? 'none' : `${boxToQuad(srcW, srcH, quad)} translateX(${-srcX}px)`;
      page.style.clipPath = clip.some((c) => Math.abs(c) > 0.5) ? `inset(${clip.map((c) => `${c}px`).join(' ')})` : 'none';
    };

    const tick = (now) => {
      raf = 0;
      const dt = Math.min(64, now - last);
      last = now;
      const p = progressNow();
      const target = clamp01(p / SETTLE_FROM) * (store.count - 1);
      // Glide towards the target: roughly 75% of the way in 150 ms, the same at any refresh rate.
      const k = 1 - Math.pow(0.0002, dt / 1000);
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.01) current = target;

      const index = Math.round(current);
      const img = store.nearest(index);
      if (img && img !== drawnImg) {
        draw(img);
        drawnImg = img;
        if (stats) stats.draws++;
      }

      // The live page rides on the laptop screen in step with the picture, then settles into place.
      const raw = clamp01((p - SETTLE_FROM) / (1 - SETTLE_FROM));
      const settle = raw > 0.995 ? 1 : raw; // the very end of the scroll can land a fraction of a pixel short
      placePage(filmFrameOf(index), settle);
      vignetteRef.current.style.opacity = String(1 - smooth(clamp01((filmFrameOf(index) - VIGNETTE_OUT_FROM) / (PAGE_IN_FROM - VIGNETTE_OUT_FROM))));
      // On desktop the page covers (almost) the whole view as the settle begins, so the film can leave quickly;
      // on phones and tablets the film dips to dark before the page appears.
      filmLayerRef.current.style.opacity = String(1 - smooth(clamp01(srcW === CAPTURE_WIDTH ? settle * 2 : settle / 0.5)));

      // Fully settled: the page is in its normal place. Hand the header over to the real one (identical, so invisible)
      // and drop below it so the rest of the page scrolls under the sticky header as usual.
      const done = settle >= 1;
      if (done !== handedOver.current) {
        handedOver.current = done;
        section.style.zIndex = done ? '20' : '40';
        page.style.pointerEvents = done ? 'auto' : 'none';
        headerCopyRef.current.style.visibility = done ? 'hidden' : 'visible';
        chromeRef.current.style.visibility = done ? 'hidden' : 'visible';
      }

      hintRef.current.style.opacity = String(clamp01(1 - p / 0.04));
      CAPTIONS.forEach((c, i) => {
        const el = captionRefs.current[i];
        if (el) {
          const o = captionOpacity(p, c);
          el.style.opacity = String(o);
          el.style.transform = `translateY(${(1 - o) * 12}px)`;
        }
      });

      // Keep looping while gliding or loading; otherwise sleep until the next scroll.
      if (visible && (current !== target || !store.has(index))) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf && visible) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    observer.observe(section);

    resize();
    wake();
    const onResize = () => {
      resize();
      wake();
    };
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', onResize);
    const poll = setInterval(wake, 250); // picks up frames that finish loading while the user is not scrolling
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(poll);
      observer.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', onResize);
      store.destroy();
    };
  }, [enabled]);

  if (!enabled) return children;

  const skip = () => {
    const section = sectionRef.current;
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + section.offsetHeight - window.innerHeight, behavior: 'instant' });
  };

  return (
    // -mt-16 tucks the intro under the sticky site header (z-30); the intro (z-40) covers it until the handover.
    <section ref={sectionRef} aria-label="Introduction" className="relative -mt-16" style={{ zIndex: 40, height: `${(SCROLL_SCREENS + 1) * 100}svh` }}>
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* The film */}
        <div ref={filmLayerRef} className="absolute inset-0" style={{ backgroundColor: BACKDROP }}>
          <canvas ref={canvasRef} className="size-full" aria-hidden="true" />
          <div ref={vignetteRef} className="pointer-events-none absolute inset-0" style={{ background: VIGNETTE }} aria-hidden="true" />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
              <span className="size-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          )}
        </div>

        {/* The live page: pinned onto the laptop screen at the end of the film, then settled into its normal place.
            Screen readers can read it at any time; if a keyboard user tabs into it during the film, jump to the end. */}
        <div
          ref={pageLayerRef}
          className="absolute left-0 top-0 w-full origin-top-left bg-background will-change-transform"
          style={{ opacity: 0, pointerEvents: 'none' }}
          onFocusCapture={() => !handedOver.current && skip()}
        >
          <div ref={matteRef} className="absolute top-0 -z-10 bg-background" aria-hidden="true" />
          <div ref={headerCopyRef} aria-hidden="true" inert>
            {header}
          </div>
          {children}
        </div>

        {/* Captions, scroll hint and Skip, above everything until the handover */}
        <div ref={chromeRef} className="pointer-events-none absolute inset-0">
          {CAPTIONS.map((c, i) => (
            <div
              key={c.text}
              ref={(el) => (captionRefs.current[i] = el)}
              aria-hidden="true"
              className={`absolute flex max-w-[calc(100%-3rem)] gap-3 drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] sm:max-w-xl sm:gap-4 ${c.atBottom ? 'flex-col-reverse' : 'flex-col'} ${c.place}`}
              style={{ opacity: 0 }}
            >
              <p className="max-w-[18ch] font-display text-3xl font-semibold leading-tight text-white sm:text-5xl">{c.text}</p>
              <p className="max-w-md text-base leading-relaxed text-white/90 [text-shadow:0_1px_3px_rgba(0,0,0,0.9),0_0_14px_rgba(0,0,0,0.7)] sm:text-lg">{c.body}</p>
            </div>
          ))}
          <div ref={hintRef} className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-1 text-sm text-white/80" aria-hidden="true">
            Scroll
            <ChevronDown className="size-5 animate-bounce" />
          </div>
          <button
            type="button"
            onClick={skip}
            className="pointer-events-auto absolute bottom-6 right-6 rounded-full border border-white/20 bg-black/40 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Skip intro
          </button>
        </div>
      </div>
    </section>
  );
}
