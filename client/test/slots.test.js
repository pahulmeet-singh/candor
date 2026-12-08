import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderApp } from '@/test/renderApp';

// 10 Dec 2026, India time: 00:00 IST = 18:30 UTC the day before. A slot every hour, round the clock.
const base = Date.parse('2026-12-09T18:30:00.000Z');
const slots = Array.from({ length: 24 }, (_, i) => ({ startsAt: new Date(base + i * 60 * 60_000).toISOString(), status: 'open' }));
const handlers = { 'GET /slots': () => ({ timezone: 'Asia/Kolkata', slotMinutes: 60, sessionMinutes: 45, days: [{ date: '2026-12-10', slots }] }) };

describe('slot picker, every hour round the clock', () => {
  it('groups the day into night, morning, afternoon and evening', async () => {
    renderApp('/book', { handlers });
    const grid = await screen.findByRole('group', { name: 'Available times' });
    expect(within(grid).getAllByRole('button')).toHaveLength(24);
    for (const part of ['Night', 'Morning', 'Afternoon', 'Evening']) expect(within(grid).getByRole('region', { name: new RegExp(`^${part}`) })).toBeInTheDocument();
    expect(within(grid).getByRole('group', { name: 'Night times' })).toHaveTextContent(/^12:00 am/i);
    expect(within(grid).getByRole('group', { name: 'Evening times' })).toHaveTextContent(/11:00 pm$/i);
  });
});
