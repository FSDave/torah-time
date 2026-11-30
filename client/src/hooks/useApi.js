import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

/**
 * Fetches `path` whenever it changes. Ignores stale responses so fast
 * navigation never shows the wrong data. Pass null to skip fetching.
 */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const reqId = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const id = ++reqId.current;
    setState(s => ({ ...s, loading: true, error: null }));
    try {
      const data = await api.get(path);
      if (id === reqId.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === reqId.current) setState(s => ({ ...s, error, loading: false }));
    }
  }, [path]);

  useEffect(() => { load(); }, [load]);

  const setData = useCallback(updater => {
    setState(s => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  }, []);

  return { ...state, reload: load, setData };
}

/** Debounces a value — used for search boxes. */
export function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
