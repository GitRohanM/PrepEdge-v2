'use client';

import { Suspense, useLayoutEffect } from 'react';
import { useSearchParams } from 'next/navigation';

function Read({ onRead }) {
  const query = useSearchParams().toString();
  // Before the browser paints, so that a page opened by a link doesn't jump.
  useLayoutEffect(() => { onRead(new URLSearchParams(query)); }, [query, onRead]);
  return null;
}

/**
 * Passes on the part of the address after "?". `onRead` must stay the same function, such as a state setter.
 * Public pages are built once for everybody, when no address is known. A page that calls useSearchParams itself would
 * be built empty, with only a loading sign. Here just this part waits for the browser.
 */
export const AddressParams = ({ onRead }) => <Suspense><Read onRead={onRead} /></Suspense>;
