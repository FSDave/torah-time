import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, clearAuthCookie } from '../middleware/auth.js';
import {
  findUserForLogin, getPasswordHash, updatePassword, updateProfile, deleteUser,
  getSettings, updateSettings, countAdmins,
} from '../models/userModel.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { isValidTimeZone } from '../utils/dates.js';
import { passwordSchema } from './auth.js';

const router = Router();
router.use(requireAuth);

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
}).strict();

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

const deleteSchema = z.object({ password: z.string().min(1, 'Password is required to delete your account') });

const settingsSchema = z.object({
  dailyGoalMinutes: z.number().int().min(1).max(600).optional(),
  displayMode: z.enum(['both', 'side', 'hebrew', 'english']).optional(),
  fontScale: z.number().min(0.75).max(1.75).optional(),
  theme: z.enum(['system', 'light', 'dark']).optional(),
  timezone: z.string().refine(isValidTimeZone, 'Invalid timezone').optional(),
  defaultTime: z.enum(['30s', '5m', '30m']).optional(),
}).strict();

router.patch('/me', validate({ body: profileSchema }), (req, res) => {
  const { email } = req.body;
  if (email && email !== req.user.email) {
    const existing = findUserForLogin(email);
    if (existing && existing.id !== req.user.id) throw HttpError.conflict('That email is already in use');
  }
  res.json({ user: updateProfile(req.user.id, req.body) });
});

router.patch('/me/password', validate({ body: passwordChangeSchema }), asyncHandler(async (req, res) => {
  const ok = await bcrypt.compare(req.body.currentPassword, getPasswordHash(req.user.id));
  if (!ok) throw HttpError.badRequest('Current password is incorrect');
  updatePassword(req.user.id, await bcrypt.hash(req.body.newPassword, 10));
  res.status(204).end();
}));

router.delete('/me', validate({ body: deleteSchema }), asyncHandler(async (req, res) => {
  const ok = await bcrypt.compare(req.body.password, getPasswordHash(req.user.id));
  if (!ok) throw HttpError.badRequest('Password is incorrect');
  if (req.user.role === 'admin' && countAdmins() <= 1) {
    throw HttpError.badRequest('You are the only admin. Promote another user before deleting your account.');
  }
  deleteUser(req.user.id);
  clearAuthCookie(res);
  res.status(204).end();
}));

router.get('/me/settings', (req, res) => {
  res.json({ settings: getSettings(req.user.id) });
});

router.patch('/me/settings', validate({ body: settingsSchema }), (req, res) => {
  res.json({ settings: updateSettings(req.user.id, req.body) });
});

export default router;
