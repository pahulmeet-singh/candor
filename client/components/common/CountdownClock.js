'use client';

import { useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/cn';
import { formatClockDuration, formatDurationWords, splitDuration } from '@/lib/format';

const two = (n) => String(n).padStart(2, '0');

// A reverse clock counting down to `to` (an ISO time), ticking at the start of every real second.
//  - variant "segments": boxes for days (only when there are any), hours, minutes and seconds
//  - variant "inline":   "00:14:32" (or "2d 07:33:20") to sit inside a sentence
// Screen readers get the time in words to the minute: role="timer" is not announced on every tick.
export function CountdownClock({ to, variant = 'inline', label = 'Time left', className }) {
  const ms = useCountdown(to);
  const words = `${label}: ${formatDurationWords(ms)}`;

  if (variant === 'inline') {
    return (
      <span role="timer" aria-label={words} className={cn('tabular', className)}>
        {formatClockDuration(ms)}
      </span>
    );
  }

  const { days, hours, minutes, seconds } = splitDuration(ms);
  const units = [...(days ? [[days, days === 1 ? 'day' : 'days']] : []), [hours, 'hrs'], [minutes, 'min'], [seconds, 'sec']];
  return (
    <div role="timer" aria-label={words} className={cn('flex items-start gap-1.5', className)}>
      {units.map(([value, unit], i) => (
        <div key={unit} className="flex items-start gap-1.5" aria-hidden="true">
          {i > 0 && <span className="pt-1.5 font-display text-xl font-semibold text-muted-foreground/60">:</span>}
          <div className="flex flex-col items-center">
            <span className="tabular min-w-[2.75rem] rounded-md border bg-background/60 px-2 py-1 text-center font-display text-2xl font-semibold leading-tight">
              {unit === 'day' || unit === 'days' ? value : two(value)}
            </span>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{unit}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
