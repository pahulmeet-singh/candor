import { env } from '../config/env.js';

// "Fri, 5 Dec 2026, 11:00 am IST": used in messages so students see the exact slot time in the slot time zone.
export function formatSlotTime(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: env.SLOT_TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).format(new Date(iso));
}
