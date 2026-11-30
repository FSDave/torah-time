import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStudyTimer } from '../hooks/useStudyTimer.js';
import { useTopics } from '../hooks/useTopics.js';
import { useBookmarkToggle } from '../hooks/useBookmarkToggle.js';
import TextView from '../components/TextView.jsx';
import ReaderToolbar from '../components/ReaderToolbar.jsx';
import FinishSessionModal from '../components/FinishSessionModal.jsx';
import { ErrorState, Loader, GuestBanner } from '../components/ui.jsx';
import { TIME_OPTIONS, formatClock, formatDuration } from '../utils/format.js';

export default function Study() {
  const { topic } = useParams();
  const [params] = useSearchParams();
  const { settings } = useAuth();
  const time = TIME_OPTIONS.some(t => t.id === params.get('time')) ? params.get('time') : settings.defaultTime;
  // Remount on topic/time change so position and timer reset cleanly
  return <StudySession key={`${topic}-${time}`} topic={topic} time={time} />;
}

function StudySession({ topic, time }) {
  const { user, settings } = useAuth();
  const { byId } = useTopics();
  const [pos, setPos] = useState({ step: 0, offset: undefined });
  const path = `/study/${topic}${qs({ time, step: pos.step, offset: pos.offset, tz: user ? undefined : settings.timezone })}`;
  const { data: unit, error, loading, reload } = useApi(path);
  const timer = useStudyTimer();
  const target = TIME_OPTIONS.find(t => t.id === time);
  const [finishing, setFinishing] = useState(false);
  const [stats, setStats] = useState(null);
  const firstUnit = useRef(null);
  const { bookmarked, toggle: toggleBookmark } = useBookmarkToggle(unit, topic);

  if (unit && !firstUnit.current) firstUnit.current = unit;

  // Stats snapshot so the finish dialog can detect new achievements / goal
  useEffect(() => {
    if (user) api.get('/stats').then(setStats).catch(() => {});
  }, [user]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [pos]);

  const learnMore = () => {
    if (!unit) return;
    setPos(unit.nextOffset != null
      ? { step: unit.step, offset: unit.nextOffset }
      : { step: unit.step + 1, offset: undefined });
  };

  // Keyboard shortcuts: n = next, b = bookmark, f = finish
  const handlers = useRef({});
  handlers.current = { learnMore, toggleBookmark, finish: () => setFinishing(true) };
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n') handlers.current.learnMore();
      if (e.key === 'b') handlers.current.toggleBookmark();
      if (e.key === 'f') handlers.current.finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = Math.min(1, timer.seconds / target.seconds);
  const topicInfo = byId[topic];

  return (
    <div className="study">
      <div className="study-top">
        <Link to={`/learn?time=${time}`} className="back-btn">← Topics</Link>
        <div className={`timer ${timer.running ? '' : 'is-paused'}`} title="Active study time (pauses when you leave the tab)">
          <span className="timer-clock" aria-label="Elapsed time">{formatClock(timer.seconds)}</span>
          <span className="muted">/ {formatDuration(target.seconds)}</span>
          <button className="icon-btn" onClick={timer.toggle} aria-label={timer.paused ? 'Resume timer' : 'Pause timer'}>
            {timer.paused ? '▶' : '❚❚'}
          </button>
          <div className="timer-bar" aria-hidden="true"><span style={{ width: `${progress * 100}%` }} /></div>
        </div>
      </div>

      {!user && <GuestBanner />}

      <header className="study-header">
        <span className="badge">{topicInfo?.icon} {topicInfo?.name || topic} · {target.label}</span>
        {unit && (
          <>
            <h1 className="study-title">{unit.title}</h1>
            {unit.heTitle && <p className="study-he-title he" lang="he">{unit.heTitle}</p>}
            <p className="study-ref">
              {unit.ref}
              {unit.range.total > 1 && <span className="muted"> · {unit.range.start === unit.range.end ? `Section ${unit.range.start}` : `Sections ${unit.range.start}–${unit.range.end}`} of {unit.range.total}</span>}
              <span className="muted"> · ~{formatDuration(unit.estimatedSeconds)} read</span>
            </p>
          </>
        )}
      </header>

      <ReaderToolbar>
        <button className={`btn btn-ghost btn-sm ${bookmarked ? 'is-active' : ''}`} onClick={toggleBookmark} disabled={!unit}
          aria-pressed={bookmarked} title="Bookmark (b)">
          {bookmarked ? '★ Saved' : '☆ Save'}
        </button>
      </ReaderToolbar>

      {loading && !unit ? <Loader label="Fetching from Sefaria…" /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <article className={`card reading-card ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
          <TextView segments={unit.segments} mode={settings.displayMode} />
          {unit.range.end >= unit.range.total && unit.range.total > 1 && (
            <p className="finished-note">✓ You’ve reached the end of {unit.ref}</p>
          )}
        </article>
      )}

      {unit && (
        <div className="study-actions">
          <button className="btn btn-primary btn-lg" onClick={learnMore} disabled={loading} title="Shortcut: n">
            {unit.nextOffset != null ? 'Continue reading →' : 'Learn more — next source →'}
          </button>
          <button className="btn btn-gold btn-lg" onClick={() => setFinishing(true)} title="Shortcut: f">
            ✓ Finish session
          </button>
          <a className="link-muted" href={unit.sefariaUrl} target="_blank" rel="noreferrer">Open in Sefaria ↗</a>
          <p className="muted small kbd-hint">Shortcuts: <kbd>n</kbd> next · <kbd>b</kbd> bookmark · <kbd>f</kbd> finish</p>
        </div>
      )}

      {unit && (
        <FinishSessionModal
          open={finishing}
          onClose={() => setFinishing(false)}
          previousStats={stats}
          session={{
            topic,
            timeOption: time,
            ref: firstUnit.current?.ref || unit.ref,
            title: firstUnit.current?.title || unit.title,
            durationSeconds: timer.seconds,
          }}
          onSaved={newStats => {
            setStats(newStats);
            setFinishing(false);
            timer.reset();
            firstUnit.current = unit;
          }}
        />
      )}
    </div>
  );
}
