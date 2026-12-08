import { describe, expect, it } from 'vitest';
import { countWords, formatBytes, formatClock, formatCountdown, formatDateTime, formatScore } from '@/lib/format';

describe('format helpers', () => {
  it('formats countdowns at every scale', () => {
    expect(formatCountdown(0)).toBe('now');
    expect(formatCountdown(93_000)).toBe('1m 33s');
    expect(formatCountdown(12 * 60_000)).toBe('12m');
    expect(formatCountdown(7_500_000)).toBe('2h 5m');
    expect(formatCountdown(200_000_000)).toBe('2d 7h');
  });

  it('formats the session clock and scores', () => {
    expect(formatClock(754)).toBe('12:34');
    expect(formatClock(-3)).toBe('00:00');
    expect(formatScore(7)).toBe('7.0');
    expect(formatScore(Number.NaN)).toBe('-');
  });

  it('renders slot times in the platform time zone, whatever the computer clock says', () => {
    expect(formatDateTime('2026-10-31T04:30:00.000Z')).toMatch(/Sat.*31 Oct.*10:00 am/i);
  });

  it('counts words and formats file sizes', () => {
    expect(countWords('  one   two\nthree ')).toBe(3);
    expect(countWords('')).toBe(0);
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });
});

describe('countdown clock formatting', () => {
  it('reads like a clock, with days only when there are any', async () => {
    const { formatClockDuration } = await import('@/lib/format');
    expect(formatClockDuration(2_725_000)).toBe('00:45:25');
    expect(formatClockDuration(200_000_000)).toBe('2d 07:33:20');
    expect(formatClockDuration(0)).toBe('00:00:00');
    expect(formatClockDuration(-5000)).toBe('00:00:00');
    expect(formatClockDuration(400)).toBe('00:00:01'); // never reads zero before the moment arrives
  });

  it('gives screen readers the time in words', async () => {
    const { formatDurationWords } = await import('@/lib/format');
    expect(formatDurationWords(200_000_000)).toBe('2 days, 7 hours and 33 minutes');
    expect(formatDurationWords(61_000)).toBe('1 minute');
    expect(formatDurationWords(30_000)).toBe('less than a minute');
  });
});
