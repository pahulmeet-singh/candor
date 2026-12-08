'use client';

import { useDeferredValue, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { toastError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { DataTable } from '@/components/admin/AdminComponents';
import { useAdminUsers, useUpdateUserRole } from '@/hooks/useAdmin';

export default function AdminUsersPage() {
  useDocumentTitle('Users');
  const { user: me } = useAuth();
  const { data, isPending, error, refetch } = useAdminUsers();
  const update = useUpdateUserRole();
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim().toLowerCase());
  const [changing, setChanging] = useState(null);

  const rows = (data ?? []).filter((u) => !query || `${u.name} ${u.email}`.toLowerCase().includes(query));
  const nextRole = changing?.role === 'admin' ? 'user' : 'admin';

  return (
    <>
      <PageHeader title="Users" description="Everyone with an account. Give a trusted person admin access, or take it away." />

      <Input className="mb-4 max-w-xs" type="search" placeholder="Search by name or email" aria-label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} />

      {isPending ? (
        <LoadingState rows={4} rowClassName="h-14" label="Loading users" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : rows.length === 0 ? (
        <EmptyState title="No users found" description="Try another name or email." />
      ) : (
        <DataTable label="Users" head={['Name', 'Preparing for', 'Role', 'Sessions', 'Joined', '']}>
          {rows.map((u) => (
            <tr key={u.id}>
              <td className="px-4 py-3">
                <p className="font-medium">{u.name}</p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{u.targetRole || '-'}</td>
              <td className="px-4 py-3">
                <Badge variant={u.role === 'admin' ? 'primary' : 'muted'}>{u.role === 'admin' ? 'Admin' : 'User'}</Badge>
              </td>
              <td className="tabular px-4 py-3">{u.sessions}</td>
              <td className="whitespace-nowrap px-4 py-3">{formatDate(u.createdAt)}</td>
              <td className="px-4 py-3 text-right">
                {u.id === me?.id ? (
                  <span className="text-xs text-muted-foreground">You</span>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setChanging(u)}>
                    {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </DataTable>
      )}

      <ConfirmDialog
        open={Boolean(changing)}
        onOpenChange={(open) => !open && setChanging(null)}
        title={nextRole === 'admin' ? 'Give admin access?' : 'Remove admin access?'}
        description={
          changing
            ? nextRole === 'admin'
              ? `${changing.name} will be able to close slots, cancel any booking and see every payment.`
              : `${changing.name} will become a normal user and lose access to the admin portal straight away.`
            : ''
        }
        confirmLabel={nextRole === 'admin' ? 'Make admin' : 'Remove admin'}
        cancelLabel="Cancel"
        destructive={nextRole === 'user'}
        pending={update.isPending}
        onConfirm={() =>
          update.mutate(
            { id: changing.id, role: nextRole },
            {
              onSuccess: () => {
                toast.success(nextRole === 'admin' ? `${changing.name} is now an admin` : `${changing.name} is now a user`);
                setChanging(null);
              },
              onError: (e) => toastError(e),
            },
          )
        }
      />
    </>
  );
}
