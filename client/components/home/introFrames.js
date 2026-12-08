// Loads the intro film's frames (pre-rendered WebP images) in an order that makes scrolling usable almost at once:
// every 8th frame first, then every 4th, 2nd, and finally the rest. Until a frame arrives, the player draws the
// nearest one that has, so the picture never goes blank, it is only briefly a little choppier.

export const FILM = {
  desktop: { dir: '/intro/desktop', count: 420, width: 1920, height: 1080 },
  mobile: { dir: '/intro/mobile', count: 210, width: 960, height: 540 },
};

const frameUrl = (dir, i) => `${dir}/f_${String(i + 1).padStart(4, '0')}.webp`;

// Index order: 0, 8, 16, ... then 4, 12, ... then 2, 6, ... then the odd ones. The last frame goes early too,
// because the end of the film (the homepage on the laptop) is where people pause.
function loadOrder(count) {
  const seen = new Set();
  const order = [];
  const add = (i) => {
    if (i >= 0 && i < count && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  add(0);
  add(count - 1);
  for (const step of [8, 4, 2, 1]) for (let i = 0; i < count; i += step) add(i);
  return order;
}

export function createFrameStore({ dir, count }, { concurrency = 6, onFirstFrame } = {}) {
  const frames = new Array(count).fill(null); // HTMLImageElement once loaded (and decoded)
  const order = loadOrder(count);
  let next = 0;
  let active = 0;
  let cancelled = false;

  const pump = () => {
    while (!cancelled && active < concurrency && next < order.length) {
      const index = order[next++];
      const img = new Image();
      img.decoding = 'async';
      img.src = frameUrl(dir, index);
      active++;
      img
        .decode()
        .then(() => {
          if (cancelled) return;
          frames[index] = img;
          if (index === 0) onFirstFrame?.();
        })
        .catch(() => {}) // a missing frame is skipped; its neighbours stand in for it
        .finally(() => {
          active--;
          pump();
        });
    }
  };
  pump();

  return {
    count,
    has: (index) => Boolean(frames[index]),
    loadedCount: () => frames.reduce((n, f) => n + (f ? 1 : 0), 0),
    // The loaded frame closest to `index` (searching outwards), or null if nothing has loaded yet.
    nearest(index) {
      if (frames[index]) return frames[index];
      for (let d = 1; d < count; d++) {
        if (frames[index - d]) return frames[index - d];
        if (frames[index + d]) return frames[index + d];
      }
      return null;
    },
    destroy() {
      cancelled = true;
    },
  };
}
