'use client';

import { useDeferredValue, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCategoryTitles } from '@/hooks/useCategories';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { DIFFICULTY_LABEL, TONE_TEXT, scoreTone } from '@/lib/constants';
import { toastError } from '@/lib/errors';
import { formatDateTime, formatRupees, formatScore } from '@/lib/format';
import { cn } from '@/lib/cn';
import { DataTable, PaymentBadge } from '@/components/admin/AdminComponents';
import { useAdminCancelInterview, useAdminInterviews } from '@/hooks/useAdmin';

const FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'booked', label: 'Booked' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function AdminBookingsPage() {
  useDocumentTitle('All bookings');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim().toLowerCase());
  const { data, isPending, error, refetch } = useAdminInterviews(status === 'all' ? {} : { status });
  const categoryTitles = useCategoryTitles();
  const cancel = useAdminCancelInterview();
  const [cancelling, setCancelling] = useState(null);

  const rows = (data ?? []).filter((i) => !query || `${i.user?.name ?? ''} ${i.user?.email ?? ''}`.toLowerCase().includes(query));

  return (
    <>
      <PageHeader title="All bookings" description="Every session booked on the platform, newest slot first." />

      <div className="mb-4 flex flex-wrap gap-3">
        <Input className="max-w-xs" type="search" placeholder="Search by student name or email" aria-label="Search bookings" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isPending ? (
        <LoadingState rows={4} rowClassName="h-14" label="Loading bookings" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : rows.length === 0 ? (
        <EmptyState title="No bookings found" description={query ? 'Try another name or email.' : 'Bookings will appear here as students book slots.'} />
      ) : (
        <DataTable label="Bookings" head={['Slot', 'Student', 'Topic', 'Status', 'Payment', 'Score', '']}>
          {rows.map((i) => (
            <tr key={i.id} className="align-top">
              <td className="whitespace-nowrap px-4 py-3">{formatDateTime(i.scheduledAt)}</td>
              <td className="px-4 py-3">
                <p className="font-medium">{i.user?.name ?? 'Deleted user'}</p>
                <p className="text-xs text-muted-foreground">{i.user?.email}</p>
              </td>
              <td className="px-4 py-3">
                <p>{categoryTitles[i.category] ?? i.category}</p>
                <p className="text-xs text-muted-foreground">{DIFFICULTY_LABEL[i.difficulty]}</p>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={i.status} />
              </td>
              <td className="px-4 py-3">
                {i.payment ? (
                  <div className="space-y-1">
                    <PaymentBadge status={i.payment.status} />
                    <p className="text-xs text-muted-foreground">{formatRupees(i.payment.amountPaise)}</p>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">Free</span>
                )}
              </td>
              <td className={cn('tabular px-4 py-3 font-display font-semibold', i.overallScore != null && TONE_TEXT[scoreTone(i.overallScore)])}>
                {i.overallScore != null ? formatScore(i.overallScore) : '-'}
              </td>
              <td className="px-4 py-3 text-right">
                {i.status === 'booked' && (
                  <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setCancelling(i)}>
                    Cancel
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      <ConfirmDialog
        open={Boolean(cancelling)}
        onOpenChange={(open) => !open && setCancelling(null)}
        title="Cancel this booking?"
        description={cancelling ? `${cancelling.user?.name ?? 'The student'}'s session on ${formatDateTime(cancelling.scheduledAt)} will be cancelled and the slot freed. A paid fee is flagged as "Refund due".` : ''}
        confirmLabel="Cancel booking"
        destructive
        pending={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(cancelling.id, {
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
