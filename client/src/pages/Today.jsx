import { Link } from 'react-router-dom';
import { qs } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorState, Loader, PageHeader } from '../components/ui.jsx';
import { formatDayKey } from '../utils/format.js';

const CATEGORY_ICON = { Tanakh: '📜', Talmud: '🏛️', Mishnah: '📖', Halakhah: '⚖️', Chasidut: '🔥' };

export default function Today() {
  const { user, settings } = useAuth();
  const { data, error, loading, reload } = useApi(`/calendar${qs({ tz: user ? undefined : settings.timezone })}`);

  return (
    <div className="page">
      <PageHeader
        title="Today’s Learning"
        subtitle={data ? `${formatDayKey(data.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}` : 'The daily learning calendar'}
      />
      {loading ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          {data.hebrewDate && (
            <div className="card hebrew-date">
              <span className="muted">Hebrew date</span>
              <strong>{data.hebrewDate}</strong>
            </div>
          )}
          <div className="calendar-grid">
            {data.items.map(item => (
              <article key={item.title} className="card cal-item">
                <div className="cal-head">
                  <span className="cal-icon" aria-hidden="true">{CATEGORY_ICON[item.category] || '📘'}</span>
                  <div>
                    <h3>{item.title}</h3>
                    {item.heTitle && <span className="he muted" lang="he">{item.heTitle}</span>}
                  </div>
                </div>
                <p className="cal-display">{item.display}</p>
                {item.heDisplay && <p className="he cal-he" lang="he">{item.heDisplay}</p>}
                <div className="cal-actions">
                  {item.topic && (
                    <Link className="btn btn-primary btn-sm" to={`/study/${item.topic}?time=${settings.defaultTime}`}>Study now</Link>
                  )}
                  <Link className="btn btn-ghost btn-sm" to={`/explore${qs({ ref: item.ref })}`}>Read full text</Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
