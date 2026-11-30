import { getDb, transaction } from '../db/index.js';

const PUBLIC_COLUMNS = 'id, email, display_name AS displayName, role, created_at AS createdAt, last_login_at AS lastLoginAt';

export function findUserById(id) {
  return getDb().prepare(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ?`).get(id);
}

/** Includes password_hash — only for authentication. */
export function findUserForLogin(email) {
  return getDb().prepare(`SELECT ${PUBLIC_COLUMNS}, password_hash AS passwordHash FROM users WHERE email = ?`).get(email);
}

export function getPasswordHash(id) {
  return getDb().prepare('SELECT password_hash AS passwordHash FROM users WHERE id = ?').get(id)?.passwordHash;
}

export function createUser({ email, passwordHash, displayName, role = 'user', timezone = 'UTC' }) {
  return transaction(db => {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (email, password_hash, display_name, role) VALUES (?, ?, ?, ?)')
      .run(email, passwordHash, displayName, role);
    db.prepare('INSERT INTO user_settings (user_id, timezone) VALUES (?, ?)').run(lastInsertRowid, timezone);
    return findUserById(Number(lastInsertRowid));
  });
}

export function touchLastLogin(id) {
  getDb().prepare("UPDATE users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(id);
}

export function updateProfile(id, { displayName, email }) {
  const sets = [];
  const args = [];
  if (displayName !== undefined) { sets.push('display_name = ?'); args.push(displayName); }
  if (email !== undefined) { sets.push('email = ?'); args.push(email); }
  if (sets.length) getDb().prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...args, id);
  return findUserById(id);
}

export function updatePassword(id, passwordHash) {
  getDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id);
}

export function setRole(id, role) {
  getDb().prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
  return findUserById(id);
}

export function deleteUser(id) {
  return getDb().prepare('DELETE FROM users WHERE id = ?').run(id).changes > 0;
}

export function countAdmins() {
  return getDb().prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n;
}

// ── Settings ────────────────────────────────────────

const SETTINGS_COLUMNS = `daily_goal_minutes AS dailyGoalMinutes, display_mode AS displayMode,
  font_scale AS fontScale, theme, timezone, default_time AS defaultTime`;

const SETTINGS_FIELD_MAP = {
  dailyGoalMinutes: 'daily_goal_minutes',
  displayMode: 'display_mode',
  fontScale: 'font_scale',
  theme: 'theme',
  timezone: 'timezone',
  defaultTime: 'default_time',
};

export function getSettings(userId) {
  return getDb().prepare(`SELECT ${SETTINGS_COLUMNS} FROM user_settings WHERE user_id = ?`).get(userId);
}

export function updateSettings(userId, patch) {
  const entries = Object.entries(patch).filter(([k, v]) => SETTINGS_FIELD_MAP[k] && v !== undefined);
  if (entries.length) {
    const sql = `UPDATE user_settings SET ${entries.map(([k]) => `${SETTINGS_FIELD_MAP[k]} = ?`).join(', ')} WHERE user_id = ?`;
    getDb().prepare(sql).run(...entries.map(([, v]) => v), userId);
  }
  return getSettings(userId);
}

// ── Admin listing ───────────────────────────────────

export function listUsers({ search = '', limit = 50, offset = 0 }) {
  const like = `%${search}%`;
  const db = getDb();
  const rows = db.prepare(`
    SELECT u.id, u.email, u.display_name AS displayName, u.role, u.created_at AS createdAt,
           u.last_login_at AS lastLoginAt,
           COUNT(s.id) AS sessionCount,
           COALESCE(SUM(s.duration_seconds), 0) AS totalSeconds
    FROM users u
    LEFT JOIN study_sessions s ON s.user_id = u.id
    WHERE u.email LIKE ? OR u.display_name LIKE ?
    GROUP BY u.id
    ORDER BY u.created_at DESC
    LIMIT ? OFFSET ?`).all(like, like, limit, offset);
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM users WHERE email LIKE ? OR display_name LIKE ?').get(like, like);
  return { users: rows, total };
}
