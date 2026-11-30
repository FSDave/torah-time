import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { optionalAuth } from '../middleware/auth.js';
import { getSettings } from '../models/userModel.js';
import { buildStudy, buildText, listTopics, TOPICS, TIME_BUDGETS } from '../services/study.js';
import { getCalendar, getCompletions } from '../services/sefaria.js';
import { asyncHandler } from '../utils/http.js';
import { dateParts, hebrewDate, isValidTimeZone } from '../utils/dates.js';

const router = Router();
router.use(optionalAuth);

const tzSchema = z.string().refine(isValidTimeZone, 'Invalid timezone').optional();

/** Logged-in users' saved timezone wins; guests may pass ?tz= */
function timezoneFor(req) {
  if (req.user) return getSettings(req.user.id)?.timezone || 'UTC';
  return req.query.tz || 'UTC';
}

router.get('/topics', (_req, res) => {
  res.json({
    topics: listTopics(),
    times: Object.entries(TIME_BUDGETS)
      .filter(([id]) => id !== 'free')
      .map(([id, t]) => ({ id, label: t.label })),
  });
});

const studySchema = {
  params: z.object({ topic: z.enum(Object.keys(TOPICS)) }),
  query: z.object({
    time: z.enum(['30s', '5m', '30m']).default('5m'),
    step: z.coerce.number().int().min(0).max(1000).default(0),
    offset: z.coerce.number().int().min(0).optional(),
    tz: tzSchema,
  }),
};

router.get('/study/:topic', validate(studySchema), asyncHandler(async (req, res) => {
  const { time, step, offset } = req.query;
  const unit = await buildStudy({ topic: req.params.topic, time, step, offset, timeZone: timezoneFor(req) });
  res.json(unit);
}));

const textSchema = z.object({
  ref: z.string().trim().min(1, 'A reference is required').max(200),
  offset: z.coerce.number().int().min(0).default(0),
  time: z.enum(['30s', '5m', '30m', 'free']).default('free'),
});

router.get('/texts', validate({ query: textSchema }), asyncHandler(async (req, res) => {
  res.json(await buildText(req.query));
}));

const completionSchema = z.object({ q: z.string().trim().min(2).max(80) });

router.get('/completions', validate({ query: completionSchema }), asyncHandler(async (req, res) => {
  res.json({ results: await getCompletions(req.query.q) });
}));

// Sefaria calendar titles → our topic ids (lets the "Today" page deep-link into study mode)
const CALENDAR_TOPIC = {
  'Parashat Hashavua': 'parshah',
  'Daf Yomi': 'gemara',
  'Daily Mishnah': 'mishnah',
  'Daily Rambam': 'rambam',
  'Halakhah Yomit': 'halachah',
  'Tanakh Yomi': 'tanakh',
  'Tanya Yomi': 'tanya',
};

router.get('/calendar', validate({ query: z.object({ tz: tzSchema }) }), asyncHandler(async (req, res) => {
  const tz = timezoneFor(req);
  const now = new Date();
  const parts = dateParts(now, tz);
  const items = await getCalendar(parts);
  res.json({
    date: `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`,
    hebrewDate: hebrewDate(now, tz),
    timezone: tz,
    items: items
      .filter(i => i.ref)
      .map(i => ({ ...i, topic: CALENDAR_TOPIC[i.title] || null })),
  });
}));

export default router;
