export function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** 3725 → "1h 2m", 95 → "1m 35s", 40 → "40s" */
export function formatDuration(seconds) {
  if (!seconds) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return `${h}h${m ? ` ${m}m` : ''}`;
  if (m) return m >= 10 || !s ? `${m}m` : `${m}m ${s}s`;
  return `${s}s`;
}

export function formatDate(iso, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
  return new Date(iso).toLocaleDateString(undefined, opts);
}

export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** "YYYY-MM-DD" (a calendar day) → localised label, without timezone drift. */
export function formatDayKey(key, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', ...opts });
}

export function relativeDay(iso) {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return formatDate(iso);
}

export const TIME_OPTIONS = [
  { id: '30s', label: '30 seconds', sub: 'A single verse or teaching', seconds: 30 },
  { id: '5m', label: '5 minutes', sub: 'A meaningful learning', seconds: 300 },
  { id: '30m', label: 'Half an hour', sub: 'A full study session', seconds: 1800 },
];

export const TIME_LABEL = { '30s': '30 sec', '5m': '5 min', '30m': '30 min', free: 'Free' };

export function plural(n, word, pluralWord = `${word}s`) {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
