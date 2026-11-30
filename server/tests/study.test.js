import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { app, request, sefariaCalls } from './helpers.js';
import { bumpLastNumber, sliceByBudget } from '../src/services/study.js';
import { cleanHtml } from '../src/services/sefaria.js';

describe('study content engine', () => {
  test('lists topics and time options', async () => {
    const res = await request(app).get('/api/topics').expect(200);
    assert.ok(res.body.topics.length >= 9);
    assert.deepEqual(res.body.times.map(t => t.id), ['30s', '5m', '30m']);
  });

  test("uses today's calendar for the weekly parshah and slices by time budget", async () => {
    const short = await request(app).get('/api/study/parshah?time=30s').expect(200);
    assert.equal(short.body.title, 'Parashat Vayeshev');
    assert.equal(short.body.segments.length, 1, '30s ≈ one 50-word verse');
    assert.equal(short.body.nextOffset, 1);

    const medium = await request(app).get('/api/study/parshah?time=5m').expect(200);
    assert.equal(medium.body.segments.length, 13, '650-word budget / 50 words per verse');
    assert.deepEqual(medium.body.range, { start: 1, end: 13, total: 40 });

    const long = await request(app).get('/api/study/parshah?time=30m').expect(200);
    assert.equal(long.body.segments.length, 40);
    assert.equal(long.body.nextOffset, null, 'nothing left to continue');
  });

  test('"Learn more" continues from the given offset', async () => {
    const res = await request(app).get('/api/study/parshah?time=5m&offset=13').expect(200);
    assert.equal(res.body.range.start, 14);
    assert.equal(res.body.segments[0].n, 14);
  });

  test('step rotates to the next source (next daf)', async () => {
    const res = await request(app).get('/api/study/gemara?time=5m&step=2').expect(200);
    assert.equal(res.body.ref, 'Arakhin 15');
  });

  test('falls back when the calendar source is effectively empty', async () => {
    const res = await request(app).get('/api/study/tanya?time=5m').expect(200);
    assert.match(res.body.ref, /Likkutei Amarim/);
  });

  test('sanitises Sefaria HTML (no scripts, no footnotes)', async () => {
    const res = await request(app).get('/api/study/tehillim?time=30s').expect(200);
    const en = res.body.segments[0].en;
    assert.ok(!en.includes('<script'), 'script tags stripped');
    assert.ok(en.includes('<b>'), 'safe formatting kept');
    assert.equal(cleanHtml('a<sup class="footnote-marker">1</sup><i class="footnote">note</i> b'), 'a b');
  });

  test('caches Sefaria responses in the database', async () => {
    await request(app).get('/api/texts?ref=Psalms%20121').expect(200);
    const before = sefariaCalls.length;
    await request(app).get('/api/texts?ref=Psalms%20121').expect(200);
    assert.equal(sefariaCalls.length, before, 'second request served from cache');
  });

  test('validates topic, time and ref', async () => {
    assert.equal((await request(app).get('/api/study/unknown')).status, 400);
    assert.equal((await request(app).get('/api/study/parshah?time=2h')).status, 400);
    assert.equal((await request(app).get('/api/texts')).status, 400);
    assert.equal((await request(app).get('/api/texts?ref=Missing%201')).status, 404);
  });

  test('calendar endpoint returns the Hebrew date and maps items to topics', async () => {
    const res = await request(app).get('/api/calendar?tz=America/New_York').expect(200);
    assert.ok(res.body.hebrewDate);
    assert.equal(res.body.items.find(i => i.title === 'Daf Yomi').topic, 'gemara');
  });

  test('completions filter out non-book results', async () => {
    const res = await request(app).get('/api/completions?q=psa').expect(200);
    assert.deepEqual(res.body.results.map(r => r.title), ['Psalms']);
  });
});

describe('study helpers', () => {
  test('bumpLastNumber', () => {
    assert.equal(bumpLastNumber('Arakhin 13', 1), 'Arakhin 14');
    assert.equal(bumpLastNumber('II Kings 18', 3), 'II Kings 21');
    assert.equal(bumpLastNumber('Mishneh Torah, Ritual Slaughter 3', 1), 'Mishneh Torah, Ritual Slaughter 4');
    assert.equal(bumpLastNumber('No number', 1), null);
  });

  test('sliceByBudget always returns at least one segment', () => {
    const segs = [{ en: 'a '.repeat(500), he: '' }, { en: 'b', he: '' }];
    assert.equal(sliceByBudget(segs, 0, 10).slice.length, 1);
    assert.equal(sliceByBudget(segs, 0, 10_000).slice.length, 2);
  });
});
