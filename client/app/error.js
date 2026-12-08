'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/common/ErrorState';

// Next.js error boundary for every page: a crash while rendering lands here instead of a blank screen.
// Error boundaries must be Client Components (they catch errors in the browser).
export default function Error({ error }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-6">
      <ErrorState title="This page hit a problem" error={{ message: error?.message }} />
      <div className="flex gap-2">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button asChild variant="outline">
          <Link href="/">Go to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
