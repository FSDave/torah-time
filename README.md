# תורה · Torah Time

**Learn Torah in the time you have.** Torah Time is a full-stack web app that turns
"I have 30 seconds / 5 minutes / half an hour" into a right-sized piece of Jewish
learning, synced to the daily learning calendar, and helps you build a habit with
a study timer, daily goals, streaks, achievements, bookmarks and reflections.

> Final project for a full-stack web development course: React SPA + REST API +
> relational database, with authentication, authorization, validation, testing and
> deployment.

Texts are provided by the public [Sefaria API](https://developers.sefaria.org/).

---

## Features

| Area | What it does |
| --- | --- |
| **Time-based learning** | Pick 30 s / 5 min / 30 min. The server slices the text by an English-word budget (~70 / 650 / 4000 words), so you always get a sensible amount. |
| **9 learning tracks** | Weekly Parshah & Haftarah, Emunah (Pirkei Avot, Mesillat Yesharim), Mishnah Yomit, Daf Yomi, Halakhah Yomit / Kitzur, Tanakh Yomi & 929, Daily Rambam, Tanya Yomi, Tehillim. |
| **Continue / Learn more** | "Continue reading" resumes where you stopped; once a source is finished, "Learn more" moves to the next one (next daf, next chapter, …). |
| **Study timer** | Counts only *active* time (pauses when the tab is hidden), with a progress bar toward the chosen length. |
| **Sessions & reflections** | Finish a session to log it, optionally with a written reflection. Edit or delete it later in History. |
| **Dashboard** | Daily-goal ring, current/longest streak, weekly bar chart with goal line, 6-month activity heatmap, time per topic, recent sessions. |
| **Achievements** | Nine badges (First Step, Chai, Seven Days, Explorer, …) with progress bars and unlock toasts. |
| **Bookmarks** | Save passages with notes and tags; search and filter by tag. |
| **Today** | The full daily-learning calendar with Hebrew date and one-click "Study now". |
| **Explore** | Open any text on Sefaria with live autocomplete and paging. Free reading can be logged too. |
| **Reading preferences** | Hebrew / English / interleaved / side-by-side, text size, light/dark/system theme, timezone, default length, daily goal. Saved per account (or in localStorage for guests). |
| **Guest mode** | Learning, Today and Explore work without an account; logging progress requires sign-up. |
| **Admin panel** | Platform stats, sessions-per-day chart, popular topics, user search, promote/demote, delete users, purge cache. |
| **Accessibility** | Keyboard shortcuts (`n` next, `b` bookmark, `f` finish), skip link, ARIA roles, focus styles, reduced-motion support, responsive down to 320 px. |

---

## Tech stack

**Client:** React 19, React Router 7, Vite 8, hand-written CSS (design tokens with light and dark themes), SVG/CSS charts (no chart library)
**Server:** Node.js 22, Express 5, SQLite via the built-in `node:sqlite` module, Zod 4 validation
**Security:** bcrypt password hashing, JWT in an `httpOnly` `SameSite=Lax` cookie, Helmet (CSP), rate limiting, server-side HTML sanitisation
**Testing:** `node:test` + Supertest (38 API and unit tests, with Sefaria mocked)
**Tooling:** npm workspaces monorepo, concurrently, Docker

---

## Getting started

**Requirements:** Node.js **22.13+** (for the built-in `node:sqlite`). No database server is needed.

```bash
npm install                       # installs client + server workspaces
cp server/.env.example server/.env
npm run db:seed                   # optional: demo data
npm run dev                       # API on :4000, React on :5173
```

Open **http://localhost:5173**.

### Seeded accounts

| Role | Email | Password |
| --- | --- | --- |
| Learner (≈2 months of history, streak, bookmarks) | `demo@torahtime.dev` | `Demo12345` |
| Admin | `admin@torahtime.dev` | `Admin1234` |

### Scripts (run from the repo root)

| Command | Description |
| --- | --- |
| `npm run dev` | API (with `--watch`) and Vite dev server together |
| `npm test` | Run the API test suite |
| `npm run build` | Production build of the client into `client/dist` |
| `npm start` | Start the API; it also serves `client/dist` if it exists |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:seed` | Reset and seed the demo and admin accounts |

### Production / Docker

```bash
docker build -t torah-time .
docker run -p 4000:4000 -e JWT_SECRET="$(openssl rand -hex 32)" -v torah-data:/app/server/data torah-time
```

In production the Express server serves the built SPA and the API from one origin, so no CORS is needed.
`JWT_SECRET` (32+ characters) is **required** when `NODE_ENV=production`.

---

## Architecture

```
torah-time/
├── client/                    React SPA (Vite)
│   └── src/
│       ├── api/client.js      fetch wrapper → ApiError (status, field errors)
│       ├── context/           AuthContext (user, settings, theme) · ToastContext
│       ├── hooks/             useApi, useStudyTimer, useBookmarkToggle, useTopics
│       ├── components/        Layout, ProtectedRoute, TextView, charts, ui kit, modals
│       ├── pages/             Home, Learn, Study, Today, Explore, Dashboard,
│       │                      History, Bookmarks, Settings, Admin, Auth
│       └── styles/global.css  design tokens, light & dark themes
├── server/                    REST API (Express)
│   ├── src/
│   │   ├── app.js             middleware pipeline & route mounting
│   │   ├── config.js          env-driven configuration
│   │   ├── db/                connection, versioned SQL migrations, seed
│   │   ├── models/            data access (users, sessions, bookmarks+tags)
│   │   ├── services/          sefaria (cache + retry + sanitise), study engine, stats
│   │   ├── middleware/        auth (JWT), validate (Zod), error handling
│   │   └── routes/            auth, users, study, sessions, bookmarks, admin
│   └── tests/                 node:test + supertest, mocked Sefaria
├── legacy/index.html          the original single-file prototype
└── Dockerfile
```

**Request flow:** `route → validate(zod) → requireAuth → model/service → JSON`.
Errors are thrown as `HttpError` and rendered by one error middleware as
`{ error, details? }`, where `details` holds per-field validation messages that
the React forms show next to each input.

### Study engine

`GET /api/study/:topic?time=5m&step=0&offset=…`

1. Fetch today's Sefaria calendar (cached for 24 h, in the user's timezone).
2. The topic's `resolve()` chooses a source for `step` (0 = today's; 1+ = the next daf, chapter, …). Each topic also has a `fallback()`.
3. Fetch the text (cached in SQLite for 7 days). Sefaria's HTML is sanitised to an allow-list and footnotes are stripped.
4. Slice aligned Hebrew/English segments from `offset` until the time's word budget is met, and return `nextOffset` for "Continue reading".

The Sefaria client retries 429/5xx responses with exponential backoff (honouring `Retry-After`) and merges concurrent identical requests.

### Database schema

```
users ──1:1── user_settings
  │
  ├──1:N── study_sessions        (topic, time_option, ref, duration_seconds, reflection, completed_at)
  │
  ├──1:N── bookmarks ──N:M── tags   (via bookmark_tags; tags are per-user, unused tags are pruned)
  │
api_cache                         (cache_key, payload JSON, expires_at)
schema_migrations                 (applied migration files)
```

All foreign keys use `ON DELETE CASCADE`, so deleting an account removes all of its data.
Streaks and daily totals are computed in the **user's timezone**, so a session at 11 pm counts for the right day.

---

## API reference

All endpoints are under `/api`. Request and response bodies are JSON. 🔒 = requires login, 🛡 = admin only.

### Auth
| Method | Path | Body / Query | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | `email, password, displayName, timezone?` | 201 + sets cookie. Password: 8+ characters with a letter and a number |
| POST | `/auth/login` | `email, password` | Sets cookie. Rate-limited |
| POST | `/auth/logout` | | 204, clears cookie |
| GET | `/auth/session` | | `{user, settings}`, or `{user: null}` for guests |
| GET | `/auth/me` 🔒 | | 401 when not logged in |

### Account 🔒
| Method | Path | Body |
| --- | --- | --- |
| PATCH | `/users/me` | `displayName?, email?` |
| PATCH | `/users/me/password` | `currentPassword, newPassword` |
| DELETE | `/users/me` | `password` |
| GET / PATCH | `/users/me/settings` | `dailyGoalMinutes, displayMode, fontScale, theme, timezone, defaultTime` |

### Learning (public)
| Method | Path | Query |
| --- | --- | --- |
| GET | `/topics` | |
| GET | `/study/:topic` | `time=30s\|5m\|30m, step, offset, tz` |
| GET | `/texts` | `ref, offset, time` |
| GET | `/completions` | `q` (2+ characters) |
| GET | `/calendar` | `tz` |

### Sessions & stats 🔒
| Method | Path | Notes |
| --- | --- | --- |
| POST | `/sessions` | `topic, timeOption, ref, title, durationSeconds, reflection?` → `{session, stats}` |
| GET | `/sessions` | `topic, from, to, limit, offset` |
| GET / PATCH / DELETE | `/sessions/:id` | PATCH takes `{reflection}` |
| GET | `/stats` | totals, streak, goal, week, heatmap, byTopic, achievements |

### Bookmarks 🔒
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/bookmarks` | `q, tag, topic, limit, offset` |
| GET | `/bookmarks/lookup?ref=` | `{bookmark \| null}` |
| POST | `/bookmarks` | `ref, title, topic?, heExcerpt?, enExcerpt?, note?, tags?` (409 if duplicate) |
| GET / PATCH / DELETE | `/bookmarks/:id` | PATCH takes `title?, note?, tags?` |
| GET | `/tags` | tag names with counts |

### Admin 🛡
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/overview` | platform metrics |
| GET | `/admin/users` | `search, limit, offset` |
| PATCH | `/admin/users/:id/role` | `{role}`; the last admin cannot be demoted |
| DELETE | `/admin/users/:id` | admins cannot delete themselves here |
| POST | `/admin/cache/purge` | removes expired cache rows |

---

## Testing

```bash
npm test
```

The suite runs against an in-memory SQLite database with a stubbed `fetch`, so it
is fast, deterministic and works offline. It covers:

- **Auth:** registration, normalisation, duplicates, password rules, login, logout, tampered tokens, malformed JSON
- **Authorization:** users cannot read or change each other's sessions or bookmarks; admin-only routes
- **Study engine:** time budgets, continuation offsets, step rotation, fallback for empty calendar entries, HTML sanitisation, caching, validation
- **Stats:** streak logic across gaps and month boundaries, the "streak survives until end of today" rule
- **Bookmarks:** tag normalisation and pruning, search and filters, duplicate prevention
- **Admin:** role changes, last-admin protection

---

## Security notes

- Passwords are hashed with bcrypt (cost 10). Login compares against a dummy hash for unknown emails, so response timing doesn't reveal which accounts exist.
- The JWT lives in an `httpOnly` cookie (not readable by JS) with `SameSite=Lax`, and `Secure` in production.
- Every input is validated with Zod; unknown keys are rejected on settings and profile updates.
- Sefaria HTML is sanitised on the server to an inline-formatting allow-list before React renders it.
- Helmet sets a strict Content-Security-Policy; `/api` and the auth routes are rate-limited.

## Credits

Texts and calendar © their respective translators and publishers, via [Sefaria](https://www.sefaria.org).
The original single-page prototype is kept in [`legacy/index.html`](legacy/index.html).
