import { getText, getCalendar, countWords, sefariaUrl } from './sefaria.js';
import { dayOfYear, dateParts } from '../utils/dates.js';
import { HttpError } from '../utils/http.js';

/* ─────────────────────────────────────────────────────────
   Study content engine.

   A request is (topic, time, step, offset):
     • topic  – which track (parshah, gemara, …)
     • time   – how long the learner has; converted to a word budget
     • step   – which *source* within the track (0 = today's, 1+ = next ones)
     • offset – where to resume inside that source ("Learn more")
   ───────────────────────────────────────────────────────── */

/** Approximate reading budget in English words (~150–200 wpm, slower for dense texts). */
export const TIME_BUDGETS = {
  '30s': { label: '30 seconds', words: 70 },
  '5m': { label: '5 minutes', words: 650 },
  '30m': { label: 'Half an hour', words: 4000 },
  free: { label: 'Free reading', words: 1500 },
};

const MISHNAH_TRACTATES = ['Berakhot', 'Peah', 'Shabbat', 'Eruvin', 'Pesachim', 'Yoma', 'Sukkah', 'Beitzah',
  'Rosh Hashanah', 'Taanit', 'Megillah', 'Sanhedrin', 'Bava Kamma', 'Bava Metzia'];

/** "Arakhin 13" + 2 → "Arakhin 15"; "II Kings 18" + 1 → "II Kings 19" */
export function bumpLastNumber(ref, by) {
  const m = ref.match(/^(.*?)(\d+)([ab]?)$/);
  if (!m) return null;
  return `${m[1]}${Number(m[2]) + by}${m[3]}`;
}

function cal(items, title) {
  return items?.find(i => i.title === title && i.ref);
}

/**
 * Topic catalogue. `resolve(ctx)` returns the source for a given step;
 * `fallback(ctx)` is used if the calendar is unavailable or the ref 404s.
 */
