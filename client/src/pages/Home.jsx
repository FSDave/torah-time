import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTopics } from '../hooks/useTopics.js';
import { TIME_OPTIONS } from '../utils/format.js';

const FEATURES = [
  { icon: '⏱️', title: 'Learn in the time you have', body: '30 seconds, 5 minutes or half an hour — content is sized to fit.' },
  { icon: '📅', title: 'In sync with the calendar', body: "This week's Parshah, today's Daf Yomi, Mishnah Yomit, Daily Rambam and more." },
  { icon: '🔥', title: 'Streaks & daily goals', body: 'A study timer, daily goal ring, activity heatmap and achievements keep you consistent.' },
  { icon: '🔖', title: 'Bookmarks & notes', body: 'Save passages, tag them and write your own reflections.' },
  { icon: '🌗', title: 'Read your way', body: 'Hebrew, English, interleaved or side-by-side; adjustable size; light and dark themes.' },
  { icon: '🔎', title: 'Explore the library', body: 'Look up any text on Sefaria with smart autocomplete.' },
];

export default function Home() {
  const { user, loading } = useAuth();
  const { topics } = useTopics();
  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="home">
      <section className="hero">
        <span className="hero-he">תורה</span>
        <h1>Torah Time</h1>
        <p className="hero-lead">How much time do you have? Pick a few seconds or a full session — we’ll bring the learning.</p>
        <div className="hero-times">
          {TIME_OPTIONS.map(t => (
            <Link key={t.id} to={`/learn?time=${t.id}`} className="time-btn">
              <span className="t-label">{t.label}</span>
              <span className="t-sub">{t.sub}</span>
            </Link>
          ))}
        </div>
        <p className="muted hero-note">No account needed to learn. <Link to="/register">Sign up</Link> to track your progress.</p>
      </section>

      <section className="section">
        <h2 className="section-title">Nine tracks of learning</h2>
        <div className="topic-strip">
          {topics.map(t => (
            <div key={t.id} className="topic-pill" title={t.description}>
              <span aria-hidden="true">{t.icon}</span> {t.name}
              <span className="he muted" lang="he">{t.heName}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section feature-grid">
        {FEATURES.map(f => (
          <article className="card feature" key={f.title}>
            <div className="feature-icon" aria-hidden="true">{f.icon}</div>
            <h3>{f.title}</h3>
            <p className="muted">{f.body}</p>
          </article>
        ))}
      </section>

      <section className="cta card">
        <h2>“Make your Torah study a fixed habit.”</h2>
        <p className="muted">— Pirkei Avot 1:15</p>
        <Link to="/register" className="btn btn-gold">Start your streak today</Link>
      </section>
    </div>
  );
}
