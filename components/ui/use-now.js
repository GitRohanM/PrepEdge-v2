'use client';

import { useCallback, useEffect, useState } from 'react';

/** The current time, kept fresh so countdowns and past sessions update on an open page. */
export function useClock() {
  const [now, setNow] = useState(() => Date.now());
  const refresh = useCallback(() => setNow(Date.now()), []);
  useEffect(() => {
    // Booking times have minute precision. Tick on the clock boundary, even on a page opened mid-minute.
    let timer;
    function schedule() {
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, 30000 - Date.now() % 30000);
    }
    schedule();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh]);
  return { now, refresh };
}

export function useNow() {
  return useClock().now;
}
