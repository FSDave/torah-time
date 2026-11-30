import { allSessionTimes } from '../models/sessionModel.js';
import { getSettings } from '../models/userModel.js';
import { countBookmarks } from '../models/bookmarkModel.js';
import { dayKey, addDays } from '../utils/dates.js';
import { TOPICS } from './study.js';

/**
 * Longest and current run of consecutive study days.
 * The current streak stays alive until the end of "today" — if the learner
 * studied yesterday but not yet today, the streak is not broken.
 */
export function computeStreaks(daySet, today) {
  const days = [...daySet].sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }

  let current = 0;
  let cursor = daySet.has(today) ? today : addDays(today, -1);
  while (daySet.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

const ACHIEVEMENTS = [
  { id: 'first-step', name: 'First Step', icon: '🌱', description: 'Complete your first study session', metric: 'sessions', target: 1 },
  { id: 'chai', name: 'Chai', icon: '✡️', description: 'Complete 18 study sessions', metric: 'sessions', target: 18 },
  { id: 'centurion', name: 'Centurion', icon: '💯', description: 'Complete 100 study sessions', metric: 'sessions', target: 100 },
  { id: 'week-streak', name: 'Seven Days', icon: '🔥', description: 'Study 7 days in a row', metric: 'longestStreak', target: 7 },
  { id: 'month-streak', name: 'Steadfast', icon: '🏔️', description: 'Study 30 days in a row', metric: 'longestStreak', target: 30 },
  { id: 'hour', name: 'Devoted Hour', icon: '⏳', description: 'Learn for a total of 1 hour', metric: 'minutes', target: 60 },
  { id: 'ten-hours', name: 'Ten Hours', icon: '📿', description: 'Learn for a total of 10 hours', metric: 'minutes', target: 600 },
  { id: 'explorer', name: 'Explorer', icon: '🧭', description: `Study every topic (${Object.keys(TOPICS).length})`, metric: 'topics', target: Object.keys(TOPICS).length },
  { id: 'collector', name: 'Collector', icon: '🔖', description: 'Save 10 bookmarks', metric: 'bookmarks', target: 10 },
];

export function getStats(userId, { now = new Date(), heatmapDays = 182 } = {}) {
  const settings = getSettings(userId);
  const tz = settings?.timezone || 'UTC';
  const goalSeconds = (settings?.dailyGoalMinutes ?? 10) * 60;
  const today = dayKey(now, tz);
  const rows = allSessionTimes(userId);

  const perDay = new Map();
  const perTopic = new Map();
  let totalSeconds = 0;

  for (const r of rows) {
    const day = dayKey(r.completedAt, tz);
    perDay.set(day, (perDay.get(day) || 0) + r.durationSeconds);
    const t = perTopic.get(r.topic) || { topic: r.topic, sessions: 0, seconds: 0 };
    t.sessions++;
    t.seconds += r.durationSeconds;
    perTopic.set(r.topic, t);
    totalSeconds += r.durationSeconds;
  }

  const streaks = computeStreaks(new Set(perDay.keys()), today);

  const series = n => Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - n + 1);
    return { date, seconds: perDay.get(date) || 0 };
  });

  const last7 = series(7);
  const todaySeconds = perDay.get(today) || 0;
  const daysMetGoal = [...perDay.values()].filter(s => s >= goalSeconds).length;

  const metrics = {
    sessions: rows.length,
    longestStreak: streaks.longest,
    minutes: Math.floor(totalSeconds / 60),
    topics: [...perTopic.keys()].filter(t => TOPICS[t]).length,
    bookmarks: countBookmarks(userId),
  };

  return {
    timezone: tz,
    today,
    totals: {
      sessions: rows.length,
      seconds: totalSeconds,
      activeDays: perDay.size,
      averageSessionSeconds: rows.length ? Math.round(totalSeconds / rows.length) : 0,
      bookmarks: metrics.bookmarks,
      daysMetGoal,
    },
    streak: streaks,
    goal: {
      dailyMinutes: goalSeconds / 60,
      todaySeconds,
      progress: Math.min(1, todaySeconds / goalSeconds),
      met: todaySeconds >= goalSeconds,
    },
    week: last7,
    weekSeconds: last7.reduce((a, d) => a + d.seconds, 0),
    heatmap: series(heatmapDays),
    byTopic: [...perTopic.values()]
      .map(t => ({ ...t, name: TOPICS[t.topic]?.name ?? (t.topic === 'explore' ? 'Free reading' : t.topic) }))
      .sort((a, b) => b.seconds - a.seconds),
    achievements: ACHIEVEMENTS.map(a => ({
      id: a.id, name: a.name, icon: a.icon, description: a.description, target: a.target,
      progress: Math.min(metrics[a.metric], a.target),
      earned: metrics[a.metric] >= a.target,
    })),
  };
}
