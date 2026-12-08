import { z } from 'zod';

const iso = z.string().datetime({ message: 'Use an ISO date-time.' });

export const slotsActionSchema = z.object({
  slots: z.array(iso).min(1, 'Choose at least one slot.').max(200),
  reason: z.string().trim().max(120, 'Keep the reason under 120 characters.').optional(),
});

export const adminInterviewsQuery = z.object({
  status: z.enum(['booked', 'in_progress', 'completed', 'cancelled']).optional(),
});

export const adminCancelSchema = z.object({
  status: z.literal('cancelled', { error: 'Only cancelling is supported.' }),
});

export const adminPaymentsQuery = z.object({
  status: z.enum(['created', 'paid', 'failed', 'refund_due', 'refunded']).optional(),
});

export const adminPaymentPatchSchema = z.object({
  status: z.enum(['refunded', 'refund_due'], { error: 'Status must be refunded or refund_due.' }),
  note: z.string().trim().max(300).optional(),
});

export const adminUserPatchSchema = z.object({
  role: z.enum(['user', 'admin'], { error: 'Role must be user or admin.' }),
});
