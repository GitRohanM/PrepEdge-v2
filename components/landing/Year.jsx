'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** This year. The page may have been built last year, so the browser corrects it (BUILD_YEAR is in next.config.js). */
export function Year() {
  return useSyncExternalStore(never, () => new Date().getFullYear(), () => Number(process.env.BUILD_YEAR));
}
