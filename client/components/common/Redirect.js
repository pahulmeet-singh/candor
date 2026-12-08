'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Splash } from '@/components/common/Splash';

// Sends the user to `to` once mounted (replace, so the Back button does not bounce them back into the redirect)
// and shows the splash meanwhile. Used by the route guards and pages for client-side redirects.
export function Redirect({ to }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return <Splash />;
}
