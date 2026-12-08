import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import { requireAdmin } from '../middleware/admin.js';
import { requireAuth } from '../middleware/auth.js';
import { uuidParam, validate } from '../middleware/validate.js';
import {
  adminCancelSchema,
  adminInterviewsQuery,
  adminPaymentPatchSchema,
  adminPaymentsQuery,
  adminUserPatchSchema,
  slotsActionSchema,
} from '../schemas/admin.schema.js';

// Admin portal API. Signed in AND role = 'admin' (checked against the database on every request).
const router = Router();

router.use(requireAuth, requireAdmin);
router.param('id', uuidParam);

router.get('/stats', admin.stats);

router.get('/slots', admin.slots);
router.post('/slots/block', validate(slotsActionSchema), admin.blockSlots);
router.post('/slots/unblock', validate(slotsActionSchema), admin.unblockSlots);

router.get('/interviews', validate(adminInterviewsQuery, 'query'), admin.interviews);
router.patch('/interviews/:id', validate(adminCancelSchema), admin.cancelInterview);

router.get('/payments', validate(adminPaymentsQuery, 'query'), admin.payments);
router.patch('/payments/:id', validate(adminPaymentPatchSchema), admin.updatePayment);

router.get('/users', admin.users);
router.patch('/users/:id', validate(adminUserPatchSchema), admin.updateUser);

export default router;
