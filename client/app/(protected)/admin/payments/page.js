'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUpdateSearchParams } from '@/hooks/useUpdateSearchParams';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCategoryTitles } from '@/hooks/useCategories';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { toastError } from '@/lib/errors';
import { formatDateTime, formatRupees } from '@/lib/format';
import { DataTable, PAYMENT_STATUS, PaymentBadge } from '@/components/admin/AdminComponents';
import { useAdminPayments, useUpdatePayment } from '@/hooks/useAdmin';

export default function AdminPaymentsPage() {
  useDocumentTitle('Payments');
  // The status filter lives in the URL, so the "Refunds due → Review them" link on the overview can open it pre-filtered.
  const params = useSearchParams();
  const updateParams = useUpdateSearchParams();
  const status = params.get('status') ?? 'all';
  const { data, isPending, error, refetch } = useAdminPayments(status === 'all' ? {} : { status });
  const categoryTitles = useCategoryTitles();
  const update = useUpdatePayment();
  const [refunding, setRefunding] = useState(null);

  const setStatus = (value) =>
    updateParams((next) => {
      next.delete('status');
      if (value !== 'all') next.set('status', value);
    });

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every Razorpay order. Refunds are issued from the Razorpay Dashboard (Transactions → Payments → Refund); mark them here once done."
        actions={
          <Button asChild variant="outline">
            <a href="https://dashboard.razorpay.com/app/payments" target="_blank" rel="noreferrer">
              Razorpay Dashboard <ExternalLink />
            </a>
          </Button>
        }
      />

      <div className="mb-4">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-48" aria-label="Filter by payment status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All payments</SelectItem>
            {Object.entries(PAYMENT_STATUS).map(([value, meta]) => (
              <SelectItem key={value} value={value}>
                {meta.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isPending ? (
        <LoadingState rows={4} rowClassName="h-14" label="Loading payments" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyState title="No payments here" description="Payments appear as soon as a student starts checkout." />
      ) : (
        <DataTable label="Payments" head={['Created', 'Student', 'Slot', 'Amount', 'Status', 'Razorpay ids', '']}>
          {data.map((p) => (
            <tr key={p.id} className="align-top">
              <td className="whitespace-nowrap px-4 py-3">{formatDateTime(p.createdAt)}</td>
              <td className="px-4 py-3">
                <p className="font-medium">{p.user?.name ?? 'Deleted user'}</p>
                <p className="text-xs text-muted-foreground">{p.user?.email}</p>
              </td>
              <td className="px-4 py-3">
                {p.slot ? <p className="whitespace-nowrap">{formatDateTime(p.slot)}</p> : '-'}
                <p className="text-xs text-muted-foreground">{categoryTitles[p.category] ?? p.category}</p>
              </td>
              <td className="tabular px-4 py-3 font-medium">{formatRupees(p.amountPaise)}</td>
              <td className="px-4 py-3">
                <PaymentBadge status={p.status} />
                {p.note && <p className="mt-1 max-w-[14rem] text-xs text-muted-foreground">{p.note}</p>}
              </td>
              <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                <p>{p.razorpayOrderId}</p>
                {p.razorpayPaymentId && <p className="text-foreground">{p.razorpayPaymentId}</p>}
              </td>
              <td className="px-4 py-3 text-right">
                {(p.status === 'refund_due' || p.status === 'paid') && (
                  <Button size="sm" variant={p.status === 'refund_due' ? 'default' : 'ghost'} onClick={() => setRefunding(p)}>
                    Mark refunded
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      <ConfirmDialog
        open={Boolean(refunding)}
        onOpenChange={(open) => !open && setRefunding(null)}
        title="Mark as refunded?"
        description={
          refunding
            ? `Only do this after refunding ${formatRupees(refunding.amountPaise)} for ${refunding.razorpayPaymentId ?? 'this payment'} in the Razorpay Dashboard. This only updates the record here; it does not move any money.`
            : ''
        }
        confirmLabel="Mark refunded"
        cancelLabel="Not yet"
        pending={update.isPending}
        onConfirm={() =>
          update.mutate(
            { id: refunding.id, status: 'refunded' },
            {
              onSuccess: () => {
                toast.success('Marked as refunded');
                setRefunding(null);
              },
              onError: (e) => toastError(e),
            },
          )
        }
      />
    </>
  );
}
