import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Counts seconds of *active* study: pauses automatically while the tab is
 * hidden, and can be paused manually.
 */
export function useStudyTimer() {
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden);
  const last = useRef(Date.now());

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const running = !paused && !hidden;

  useEffect(() => {
    if (!running) return;
    last.current = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const delta = Math.round((now - last.current) / 1000);
      if (delta >= 1) {
        last.current += delta * 1000;
        setSeconds(s => s + delta);
      }
    }, 250);
    return () => clearInterval(t);
  }, [running]);

  const reset = useCallback(() => { setSeconds(0); setPaused(false); }, []);
  const toggle = useCallback(() => setPaused(p => !p), []);

  return { seconds, running, paused, toggle, reset };
}
