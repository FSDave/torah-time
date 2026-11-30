import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { listUsers, setRole, deleteUser, findUserById, countAdmins } from '../models/userModel.js';
import { cacheStats, purgeExpiredCache } from '../services/sefaria.js';
import { HttpError } from '../utils/http.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const idParams = z.object({ id: z.coerce.number().int().positive() });

router.get('/overview', (_req, res) => {
  const db = getDb();
  const one = sql => db.prepare(sql).get();
  res.json({
    users: one('SELECT COUNT(*) AS total, SUM(role = \'admin\') AS admins FROM users'),
    newUsersLast7Days: one("SELECT COUNT(*) AS n FROM users WHERE created_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')").n,
    activeUsersLast7Days: one("SELECT COUNT(DISTINCT user_id) AS n FROM study_sessions WHERE completed_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')").n,
    sessions: one('SELECT COUNT(*) AS total, COALESCE(SUM(duration_seconds), 0) AS seconds FROM study_sessions'),
    bookmarks: one('SELECT COUNT(*) AS total FROM bookmarks').total,
    topTopics: db.prepare(`SELECT topic, COUNT(*) AS sessions, SUM(duration_seconds) AS seconds
                           FROM study_sessions GROUP BY topic ORDER BY sessions DESC LIMIT 10`).all(),
    dailySessions: db.prepare(`SELECT substr(completed_at, 1, 10) AS date, COUNT(*) AS sessions
                               FROM study_sessions WHERE completed_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')
                               GROUP BY date ORDER BY date`).all(),
    cache: cacheStats(),
  });
});

router.get('/users', validate({
  query: z.object({
    search: z.string().trim().max(100).default(''),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    offset: z.coerce.number().int().min(0).default(0),
  }),
}), (req, res) => {
  res.json(listUsers(req.query));
});

router.patch('/users/:id/role', validate({ params: idParams, body: z.object({ role: z.enum(['user', 'admin']) }) }), (req, res) => {
  const target = findUserById(req.params.id);
  if (!target) throw HttpError.notFound('User not found');
  if (target.role === 'admin' && req.body.role === 'user' && countAdmins() <= 1) {
    throw HttpError.badRequest('Cannot demote the last admin');
  }
  res.json({ user: setRole(target.id, req.body.role) });
});

router.delete('/users/:id', validate({ params: idParams }), (req, res) => {
  if (req.params.id === req.user.id) throw HttpError.badRequest('Use account settings to delete your own account');
  if (!deleteUser(req.params.id)) throw HttpError.notFound('User not found');
  res.status(204).end();
});

router.post('/cache/purge', (_req, res) => {
  res.json({ purged: purgeExpiredCache() });
});

export default router;
