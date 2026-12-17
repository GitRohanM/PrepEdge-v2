'use client';

import { useEffect, useState } from 'react';

// A failed request must not be presented as a successful empty list.
export function useWorkspaceList(url, key) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    fetch(url, { credentials: 'include', signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        if (data.success && Array.isArray(data[key])) setItems(data[key]);
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    return () => controller.abort();
  }, [url, key, attempt]);

  return { items, setItems, loading, failed, retry: () => setAttempt(n => n + 1) };
}
