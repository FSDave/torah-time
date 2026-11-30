import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

let cache = null;
let pending = null;

/** Topic catalogue from the API, fetched once per page load. */
export function useTopics() {
  const [topics, setTopics] = useState(cache || []);
  useEffect(() => {
    if (cache) return;
    pending ||= api.get('/topics').then(d => (cache = d.topics)).catch(() => { pending = null; return []; });
    pending.then(setTopics);
  }, []);
  const byId = Object.fromEntries(topics.map(t => [t.id, t]));
  return { topics, byId };
}
