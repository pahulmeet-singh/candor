import { Router } from 'express';
import * as payments from '../controllers/payments.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { paymentLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { createInterviewSchema } from '../schemas/interview.schema.js';
import { paymentFailureSchema, verifyPaymentSchema } from '../schemas/payment.schema.js';

const router = Router();

router.use(requireAuth);

router.get('/config', payments.config);
// The order body is the same booking form as POST /interviews, so it reuses that schema.
router.post('/order', paymentLimiter, validate(createInterviewSchema), payments.createPaymentOrder);
router.post('/verify', validate(verifyPaymentSchema), payments.verifyPayment);
router.post('/failure', validate(paymentFailureSchema), payments.recordFailure);

export default router;
