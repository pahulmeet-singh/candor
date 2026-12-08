import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { CountdownClock } from '@/components/common/CountdownClock';

afterEach(() => vi.useRealTimers());

describe('CountdownClock', () => {
  it('ticks down once per real second', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T10:00:00.000Z'));
    render(<CountdownClock to="2026-12-04T11:02:03.000Z" label="Session starts in" />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('01:02:03');
    expect(timer).toHaveAttribute('aria-label', 'Session starts in: 1 hour and 2 minutes');

    // Ticks land just after each whole second (+5 ms), so step a little past it.
    act(() => vi.advanceTimersByTime(1010));
    expect(timer).toHaveTextContent('01:02:02');
    act(() => vi.advanceTimersByTime(3000));
    expect(timer).toHaveTextContent('01:01:59');
  });

  it('shows days, hours, minutes and seconds as boxes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T10:00:00.000Z'));
    render(<CountdownClock to="2026-12-06T12:30:05.000Z" variant="segments" />);
    const timer = screen.getByRole('timer');
    for (const text of ['2', 'days', '02', 'hrs', '30', 'min', '05', 'sec']) expect(timer).toHaveTextContent(text);

    act(() => vi.advanceTimersByTime(6010));
    expect(timer).toHaveTextContent('59'); // 05 → 59: the minutes roll over
  });
});