export const TOPICS = {
  parshah: {
    name: 'Weekly Parshah',
    heName: 'פרשת השבוע',
    description: "This week's Torah portion and haftarah",
    icon: '📜',
    resolve({ calendar, step }) {
      const parsha = cal(calendar, 'Parashat Hashavua');
      const haftarah = cal(calendar, 'Haftarah');
      if (!parsha) return null;
      if (step % 2 === 1 && haftarah) return { ref: haftarah.ref, title: `Haftarah — ${haftarah.display}`, heTitle: 'הפטרה' };
      return { ref: parsha.ref, title: `Parashat ${parsha.display}`, heTitle: parsha.heDisplay };
    },
    fallback: ({ doy }) => ({ ref: `Genesis ${(doy % 50) + 1}`, title: 'Bereshit' }),
  },
  emunah: {
    name: 'Emunah & Mussar',
    heName: 'אמונה ומוסר',
    description: 'Faith and character — Pirkei Avot, Mesillat Yesharim',
    icon: '🕯️',
    resolve({ time, doy, step }) {
      if (time === '30m') {
        const ch = ((doy + step) % 26) + 1;
        return { ref: `Mesillat Yesharim ${ch}`, title: `Mesillat Yesharim — Chapter ${ch}`, heTitle: 'מסילת ישרים' };
      }
      const ch = ((doy + step) % 6) + 1;
      return { ref: `Pirkei Avot ${ch}`, title: `Pirkei Avot — Chapter ${ch}`, heTitle: 'פרקי אבות', dailyStart: time === '30s' };
    },
    fallback: () => ({ ref: 'Pirkei Avot 1', title: 'Pirkei Avot — Chapter 1' }),
  },
  mishnah: {
    name: 'Mishnah',
    heName: 'משנה',
    description: 'The Oral Torah — today’s Mishnah Yomit',
    icon: '📖',
    resolve({ calendar, doy, step }) {
      const daily = cal(calendar, 'Daily Mishnah');
      if (step === 0 && daily) return { ref: daily.ref, title: daily.display, heTitle: daily.heDisplay };
      const tr = MISHNAH_TRACTATES[(doy + step) % MISHNAH_TRACTATES.length];
      const ch = ((doy + step) % 4) + 1;
      return { ref: `Mishnah ${tr} ${ch}`, title: `Mishnah ${tr} — Chapter ${ch}` };
    },
    fallback: ({ step }) => ({ ref: `Mishnah Berakhot ${(step % 9) + 1}`, title: 'Mishnah Berakhot' }),
  },
  gemara: {
    name: 'Gemara',
    heName: 'גמרא',
    description: 'Today’s Daf Yomi from the Babylonian Talmud',
    icon: '🏛️',
    resolve({ calendar, step }) {
      const daf = cal(calendar, 'Daf Yomi');
      if (!daf) return null;
      if (step === 0) return { ref: daf.ref, title: `Daf Yomi — ${daf.display}`, heTitle: daf.heDisplay };
      const next = bumpLastNumber(daf.ref, step);
      return next && { ref: next, title: `Gemara — ${next}` };
    },
    fallback: ({ doy, step }) => {
      const daf = ((doy + step) % 60) + 2;
      return { ref: `Berakhot ${daf}`, title: `Berakhot ${daf}` };
    },
  },
  halachah: {
    name: 'Halachah',
    heName: 'הלכה',
    description: 'Practical Jewish law — Shulchan Arukh & Kitzur',
    icon: '⚖️',
    resolve({ calendar, doy, step, time }) {
      const daily = cal(calendar, 'Halakhah Yomit');
      if (step === 0 && daily) return { ref: daily.ref, title: daily.display, heTitle: daily.heDisplay };
      const siman = ((doy + step) % 221) + 1;
      return { ref: `Kitzur Shulchan Arukh ${siman}`, title: `Kitzur Shulchan Arukh — Siman ${siman}`, heTitle: 'קיצור שולחן ערוך', dailyStart: time === '30s' };
    },
    fallback: ({ step }) => ({ ref: `Kitzur Shulchan Arukh ${step + 1}`, title: 'Kitzur Shulchan Arukh' }),
  },
  tanakh: {
    name: 'Tanakh',
    heName: 'תנ״ך',
    description: 'Prophets & Writings — Tanakh Yomi and the 929 cycle',
    icon: '📚',
    resolve({ calendar, step }) {
      const yomi = cal(calendar, 'Tanakh Yomi');
      const c929 = cal(calendar, '929');
      if (step === 0 && yomi) return { ref: yomi.ref, title: `Tanakh Yomi — ${yomi.display}`, heTitle: yomi.heDisplay };
      if (!c929) return null;
      const ref = bumpLastNumber(c929.ref, Math.max(0, step - 1));
      return ref && { ref, title: `929 — ${ref}` };
    },
    fallback: ({ doy, step }) => ({ ref: `Joshua ${((doy + step) % 24) + 1}`, title: 'Joshua' }),
  },
  rambam: {
    name: 'Rambam',
    heName: 'רמב״ם',
    description: 'Daily Rambam — the Mishneh Torah, chapter by chapter',
    icon: '🦉',
    resolve({ calendar, step }) {
      const daily = cal(calendar, 'Daily Rambam');
      if (!daily) return null;
      if (step === 0) return { ref: daily.ref, title: `Rambam — ${daily.display}`, heTitle: daily.heDisplay };
      const ref = bumpLastNumber(daily.ref, step);
      return ref && { ref, title: ref.replace('Mishneh Torah, ', 'Rambam — ') };
    },
    fallback: ({ step }) => ({ ref: `Mishneh Torah, Human Dispositions ${(step % 7) + 1}`, title: 'Rambam — Human Dispositions' }),
  },
  tanya: {
    name: 'Tanya',
    heName: 'תניא',
    description: 'Chassidic philosophy — the daily Tanya portion',
    icon: '🔥',
    resolve({ calendar, step, doy }) {
      const daily = cal(calendar, 'Tanya Yomi');
      if (step === 0 && daily) return { ref: daily.ref, title: `Tanya — ${daily.display}`, heTitle: daily.heDisplay };
      const ch = ((doy + step) % 53) + 1;
      return { ref: `Tanya, Part I; Likkutei Amarim ${ch}`, title: `Tanya — Likkutei Amarim ${ch}`, heTitle: 'תניא' };
    },
    fallback: ({ step }) => ({ ref: `Tanya, Part I; Likkutei Amarim ${step + 1}`, title: 'Tanya — Likkutei Amarim' }),
  },
  tehillim: {
    name: 'Tehillim',
    heName: 'תהילים',
    description: 'Psalms of David — a new psalm each day',
    icon: '🎵',
    resolve({ doy, step }) {
      const n = ((doy + step) % 150) + 1;
      return { ref: `Psalms ${n}`, title: `Tehillim — Psalm ${n}`, heTitle: 'תהילים' };
    },
    fallback: () => ({ ref: 'Psalms 23', title: 'Tehillim — Psalm 23' }),
  },
};

