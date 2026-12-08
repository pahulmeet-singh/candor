'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Redirect } from '@/components/common/Redirect';
import { Splash } from '@/components/common/Splash';
import { useUiStore } from '@/store/uiStore';
import { useAuth } from '@/context/AuthContext';

// The public Home page, downloaded only when a signed-out visitor opens "/".
const HomePage = dynamic(() => import('@/components/home/HomePage'), { loading: () => <Splash /> });

// Route guards, used by the layouts in app/. They are Client Components because they read the signed-in user,
// which is only known in the browser (the JWT is in an HttpOnly cookie, so the app asks GET /api/auth/me).

// app/(protected)/layout.js: renders its pages only for signed-in users.
// Signed-out visitors who open "/" see the Home page; on any other private page they are sent to /login,
// which remembers where they were headed (?from=) so login can send them back.
export function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (isLoading) return <Splash />;
  if (!isAuthenticated && pathname === '/') return <HomePage />;
  if (!isAuthenticated) {
    const query = searchParams.toString();
    const from = pathname + (query ? `?${query}` : '');
    return <Redirect to={`/login?from=${encodeURIComponent(from)}`} />;
  }
  return children;
}

// app/(public-only)/layout.js, the mirror image: sign-in and register are pointless once you are signed in.
export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const afterLogin = useUiStore((state) => state.afterLogin);

  // Reaching a public page means nobody is signed in: drop whatever the previous user's session cached,
  // so the next person on this browser can never see it.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
  }, [isLoading, isAuthenticated, queryClient]);

  if (isLoading) return <Splash />;
  if (isAuthenticated) return <Redirect to={afterLogin ?? '/'} />;
  return children;
}

// app/(protected)/admin/layout.js: only admins get through. Anyone else is sent to their own dashboard.
// (The server checks the role again on every /api/admin request; this guard only keeps the UI tidy.)
export function AdminRoute({ children }) {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Redirect to="/" />;
  return children;
}
