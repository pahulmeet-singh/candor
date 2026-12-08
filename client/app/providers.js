'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { QueryClientProvider } from '@tanstack/react-query';
import { Splash } from '@/components/common/Splash';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/context/AuthContext';
import { setUnauthorizedHandler } from '@/services/api';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';

// Any 401 from the API (an expired session) clears the cached user; ProtectedRoute then redirects to /login.
setUnauthorizedHandler(() => queryClient.setQueryData(queryKeys.auth.me, null));

// The React Query devtools show every cache entry live: great for explaining caching in the viva. Hidden by
// default; set NEXT_PUBLIC_SHOW_DEVTOOLS=true in client/.env (and restart npm run dev) to show the button again.
// They are loaded only in development (next/dynamic) and never ship in the production bundle.
const ReactQueryDevtools =
  process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_SHOW_DEVTOOLS === 'true'
    ? dynamic(() => import('@tanstack/react-query-devtools').then((m) => m.ReactQueryDevtools), { ssr: false })
    : null;

// A Client Component, because Context and React Query only work in the browser. It wraps every page:
//  - QueryClientProvider: React Query (server data: fetching, caching, refreshing)
//  - AuthProvider: the signed-in user (Context)
//  - Toaster: the small pop-up messages ("Session booked", errors)
//  - Suspense: pages that read the URL's ?query (useSearchParams) show the splash until it is known
export function Providers({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Suspense fallback={<Splash />}>{children}</Suspense>
      </AuthProvider>
      <Toaster />
      {ReactQueryDevtools && <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />}
    </QueryClientProvider>
  );
}
