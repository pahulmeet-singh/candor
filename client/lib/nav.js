import { ArrowLeft, CalendarCog, CalendarPlus, CreditCard, FileText, Gauge, LayoutDashboard, LayoutGrid, ListChecks, Mail, ShieldCheck, UserRound, Users } from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/book', label: 'Book a session', icon: CalendarPlus },
  { to: '/interviews', label: 'My sessions', icon: ListChecks },
  { to: '/resumes', label: 'Resumes', icon: FileText },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/contact', label: 'Contact us', icon: Mail },
];

// Shown at the bottom of the student menu for admins only.
export const ADMIN_LINK = { to: '/admin', label: 'Admin portal', icon: ShieldCheck };

export const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: Gauge, end: true },
  { to: '/admin/slots', label: 'Slots', icon: CalendarCog },
  { to: '/admin/bookings', label: 'Bookings', icon: ListChecks },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/', label: 'Student view', icon: ArrowLeft, end: true },
];
