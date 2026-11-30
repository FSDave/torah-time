import { getDb } from '../db/index.js';

const COLUMNS = `id, topic, time_option AS timeOption, ref, title, duration_seconds AS durationSeconds,
  reflection, completed_at AS completedAt`;

export function createSession(userId, s) {
  const { lastInsertRowid } = getDb()
    .prepare(`INSERT INTO study_sessions (user_id, topic, time_option, ref, title, duration_seconds, reflection)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(userId, s.topic, s.timeOption, s.ref, s.title, s.durationSeconds, s.reflection ?? null);
  return findSession(userId, Number(lastInsertRowid));
}

export function findSession(userId, id) {
  return getDb().prepare(`SELECT ${COLUMNS} FROM study_sessions WHERE user_id = ? AND id = ?`).get(userId, id);
}

export function listSessions(userId, { topic, from, to, limit = 20, offset = 0 }) {
  const where = ['user_id = ?'];
  const args = [userId];
  if (topic) { where.push('topic = ?'); args.push(topic); }
  if (from) { where.push('completed_at >= ?'); args.push(from); }
  if (to) { where.push('completed_at <= ?'); args.push(to); }
  const clause = where.join(' AND ');
  const db = getDb();
  const sessions = db
    .prepare(`SELECT ${COLUMNS} FROM study_sessions WHERE ${clause} ORDER BY completed_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...args, limit, offset);
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM study_sessions WHERE ${clause}`).get(...args);
  return { sessions, total };
}

export function updateReflection(userId, id, reflection) {
  const { changes } = getDb()
    .prepare('UPDATE study_sessions SET reflection = ? WHERE user_id = ? AND id = ?')
    .run(reflection, userId, id);
  return changes ? findSession(userId, id) : null;
}

export function deleteSession(userId, id) {
  return getDb().prepare('DELETE FROM study_sessions WHERE user_id = ? AND id = ?').run(userId, id).changes > 0;
}

/** Lightweight rows used for computing stats in JS (timezone-aware day buckets). */
export function allSessionTimes(userId) {
  return getDb()
    .prepare('SELECT topic, duration_seconds AS durationSeconds, completed_at AS completedAt FROM study_sessions WHERE user_id = ? ORDER BY completed_at')
    .all(userId);
}
