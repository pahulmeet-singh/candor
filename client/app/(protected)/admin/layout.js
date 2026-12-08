import { AdminRoute } from '@/components/auth/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';

// 3. Admin portal: only for users whose role is admin (the server checks again on every request).
//    Same shell as the student app; `admin` switches it to the admin menu with an "Admin" tag by the logo.
export default function AdminLayout({ children }) {
  return (
    <AdminRoute>
      <AppShell admin>{children}</AppShell>
    </AdminRoute>
  );
}
