import { Suspense } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Splash } from '@/components/common/Splash';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/context/AuthContext';
import { installFakeApi } from '@/test/fakeApi';
import { AppRoutes } from '@/test/AppRoutes';
import { createMemoryRouter } from '@/test/nextRouter';

// Mounts the real app (the same providers as app/providers.js + the real pages and layouts from app/) at
// `path`, with the network replaced by the fake API. A fresh QueryClient per test keeps tests independent.
export function renderApp(path = '/', options = {}) {
  const fake = installFakeApi(options);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: 0 }, mutations: { retry: false } } });
  const router = createMemoryRouter(path);
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Suspense fallback={<Splash />}>
          <AppRoutes />
        </Suspense>
      </AuthProvider>
      <Toaster />
    </QueryClientProvider>,
  );
  return { fake, router };
}
