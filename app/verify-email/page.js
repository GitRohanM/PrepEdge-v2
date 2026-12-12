'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import LogoMark from '@/components/ui/logo';

const ParticleBackground = dynamic(() => import('@/components/3d/ParticleBackground'), { ssr: false });

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const [status, setStatus]   = useState('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) { setStatus('error'); setMessage('No verification token found.'); return; }
    fetch(`/api/auth/verify-email?token=${token}`)
      .then(r => { if (r.redirected || r.ok) setStatus('success'); else return r.json().then(d => { setStatus('error'); setMessage(d.message); }); })
      .catch(() => { setStatus('error'); setMessage('Something went wrong. Please try again.'); });
  }, [searchParams]);

  const states = {
    verifying: { icon:'⏳', title:'Verifying your email...', sub:'Please wait a moment.',                              color:'#a78bfa', bg:'rgba(108,71,255,0.2)',  border:'rgba(108,71,255,0.35)' },
    success:   { icon:'✅', title:'Email Verified!',         sub:'Your email has been verified. You can now log in.', color:'#4ade80', bg:'rgba(34,197,94,0.15)',  border:'rgba(34,197,94,0.35)'  },
    error:     { icon:'❌', title:'Verification Failed',     sub: message || 'The link may have expired.',            color:'#fca5a5', bg:'rgba(239,68,68,0.12)',  border:'rgba(239,68,68,0.3)'   },
  };

  const s = states[status];

  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'linear-gradient(145deg,#07091a 0%,#0f0a24 50%,#07091a 100%)', padding:24, fontFamily:"'Inter',system-ui,sans-serif", position:'relative', overflow:'hidden' }}>
      <ParticleBackground color="108,71,255" particleCount={38} speed={0.3}/>
      <div style={{ position:'absolute', top:'-15%', left:'20%', width:500, height:500, borderRadius:'50%', background:'radial-gradient(circle,rgba(108,71,255,0.18) 0%,transparent 65%)', pointerEvents:'none' }}/>
      <div style={{ position:'absolute', bottom:'-10%', right:'10%', width:380, height:380, borderRadius:'50%', background:'radial-gradient(circle,rgba(168,85,247,0.1) 0%,transparent 65%)', pointerEvents:'none' }}/>
      <div style={{ position:'absolute', inset:0, backgroundImage:'radial-gradient(rgba(255,255,255,0.025) 1px,transparent 1px)', backgroundSize:'32px 32px', pointerEvents:'none' }}/>

      <div style={{ width:'100%', maxWidth:420, textAlign:'center', position:'relative', zIndex:2 }}>
        <div style={{ marginBottom:36 }}>
          <LogoMark dark size={36}/>
        </div>

        <div style={{ background:'rgba(255,255,255,0.05)', backdropFilter:'blur(24px)', WebkitBackdropFilter:'blur(24px)', borderRadius:24, padding:'44px 32px', boxShadow:'0 24px 64px rgba(0,0,0,0.5)', border:'1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ width:76, height:76, borderRadius:'50%', background:s.bg, border:`1px solid ${s.border}`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:34, margin:'0 auto 22px', boxShadow:`0 0 24px ${s.color}44` }}>
            {s.icon}
          </div>
          <h2 style={{ fontSize:24, fontWeight:900, color:'white', letterSpacing:'-0.03em', marginBottom:10, textShadow:'0 0 20px rgba(167,139,250,0.2)' }}>{s.title}</h2>
          <p style={{ color:'rgba(255,255,255,0.45)', fontSize:15, lineHeight:1.72, marginBottom:28 }}>{s.sub}</p>

          {status === 'success' && (
            <Link href="/login?verified=true" style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', height:50, width:'100%', borderRadius:13, background:'linear-gradient(135deg,#6c47ff,#a855f7)', color:'white', fontWeight:700, fontSize:15, textDecoration:'none', boxShadow:'0 8px 24px rgba(108,71,255,0.4)' }}>
              Go to Login →
            </Link>
          )}
          {status === 'error' && (
            <Link href="/signup" style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', height:50, width:'100%', borderRadius:13, background:'linear-gradient(135deg,#6c47ff,#a855f7)', color:'white', fontWeight:700, fontSize:15, textDecoration:'none', boxShadow:'0 8px 24px rgba(108,71,255,0.4)' }}>
              Sign Up Again →
            </Link>
          )}
          {status === 'verifying' && (
            <div style={{ display:'flex', justifyContent:'center', gap:6 }}>
              {[0,1,2].map(i => <div key={i} style={{ width:8, height:8, borderRadius:'50%', background:'#6c47ff', animation:`blink 1.2s ${i*0.2}s ease-in-out infinite` }}/>)}
            </div>
          )}
        </div>

        <p style={{ marginTop:22, fontSize:13.5, color:'rgba(255,255,255,0.35)' }}>
          <Link href="/login" style={{ color:'#c4b5fd', fontWeight:700, textDecoration:'none' }}>← Back to login</Link>
        </p>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'#07091a', color:'#c4b5fd', fontSize:15 }}>Verifying…</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
