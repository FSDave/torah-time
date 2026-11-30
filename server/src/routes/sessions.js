import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { createSession, listSessions, findSession, updateReflection, deleteSession } from '../models/sessionModel.js';
import { getStats } from '../services/stats.js';
import { TOPICS } from '../services/study.js';
import { HttpError } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const topicEnum = z.enum([...Object.keys(TOPICS), 'explore']);
const idParams = z.object({ id: z.coerce.number().int().positive() });

const createSchema = z.object({
  topic: topicEnum,
  timeOption: z.enum(['30s', '5m', '30m', 'free']),
  ref: z.string().trim().min(1).max(300),
  title: z.string().trim().min(1).max(300),
  durationSeconds: z.number().int().min(1, 'Session must last at least a second').max(6 * 3600),
  reflection: z.string().trim().max(2000).optional(),
});

const listSchema = z.object({
  topic: topicEnum.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

router.post('/sessions', validate({ body: createSchema }), (req, res) => {
  const session = createSession(req.user.id, req.body);
  // Return fresh stats so the UI can celebrate goal / streak / achievements immediately
  res.status(201).json({ session, stats: getStats(req.user.id) });
});

router.get('/sessions', validate({ query: listSchema }), (req, res) => {
  const { limit, offset } = req.query;
  res.json({ ...listSessions(req.user.id, req.query), limit, offset });
});

router.get('/sessions/:id', validate({ params: idParams }), (req, res) => {
  const s = findSession(req.user.id, req.params.id);
  if (!s) throw HttpError.notFound('Session not found');
  res.json({ session: s });
});

router.patch('/sessions/:id', validate({
  params: idParams,
  body: z.object({ reflection: z.string().trim().max(2000).nullable() }),
}), (req, res) => {
  const s = updateReflection(req.user.id, req.params.id, req.body.reflection || null);
  if (!s) throw HttpError.notFound('Session not found');
  res.json({ session: s });
});

router.delete('/sessions/:id', validate({ params: idParams }), (req, res) => {
  if (!deleteSession(req.user.id, req.params.id)) throw HttpError.notFound('Session not found');
  res.status(204).end();
});

router.get('/stats', (req, res) => {
  res.json(getStats(req.user.id));
});

export default router;
