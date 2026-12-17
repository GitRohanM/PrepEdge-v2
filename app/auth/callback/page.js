'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/ui/logo';
import { dashboardPath } from '@/lib/dashboard-path';

export default function OAuthCallback() {
  const router = useRouter();
  const [status, setStatus] = useState('Completing sign in…');
  const [error, setError]   = useState('');

  useEffect(() => {
    const complete = async () => {
      // Small delay to ensure NextAuth session cookie is set
      await new Promise(r => setTimeout(r, 600));
      
      try {
        const res  = await fetch('/api/auth/oauth-session', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        const data = await res.json();

        if (data.success) {
          localStorage.setItem('user', JSON.stringify(data.user));
          router.replace(dashboardPath(data.user));
        } else {
          // Retry once after another delay (session may still be setting)
          setStatus('Verifying session…');
          await new Promise(r => setTimeout(r, 1200));
          
          const res2  = await fetch('/api/auth/oauth-session', {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
          });
          const data2 = await res2.json();
          
          if (data2.success) {
            localStorage.setItem('user', JSON.stringify(data2.user));
            router.replace(dashboardPath(data2.user));
          } else {
            setError(data2.message || 'Sign in failed');
            setTimeout(() => router.replace('/login?error=oauth_failed'), 2500);
          }
        }
      } catch (err) {
        setError(err.message);
        setTimeout(() => router.replace('/login?error=oauth_failed'), 2500);
      }
    };
    complete();
  }, [router]);

  return <main className="status-page" role="status"><Logo noLink /><p>{error || status}</p></main>;
}
