import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTopics } from '../hooks/useTopics.js';
import { TIME_OPTIONS } from '../utils/format.js';
import { Loader } from '../components/ui.jsx';

/** Two-step picker: time → topic. Step lives in the URL so Back works. */
export default function Learn() {
  const [params, setParams] = useSearchParams();
  const time = params.get('time');
  const validTime = TIME_OPTIONS.find(t => t.id === time);
  const { topics } = useTopics();
  const navigate = useNavigate();

  if (!validTime) {
    return (
      <div className="narrow">
        <div className="logo">
          <span className="logo-he">תורה</span>
          <span className="logo-en">Torah Time</span>
        </div>
        <h1 className="prompt">How much time do you have?</h1>
        <div className="btn-stack">
          {TIME_OPTIONS.map(t => (
            <button key={t.id} className="time-btn" onClick={() => setParams({ time: t.id })}>
              <span className="t-label">{t.label}</span>
              <span className="t-sub">{t.sub}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="narrow wide-ish">
      <Link to="/learn" className="back-btn">← Back</Link>
      <span className="badge">{validTime.label}</span>
      <h1 className="prompt">What do you want to study?</h1>
      {!topics.length ? <Loader /> : (
        <div className="topic-grid">
          {topics.map(t => (
            <button key={t.id} className="topic-btn" onClick={() => navigate(`/study/${t.id}?time=${time}`)}>
              <span className="tp-icon" aria-hidden="true">{t.icon}</span>
              <span className="tp-text">
                <span className="tp-name">{t.name} <span className="he tp-he" lang="he">{t.heName}</span></span>
                <span className="tp-sub">{t.description}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
