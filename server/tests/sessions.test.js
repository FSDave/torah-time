import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { app, request, registerAgent } from './helpers.js';
import { computeStreaks } from '../src/services/stats.js';
import { getDb } from '../src/db/index.js';

const session = (over = {}) => ({
  topic: 'parshah', timeOption: '5m', ref: 'Genesis 37', title: 'Vayeshev', durationSeconds: 300, ...over,
});

describe('study sessions', () => {
  test('requires authentication', async () => {
    assert.equal((await request(app).post('/api/sessions').send(session())).status, 401);
    assert.equal((await request(app).get('/api/stats')).status, 401);
  });

  test('logs a session and returns updated stats', async () => {
    const { agent } = await registerAgent();
    const res = await agent.post('/api/sessions').send(session({ reflection: 'Joseph’s dreams' })).expect(201);
    assert.equal(res.body.session.reflection, 'Joseph’s dreams');
    assert.equal(res.body.stats.totals.sessions, 1);
    assert.equal(res.body.stats.streak.current, 1);
    assert.equal(res.body.stats.goal.todaySeconds, 300);
    assert.ok(res.body.stats.achievements.find(a => a.id === 'first-step').earned);
  });

  test('validates session payloads', async () => {
    const { agent } = await registerAgent();
    assert.equal((await agent.post('/api/sessions').send(session({ topic: 'astrology' }))).status, 400);
    assert.equal((await agent.post('/api/sessions').send(session({ durationSeconds: 0 }))).status, 400);
    assert.equal((await agent.post('/api/sessions').send(session({ durationSeconds: 999999 }))).status, 400);
  });

  test('lists with pagination and topic filter, edits and deletes', async () => {
    const { agent } = await registerAgent();
    for (let i = 0; i < 5; i++) await agent.post('/api/sessions').send(session({ topic: i % 2 ? 'gemara' : 'parshah' }));

    const page = await agent.get('/api/sessions?limit=2').expect(200);
    assert.equal(page.body.sessions.length, 2);
    assert.equal(page.body.total, 5);

    const gemara = await agent.get('/api/sessions?topic=gemara').expect(200);
    assert.equal(gemara.body.total, 2);

    const id = page.body.sessions[0].id;
    const edited = await agent.patch(`/api/sessions/${id}`).send({ reflection: 'updated' }).expect(200);
    assert.equal(edited.body.session.reflection, 'updated');

    await agent.delete(`/api/sessions/${id}`).expect(204);
    assert.equal((await agent.get(`/api/sessions/${id}`)).status, 404);
  });

  test("users cannot see or modify each other's sessions", async () => {
    const a = await registerAgent();
    const b = await registerAgent();
    const { body } = await a.agent.post('/api/sessions').send(session());
    const id = body.session.id;
    assert.equal((await b.agent.get(`/api/sessions/${id}`)).status, 404);
    assert.equal((await b.agent.delete(`/api/sessions/${id}`)).status, 404);
    assert.equal((await b.agent.get('/api/sessions')).body.total, 0);
  });

  test('streak spans consecutive days and survives until end of today', async () => {
    const { agent, user } = await registerAgent();
    const db = getDb();
    const insert = db.prepare(`INSERT INTO study_sessions (user_id, topic, time_option, ref, title, duration_seconds, completed_at)
                               VALUES (?, 'parshah', '5m', 'x', 'x', 60, ?)`);
    for (const daysAgo of [1, 2, 3, 5]) insert.run(user.id, new Date(Date.now() - daysAgo * 86400000).toISOString());

    const stats = (await agent.get('/api/stats').expect(200)).body;
    assert.equal(stats.streak.current, 3, 'yesterday, 2 and 3 days ago — not studied today yet');
    assert.equal(stats.streak.longest, 3);
    assert.equal(stats.heatmap.length, 182);
  });
});

describe('computeStreaks', () => {
  test('handles gaps, empty sets and month boundaries', () => {
    assert.deepEqual(computeStreaks(new Set(), '2026-03-01'), { current: 0, longest: 0 });
    const days = new Set(['2026-02-27', '2026-02-28', '2026-03-01', '2026-02-20']);
    assert.deepEqual(computeStreaks(days, '2026-03-01'), { current: 3, longest: 3 });
    assert.deepEqual(computeStreaks(days, '2026-03-03'), { current: 0, longest: 3 }, 'broken after a missed day');
  });
});
