import { z } from 'zod';

// Field names match exactly what Razorpay Checkout passes to its success handler.
export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(64),
  razorpay_payment_id: z.string().trim().min(1).max(64),
  razorpay_signature: z.string().trim().min(1).max(256),
});

export const paymentFailureSchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(64),
  reason: z.string().trim().max(300).optional(),
});
