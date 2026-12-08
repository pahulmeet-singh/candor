'use client';

import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { api } from '@/services/api';
import { cn } from '@/lib/cn';
import { LoaderCircle } from 'lucide-react';

// Messages for the ?error=... the server adds when it sends the browser back to /login after a Google attempt.
export const GOOGLE_ERRORS = {
  google_unavailable: 'Google sign-in is not set up yet. Please use your email and password.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_expired: 'That Google sign-in took too long. Please try again.',
  google_unverified: 'Your Google account email is not verified, so it cannot be used to sign in.',
  google_exists: 'An account with this email already exists. Sign in with your email and password.',
  google_failed: 'We could not sign you in with Google. Please try again.',
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// A plain link, not a fetch: the whole sign-in happens through full-page redirects (us → Google → us), so the
// Google password is only ever typed on Google's own page and no token ever touches this page's JavaScript.
export function GoogleButton({ next = '/' }) {
  const [leaving, setLeaving] = useState(false);
  const href = `${api.defaults.baseURL}/auth/google?next=${encodeURIComponent(next)}`;
  return (
    <a href={href} onClick={() => setLeaving(true)} className={cn(buttonVariants({ variant: 'outline' }), 'w-full', leaving && 'pointer-events-none opacity-70')}>
      {leaving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <GoogleMark />}
      Continue with Google
    </a>
  );
}
