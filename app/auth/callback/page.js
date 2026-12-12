'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';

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
          const dest = data.user?.isAdmin          ? '/admin'
                     : data.user?.accountType === 'interviewer' ? '/interviewer'
                     : data.user?.accountType === 'company'     ? '/company'
                     : '/dashboard';
          router.replace(dest);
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
            const dest = data2.user?.isAdmin ? '/admin'
                       : data2.user?.accountType === 'interviewer' ? '/interviewer'
                       : data2.user?.accountType === 'company'     ? '/company'
                       : '/dashboard';
            router.replace(dest);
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

  return (
    <div style={{
      minHeight:'100vh', display:'flex', flexDirection:'column',
      alignItems:'center', justifyContent:'center',
      fontFamily:"'Inter',system-ui,sans-serif", background:'#f9fafb', gap:16,
    }}>
      {!error && (
        <div style={{
          width:40, height:40, border:'3px solid rgba(59,130,246,0.1)',
          borderTop:'3px solid #3b82f6', borderRadius:'50%',
          animation:'spin 0.8s linear infinite',
        }}/>
      )}
      {error ? (
        <>
          <div style={{fontSize:40}}>⚠️</div>
          <p style={{color:'#ef4444', fontSize:15, fontWeight:600}}>{error}</p>
          <p style={{color:'#9ca3af', fontSize:13}}>Redirecting to login…</p>
        </>
      ) : (
        <>
          <img
            src="/logo-active.png?v=21"
            alt="PrepEdge Logo"
            className="logo-dark-fix"
            style={{
              width: 32,
              height: 32,
              objectFit: 'contain',
              flexShrink: 0,
              transform: 'translateY(-2px)',
              transition: 'filter 0.3s ease',
            }}
          />
          <p style={{color:'#374151', fontSize:15, fontWeight:600}}>{status}</p>
          <p style={{color:'#9ca3af', fontSize:13}}>Please wait…</p>
        </>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
