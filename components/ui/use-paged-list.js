'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchWithSession } from '@/lib/fetch-with-session';

const none = { items: [], total: 0, hasMore: false, page: 0, shift: 0, data: null };

/**
 * Loads a list page by page. A new url starts again from the first page. `data` is the whole answer of the first page.
 * When `setItems` adds or removes rows, the next request says so (`shift`), or it would skip or repeat as many.
 */
export function usePagedList(url, key) {
  const [list, setList] = useState(none);
  const [status, setStatus] = useState('loading'); // loading, ready, failed, adding or add-failed
  const [attempt, setAttempt] = useState(0);
  const active = useRef(null);

  async function load(page, shift = 0) {
    active.current?.abort();
    const { signal } = active.current = new AbortController();
    setStatus(page === 1 ? 'loading' : 'adding');
    try {
      const response = await fetchWithSession(url + (url.includes('?') ? '&' : '?') + 'page=' + page + (shift ? '&shift=' + shift : ''), { credentials: 'include', signal });
      const data = await response.json();
      if (signal.aborted) return;
      if (!data.success || !Array.isArray(data[key])) throw new Error();
      setList(now => {
        const before = page === 1 ? [] : now.items;
        // Something added since the last page shifts the list, so a row can arrive twice.
        const known = new Set(before.map(item => item._id));
        return { items: [...before, ...data[key].filter(item => !known.has(item._id))], total: data.pagination?.total ?? data[key].length, hasMore: !!data.pagination?.hasMore, page, shift, data: page === 1 ? data : now.data };
      });
      setStatus('ready');
    } catch {
      if (!signal.aborted) setStatus(page === 1 ? 'failed' : 'add-failed');
    }
  }

  useEffect(() => {
    load(1);
    return () => active.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only reads url and key
  }, [url, key, attempt]);

  return {
    ...list, status,
    setItems: update => setList(now => {
      const items = update(now.items);
      const change = items.length - now.items.length;
      return { ...now, items, total: now.total + change, shift: now.shift + change };
    }),
    setData: update => setList(now => ({ ...now, data: update(now.data) })),
    more: () => load(list.page + 1, list.shift),
    retry: () => setAttempt(n => n + 1),
  };
}

/** Follows a text field, but waits for a pause in typing. */
export function useSettled(value) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 300);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

export function LoadMore({ list, label }) {
  if (!list.hasMore) return null;
  return (
    <div className="load-more">
      {list.status === 'add-failed' && <p className="form-error" role="alert">We couldn’t load more. Please try again.</p>}
      <button type="button" className="ink-button outline-button" disabled={list.status === 'adding'} onClick={list.more}>{list.status === 'adding' ? 'Loading…' : label}</button>
    </div>
  );
}
