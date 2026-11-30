import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi, useDebounced } from '../hooks/useApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { EmptyState, ErrorState, Field, Loader, Modal, PageHeader, TagInput } from '../components/ui.jsx';
import { formatDate } from '../utils/format.js';

export default function Bookmarks() {
  const [params, setParams] = useSearchParams();
  const tag = params.get('tag') || '';
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi(`/bookmarks${qs({ q, tag })}`);
  const tags = useApi('/tags');
  const [editing, setEditing] = useState(null);

  const remove = async b => {
    if (!confirm(`Remove “${b.title}” from bookmarks?`)) return;
    try {
      await api.del(`/bookmarks/${b.id}`);
      setData(d => ({ ...d, bookmarks: d.bookmarks.filter(x => x.id !== b.id), total: d.total - 1 }));
      tags.reload();
      toast.info('Bookmark removed');
    } catch (e) { toast.error(e.message); }
  };

  const save = async () => {
    try {
      const { bookmark } = await api.patch(`/bookmarks/${editing.id}`, {
        title: editing.title, note: editing.note || null, tags: editing.tags,
      });
      setData(d => ({ ...d, bookmarks: d.bookmarks.map(x => (x.id === bookmark.id ? bookmark : x)) }));
      tags.reload();
      setEditing(null);
      toast.success('Bookmark updated');
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="page">
      <PageHeader title="Bookmarks" subtitle="Passages you’ve saved, with your notes." />

      <div className="filter-bar">
        <input type="search" placeholder="Search titles, notes and text…" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search bookmarks" />
        {!!tags.data?.tags.length && (
          <div className="chip-row">
            <button className={`chip chip-btn ${!tag ? 'active' : ''}`} onClick={() => setParams({})}>All</button>
            {tags.data.tags.map(t => (
              <button key={t.name} className={`chip chip-btn ${tag === t.name ? 'active' : ''}`}
                onClick={() => setParams(tag === t.name ? {} : { tag: t.name })}>
                #{t.name} <span className="muted">{t.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && !data ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.bookmarks.length ? (
        <EmptyState icon="🔖" title={q || tag ? 'No matching bookmarks' : 'No bookmarks yet'}>
          {q || tag ? 'Try a different search or tag.' : 'Tap “☆ Save” while studying to keep a passage here.'}
        </EmptyState>
      ) : (
        <div className="bookmark-grid">
          {data.bookmarks.map(b => (
            <article key={b.id} className="card bookmark">
              <header>
                <h3><Link to={`/explore${qs({ ref: b.ref })}`}>{b.title}</Link></h3>
                <span className="muted small">{b.ref} · {formatDate(b.createdAt)}</span>
              </header>
              {b.heExcerpt && <p className="he bm-he" lang="he" dir="rtl">{b.heExcerpt}</p>}
              {b.enExcerpt && <p className="bm-en">{b.enExcerpt}</p>}
              {b.note && <p className="bm-note">📝 {b.note}</p>}
              {!!b.tags.length && (
                <div className="chip-row">
                  {b.tags.map(t => <button key={t} className="chip chip-btn" onClick={() => setParams({ tag: t })}>#{t}</button>)}
                </div>
              )}
              <footer className="row gap">
                <Link className="btn btn-ghost btn-sm" to={`/explore${qs({ ref: b.ref })}`}>Read</Link>
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ ...b, note: b.note || '' })}>Edit</button>
                <button className="btn btn-ghost btn-sm danger" onClick={() => remove(b)}>Remove</button>
              </footer>
            </article>
          ))}
        </div>
      )}

      <Modal open={!!editing} title="Edit bookmark" onClose={() => setEditing(null)}
        footer={<><button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></>}>
        {editing && (
          <>
            <Field label="Title" htmlFor="bm-title">
              <input id="bm-title" maxLength={300} value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} />
            </Field>
            <Field label="Note" htmlFor="bm-note">
              <textarea id="bm-note" rows={4} maxLength={5000} value={editing.note} onChange={e => setEditing({ ...editing, note: e.target.value })} />
            </Field>
            <Field label="Tags" hint="Press Enter or comma to add">
              <TagInput value={editing.tags} onChange={t => setEditing({ ...editing, tags: t })}
                suggestions={tags.data?.tags.map(t => t.name) || []} />
            </Field>
          </>
        )}
      </Modal>
    </div>
  );
}
