import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import * as googleAuth from '../controllers/auth.google.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { uploadAvatarImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { changePasswordSchema, loginSchema, presetAvatarSchema, registerSchema, updateProfileSchema } from '../schemas/auth.schema.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), auth.register);
router.post('/login', authLimiter, validate(loginSchema), auth.login);
router.post('/logout', auth.logout);
// "Continue with Google": full-page redirects to Google and back (see auth.google.controller.js).
router.get('/google', authLimiter, googleAuth.start);
router.get('/google/callback', authLimiter, googleAuth.callback);
router.get('/me', optionalAuth, auth.me);
// Profile page: edit your own details. authLimiter because both can check the current password.
router.patch('/me', requireAuth, authLimiter, validate(updateProfileSchema), auth.updateProfile);
router.put('/password', requireAuth, authLimiter, validate(changePasswordSchema), auth.changePassword);
// Profile picture: choose a preset, upload a photo, or remove it (back to initials).
router.put('/me/avatar', requireAuth, validate(presetAvatarSchema), auth.setPresetAvatar);
router.post('/me/avatar', requireAuth, uploadAvatarImage, auth.uploadAvatar);
router.delete('/me/avatar', requireAuth, auth.removeAvatar);

export default router;
