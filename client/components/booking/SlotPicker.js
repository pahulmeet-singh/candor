'use client';

import { memo } from 'react';
import { dayNumberOf, formatTime, hourOf, longDayOf, monthOf, tzLabel, weekdayOf } from '@/lib/format';
import { cn } from '@/lib/cn';

function DateStrip({ days, activeDate, onChange }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label="Choose a day">
      {days.map((day) => {
        const open = day.slots.filter((slot) => slot.status === 'open').length;
        const active = day.date === activeDate;
        return (
          <button
            key={day.date}
            type="button"
            onClick={() => onChange(day.date)}
            aria-pressed={active}
            aria-label={`${longDayOf(day.date)}, ${open} ${open === 1 ? 'slot' : 'slots'} open`}
            className={cn(
              'flex w-[4.5rem] shrink-0 flex-col items-center rounded-lg border px-2 py-2.5 transition-colors',
              active ? 'border-primary bg-primary/10' : 'hover:border-ring/50',
              open === 0 && !active && 'opacity-45',
            )}
          >
            <span className="text-xs text-muted-foreground">{weekdayOf(day.date)}</span>
            <span className="tabular font-display text-2xl font-semibold leading-tight">{dayNumberOf(day.date)}</span>
            <span className="text-xs text-muted-foreground">{monthOf(day.date)}</span>
          </button>
        );
      })}
    </div>
  );
}

// memo: when you pick a slot, only the two buttons whose `selected` flag changed re-render, not all 24.
// That relies on onSelect being a stable reference (see useCallback in BookingPage) and on React Query
// keeping unchanged slot objects referentially equal between refetches.
const SlotButton = memo(function SlotButton({ slot, selected, onSelect }) {
  const taken = slot.status === 'taken' || slot.status === 'blocked'; // 'blocked' = closed by an admin
  const mine = slot.status === 'mine';
  return (
    <button
      type="button"
      disabled={taken || mine}
      aria-pressed={selected}
      onClick={() => onSelect(slot.startsAt)}
      className={cn(
        'flex h-14 flex-col items-center justify-center rounded-lg border text-sm transition-colors',
        selected ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary/60 hover:bg-accent/50',
        taken && 'cursor-not-allowed border-dashed bg-muted/40 text-muted-foreground/60 hover:border-border hover:bg-muted/40',
        mine && 'cursor-not-allowed border-primary/40 text-primary hover:border-primary/40 hover:bg-transparent',
      )}
    >
      <span className={cn('tabular font-medium', taken && 'line-through')}>{formatTime(slot.startsAt)}</span>
      {taken && <span className="text-[11px]">{slot.status === 'blocked' ? 'Closed' : 'Taken'}</span>}
      {mine && <span className="text-[11px]">Yours</span>}
    </button>
  );
});

// A day has a slot every hour around the clock (24), so they are grouped by part of the day.
const PERIODS = [
  { label: 'Night', range: '12 am – 6 am', from: 0, to: 6 },
  { label: 'Morning', range: '6 am – 12 pm', from: 6, to: 12 },
  { label: 'Afternoon', range: '12 pm – 5 pm', from: 12, to: 17 },
  { label: 'Evening', range: '5 pm – 12 am', from: 17, to: 24 },
];

export const SlotGrid = memo(function SlotGrid({ slots, value, onSelect }) {
  if (slots.length === 0) return <p className="mt-4 text-sm text-muted-foreground">No slots on this day.</p>;
  const groups = PERIODS.map((period) => ({ ...period, slots: slots.filter((slot) => hourOf(slot.startsAt) >= period.from && hourOf(slot.startsAt) < period.to) })).filter(
    (group) => group.slots.length > 0,
  );
  return (
    <div className="mt-4 space-y-5" role="group" aria-label="Available times">
      {groups.map((group) => {
        const open = group.slots.filter((slot) => slot.status === 'open').length;
        return (
          <section key={group.label} aria-label={`${group.label}, ${open} open`}>
            <h3 className="mb-2 flex items-baseline gap-2 text-sm font-medium">
              {group.label}
              <span className="text-xs font-normal text-muted-foreground">
                {group.range} · {open} open
              </span>
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6" role="group" aria-label={`${group.label} times`}>
              {group.slots.map((slot) => (
                <SlotButton key={slot.startsAt} slot={slot} selected={slot.startsAt === value} onSelect={onSelect} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
});

export function SlotPicker({ days, activeDate, onDateChange, value, onSelect, slotMinutes, sessionMinutes }) {
  const activeDay = days.find((day) => day.date === activeDate);
  return (
    <div>
      <DateStrip days={days} activeDate={activeDate} onChange={onDateChange} />
      <SlotGrid slots={activeDay?.slots ?? []} value={value} onSelect={onSelect} />
      <p className="mt-3 text-xs text-muted-foreground">
        Times are in {tzLabel()}. A new slot starts every {slotMinutes} minutes{sessionMinutes ? `; each session lasts ${sessionMinutes} minutes` : ''}.
      </p>
    </div>
  );
}
