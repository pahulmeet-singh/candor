import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

export const PAYMENT_STATUS = {
  created: { label: 'Pending', tone: 'muted' },
  paid: { label: 'Paid', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  refund_due: { label: 'Refund due', tone: 'primary' },
  refunded: { label: 'Refunded', tone: 'outline' },
};

export function PaymentBadge({ status }) {
  const meta = PAYMENT_STATUS[status] ?? { label: status, tone: 'muted' };
  return <Badge variant={meta.tone}>{meta.label}</Badge>;
}

export function AdminStat({ label, value, sub, className }) {
  return (
    <div className={cn('rounded-xl border bg-card px-5 py-4', className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="tabular mt-1 truncate font-display text-3xl font-semibold leading-tight">{value}</dd>
      {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

// A plain, accessible table wrapper that scrolls sideways on small screens instead of squashing columns.
export function DataTable({ label, head, children }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[44rem] text-left text-sm" aria-label={label}>
        <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}
