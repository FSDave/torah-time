import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useTopics } from '../hooks/useTopics.js';
import { useToast } from '../context/ToastContext.jsx';
import { EmptyState, ErrorState, Loader, Modal, PageHeader, Pagination, Field } from '../components/ui.jsx';
import { formatDuration, formatTime, relativeDay, TIME_LABEL } from '../utils/format.js';

const LIMIT = 20;

export default function History() {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic') || '';
  const offset = Number(params.get('offset')) || 0;
  const { topics, byId } = useTopics();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi(`/sessions${qs({ topic, limit: LIMIT, offset })}`);
  const [editing, setEditing] = useState(null);

  const remove = async s => {
    if (!confirm(`Delete this session (${s.title})?`)) return;
    try {
      await api.del(`/sessions/${s.id}`);
      toast.info('Session deleted');
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const saveReflection = async () => {
    try {
      const { session } = await api.patch(`/sessions/${editing.id}`, { reflection: editing.reflection || null });
      setData(d => ({ ...d, sessions: d.sessions.map(x => (x.id === session.id ? session : x)) }));
      setEditing(null);
      toast.success('Reflection saved');
    } catch (e) { toast.error(e.message); }
  };

  // Group sessions under day headings
  const groups = [];
  for (const s of data?.sessions || []) {
    const day = relativeDay(s.completedAt);
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] });
    groups.at(-1).items.push(s);
  }

  return (
    <div className="page">
      <PageHeader title="Study History" subtitle={data ? `${data.total} sessions` : ' '}
        actions={
          <select aria-label="Filter by topic" value={topic} onChange={e => setParams(e.target.value ? { topic: e.target.value } : {})}>
            <option value="">All topics</option>
            {topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value="explore">Free reading</option>
          </select>
        } />

      {loading && !data ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.sessions.length ? (
        <EmptyState icon="📖" title="No sessions yet" action={<Link to="/learn" className="btn btn-primary">Start learning</Link>}>
          Finish a study session and it will show up here.
        </EmptyState>
      ) : (
        <>
          {groups.map(g => (
            <section key={g.day} className="history-group">
              <h2 className="group-title">{g.day}</h2>
              <ul className="session-list card">
                {g.items.map(s => (
                  <li key={s.id}>
                    <span className="session-icon" aria-hidden="true">{byId[s.topic]?.icon ?? '🔎'}</span>
                    <div className="session-main">
                      <strong>{s.title}</strong>
                      <span className="muted small">{formatTime(s.completedAt)} · {byId[s.topic]?.name ?? 'Free reading'} · {TIME_LABEL[s.timeOption]} · {s.ref}</span>
                      {s.reflection && <p className="reflection">“{s.reflection}”</p>}
                    </div>
                    <span className="session-dur">{formatDuration(s.durationSeconds)}</span>
                    <div className="row-actions">
                      <button className="icon-btn" title="Edit reflection" aria-label="Edit reflection" onClick={() => setEditing({ ...s })}>✎</button>
                      <button className="icon-btn danger" title="Delete" aria-label="Delete session" onClick={() => remove(s)}>🗑</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Pagination total={data.total} limit={LIMIT} offset={offset}
            onChange={o => setParams({ ...(topic ? { topic } : {}), ...(o ? { offset: o } : {}) })} />
        </>
      )}

      <Modal open={!!editing} title="Reflection" onClose={() => setEditing(null)}
        footer={<><button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" onClick={saveReflection}>Save</button></>}>
        {editing && (
          <Field label={editing.title} htmlFor="edit-reflection">
            <textarea id="edit-reflection" rows={5} maxLength={2000} value={editing.reflection || ''}
              onChange={e => setEditing({ ...editing, reflection: e.target.value })} />
          </Field>
        )}
      </Modal>
    </div>
  );
}
