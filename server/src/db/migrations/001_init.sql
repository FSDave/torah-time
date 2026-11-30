-- Users & authentication
CREATE TABLE users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT    NOT NULL,
  display_name   TEXT    NOT NULL,
  role           TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_login_at  TEXT
);

-- One-to-one user preferences
CREATE TABLE user_settings (
  user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_goal_minutes  INTEGER NOT NULL DEFAULT 10 CHECK (daily_goal_minutes BETWEEN 1 AND 600),
  display_mode        TEXT    NOT NULL DEFAULT 'both' CHECK (display_mode IN ('both', 'side', 'hebrew', 'english')),
  font_scale          REAL    NOT NULL DEFAULT 1.0 CHECK (font_scale BETWEEN 0.75 AND 1.75),
  theme               TEXT    NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  timezone            TEXT    NOT NULL DEFAULT 'UTC',
  default_time        TEXT    NOT NULL DEFAULT '5m' CHECK (default_time IN ('30s', '5m', '30m'))
);

-- Every completed learning session
CREATE TABLE study_sessions (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic             TEXT    NOT NULL,
  time_option       TEXT    NOT NULL CHECK (time_option IN ('30s', '5m', '30m', 'free')),
  ref               TEXT    NOT NULL,
  title             TEXT    NOT NULL,
  duration_seconds  INTEGER NOT NULL CHECK (duration_seconds >= 0),
  reflection        TEXT,
  completed_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_sessions_user_date ON study_sessions(user_id, completed_at);

-- Saved passages
CREATE TABLE bookmarks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ref         TEXT    NOT NULL,
  title       TEXT    NOT NULL,
  topic       TEXT,
  he_excerpt  TEXT,
  en_excerpt  TEXT,
  note        TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (user_id, ref)
);

-- Many-to-many tags on bookmarks
CREATE TABLE tags (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name     TEXT    NOT NULL COLLATE NOCASE,
  UNIQUE (user_id, name)
);

CREATE TABLE bookmark_tags (
  bookmark_id  INTEGER NOT NULL REFERENCES bookmarks(id) ON DELETE CASCADE,
  tag_id       INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (bookmark_id, tag_id)
);

-- Server-side cache for Sefaria API responses
CREATE TABLE api_cache (
  cache_key   TEXT PRIMARY KEY,
  payload     TEXT NOT NULL,
  expires_at  INTEGER NOT NULL
);
