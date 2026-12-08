import { useEffect, useState } from 'react';

// Calls `callback` at the start of every real second (…:00.000, …:01.000, …) until the returned function is called.
// A plain setInterval(…, 1000) drifts against the wall clock, so a countdown built on it now and then shows a second
// late or skips one; re-aligning to the next second boundary on every tick keeps every clock in the app in step.
export function everySecond(callback) {
  let id = 0;
  const schedule = () => {
    id = setTimeout(() => {
      callback();
      schedule();
    }, 1000 - (Date.now() % 1000) + 5); // +5 ms so the tick lands just after the boundary, never just before it
  };
  schedule();
  return () => clearTimeout(id);
}

// The current time, re-rendering its component every second (aligned to real seconds) or every `intervalMs`.
// The effect's cleanup stops the timer when the component unmounts, so no timer is ever left running.
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (intervalMs === 1000) return everySecond(() => setNow(Date.now()));
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

// Milliseconds left until an ISO timestamp (never negative; 0 when there is no target yet).
export function useCountdown(targetIso, intervalMs = 1000) {
  const now = useNow(intervalMs);
  return targetIso ? Math.max(0, new Date(targetIso).getTime() - now) : 0;
}
