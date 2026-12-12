'use client';
import { useEffect } from 'react';
export default function ErrorPage({ error, reset }) {
  useEffect(() => { console.error('[PrepEdge Error]', error); }, [error]);
  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', background:'#08080f', fontFamily:"'Inter',system-ui,sans-serif", padding:24, textAlign:'center' }}>
      <div style={{ fontSize:56, marginBottom:20 }}>⚠️</div>
      <h1 style={{ fontSize:24, fontWeight:800, color:'white', letterSpacing:'-0.03em', marginBottom:10 }}>Something went wrong</h1>
      <p style={{ color:'rgba(255,255,255,0.35)', fontSize:15, maxWidth:400, margin:'0 auto 32px', lineHeight:1.75 }}>An unexpected error occurred. Try again — if the issue persists, contact support.</p>
      <div style={{ display:'flex', gap:12, flexWrap:'wrap', justifyContent:'center' }}>
        <button onClick={()=>reset()} style={{ padding:'12px 28px', borderRadius:12, background:'linear-gradient(135deg,#7c3aed,#4f46e5)', color:'white', fontWeight:700, fontSize:14, border:'none', cursor:'pointer', boxShadow:'0 6px 24px rgba(124,58,237,0.35)', fontFamily:'inherit' }}>Try Again</button>
        <a href="/" style={{ padding:'12px 28px', borderRadius:12, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', color:'rgba(255,255,255,0.7)', fontWeight:600, fontSize:14, textDecoration:'none' }}>Go Home</a>
      </div>
    </div>
  );
}
