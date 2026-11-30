import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi, useDebounced } from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useBookmarkToggle } from '../hooks/useBookmarkToggle.js';
import { useStudyTimer } from '../hooks/useStudyTimer.js';
import TextView from '../components/TextView.jsx';
import ReaderToolbar from '../components/ReaderToolbar.jsx';
import FinishSessionModal from '../components/FinishSessionModal.jsx';
import { ErrorState, Loader, PageHeader } from '../components/ui.jsx';
import { formatClock } from '../utils/format.js';

const SUGGESTIONS = ['Genesis 1', 'Psalms 121', 'Pirkei Avot 2', 'Berakhot 2a', 'Mishneh Torah, Repentance 1', 'Ecclesiastes 3'];

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const ref = params.get('ref');
  const offset = Number(params.get('offset')) || 0;

  return (
    <div className="page">
      <PageHeader title="Explore the Library" subtitle="Look up any book, chapter or verse on Sefaria." />
      <SearchBox initial={ref || ''} onPick={r => setParams({ ref: r })} />
      {ref
        ? <Reader key={ref} refName={ref} offset={offset} setOffset={o => setParams({ ref, ...(o ? { offset: o } : {}) })} />
        : (
          <div className="suggestions">
            <p className="muted">Try one of these:</p>
            <div className="chip-row">
              {SUGGESTIONS.map(s => <button key={s} className="chip chip-btn" onClick={() => setParams({ ref: s })}>{s}</button>)}
            </div>
          </div>
        )}
    </div>
  );
}

function SearchBox({ initial, onPick }) {
  const [q, setQ] = useState(initial);
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(q, 250);
  const box = useRef(null);

  useEffect(() => setQ(initial), [initial]);

  useEffect(() => {
    if (debounced.trim().length < 2 || debounced === initial) { setResults([]); return; }
    let alive = true;
    api.get(`/completions${qs({ q: debounced.trim() })}`)
      .then(d => { if (alive) { setResults(d.results); setActive(-1); setOpen(true); } })
      .catch(() => {});
    return () => { alive = false; };
  }, [debounced, initial]);

  useEffect(() => {
    const close = e => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = r => { setOpen(false); setQ(r); onPick(r); };

  return (
    <form className="search-box" ref={box} role="search"
      onSubmit={e => { e.preventDefault(); if (q.trim()) pick(active >= 0 ? results[active].ref : q.trim()); }}>
      <input
        type="search" value={q} placeholder="e.g. Genesis 1:1-10, Berakhot 2a, Psalms 23"
        aria-label="Search for a text" aria-autocomplete="list" aria-expanded={open && results.length > 0}
        onChange={e => setQ(e.target.value)} onFocus={() => results.length && setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, -1)); }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      <button className="btn btn-primary">Open</button>
      {open && results.length > 0 && (
        <ul className="completions" role="listbox">
          {results.map((r, i) => (
            <li key={r.ref} role="option" aria-selected={i === active} className={i === active ? 'active' : ''}
              onMouseDown={e => { e.preventDefault(); pick(r.ref); }}>
              {r.title}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

function Reader({ refName, offset, setOffset }) {
  const { settings } = useAuth();
  const { data, error, loading, reload } = useApi(`/texts${qs({ ref: refName, offset })}`);
  const { bookmarked, toggle } = useBookmarkToggle(data, 'explore');
  const history = useRef([]); // previous offsets for "Previous page"
  const timer = useStudyTimer();
  const [finishing, setFinishing] = useState(false);

  if (loading && !data) return <Loader label="Fetching from Sefaria…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const go = next => {
    if (next > offset) history.current.push(offset);
    setOffset(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="reader">
      <header className="study-header">
        <h2 className="study-title">{data.ref}</h2>
        {data.heRef && <p className="study-he-title he" lang="he">{data.heRef}</p>}
        {data.range.total > 1 && <p className="muted">Sections {data.range.start}–{data.range.end} of {data.range.total}</p>}
      </header>
      <ReaderToolbar>
        <button className={`btn btn-ghost btn-sm ${bookmarked ? 'is-active' : ''}`} onClick={toggle} aria-pressed={bookmarked}>
          {bookmarked ? '★ Saved' : '☆ Save'}
        </button>
        <span className="timer-chip muted" title="Reading time">⏱ {formatClock(timer.seconds)}</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setFinishing(true)}>Log reading</button>
      </ReaderToolbar>
      <article className={`card reading-card ${loading ? 'is-loading' : ''}`}>
        <TextView segments={data.segments} mode={settings.displayMode} />
      </article>
      <div className="pager">
        <button className="btn btn-ghost" disabled={offset === 0}
          onClick={() => go(history.current.pop() ?? 0)}>← Previous</button>
        <a className="link-muted" href={data.sefariaUrl} target="_blank" rel="noreferrer">Open in Sefaria ↗</a>
        <button className="btn btn-primary" disabled={data.nextOffset == null} onClick={() => go(data.nextOffset)}>Next →</button>
      </div>
      <FinishSessionModal
        open={finishing}
        onClose={() => setFinishing(false)}
        session={{ topic: 'explore', timeOption: 'free', ref: data.ref, title: data.ref, durationSeconds: timer.seconds }}
        onSaved={() => { setFinishing(false); timer.reset(); }}
      />
    </div>
  );
}
