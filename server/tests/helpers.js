/**
 * Shared test setup: an in-memory database and a fake Sefaria API,
 * so the suite runs offline and deterministically.
 */
process.env.NODE_ENV = 'test';

import request from 'supertest';

export const sefariaCalls = [];

const CALENDAR = {
  date: '2026-11-30',
  calendar_items: [
    { title: { en: 'Parashat Hashavua', he: 'פרשת השבוע' }, displayValue: { en: 'Vayeshev', he: 'וישב' }, ref: 'Genesis 37:1-40:23', url: 'Genesis.37.1-40.23', category: 'Tanakh' },
    { title: { en: 'Daf Yomi', he: 'דף יומי' }, displayValue: { en: 'Arakhin 13', he: 'ערכין י״ג' }, ref: 'Arakhin 13', url: 'Arakhin.13', category: 'Talmud' },
    { title: { en: 'Daily Mishnah', he: 'משנה יומית' }, displayValue: { en: 'Mishnah Negaim 4:7-8', he: '' }, ref: 'Mishnah Negaim 4:7-8', url: 'Mishnah_Negaim.4.7-8', category: 'Mishnah' },
    { title: { en: 'Tanya Yomi', he: 'תניא יומי' }, displayValue: { en: '20 Kislev', he: '' }, ref: 'Tanya Approbation 3:1', url: 'x', category: 'Chasidut' },
  ],
};

const words = n => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

/** Text fixtures keyed by ref. Each verse is 50 English words. */
function textFor(ref) {
  if (ref === 'Missing 1') return null;
  if (ref === 'Tanya Approbation 3:1') {
    return { ref, heRef: 'תניא', text: ['APPROBATION<sup class="footnote-marker">1</sup><i class="footnote">long footnote</i>'], he: ['הסכמה'] };
  }
  const n = ref.startsWith('Genesis') ? 40 : 6;
  return {
    ref,
    heRef: `עברית ${ref}`,
    book: ref.split(' ')[0],
    categories: ['Test'],
    text: Array.from({ length: n }, (_, i) => `<b>${i + 1}</b> ${words(49)}<script>alert(1)</script>`),
    he: Array.from({ length: n }, (_, i) => `פסוק ${i + 1}`),
  };
}

globalThis.fetch = async url => {
  const u = new URL(url);
  sefariaCalls.push(u.pathname);
  const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

  if (u.pathname === '/api/calendars') return json(CALENDAR);
  if (u.pathname.startsWith('/api/name/')) {
    return json({ is_ref: false, completion_objects: [{ title: 'Psalms', key: 'Psalms', type: 'ref' }, { title: 'Someone', type: 'User' }] });
  }
  if (u.pathname.startsWith('/api/texts/')) {
    const ref = decodeURIComponent(u.pathname.slice('/api/texts/'.length));
    const t = textFor(ref);
    return t ? json(t) : json({ error: `Could not find ${ref}` });
  }
  return new Response('not found', { status: 404 });
};

const { createApp } = await import('../src/app.js');
export const app = createApp();

let counter = 0;

/** Registers a fresh user and returns a supertest agent that carries its cookie. */
export async function registerAgent(overrides = {}) {
  const agent = request.agent(app);
  const body = {
    email: `user${++counter}-${Date.now()}@example.com`,
    password: 'Password1',
    displayName: `Tester ${counter}`,
    timezone: 'UTC',
    ...overrides,
  };
  const res = await agent.post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user, credentials: body };
}

export { request };
