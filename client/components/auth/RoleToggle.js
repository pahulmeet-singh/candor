'use client';

import { ShieldCheck, UserRound } from 'lucide-react';
import { cn } from '@/lib/cn';

const ROLES = [
  { value: 'user', label: 'User', hint: 'Practise interviews', icon: UserRound },
  { value: 'admin', label: 'Admin', hint: 'Manage slots', icon: ShieldCheck },
];

// A two-option radio group styled as cards. Real radio inputs keep it keyboard and screen-reader friendly.
export function RoleToggle({ value, onChange, name = 'role', legend = 'Sign in as' }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {ROLES.map(({ value: role, label, hint, icon: Icon }) => (
          <label
            key={role}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:border-ring/50',
              'has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
            )}
          >
            <input type="radio" name={name} value={role} checked={value === role} onChange={() => onChange(role)} className="sr-only" />
            <Icon className={cn('size-4 shrink-0', value === role ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{label}</span>
              <span className="block truncate text-xs text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
