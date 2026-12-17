'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import Logo from '@/components/ui/logo';

export default function ErrorPage({ error, reset }) {
  useEffect(() => { console.error('[PrepEdge Error]', error); }, [error]);
  return <main className="status-page"><Logo />
    <h1 className="public-title">Something went wrong</h1>
    <p>Try again or <Link href="/contact" className="text-link">contact support</Link> if this keeps happening.</p>
    <button className="ink-button" onClick={reset}>Try again</button>
  </main>;
}
