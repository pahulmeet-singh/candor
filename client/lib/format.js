import { APP_TIMEZONE } from '@/lib/constants';

// Every date in the UI is rendered in one platform time zone (APP_TIMEZONE), so a slot reads the same for
// everyone, whatever their laptop's clock says.
const LOCALE = 'en-IN';
const make = (options) => new Intl.DateTimeFormat(LOCALE, { timeZone: APP_TIMEZONE, ...options });

const dateFmt = make({ day: 'numeric', month: 'short', year: 'numeric' });
const dayFmt = make({ weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = make({ hour: 'numeric', minute: '2-digit' });
const monthFmt = make({ month: 'short', day: 'numeric' });
const hourFmt = make({ hour: '2-digit', hourCycle: 'h23' });
const keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

export const formatDate = (iso) => dateFmt.format(new Date(iso));
// The hour (0-23) of a time in the platform time zone, e.g. to group slots into morning, afternoon and evening.
export const hourOf = (iso) => Number(hourFmt.format(new Date(iso))) % 24;
export const formatDay = (iso) => dayFmt.format(new Date(iso));
export const formatTime = (iso) => timeFmt.format(new Date(iso));
export const formatShortDate = (iso) => monthFmt.format(new Date(iso));
export const formatDateTime = (iso) => `${formatDay(iso)}, ${formatTime(iso)}`;

// 'YYYY-MM-DD' strings from the slots API are calendar dates in the platform zone; format them in UTC to avoid drift.
const utcDay = (dateKey) => new Date(`${dateKey}T12:00:00Z`);
export const weekdayOf = (dateKey) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short' }).format(utcDay(dateKey));
export const dayNumberOf = (dateKey) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric' }).format(utcDay(dateKey));
export const monthOf = (dateKey) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short' }).format(utcDay(dateKey));
export const longDayOf = (dateKey) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(utcDay(dateKey));
export const todayKey = () => keyFmt.format(new Date());

export function tzLabel() {
  if (APP_TIMEZONE === 'Asia/Kolkata') return 'IST';
  return new Intl.DateTimeFormat('en-US', { timeZone: APP_TIMEZONE, timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? APP_TIMEZONE;
}

// 93_000 ms → "1m 33s"; 7_500_000 → "2h 5m"; 200_000_000 → "2d 7h"
export function formatCountdown(ms) {
  if (ms <= 0) return 'now';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes >= 5) return `${minutes}m`;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

// Whole days, hours, minutes and seconds in a duration (never negative). Seconds round UP, so a countdown shows
// 00:00:01 until the very last moment and only reads 00:00:00 when the time has actually arrived.
export function splitDuration(ms) {
  const total = Math.max(0, Math.ceil((ms ?? 0) / 1000));
  return { days: Math.floor(total / 86400), hours: Math.floor((total % 86400) / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
}

const two = (n) => String(n).padStart(2, '0');

// A ticking clock reading: 2_725_000 → "00:45:25"; 200_000_000 → "2d 07:33:20"
export function formatClockDuration(ms) {
  const { days, hours, minutes, seconds } = splitDuration(ms);
  return `${days ? `${days}d ` : ''}${two(hours)}:${two(minutes)}:${two(seconds)}`;
}

// The same duration in words, for screen readers (to the minute): "2 days, 7 hours and 33 minutes"
export function formatDurationWords(ms) {
  const { days, hours, minutes } = splitDuration(ms);
  const parts = [[days, 'day'], [hours, 'hour'], [minutes, 'minute']].filter(([n]) => n > 0).map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`);
  if (parts.length === 0) return ms > 0 ? 'less than a minute' : 'no time';
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

// 754 → "12:34"
export function formatClock(totalSeconds) {
  const safe = Math.max(0, totalSeconds ?? 0);
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export const formatScore = (value) => (Number.isFinite(value) ? value.toFixed(1) : '-');

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const countWords = (text) => text.trim().split(/\s+/).filter(Boolean).length;

// 2000 paise → "₹20"; 12550 → "₹125.50"
export function formatRupees(paise) {
  const rupees = (paise ?? 0) / 100;
  return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 })}`;
}
