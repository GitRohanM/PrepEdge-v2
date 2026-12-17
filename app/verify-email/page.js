'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AuthLayout } from '@/components/layout/AuthLayout';

function VerifyEmailContent() {
  const token = useSearchParams().get('token');
  useEffect(() => {
    // The verification route redirects to login with the verification result.
    if (token) window.location.replace('/api/auth/verify-email?token=' + encodeURIComponent(token));
  }, [token]);
  return (
    <AuthLayout title={token ? 'Verifying your email…' : 'Invalid verification link'}>
      {!token && <Link className="text-link" href="/login">Return to login to request a new link</Link>}
    </AuthLayout>
  );
}

export default function VerifyEmailPage() {
  return <Suspense><VerifyEmailContent /></Suspense>;
}
