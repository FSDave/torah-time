import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { app, request, registerAgent } from './helpers.js';

describe('auth', () => {
  test('registers a user, sets an httpOnly cookie and returns default settings', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'New@Example.com', password: 'Password1', displayName: 'Rivka', timezone: 'Asia/Jerusalem',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'new@example.com', 'email is normalised');
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.passwordHash, undefined, 'never leaks the hash');
    assert.equal(res.body.settings.timezone, 'Asia/Jerusalem');
    assert.equal(res.body.settings.dailyGoalMinutes, 10);
    assert.match(res.headers['set-cookie'][0], /tt_token=.+HttpOnly/i);
  });

  test('rejects duplicate emails (case-insensitive)', async () => {
    await request(app).post('/api/auth/register').send({ email: 'dup@example.com', password: 'Password1', displayName: 'A' });
    const res = await request(app).post('/api/auth/register').send({ email: 'DUP@example.com', password: 'Password1', displayName: 'B' });
    assert.equal(res.status, 409);
  });

  test('validates password strength and email format', async () => {
    const weak = await request(app).post('/api/auth/register').send({ email: 'w@example.com', password: 'short', displayName: 'W' });
    assert.equal(weak.status, 400);
    assert.ok(weak.body.details.some(d => d.field === 'password'));

    const bad = await request(app).post('/api/auth/register').send({ email: 'not-an-email', password: 'Password1', displayName: 'W' });
    assert.equal(bad.status, 400);
  });

  test('logs in with correct credentials and rejects wrong ones', async () => {
    const { credentials } = await registerAgent();
    const ok = await request(app).post('/api/auth/login').send({ email: credentials.email, password: credentials.password });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.user.id);

    const wrong = await request(app).post('/api/auth/login').send({ email: credentials.email, password: 'Wrong1234' });
    assert.equal(wrong.status, 401);

    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'Password1' });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.body.error, wrong.body.error, 'same message for unknown user and bad password');
  });

  test('/me requires a session and logout clears it', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);

    const { agent, user } = await registerAgent();
    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.id, user.id);

    await agent.post('/api/auth/logout').expect(204);
    assert.equal((await agent.get('/api/auth/me')).status, 401);
  });

  test('/session reports guests without an error', async () => {
    const guest = await request(app).get('/api/auth/session').expect(200);
    assert.equal(guest.body.user, null);
    const { agent, user } = await registerAgent();
    const res = await agent.get('/api/auth/session').expect(200);
    assert.equal(res.body.user.id, user.id);
    assert.ok(res.body.settings);
  });

  test('rejects a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'tt_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.bad');
    assert.equal(res.status, 401);
  });

  test('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/auth/login').set('content-type', 'application/json').send('{oops');
    assert.equal(res.status, 400);
  });
});

describe('account management', () => {
  test('updates settings with validation', async () => {
    const { agent } = await registerAgent();
    const res = await agent.patch('/api/users/me/settings').send({ dailyGoalMinutes: 25, theme: 'dark', displayMode: 'side' });
    assert.equal(res.status, 200);
    assert.equal(res.body.settings.dailyGoalMinutes, 25);
    assert.equal(res.body.settings.theme, 'dark');

    assert.equal((await agent.patch('/api/users/me/settings').send({ dailyGoalMinutes: 0 })).status, 400);
    assert.equal((await agent.patch('/api/users/me/settings').send({ timezone: 'Mars/Olympus' })).status, 400);
    assert.equal((await agent.patch('/api/users/me/settings').send({ role: 'admin' })).status, 400, 'unknown keys rejected');
  });

  test('changes password only with the current password', async () => {
    const { agent, credentials } = await registerAgent();
    const bad = await agent.patch('/api/users/me/password').send({ currentPassword: 'nope', newPassword: 'NewPass123' });
    assert.equal(bad.status, 400);

    await agent.patch('/api/users/me/password').send({ currentPassword: credentials.password, newPassword: 'NewPass123' }).expect(204);
    const login = await request(app).post('/api/auth/login').send({ email: credentials.email, password: 'NewPass123' });
    assert.equal(login.status, 200);
  });

  test('deletes the account after confirming the password', async () => {
    const { agent, credentials } = await registerAgent();
    assert.equal((await agent.delete('/api/users/me').send({ password: 'wrong' })).status, 400);
    await agent.delete('/api/users/me').send({ password: credentials.password }).expect(204);
    const login = await request(app).post('/api/auth/login').send({ email: credentials.email, password: credentials.password });
    assert.equal(login.status, 401);
  });
});
