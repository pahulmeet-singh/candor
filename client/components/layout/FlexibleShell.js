'use client';

import Link from 'next/link';
import { Logo } from '@/components/common/Logo';
import { Splash } from '@/components/common/Splash';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import AppShell from '@/components/layout/AppShell';

// For pages anyone may open (Contact us): signed-in users see them inside the normal app shell with the sidebar,
// visitors get a slim public header with sign-in links.
function PublicShell({ children }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link href="/" aria-label="Mockroom home">
            <Logo />
          </Link>
          <nav className="flex items-center gap-2" aria-label="Account">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/register">Create account</Link>
            </Button>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        {children}
      </main>
    </div>
  );
}

export default function FlexibleShell({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <Splash />;
  return isAuthenticated ? <AppShell>{children}</AppShell> : <PublicShell>{children}</PublicShell>;
}
