import { describe, expect, it } from 'vitest';
import { joinState, sessionWindow, toInterview } from './serialize.js';
import { formatSlotTime } from './time.js';

const MIN = 60_000;
const slot = '2026-12-05T05:30:00.000Z'; // 5 Dec 2026, 11:00 am IST
const at = (minutesFromSlot) => Date.parse(slot) + minutesFromSlot * MIN;
const booked = { id: 'i1', category: 'frontend', difficulty: 'intermediate', scheduled_at: slot, duration_minutes: 45, status: 'booked' };

describe('session join window (slot time → +20 minutes)', () => {
  it('opens exactly at the slot time and closes 20 minutes later', () => {
    expect(sessionWindow(slot)).toEqual({ opensAt: slot, closesAt: '2026-12-05T05:50:00.000Z' });
  });

  it('is "early" before the slot, even by a day or a minute', () => {
    expect(joinState(slot, at(-21 * 60))).toBe('early'); // 4 Dec, 2 pm
    expect(joinState(slot, at(-1))).toBe('early');
  });

  it('is "open" from the slot time until 20 minutes after it', () => {
    expect(joinState(slot, at(0))).toBe('open');
    expect(joinState(slot, at(19))).toBe('open');
    expect(joinState(slot, at(20))).toBe('open');
  });

  it('is "closed" after 20 minutes, and the booking shows as cancelled (not started in time)', () => {
    expect(joinState(slot, at(21))).toBe('closed');
    const dto = toInterview(booked, { now: at(21) });
    expect(dto).toMatchObject({ status: 'cancelled', cancelReason: 'missed', canStart: false, joinState: 'closed' });
  });

  it('reports canStart only inside the window', () => {
    expect(toInterview(booked, { now: at(-5) })).toMatchObject({ status: 'booked', canStart: false, joinState: 'early' });
    expect(toInterview(booked, { now: at(5) })).toMatchObject({ status: 'booked', canStart: true, joinState: 'open' });
  });

  it('formats the slot time for messages in IST', () => {
    expect(formatSlotTime(slot)).toMatch(/5 Dec,? 2026.*11:00\s*am.*IST/i);
  });
});

describe('demo accounts (EARLY_START_EMAILS)', async () => {
  const { vi } = await import('vitest');
  vi.resetModules();
  vi.stubEnv('EARLY_START_EMAILS', ' Demo123@gmail.com , other@x.com');
  const fresh = await import('./serialize.js');
  vi.unstubAllEnvs();
  const demo = { id: 'd1', email: 'demo123@gmail.com' };
  const someoneElse = { id: 'u2', email: 'asha@example.com' };

  it('lets the listed account start a future booking early, any time before the slot', () => {
    expect(fresh.toInterview(booked, { now: at(-3 * 24 * 60), user: demo })).toMatchObject({ status: 'booked', canStart: true, joinState: 'open', earlyStart: true });
    expect(fresh.toInterview(booked, { now: at(10), user: demo })).toMatchObject({ canStart: true });
    expect(fresh.canStartEarly({ email: 'DEMO123@GMAIL.COM' })).toBe(true);
  });

  it('expires the demo account exactly like everyone else: not started 20 minutes after the slot → cancelled', () => {
    expect(fresh.toInterview(booked, { now: at(21), user: demo })).toMatchObject({ status: 'cancelled', cancelReason: 'missed', canStart: false, joinState: 'closed' });
  });

  it('keeps the normal joining rules for every other account', () => {
    expect(fresh.toInterview(booked, { now: at(-60), user: someoneElse })).toMatchObject({ canStart: false, joinState: 'early', earlyStart: false });
    expect(fresh.toInterview(booked, { now: at(21), user: someoneElse })).toMatchObject({ status: 'cancelled', cancelReason: 'missed', canStart: false });
  });

  it('does not reopen sessions that were cancelled or already submitted', () => {
    expect(fresh.toInterview({ ...booked, status: 'cancelled' }, { now: at(-60), user: demo })).toMatchObject({ status: 'cancelled', canStart: false });
    expect(fresh.toInterview({ ...booked, status: 'completed' }, { now: at(-60), user: demo })).toMatchObject({ canStart: false });
  });
});
