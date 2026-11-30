import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { app, request, registerAgent } from './helpers.js';
import { setRole } from '../src/models/userModel.js';

const bm = (over = {}) => ({
  ref: 'Pirkei Avot 1:14', title: 'Hillel', topic: 'emunah',
  enExcerpt: '<b>If I am not for myself</b>, who will be for me?', tags: ['Hillel', 'motivation', 'hillel'], ...over,
});

describe('bookmarks', () => {
  test('creates with normalised, de-duplicated tags and plain-text excerpts', async () => {
    const { agent } = await registerAgent();
    const res = await agent.post('/api/bookmarks').send(bm()).expect(201);
    assert.deepEqual(res.body.bookmark.tags, ['hillel', 'motivation']);
    assert.equal(res.body.bookmark.enExcerpt, 'If I am not for myself , who will be for me?');
  });

  test('prevents duplicate refs and supports lookup by ref', async () => {
    const { agent } = await registerAgent();
    await agent.post('/api/bookmarks').send(bm()).expect(201);
    assert.equal((await agent.post('/api/bookmarks').send(bm())).status, 409);
    const found = await agent.get('/api/bookmarks/lookup?ref=Pirkei%20Avot%201:14').expect(200);
    assert.equal(found.body.bookmark.title, 'Hillel');
    const none = await agent.get('/api/bookmarks/lookup?ref=Nope').expect(200);
    assert.equal(none.body.bookmark, null);
  });

  test('filters by search text and tag; lists tag counts', async () => {
    const { agent } = await registerAgent();
    await agent.post('/api/bookmarks').send(bm());
    await agent.post('/api/bookmarks').send(bm({ ref: 'Psalms 23', title: 'Shepherd', enExcerpt: 'The LORD is my shepherd', tags: ['comfort'] }));

    assert.equal((await agent.get('/api/bookmarks?q=shepherd')).body.total, 1);
    assert.equal((await agent.get('/api/bookmarks?tag=hillel')).body.bookmarks[0].ref, 'Pirkei Avot 1:14');
    const tags = (await agent.get('/api/tags')).body.tags;
    assert.deepEqual(tags.map(t => t.name), ['comfort', 'hillel', 'motivation']);
  });

  test('updates notes/tags and cleans up unused tags', async () => {
    const { agent } = await registerAgent();
    const { body } = await agent.post('/api/bookmarks').send(bm());
    const id = body.bookmark.id;
    const upd = await agent.patch(`/api/bookmarks/${id}`).send({ note: 'My motto', tags: ['favourite'] }).expect(200);
    assert.equal(upd.body.bookmark.note, 'My motto');
    assert.deepEqual(upd.body.bookmark.tags, ['favourite']);
    assert.deepEqual((await agent.get('/api/tags')).body.tags.map(t => t.name), ['favourite']);

    await agent.delete(`/api/bookmarks/${id}`).expect(204);
    assert.equal((await agent.get('/api/tags')).body.tags.length, 0);
  });

  test('rejects invalid tags', async () => {
    const { agent } = await registerAgent();
    assert.equal((await agent.post('/api/bookmarks').send(bm({ tags: ['<script>'] }))).status, 400);
    assert.equal((await agent.post('/api/bookmarks').send(bm({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }))).status, 400);
  });

  test("bookmarks are private to their owner", async () => {
    const a = await registerAgent();
    const b = await registerAgent();
    const { body } = await a.agent.post('/api/bookmarks').send(bm());
    assert.equal((await b.agent.get(`/api/bookmarks/${body.bookmark.id}`)).status, 404);
    assert.equal((await b.agent.patch(`/api/bookmarks/${body.bookmark.id}`).send({ note: 'hi' })).status, 404);
  });
});

describe('admin', () => {
  test('non-admins are forbidden', async () => {
    const { agent } = await registerAgent();
    assert.equal((await agent.get('/api/admin/overview')).status, 403);
    assert.equal((await request(app).get('/api/admin/users')).status, 401);
  });

  test('admins can view stats, change roles and delete users — but not the last admin', async () => {
    const admin = await registerAgent();
    setRole(admin.user.id, 'admin');
    const target = await registerAgent();

    const overview = await admin.agent.get('/api/admin/overview').expect(200);
    assert.ok(overview.body.users.total >= 2);

    const list = await admin.agent.get(`/api/admin/users?search=${encodeURIComponent(target.credentials.email)}`).expect(200);
    assert.equal(list.body.users.length, 1);

    const promoted = await admin.agent.patch(`/api/admin/users/${target.user.id}/role`).send({ role: 'admin' }).expect(200);
    assert.equal(promoted.body.user.role, 'admin');
    await admin.agent.patch(`/api/admin/users/${target.user.id}/role`).send({ role: 'user' }).expect(200);

    assert.equal((await admin.agent.patch(`/api/admin/users/${admin.user.id}/role`).send({ role: 'user' })).status, 400);
    assert.equal((await admin.agent.delete(`/api/admin/users/${admin.user.id}`)).status, 400);
    await admin.agent.delete(`/api/admin/users/${target.user.id}`).expect(204);
  });
});
