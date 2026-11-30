import { useState } from 'react';
import { api, qs } from '../api/client.js';
import { useApi, useDebounced } from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useTopics } from '../hooks/useTopics.js';
import { ErrorState, Loader, PageHeader, Pagination, StatCard } from '../components/ui.jsx';
import { ColumnChart, HBarChart } from '../components/charts.jsx';
import { formatDate, formatDuration, plural } from '../utils/format.js';

const LIMIT = 25;

export default function Admin() {
  const { user: me } = useAuth();
  const toast = useToast();
  const { byId } = useTopics();
  const overview = useApi('/admin/overview');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const q = useDebounced(search);
  const users = useApi(`/admin/users${qs({ search: q, limit: LIMIT, offset })}`);

  const setRole = async (u, role) => {
    try {
      await api.patch(`/admin/users/${u.id}/role`, { role });
      toast.success(`${u.displayName} is now ${role === 'admin' ? 'an admin' : 'a user'}`);
      users.reload();
      overview.reload();
    } catch (e) { toast.error(e.message); }
  };

  const remove = async u => {
    if (!confirm(`Delete ${u.email}? This removes all of their data.`)) return;
    try {
      await api.del(`/admin/users/${u.id}`);
      toast.info('User deleted');
      users.reload();
      overview.reload();
    } catch (e) { toast.error(e.message); }
  };

  const purge = async () => {
    try {
      const { purged } = await api.post('/admin/cache/purge');
      toast.success(`Purged ${plural(purged, 'expired entry', 'expired entries')}`);
      overview.reload();
    } catch (e) { toast.error(e.message); }
  };

  const o = overview.data;

  return (
    <div className="page">
      <PageHeader title="Admin" subtitle="Platform overview and user management"
        actions={<button className="btn btn-ghost btn-sm" onClick={purge}>Purge expired cache</button>} />

      {overview.loading && !o ? <Loader /> : overview.error ? <ErrorState error={overview.error} onRetry={overview.reload} /> : (
        <>
          <section className="stat-grid">
            <StatCard icon="👥" label="Users" value={o.users.total} hint={`${o.newUsersLast7Days} new this week · ${o.users.admins} admins`} />
            <StatCard icon="⚡" label="Active (7d)" value={o.activeUsersLast7Days} hint="users who studied" />
            <StatCard icon="📚" label="Sessions" value={o.sessions.total} hint={`${formatDuration(o.sessions.seconds)} total`} />
            <StatCard icon="🗄️" label="Text cache" value={o.cache.entries} hint={`${(o.cache.bytes / 1024).toFixed(0)} KB · ${o.bookmarks} bookmarks`} />
          </section>
          <section className="dash-grid">
            <div className="card">
              <div className="card-head"><h2>Sessions per day</h2><span className="muted">last 30 days</span></div>
              {o.dailySessions.length ? <ColumnChart data={o.dailySessions} valueKey="sessions" labelKey="date" format={v => plural(v, 'session')} /> : <p className="muted">No data yet.</p>}
            </div>
            <div className="card">
              <div className="card-head"><h2>Popular topics</h2><span className="muted">by sessions</span></div>
              {o.topTopics.length
                ? <HBarChart items={o.topTopics} valueKey="sessions" format={v => String(v)}
                    label={t => (byId[t.topic] ? `${byId[t.topic].icon} ${byId[t.topic].name}` : '🔎 Free reading')} />
                : <p className="muted">No data yet.</p>}
            </div>
          </section>
        </>
      )}

      <section className="card">
        <div className="card-head">
          <h2>Users</h2>
          <input type="search" placeholder="Search name or email" value={search} aria-label="Search users"
            onChange={e => { setSearch(e.target.value); setOffset(0); }} />
        </div>
        {users.loading && !users.data ? <Loader /> : users.error ? <ErrorState error={users.error} onRetry={users.reload} /> : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>User</th><th>Role</th><th>Joined</th><th>Last login</th><th className="num">Sessions</th><th className="num">Time</th><th /></tr>
                </thead>
                <tbody>
                  {users.data.users.map(u => (
                    <tr key={u.id}>
                      <td><strong>{u.displayName}</strong><br /><span className="muted small">{u.email}</span></td>
                      <td><span className={`role role-${u.role}`}>{u.role}</span></td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td>{u.lastLoginAt ? formatDate(u.lastLoginAt) : '—'}</td>
                      <td className="num">{u.sessionCount}</td>
                      <td className="num">{formatDuration(u.totalSeconds)}</td>
                      <td className="actions-cell">
                        {u.id !== me.id && (
                          <div className="row-actions">
                            <button className="btn btn-ghost btn-sm" onClick={() => setRole(u, u.role === 'admin' ? 'user' : 'admin')}>
                              {u.role === 'admin' ? 'Demote' : 'Make admin'}
                            </button>
                            <button className="btn btn-ghost btn-sm danger" onClick={() => remove(u)}>Delete</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination total={users.data.total} limit={LIMIT} offset={offset} onChange={setOffset} />
          </>
        )}
      </section>
    </div>
  );
}
