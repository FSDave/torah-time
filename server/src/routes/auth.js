import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, optionalAuth, signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { createUser, findUserForLogin, getSettings, touchLastLogin } from '../models/userModel.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { isValidTimeZone } from '../utils/dates.js';

const router = Router();
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 10);

// Slow down credential stuffing / brute force (disabled under test)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.isTest,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email'),
  password: passwordSchema,
  displayName: z.string().trim().min(1, 'Name is required').max(60),
  timezone: z.string().optional().refine(tz => !tz || isValidTimeZone(tz), 'Invalid timezone'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

function sendSession(res, user, status = 200) {
  setAuthCookie(res, signToken(user));
  res.status(status).json({ user, settings: getSettings(user.id) });
}

router.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(async (req, res) => {
  const { email, password, displayName, timezone } = req.body;
  if (findUserForLogin(email)) throw HttpError.conflict('An account with that email already exists');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = createUser({ email, passwordHash, displayName, timezone: timezone || 'UTC' });
  sendSession(res, user, 201);
}));

router.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const record = findUserForLogin(email);
  // Compare against a dummy hash when the user doesn't exist to keep timing uniform
  const ok = await bcrypt.compare(password, record?.passwordHash ?? DUMMY_HASH);
  if (!record || !ok) throw HttpError.unauthorized('Invalid email or password');

  touchLastLogin(record.id);
  const { passwordHash: _omit, ...user } = record;
  sendSession(res, user);
}));

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

/** Like /me but never 401s — lets the SPA check for a session without console noise. */
router.get('/session', optionalAuth, (req, res) => {
  res.json(req.user ? { user: req.user, settings: getSettings(req.user.id) } : { user: null, settings: null });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user, settings: getSettings(req.user.id) });
});

export default router;