export function listTopics() {
  return Object.entries(TOPICS).map(([id, t]) => ({
    id, name: t.name, heName: t.heName, description: t.description, icon: t.icon,
  }));
}

/** Take segments from `offset` until the word budget is met (always at least one). */
export function sliceByBudget(segments, offset, budgetWords) {
  const out = [];
  let words = 0;
  for (let i = offset; i < segments.length; i++) {
    const seg = segments[i];
    const w = countWords(seg.en) || Math.round(countWords(seg.he) * 1.3);
    if (out.length && words + w > budgetWords) break;
    out.push(seg);
    words += w;
  }
  return { slice: out, words };
}

const MIN_SOURCE_WORDS = 12;

function estimateSeconds(words) {
  return Math.max(15, Math.round((words / 160) * 60));
}

function buildPayload({ source, text, time, offset, topic = null, step = 0 }) {
  const budget = TIME_BUDGETS[time] ?? TIME_BUDGETS.free;
  const total = text.segments.length;
  const start = Math.min(Math.max(0, offset), total - 1);
  const { slice, words } = sliceByBudget(text.segments, start, budget.words);
  const end = start + slice.length;

  return {
    topic,
    time,
    step,
    title: source.title || text.ref,
    heTitle: source.heTitle || text.heRef,
    ref: text.ref,
    heRef: text.heRef,
    book: text.book,
    categories: text.categories,
    segments: slice.map((s, i) => ({ n: start + i + 1, ...s })),
    range: { start: start + 1, end, total },
    nextOffset: end < total ? end : null,
    wordCount: words,
    estimatedSeconds: estimateSeconds(words),
    sefariaUrl: sefariaUrl(text.ref),
  };
}

/** Build a study unit for a topic. */
export async function buildStudy({ topic, time, step = 0, offset, now = new Date(), timeZone = 'UTC' }) {
  const def = TOPICS[topic];
  if (!def) throw HttpError.notFound(`Unknown topic "${topic}"`);

  let calendar = null;
  try {
    calendar = await getCalendar(dateParts(now, timeZone));
  } catch {
    // Calendar is optional — every topic has a fallback
  }

  const ctx = { calendar, time, step, doy: dayOfYear(now) };
  const candidates = [def.resolve(ctx), def.fallback(ctx)].filter(Boolean);

  let lastErr;
  for (const [i, source] of candidates.entries()) {
    try {
      const text = await getText(source.ref);
      // Some calendar entries are near-empty once footnotes are stripped; prefer the fallback
      const totalWords = text.segments.reduce((n, s) => n + countWords(s.en || s.he), 0);
      if (totalWords < MIN_SOURCE_WORDS && i < candidates.length - 1) continue;
      let start = offset ?? 0;
      if (offset == null && source.dailyStart) start = ctx.doy % text.segments.length;
      return buildPayload({ source, text, time, offset: start, topic, step });
    } catch (err) {
      lastErr = err;
      if (err.status !== 404) throw err; // upstream outage: don't silently swap content
    }
  }
  throw lastErr ?? HttpError.notFound('No content available');
}

/** Free-form text lookup used by the Explore page. */
export async function buildText({ ref, offset = 0, time = 'free' }) {
  const text = await getText(ref);
  return buildPayload({ source: { title: text.ref }, text, time, offset });
}
