import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTopics } from '../hooks/useTopics.js';
import { ErrorState, Loader, StatCard, EmptyState } from '../components/ui.jsx';
import { ProgressRing, WeekChart, Heatmap, HBarChart } from '../components/charts.jsx';
import { formatDuration, greeting, plural, relativeDay, TIME_LABEL, TIME_OPTIONS } from '../utils/format.js';

export default function Dashboard() {
  const { user, settings } = useAuth();
  const { byId } = useTopics();
  const stats = useApi('/stats');
  const recent = useApi('/sessions?limit=5');

  if (stats.loading && !stats.data) return <Loader />;
  if (stats.error) return <ErrorState error={stats.error} onRetry={stats.reload} />;

  const s = stats.data;
  const remaining = Math.max(0, s.goal.dailyMinutes * 60 - s.goal.todaySeconds);
  const quick = TIME_OPTIONS.find(t => t.id === settings.defaultTime) || TIME_OPTIONS[1];

  return (
    <div className="page dashboard">
      <header className="dash-hero card">
        <div className="dash-greeting">
          <p className="muted">{greeting()},</p>
          <h1>{user.displayName}</h1>
          <p className="dash-sub">
            {s.goal.met
              ? 'You’ve reached today’s goal — every extra word is a bonus. 🎉'
              : s.goal.todaySeconds
                ? `${formatDuration(remaining)} to go to reach today’s goal.`
                : s.streak.current
                  ? `Keep your ${plural(s.streak.current, 'day')} streak alive — learn something today.`
                  : 'Start a new streak with a few minutes of learning.'}
          </p>
          <div className="row gap wrap">
            <Link to={`/learn?time=${quick.id}`} className="btn btn-gold">Learn for {quick.label}</Link>
            <Link to="/today" className="btn btn-ghost-light">Today’s calendar</Link>
          </div>
        </div>
        <ProgressRing value={s.goal.progress}>
          <strong>{Math.floor(s.goal.todaySeconds / 60)}<small>/{s.goal.dailyMinutes}</small></strong>
          <span>min today</span>
        </ProgressRing>
      </header>

      <section className="stat-grid">
        <StatCard icon="🔥" label="Current streak" value={plural(s.streak.current, 'day')} hint={`Longest: ${plural(s.streak.longest, 'day')}`} />
        <StatCard icon="⏳" label="Total learning" value={formatDuration(s.totals.seconds)} hint={`${formatDuration(s.weekSeconds)} this week`} />
        <StatCard icon="📚" label="Sessions" value={s.totals.sessions} hint={`avg ${formatDuration(s.totals.averageSessionSeconds)}`} />
        <StatCard icon="🎯" label="Goal days" value={s.totals.daysMetGoal} hint={`of ${plural(s.totals.activeDays, 'active day')}`} />
      </section>

      <section className="dash-grid">
        <div className="card">
          <div className="card-head"><h2>This week</h2><span className="muted">minutes per day</span></div>
          <WeekChart days={s.week} goalMinutes={s.goal.dailyMinutes} />
        </div>
        <div className="card">
          <div className="card-head"><h2>By topic</h2><span className="muted">total time</span></div>
          {s.byTopic.length
            ? <HBarChart items={s.byTopic.slice(0, 6).map(t => ({ ...t, name: `${byId[t.topic]?.icon ?? '🔎'} ${t.name}` }))} />
            : <p className="muted">No sessions yet.</p>}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Activity</h2><span className="muted">last 6 months</span></div>
        <Heatmap days={s.heatmap} />
      </section>

      <section className="dash-grid">
        <div className="card">
          <div className="card-head"><h2>Recent sessions</h2><Link to="/history">View all →</Link></div>
          {recent.data?.sessions.length ? (
            <ul className="session-list compact">
              {recent.data.sessions.map(r => (
                <li key={r.id}>
                  <span className="session-icon" aria-hidden="true">{byId[r.topic]?.icon ?? '🔎'}</span>
                  <div className="session-main">
                    <strong>{r.title}</strong>
                    <span className="muted small">{relativeDay(r.completedAt)} · {TIME_LABEL[r.timeOption]}</span>
                  </div>
                  <span className="session-dur">{formatDuration(r.durationSeconds)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="🌱" title="No sessions yet" action={<Link to="/learn" className="btn btn-primary btn-sm">Start learning</Link>} />
          )}
        </div>
        <div className="card">
          <div className="card-head"><h2>Achievements</h2><span className="muted">{s.achievements.filter(a => a.earned).length}/{s.achievements.length}</span></div>
          <ul className="achievements">
            {s.achievements.map(a => (
              <li key={a.id} className={a.earned ? 'earned' : ''} title={a.description}>
                <span className="ach-icon" aria-hidden="true">{a.icon}</span>
                <span className="ach-name">{a.name}</span>
                {!a.earned && (
                  <span className="ach-progress" aria-label={`${a.progress} of ${a.target}`}>
                    <span style={{ width: `${(a.progress / a.target) * 100}%` }} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
