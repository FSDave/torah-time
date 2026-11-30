/** Returns YYYY-MM-DD for a date as seen in the given IANA timezone. */
export function dayKey(date, timeZone = 'UTC') {
  const d = date instanceof Date ? date : new Date(date);
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Adds n days to a YYYY-MM-DD string (calendar arithmetic, timezone-free). */
export function addDays(key, n) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Day of the year (1–366), used to rotate through study material. */
export function dayOfYear(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((date.getTime() - start) / 86400000);
}

/** Hebrew calendar date, e.g. "20 Kislev 5787". */
export function hebrewDate(date = new Date(), timeZone = 'UTC') {
  try {
    return new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone, day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return null;
  }
}

/** { year, month, day } of a date as seen in the given timezone. */
export function dateParts(date = new Date(), timeZone = 'UTC') {
  const [year, month, day] = dayKey(date, timeZone).split('-').map(Number);
  return { year, month, day };
}
