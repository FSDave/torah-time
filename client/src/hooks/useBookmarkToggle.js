import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const strip = html => (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Tracks whether `unit.ref` is bookmarked and toggles it. */
export function useBookmarkToggle(unit, topic) {
  const { user } = useAuth();
  const toast = useToast();
  const [bookmark, setBookmark] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBookmark(null);
    if (!user || !unit?.ref) return;
    let alive = true;
    api.get(`/bookmarks/lookup${qs({ ref: unit.ref })}`).then(d => alive && setBookmark(d.bookmark)).catch(() => {});
    return () => { alive = false; };
  }, [user, unit?.ref]);

  const toggle = useCallback(async () => {
    if (!user) { toast.info('Log in to save bookmarks'); return; }
    if (!unit || busy) return;
    setBusy(true);
    try {
      if (bookmark) {
        await api.del(`/bookmarks/${bookmark.id}`);
        setBookmark(null);
        toast.info('Bookmark removed');
      } else {
        const first = unit.segments[0] || {};
        const { bookmark: b } = await api.post('/bookmarks', {
          ref: unit.ref,
          title: unit.title,
          topic: topic || undefined,
          heExcerpt: strip(first.he).slice(0, 600) || undefined,
          enExcerpt: strip(first.en).slice(0, 600) || undefined,
        });
        setBookmark(b);
        toast.success('Saved to bookmarks');
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }, [user, unit, bookmark, busy, topic, toast]);

  return { bookmarked: !!bookmark, toggle, busy };
}
