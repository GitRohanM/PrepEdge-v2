'use client';

import { useEffect } from 'react';
import Logo from '@/components/ui/logo';
import { MainSiteLink } from '@/components/ui/main-site-link';

export default function ErrorPage({ error, reset }) {
  useEffect(() => {
    console.error('[PrepEdge Error]', error);
    // An open page from before an update can miss a file. "Try again" loads the new version, so nothing is broken.
    if (/chunk|dynamically imported module/i.test(error?.name + ' ' + error?.message)) return;
    // The address without its query, because that can hold somebody's search or a code.
    fetch('/api/errors', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: window.location.pathname, message: String(error?.message || ''), digest: error?.digest }),
    }).catch(() => {});
  }, [error]);
  return <main className="status-page"><Logo />
    <h1 className="public-title">Something went wrong</h1>
    <p>Try again or <MainSiteLink href="/contact" className="text-link">contact support</MainSiteLink> if this keeps happening.</p>
    <button className="ink-button" onClick={reset}>Try again</button>
  </main>;
}
