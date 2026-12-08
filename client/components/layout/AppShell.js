'use client';

import Link from 'next/link';
import { Menu } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Button } from '@/components/ui/button';
import { useUiStore } from '@/store/uiStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { ADMIN_NAV_ITEMS } from '@/lib/nav';

// `admin` lets the admin portal reuse this exact shell with its own menu and an "Admin" tag
// (see app/(protected)/admin/layout.js).
export default function AppShell({ admin = false, children }) {
  const navItems = admin ? ADMIN_NAV_ITEMS : undefined;
  const label = admin ? 'Admin' : undefined;
  const openSidebar = useUiStore((state) => state.openSidebar);

  return (
    <div className="min-h-screen lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <Sidebar items={navItems} label={label} />

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur lg:hidden">
        <Button variant="ghost" size="icon" className="size-9" onClick={openSidebar} aria-label="Open menu">
          <Menu />
        </Button>
        <Link href={navItems?.[0]?.to ?? '/'} aria-label={label ? 'Mockroom: go to admin overview' : 'Mockroom: go to dashboard'}>
          <Logo />
        </Link>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        {children}
      </main>
    </div>
  );
}
