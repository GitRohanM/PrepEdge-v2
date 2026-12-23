'use client';

import { useEffect, useState } from 'react';
import { fetchWithSession } from '@/lib/fetch-with-session';

// A failed request must not be presented as a successful empty list.
export function useWorkspaceList(url, key) {
  const [items, setItems] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    fetchWithSession(url, { credentials: 'include', signal: controller.signal })
      .then(response => response.json())
      .then(result => {
        if (controller.signal.aborted) return;
        if (!result.success || !Array.isArray(result[key])) return setFailed(true);
        setItems(result[key]);
        setData(result);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    return () => controller.abort();
  }, [url, key, attempt]);

  return { items, setItems, data, setData, loading, failed, retry: () => setAttempt(n => n + 1) };
}
