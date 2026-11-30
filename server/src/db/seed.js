/**
 * Seeds the database with an admin account and a demo learner that has
 * ~two months of realistic study history, so the dashboard has data.
 *
 *   npm run db:seed
 */
import bcrypt from 'bcryptjs';
import { getDb } from './index.js';
import { createUser, findUserForLogin, deleteUser, setRole } from '../models/userModel.js';
import { createBookmark } from '../models/bookmarkModel.js';

const db = getDb();

const ACCOUNTS = [
  { email: 'admin@torahtime.dev', password: 'Admin1234', displayName: 'Site Admin', role: 'admin' },
  { email: 'demo@torahtime.dev', password: 'Demo12345', displayName: 'Demo Learner', role: 'user' },
];

const SAMPLE = [
  { topic: 'parshah', ref: 'Genesis 37:1-40:23', title: 'Parashat Vayeshev' },
  { topic: 'emunah', ref: 'Pirkei Avot 1', title: 'Pirkei Avot — Chapter 1' },
  { topic: 'emunah', ref: 'Mesillat Yesharim 1', title: 'Mesillat Yesharim — Chapter 1' },
  { topic: 'mishnah', ref: 'Mishnah Berakhot 1', title: 'Mishnah Berakhot — Chapter 1' },
  { topic: 'gemara', ref: 'Berakhot 2', title: 'Daf Yomi — Berakhot 2' },
  { topic: 'halachah', ref: 'Kitzur Shulchan Arukh 1', title: 'Kitzur Shulchan Arukh — Siman 1' },
  { topic: 'tehillim', ref: 'Psalms 23', title: 'Tehillim — Psalm 23' },
  { topic: 'tanakh', ref: 'Joshua 1', title: 'Joshua 1' },
];
const TIMES = [['30s', 40], ['5m', 320], ['30m', 1750]];

// Deterministic PRNG so the seed is reproducible
let s = 42;
const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);

for (const acct of ACCOUNTS) {
  const existing = findUserForLogin(acct.email);
  if (existing) deleteUser(existing.id);
  const user = createUser({
    email: acct.email,
    passwordHash: bcrypt.hashSync(acct.password, 10),
    displayName: acct.displayName,
    timezone: 'America/New_York',
  });
  if (acct.role === 'admin') setRole(user.id, 'admin');

  if (acct.role === 'user') {
    const insert = db.prepare(`INSERT INTO study_sessions (user_id, topic, time_option, ref, title, duration_seconds, reflection, completed_at)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    db.exec('BEGIN');
    for (let daysAgo = 60; daysAgo >= 1; daysAgo--) {
      if (daysAgo > 12 && rand() < 0.3) continue; // older history has gaps; recent 12 days form a streak
      const count = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < count; k++) {
        const item = SAMPLE[Math.floor(rand() * SAMPLE.length)];
        const [time, base] = TIMES[Math.floor(rand() * TIMES.length)];
        const when = new Date(Date.now() - daysAgo * 86400000 + Math.floor(rand() * 10) * 3600000);
        const reflection = rand() < 0.2 ? 'A beautiful idea to carry through the day.' : null;
        insert.run(user.id, item.topic, time, item.ref, item.title, Math.round(base * (0.7 + rand() * 0.6)), reflection, when.toISOString());
      }
    }
    db.exec('COMMIT');

    createBookmark(user.id, {
      ref: 'Pirkei Avot 1:14', title: 'Pirkei Avot 1:14', topic: 'emunah',
      enExcerpt: 'If I am not for myself, who will be for me? And when I am for myself, what am I? And if not now, when?',
      heExcerpt: 'אִם אֵין אֲנִי לִי, מִי לִי. וּכְשֶׁאֲנִי לְעַצְמִי, מָה אֲנִי. וְאִם לֹא עַכְשָׁיו, אֵימָתָי',
      note: 'Hillel — my motto for the year.', tags: ['hillel', 'motivation'],
    });
    createBookmark(user.id, {
      ref: 'Psalms 23', title: 'Tehillim — Psalm 23', topic: 'tehillim',
      enExcerpt: 'A psalm of David. The LORD is my shepherd; I lack nothing.',
      note: null, tags: ['comfort'],
    });
  }
  console.log(`  ✔ ${acct.role.padEnd(5)} ${acct.email} / ${acct.password}`);
}

console.log('\nSeed complete.');
