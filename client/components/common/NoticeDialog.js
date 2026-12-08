'use client';

import { CircleAlert, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';

const ICONS = { error: CircleAlert, warning: Clock };

// A popup that tells the user something important (payment failed, too early to start, ...). Unlike ConfirmDialog
// there is nothing to confirm: one main button, plus an optional second action.
export function NoticeDialog({ open, onOpenChange, tone = 'warning', title, description, children, actionLabel = 'OK', onAction, secondaryLabel, onSecondary }) {
  const Icon = ICONS[tone] ?? CircleAlert;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent role="alertdialog">
        <DialogHeader>
          <span
            className={cn(
              'mb-1 flex size-10 items-center justify-center rounded-full',
              tone === 'error' ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary',
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          {secondaryLabel && (
            <Button variant="ghost" onClick={onSecondary ?? (() => onOpenChange(false))}>
              {secondaryLabel}
            </Button>
          )}
          <Button onClick={onAction ?? (() => onOpenChange(false))}>{actionLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
