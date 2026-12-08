'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { UserAvatar } from '@/components/profile/UserAvatar';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useLogout } from '@/hooks/useAuthActions';
import { ADMIN_LINK, NAV_ITEMS } from '@/lib/nav';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/store/uiStore';

// A menu link is "active" on its own page and, unless `end` is set, on the pages below it too
// (/interviews stays highlighted on /interviews/abc).
function isActivePath(pathname, to, end) {
  return pathname === to || (!end && to !== '/' && pathname.startsWith(`${to}/`));
}

export function Sidebar({ items, label }) {
  const { user } = useAuth();
  // The student menu gains an "Admin portal" link for admins; the admin portal passes its own items.
  const navItems = items ?? (user?.role === 'admin' ? [...NAV_ITEMS, ADMIN_LINK] : NAV_ITEMS);
  const logout = useLogout();
  const open = useUiStore((state) => state.sidebarOpen);
  const closeSidebar = useUiStore((state) => state.closeSidebar);
  const pathname = usePathname();

  // On small screens the sidebar is a drawer: close it whenever the route changes.
  useEffect(() => {
    closeSidebar();
  }, [pathname, closeSidebar]);

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={closeSidebar} aria-hidden="true" />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-card transition-transform duration-200 max-lg:shadow-2xl',
          open ? 'translate-x-0' : 'max-lg:-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center gap-2 px-5">
          {/* The logo goes "home": the dashboard, or the admin overview inside the admin portal. */}
          <Link href={navItems[0].to} aria-label={label ? 'Mockroom: go to admin overview' : 'Mockroom: go to dashboard'} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo />
          </Link>
          {label && <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{label}</span>}
        </div>

        <nav aria-label="Main" className="flex-1 space-y-1 px-3 py-2">
          {navItems.map(({ to, label: text, icon: Icon, end }) => (
            <NavItem key={to} to={to} text={text} Icon={Icon} isActive={isActivePath(pathname, to, end)} />
          ))}
        </nav>

        <div className="flex items-center gap-3 border-t p-3">
          {/* The name card opens the Profile page, where the details can be edited. */}
          <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-1 -m-1 transition-colors hover:bg-accent/60" aria-label="Your profile">
            <UserAvatar user={user} className="size-9 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.role === 'admin' ? 'Admin' : user?.targetRole || user?.email}</p>
            </div>
          </Link>
          <Button variant="ghost" size="icon" className="size-9 shrink-0" onClick={() => logout.mutate()} disabled={logout.isPending} aria-label="Sign out">
            <LogOut />
          </Button>
        </div>
      </aside>
    </>
  );
}

function NavItem({ to, text, Icon, isActive }) {
  return (
    <Link
      href={to}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
        isActive
          ? 'bg-accent text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
      )}
    >
      <Icon className={cn('size-[18px]', isActive && 'text-primary')} aria-hidden="true" />
      {text}
    </Link>
  );
}
