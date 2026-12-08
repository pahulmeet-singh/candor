'use client';

import { useMemo, useState } from 'react';
import { Ban, LockOpen, X } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCategoryTitles } from '@/hooks/useCategories';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { DIFFICULTY_LABEL } from '@/lib/constants';
import { toastError } from '@/lib/errors';
import { dayNumberOf, formatTime, longDayOf, monthOf, tzLabel, weekdayOf } from '@/lib/format';
import { cn } from '@/lib/cn';
import { PaymentBadge } from '@/components/admin/AdminComponents';
import { useAdminCancelInterview, useAdminSlots, useBlockSlots, useUnblockSlots } from '@/hooks/useAdmin';

function DayStrip({ days, activeDate, onChange }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label="Choose a day">
      {days.map((day) => {
        const booked = day.slots.filter((s) => s.status === 'booked').length;
        const blocked = day.slots.filter((s) => s.status === 'blocked').length;
        const active = day.date === activeDate;
        return (
          <button
            key={day.date}
            type="button"
            onClick={() => onChange(day.date)}
            aria-pressed={active}
            aria-label={`${longDayOf(day.date)}: ${booked} booked, ${blocked} closed`}
            className={cn('flex w-[4.75rem] shrink-0 flex-col items-center rounded-lg border px-2 py-2.5 transition-colors', active ? 'border-primary bg-primary/10' : 'hover:border-ring/50')}
          >
            <span className="text-xs text-muted-foreground">{weekdayOf(day.date)}</span>
            <span className="tabular font-display text-2xl font-semibold leading-tight">{dayNumberOf(day.date)}</span>
            <span className="text-xs text-muted-foreground">{monthOf(day.date)}</span>
            <span className="mt-1 flex min-h-[1.5rem] flex-col items-center text-[10px] leading-tight">
              {booked > 0 && <span className="text-primary">{booked} booked</span>}
              {blocked > 0 && <span className="text-destructive">{blocked} closed</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SlotCard({ slot, selected, onToggle, onCancel, categoryTitles }) {
  const time = formatTime(slot.startsAt);

  if (slot.status === 'booked') {
    const { interview } = slot;
    return (
      <div className="rounded-lg border border-primary/40 bg-primary/5 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="tabular font-medium">{time}</span>
          <StatusBadge status={interview.status} />
        </div>
        <p className="mt-2 truncate text-sm font-medium">{interview.user?.name ?? 'Deleted user'}</p>
        <p className="truncate text-xs text-muted-foreground">{interview.user?.email}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {categoryTitles[interview.category] ?? interview.category} · {DIFFICULTY_LABEL[interview.difficulty]}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          {interview.payment ? <PaymentBadge status={interview.payment.status} /> : <span className="text-xs text-muted-foreground">No payment</span>}
          {interview.status === 'booked' && (
            <Button size="sm" variant="ghost" className="h-7 px-2 text-destructive hover:text-destructive" onClick={() => onCancel(slot)}>
              <X /> Cancel
            </Button>
          )}
        </div>
      </div>
    );
  }

  const blocked = slot.status === 'blocked';
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onToggle(slot.startsAt)}
      className={cn(
        'flex min-h-[7.5rem] flex-col items-start justify-between rounded-lg border p-3 text-left transition-colors',
        blocked ? 'border-dashed border-destructive/50 bg-destructive/5' : 'hover:border-primary/60 hover:bg-accent/40',
        selected && 'ring-2 ring-primary',
      )}
    >
      <span className="tabular font-medium">{time}</span>
      <span className="text-xs">
        {blocked ? (
          <>
            <span className="font-medium text-destructive">Closed</span>
            {slot.reason && <span className="mt-0.5 block text-muted-foreground">{slot.reason}</span>}
          </>
        ) : (
          <span className="text-success">Open</span>
        )}
      </span>
      <span className="text-[11px] text-muted-foreground">{selected ? 'Selected' : 'Click to select'}</span>
    </button>
  );
}

export default function AdminSlotsPage() {
  useDocumentTitle('Manage slots');
  const { data, isPending, error, refetch } = useAdminSlots();
  const categoryTitles = useCategoryTitles();
  const block = useBlockSlots();
  const unblock = useUnblockSlots();
  const cancel = useAdminCancelInterview();

  const [pickedDate, setPickedDate] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(null);

  const days = useMemo(() => data?.days ?? [], [data]);
  const activeDate = pickedDate ?? days[0]?.date;
  const activeDay = days.find((d) => d.date === activeDate);
  const slotsToday = activeDay?.slots ?? [];

  const byStart = useMemo(() => new Map(days.flatMap((d) => d.slots).map((s) => [s.startsAt, s])), [days]);
  const selectedOpen = [...selected].filter((s) => byStart.get(s)?.status === 'open');
  const selectedBlocked = [...selected].filter((s) => byStart.get(s)?.status === 'blocked');

  const toggle = (startsAt) =>
    setSelected((current) => {
      const next = new Set(current);
      next.has(startsAt) ? next.delete(startsAt) : next.add(startsAt);
      return next;
    });
  const changeDay = (date) => {
    setPickedDate(date);
    setSelected(new Set());
  };

  const runBlock = (slots) =>
    block.mutate(
      { slots, reason: reason.trim() },
      {
        onSuccess: ({ blocked, skippedBooked }) => {
          toast.success(`${blocked} slot${blocked === 1 ? '' : 's'} closed${skippedBooked ? ` (${skippedBooked} booked slot${skippedBooked === 1 ? ' was' : 's were'} skipped)` : ''}`);
          setSelected(new Set());
        },
        onError: (e) => toastError(e),
      },
    );
  const runUnblock = (slots) =>
    unblock.mutate(slots, {
      onSuccess: ({ unblocked }) => {
        toast.success(`${unblocked} slot${unblocked === 1 ? '' : 's'} reopened`);
        setSelected(new Set());
      },
      onError: (e) => toastError(e),
    });

  const openToday = slotsToday.filter((s) => s.status === 'open').map((s) => s.startsAt);
  const blockedToday = slotsToday.filter((s) => s.status === 'blocked').map((s) => s.startsAt);
  const busy = block.isPending || unblock.isPending;

  return (
    <>
      <PageHeader
        title="Manage slots"
        description={`Slots come from the working hours in server/.env. Close a slot (a holiday, a clash) and students can no longer book it; reopen it any time. Times are in ${tzLabel()}.`}
      />

      {isPending ? (
        <LoadingState rows={2} rowClassName="h-28" label="Loading slots" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : days.length === 0 ? (
        <p className="text-sm text-muted-foreground">No bookable slots in the current window.</p>
      ) : (
        <div className="space-y-6">
          <DayStrip days={days} activeDate={activeDate} onChange={changeDay} />

          <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
            <div className="min-w-[14rem] flex-1">
              <label htmlFor="block-reason" className="mb-1.5 block text-sm font-medium">
                Reason <span className="font-normal text-muted-foreground">(optional, shown to admins)</span>
              </label>
              <Input id="block-reason" value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Diwali holiday" />
            </div>
            <Button onClick={() => runBlock(selectedOpen)} disabled={!selectedOpen.length || busy} loading={block.isPending && selectedOpen.length > 0}>
              <Ban /> Close selected ({selectedOpen.length})
            </Button>
            <Button variant="outline" onClick={() => runUnblock(selectedBlocked)} disabled={!selectedBlocked.length || busy}>
              <LockOpen /> Reopen selected ({selectedBlocked.length})
            </Button>
            <div className="flex w-full flex-wrap gap-2 border-t pt-3 text-sm">
              <span className="mr-auto self-center text-muted-foreground">{activeDay && longDayOf(activeDay.date)}</span>
              <Button size="sm" variant="ghost" onClick={() => runBlock(openToday)} disabled={!openToday.length || busy}>
                Close whole day
              </Button>
              <Button size="sm" variant="ghost" onClick={() => runUnblock(blockedToday)} disabled={!blockedToday.length || busy}>
                Reopen whole day
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6" role="group" aria-label="Slots on this day">
            {slotsToday.map((slot) => (
              <SlotCard key={slot.startsAt} slot={slot} selected={selected.has(slot.startsAt)} onToggle={toggle} onCancel={setCancelling} categoryTitles={categoryTitles} />
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelling)}
        onOpenChange={(open) => !open && setCancelling(null)}
        title="Cancel this booking?"
        description={
          cancelling
            ? `${cancelling.interview.user?.name ?? 'The student'}'s session at ${formatTime(cancelling.startsAt)} will be cancelled and the slot freed. If they paid, the payment is flagged as "Refund due" so you can refund it from the Razorpay Dashboard.`
            : ''
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
        destructive
        pending={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(cancelling.interview.id, {
            onSuccess: ({ refundFlagged }) => {
              toast.success(refundFlagged ? 'Booking cancelled, payment flagged for refund' : 'Booking cancelled');
              setCancelling(null);
            },
            onError: (e) => toastError(e),
          })
        }
      />
    </>
  );
}
