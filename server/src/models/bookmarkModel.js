import { getDb, transaction } from '../db/index.js';

const COLUMNS = `b.id, b.ref, b.title, b.topic, b.he_excerpt AS heExcerpt, b.en_excerpt AS enExcerpt,
  b.note, b.created_at AS createdAt, b.updated_at AS updatedAt`;

function attachTags(db, bookmarks) {
  if (!bookmarks.length) return bookmarks;
  const ids = bookmarks.map(b => b.id);
  const rows = db.prepare(`
    SELECT bt.bookmark_id AS bookmarkId, t.name
    FROM bookmark_tags bt JOIN tags t ON t.id = bt.tag_id
    WHERE bt.bookmark_id IN (${ids.map(() => '?').join(',')})
    ORDER BY t.name`).all(...ids);
  const byId = new Map(ids.map(id => [id, []]));
  for (const r of rows) byId.get(r.bookmarkId).push(r.name);
  return bookmarks.map(b => ({ ...b, tags: byId.get(b.id) }));
}

function setTags(db, userId, bookmarkId, tags) {
  db.prepare('DELETE FROM bookmark_tags WHERE bookmark_id = ?').run(bookmarkId);
  const upsert = db.prepare('INSERT INTO tags (user_id, name) VALUES (?, ?) ON CONFLICT (user_id, name) DO NOTHING');
  const getId = db.prepare('SELECT id FROM tags WHERE user_id = ? AND name = ?');
  const link = db.prepare('INSERT OR IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)');
  for (const name of tags) {
    upsert.run(userId, name);
    link.run(bookmarkId, getId.get(userId, name).id);
  }
  // Drop tags no longer used by any bookmark
  db.prepare('DELETE FROM tags WHERE user_id = ? AND id NOT IN (SELECT tag_id FROM bookmark_tags)').run(userId);
}

export function findBookmark(userId, id) {
  const db = getDb();
  const row = db.prepare(`SELECT ${COLUMNS} FROM bookmarks b WHERE b.user_id = ? AND b.id = ?`).get(userId, id);
  return row ? attachTags(db, [row])[0] : null;
}

export function findBookmarkByRef(userId, ref) {
  const db = getDb();
  const row = db.prepare(`SELECT ${COLUMNS} FROM bookmarks b WHERE b.user_id = ? AND b.ref = ?`).get(userId, ref);
  return row ? attachTags(db, [row])[0] : null;
}

export function listBookmarks(userId, { q, tag, topic, limit = 50, offset = 0 }) {
  const db = getDb();
  const where = ['b.user_id = ?'];
  const args = [userId];
  if (q) {
    where.push('(b.title LIKE ? OR b.ref LIKE ? OR b.note LIKE ? OR b.en_excerpt LIKE ?)');
    const like = `%${q}%`;
    args.push(like, like, like, like);
  }
  if (topic) { where.push('b.topic = ?'); args.push(topic); }
  if (tag) {
    where.push(`b.id IN (SELECT bt.bookmark_id FROM bookmark_tags bt JOIN tags t ON t.id = bt.tag_id
                         WHERE t.user_id = ? AND t.name = ?)`);
    args.push(userId, tag);
  }
  const clause = where.join(' AND ');
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM bookmarks b WHERE ${clause} ORDER BY b.created_at DESC, b.id DESC LIMIT ? OFFSET ?`)
    .all(...args, limit, offset);
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM bookmarks b WHERE ${clause}`).get(...args);
  return { bookmarks: attachTags(db, rows), total };
}

export function createBookmark(userId, data) {
  const id = transaction(db => {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO bookmarks (user_id, ref, title, topic, he_excerpt, en_excerpt, note)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      userId, data.ref, data.title, data.topic ?? null, data.heExcerpt ?? null, data.enExcerpt ?? null, data.note ?? null,
    );
    const id = Number(lastInsertRowid);
    setTags(db, userId, id, data.tags ?? []);
    return id;
  });
  return findBookmark(userId, id);
}

export function updateBookmark(userId, id, { note, tags, title }) {
  const existing = findBookmark(userId, id);
  if (!existing) return null;
  transaction(db => {
    db.prepare(`UPDATE bookmarks SET note = ?, title = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
                WHERE id = ? AND user_id = ?`)
      .run(note !== undefined ? note : existing.note, title ?? existing.title, id, userId);
    if (tags) setTags(db, userId, id, tags);
  });
  return findBookmark(userId, id);
}

export function deleteBookmark(userId, id) {
  return transaction(db => {
    const ok = db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND id = ?').run(userId, id).changes > 0;
    db.prepare('DELETE FROM tags WHERE user_id = ? AND id NOT IN (SELECT tag_id FROM bookmark_tags)').run(userId);
    return ok;
  });
}

export function listTags(userId) {
  return getDb().prepare(`
    SELECT t.name, COUNT(bt.bookmark_id) AS count
    FROM tags t LEFT JOIN bookmark_tags bt ON bt.tag_id = t.id
    WHERE t.user_id = ? GROUP BY t.id ORDER BY t.name`).all(userId);
}

export function countBookmarks(userId) {
  return getDb().prepare('SELECT COUNT(*) AS n FROM bookmarks WHERE user_id = ?').get(userId).n;
}
