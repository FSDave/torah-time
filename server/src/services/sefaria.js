import sanitizeHtml from 'sanitize-html';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { HttpError } from '../utils/http.js';

/* ─────────────────────────────────────────────────────────
   Thin client for the public Sefaria API with:
     • a persistent SQLite cache (api_cache table)
     • de-duplication of concurrent identical requests
     • request timeouts
     • HTML sanitisation (Sefaria returns inline markup)
   ───────────────────────────────────────────────────────── */

const inflight = new Map();

function cacheGet(key) {
  const row = getDb().prepare('SELECT payload, expires_at FROM api_cache WHERE cache_key = ?').get(key);
  if (!row) return undefined;
  if (row.expires_at < Date.now()) {
    getDb().prepare('DELETE FROM api_cache WHERE cache_key = ?').run(key);
    return undefined;
  }
  return JSON.parse(row.payload);
}

function cacheSet(key, value, ttlMs) {
  getDb()
    .prepare(`INSERT INTO api_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
              ON CONFLICT (cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`)
    .run(key, JSON.stringify(value), Date.now() + ttlMs);
}

export function purgeExpiredCache() {
  return getDb().prepare('DELETE FROM api_cache WHERE expires_at < ?').run(Date.now()).changes;
}

export function cacheStats() {
  return getDb().prepare('SELECT COUNT(*) AS entries, COALESCE(SUM(LENGTH(payload)), 0) AS bytes FROM api_cache').get();
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const MAX_RETRIES = 2;

/** GET JSON from Sefaria, retrying on 429 / 5xx with exponential backoff. */
async function fetchJson(pathAndQuery, attempt = 0) {
  const url = `${config.sefariaBase}${pathAndQuery}`;
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { Accept: 'application/json' } });
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      await sleep(400 * 2 ** attempt);
      return fetchJson(pathAndQuery, attempt + 1);
    }
    throw HttpError.badGateway(`Could not reach Sefaria (${err.name === 'TimeoutError' ? 'timed out' : err.message})`);
  }
  if (res.status === 404) throw HttpError.notFound('Text not found on Sefaria');
  if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
    const retryAfter = Number(res.headers.get('retry-after'));
    await sleep(Math.min(retryAfter > 0 ? retryAfter * 1000 : 600 * 2 ** attempt, 4000));
    return fetchJson(pathAndQuery, attempt + 1);
  }
  if (res.status === 429) throw new HttpError(503, 'Sefaria is busy right now — please try again in a moment');
  if (!res.ok) throw HttpError.badGateway(`Sefaria responded with ${res.status}`);
  return res.json();
}

/** Cached + de-duplicated fetch. */
async function cached(key, ttlMs, loader) {
  const hit = cacheGet(key);
  if (hit !== undefined) return hit;
  if (inflight.has(key)) return inflight.get(key);

  const promise = loader()
    .then(value => { cacheSet(key, value, ttlMs); return value; })
    .finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}

// ── Text cleaning ───────────────────────────────────────

const SANITIZE_OPTS = {
  allowedTags: ['b', 'strong', 'i', 'em', 'br', 'small', 'big', 'span', 'sup', 'sub'],
  allowedAttributes: {},
  // Drop footnotes entirely — they interrupt reading flow
  exclusiveFilter: frame =>
    (frame.tag === 'i' && /\bfootnote\b/.test(frame.attribs.class || '')) ||
    (frame.tag === 'sup' && /footnote-marker/.test(frame.attribs.class || '')),
};

export function cleanHtml(html) {
  if (!html) return '';
  return sanitizeHtml(String(html), SANITIZE_OPTS)
    .replace(/<(\w+)>\s*<\/\1>/g, '') // empty wrappers left behind by removed footnotes
    .replace(/\s+/g, ' ')
    .trim();
}

export function flatten(v) {
  if (v == null) return [];
  if (typeof v === 'string') return v ? [v] : [];
  if (Array.isArray(v)) return v.flatMap(flatten);
  return [];
}

export function countWords(html) {
  const text = html.replace(/<[^>]+>/g, ' ').trim();
  return text ? text.split(/\s+/).length : 0;
}

// ── Public API ──────────────────────────────────────────

/**
 * Fetch a text by Sefaria reference, normalised to aligned Hebrew/English segments.
 * @returns {{ ref, heRef, book, categories, segments: {he, en}[] }}
 */
export function getText(ref) {
  const key = `text:${ref}`;
  return cached(key, config.textCacheTtlMs, async () => {
    const data = await fetchJson(`/api/texts/${encodeURIComponent(ref)}?commentary=0&context=0&pad=0`);
    if (data.error) throw HttpError.notFound(data.error);

    const he = flatten(data.he).map(cleanHtml);
    const en = flatten(data.text).map(cleanHtml);
    const n = Math.max(he.length, en.length);
    const segments = [];
    for (let i = 0; i < n; i++) {
      if (he[i] || en[i]) segments.push({ he: he[i] || '', en: en[i] || '' });
    }
    if (!segments.length) throw HttpError.notFound(`No text available for "${ref}"`);

    return {
      ref: data.ref || ref,
      heRef: data.heRef || '',
      book: data.book || data.indexTitle || '',
      categories: data.categories || [],
      segments,
    };
  });
}

/**
 * Sefaria's daily learning calendar for a given date.
 * @param {{year:number, month:number, day:number}} date
 */
export function getCalendar({ year, month, day }, { diaspora = true } = {}) {
  const key = `calendar:${year}-${month}-${day}:${diaspora ? 'd' : 'i'}`;
  return cached(key, 24 * 3600 * 1000, async () => {
    const data = await fetchJson(`/api/calendars?year=${year}&month=${month}&day=${day}&diaspora=${diaspora ? 1 : 0}`);
    return (data.calendar_items || []).map(c => ({
      title: c.title?.en || '',
      heTitle: c.title?.he || '',
      display: c.displayValue?.en || '',
      heDisplay: c.displayValue?.he || '',
      ref: c.ref || null,
      url: c.url || null,
      category: c.category || null,
      description: c.description?.en || null,
    }));
  });
}

/** Autocomplete for book names / references. */
export function getCompletions(q) {
  const key = `name:${q.toLowerCase()}`;
  return cached(key, 24 * 3600 * 1000, async () => {
    const data = await fetchJson(`/api/name/${encodeURIComponent(q)}?limit=10`);
    const seen = new Set();
    const results = [];
    if (data.is_ref && data.ref) {
      results.push({ title: data.ref, ref: data.ref, isRef: true });
      seen.add(data.ref);
    }
    for (const c of data.completion_objects || []) {
      if (c.type !== 'ref' || seen.has(c.title)) continue;
      seen.add(c.title);
      results.push({ title: c.title, ref: c.key || c.title, isRef: false });
    }
    return results.slice(0, 10);
  });
}

export function sefariaUrl(ref) {
  return `${config.sefariaBase}/${encodeURIComponent(ref.replace(/ /g, '_')).replace(/%2C/g, ',')}`;
}
