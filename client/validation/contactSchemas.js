import { z } from 'zod';

export const QUERY_TYPES = [
  { value: 'general', label: 'General question' },
  { value: 'payment', label: 'Payment or refund' },
  { value: 'booking', label: 'Booking or time slots' },
  { value: 'technical', label: 'Technical problem' },
  { value: 'feedback', label: 'Feedback or suggestion' },
];
export const QUERY_LABEL = Object.fromEntries(QUERY_TYPES.map((q) => [q.value, q.label]));

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(60, 'Keep it under 60 characters.'),
  email: z.string().trim().min(1, 'Enter your email.').email('Enter a valid email address.'),
  queryType: z.enum(
    QUERY_TYPES.map((q) => q.value),
    { error: 'Choose what your message is about.' },
  ),
  paymentId: z
    .string()
    .trim()
    .max(40, 'That does not look like a Razorpay payment id.')
    .optional(),
  subject: z.string().trim().min(3, 'Add a short subject.').max(120, 'Keep the subject under 120 characters.'),
  message: z.string().trim().min(10, 'Tell us a little more (at least 10 characters).').max(2000, 'Keep the message under 2000 characters.'),
  website: z.string().max(0).optional(), // honeypot: humans never see or fill this field
});
