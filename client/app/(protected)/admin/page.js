'use client';

import Link from 'next/link';
import { CalendarCog, CreditCard, ListChecks, Users } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatRupees, formatScore } from '@/lib/format';
import { AdminStat } from '@/components/admin/AdminComponents';
import { useAdminStats } from '@/hooks/useAdmin';

const pad = (h) => `${String(h).padStart(2, '0')}:00`;

function Setting({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

export default function AdminOverviewPage() {
  useDocumentTitle('Admin overview');
  const { data, isPending, error, refetch } = useAdminStats();

  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Bookings, payments and students across the whole platform."
        actions={
          <Button asChild>
            <Link href="/admin/slots">
              <CalendarCog /> Manage slots
            </Link>
          </Button>
        }
      />

      {isPending ? (
        <LoadingState rows={3} rowClassName="h-24" label="Loading statistics" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className="space-y-8">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <AdminStat label="Students" value={data.users.total} sub={`${data.users.admins} admin${data.users.admins === 1 ? '' : 's'}`} />
            <AdminStat label="Upcoming bookings" value={data.interviews.upcoming} sub={`${data.interviews.inProgress} in progress now`} />
            <AdminStat label="Completed sessions" value={data.interviews.completed} sub={`${data.interviews.cancelled} cancelled`} />
            <AdminStat label="Revenue" value={formatRupees(data.payments.revenuePaise)} sub={`${data.payments.paidCount} paid slot${data.payments.paidCount === 1 ? '' : 's'}`} />
            <AdminStat
              label="Refunds due"
              value={data.payments.refundDue}
              sub={
                data.payments.refundDue ? (
                  <Link href="/admin/payments?status=refund_due" className="text-primary hover:underline">
                    Review them
                  </Link>
                ) : (
                  'Nothing to do'
                )
              }
            />
            <AdminStat label="Average score" value={formatScore(data.averageScore ?? NaN)} sub="across all AI reports" />
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border bg-card p-5">
              <h2 className="font-display text-lg font-semibold">Platform settings</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Set in server/.env. Restart the API after changing them.</p>
              <dl className="mt-3 divide-y text-sm">
                <Setting label="Payments" value={data.settings.paymentsEnabled ? `On, ₹${data.settings.feeRupees} per slot` : 'Off (free booking)'} />
                <Setting label="Slot hours" value={`${pad(data.settings.startHour)} to ${pad(data.settings.endHour)} (${data.settings.timezone})`} />
                <Setting label="Slot length" value={`${data.settings.slotMinutes} minutes`} />
                <Setting label="Booking window" value={`${data.settings.daysAhead} days ahead`} />
                <Setting label="Session length" value={`${data.settings.sessionMinutes} minutes`} />
                <Setting label="Admin sign-up" value={data.settings.adminSignupEnabled ? 'On (needs the access code)' : 'Off'} />
              </dl>
            </section>

            <section className="rounded-xl border bg-card p-5">
              <h2 className="font-display text-lg font-semibold">Quick links</h2>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {[
                  { to: '/admin/slots', label: 'Close or reopen slots', icon: CalendarCog },
                  { to: '/admin/bookings', label: 'All bookings', icon: ListChecks },
                  { to: '/admin/payments', label: 'Payments and refunds', icon: CreditCard },
                  { to: '/admin/users', label: 'Students and admins', icon: Users },
                ].map(({ to, label, icon: Icon }) => (
                  <Link key={to} href={to} className="flex items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium transition-colors hover:border-primary/60 hover:bg-accent/50">
                    <Icon className="size-4 text-primary" aria-hidden="true" />
                    {label}
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
