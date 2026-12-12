'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';

const MenuI = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>;
const XI   = () => <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;

const NAV_LINKS = [
  { label: 'Features',     href: '/#features' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Pricing',      href: '/#pricing' },
  { label: 'Testimonials', href: '/#testimonials' },
  { label: 'FAQ',          href: '/#faq' },
  { label: 'Contact',      href: '/contact' },
];

export default function PublicNavbar({ transparentOnTop = false, activePage = '' }) {
  const [scrolled, setScrolled] = useState(!transparentOnTop);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!transparentOnTop) return;
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', fn);
    fn();
    return () => window.removeEventListener('scroll', fn);
  }, [transparentOnTop]);

  useEffect(() => {
    const fn = () => {
      const el = document.documentElement;
      const scrolled = el.scrollTop / (el.scrollHeight - el.clientHeight);
      setProgress(Math.min(scrolled * 100, 100));
    };
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

  const solid = scrolled || !transparentOnTop;

  return (
    <>
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
        height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 clamp(20px, 4vw, 52px)',
        background: solid ? (isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.97)') : (isDark ? 'rgba(10,10,20,0.4)' : 'rgba(10,10,20,0.2)'),
        backdropFilter: solid ? 'blur(24px)' : 'blur(10px)',
        WebkitBackdropFilter: solid ? 'blur(24px)' : 'blur(10px)',
        borderBottom: solid ? (isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)') : (isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(255,255,255,0.06)'),
        boxShadow: solid ? (isDark ? '0 4px 20px rgba(0,0,0,0.4)' : '0 1px 20px rgba(0,0,0,0.05)') : (isDark ? '0 4px 32px rgba(0,0,0,0.4)' : '0 4px 32px rgba(0,0,0,0.2)'),
        transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)',
      }}>

        {/* ── 3D Logo ── */}
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          {/* Logo mark */}
          <div style={{ position: 'relative', width: 38, height: 38, flexShrink: 0 }}>
            {/* Glow layer */}
            <div style={{
              position: 'absolute', inset: -3, borderRadius: 14,
              background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
              filter: 'blur(8px)',
              opacity: solid ? (isDark ? 0.35 : 0.55) : 0.75,
              transition: 'opacity 0.3s',
            }}/>
            {/* Face */}
            <img
              src="/logo-active.png?v=21"
              alt="PrepEdge Logo"
              className="logo-dark-fix"
              style={{
                position: 'relative', width: 38, height: 38, borderRadius: 12,
                objectFit: 'contain',
                boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
                transition: 'all 0.3s cubic-bezier(0.23,1,0.32,1)',
                transform: 'translateY(-2px)',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'scale(1.08) translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 18px rgba(59, 130, 246, 0.35)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'scale(1) translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.25)';
              }}
            />
          </div>

          {/* Wordmark */}
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
            <span style={{
              fontWeight: 900, fontSize: 17.5, letterSpacing: '-0.045em',
              color: solid ? (isDark ? 'white' : '#0f0f1a') : 'white',
              transition: 'color 0.3s',
              fontFamily: 'Inter, system-ui, sans-serif',
            }}>
              Prep
              <span style={{
                background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
              }}>Edge</span>
            </span>
            <span style={{
              fontSize: 8.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
              color: solid ? (isDark ? 'rgba(167,139,250,0.7)' : 'rgba(59,130,246,0.7)') : 'rgba(167,139,250,0.7)',
              marginTop: 1, transition: 'color 0.3s',
            }}>
              AI Interview Prep
            </span>
          </div>
        </Link>

        {/* Desktop links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 1 }} className="pnav-links">
          {NAV_LINKS.map(l => {
            const isActive = l.label === activePage;
            return (
              <Link key={l.label} href={l.href} style={{
                padding: '7px 13px', borderRadius: 8,
                color: isActive ? '#6c47ff' : solid ? (isDark ? 'rgba(255,255,255,0.8)' : '#6b7280') : 'rgba(255,255,255,0.8)',
                background: isActive ? (isDark ? 'rgba(108,71,255,0.2)' : '#f0ecff') : 'transparent',
                fontSize: 14, fontWeight: isActive ? 700 : 500,
                textDecoration: 'none', transition: 'all 0.15s',
              }}
                onMouseEnter={e => { if (!isActive) { e.currentTarget.style.color = solid ? (isDark ? 'white' : '#111827') : 'white'; e.currentTarget.style.background = solid ? (isDark ? 'rgba(255,255,255,0.1)' : '#f3f4f6') : 'rgba(255,255,255,0.12)'; } }}
                onMouseLeave={e => { if (!isActive) { e.currentTarget.style.color = solid ? (isDark ? 'rgba(255,255,255,0.8)' : '#6b7280') : 'rgba(255,255,255,0.8)'; e.currentTarget.style.background = 'transparent'; } }}>
                {l.label}
              </Link>
            );
          })}
        </div>

        {/* CTA */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Link href="/login"
            style={{ padding: '8px 16px', borderRadius: 9, color: solid ? (isDark ? 'rgba(255,255,255,0.85)' : '#374151') : 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: 600, textDecoration: 'none', transition: 'all 0.2s' }}
            className="pnav-login"
            onMouseEnter={e => { e.currentTarget.style.color = 'white'; }}
            onMouseLeave={e => { e.currentTarget.style.color = solid ? (isDark ? 'rgba(255,255,255,0.85)' : '#374151') : 'rgba(255,255,255,0.85)'; }}>
            Log in
          </Link>
          <Link href="/signup"
            style={{ padding: '9px 20px', borderRadius: 9, background: 'linear-gradient(135deg,#6c47ff,#8b5cf6)', color: 'white', fontSize: 14, fontWeight: 700, textDecoration: 'none', boxShadow: '0 4px 14px rgba(108,71,255,0.35)', transition: 'all 0.2s', whiteSpace: 'nowrap', backdropFilter: 'blur(8px)' }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(108,71,255,0.5)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 4px 14px rgba(108,71,255,0.35)'; }}>
            Get Started Free
          </Link>
          <button
            onClick={() => setMobileOpen(o => !o)}
            id="pnav-mob-btn"
            style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', color: solid ? (isDark ? 'white' : '#374151') : 'white', padding: 4 }}>
            {mobileOpen ? <XI /> : <MenuI />}
          </button>
        </div>

        {/* Scroll progress bar */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0,
          height: 2, borderRadius: 99,
          background: 'linear-gradient(90deg, #6c47ff, #a855f7, #ec4899)',
          width: `${progress}%`,
          transition: 'width 0.1s linear',
          opacity: progress > 2 ? 1 : 0,
        }}/>
      </nav>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div style={{ position: 'fixed', top: 64, left: 0, right: 0, zIndex: 999, background: 'rgba(10,10,28,0.96)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(108,71,255,0.2)', padding: '12px 20px 20px', boxShadow: '0 16px 48px rgba(0,0,0,0.4)' }}>
          {NAV_LINKS.map(l => (
            <Link key={l.label} href={l.href} onClick={() => setMobileOpen(false)}
              style={{ display: 'block', padding: '12px 14px', borderRadius: 8, color: l.label === activePage ? '#c4b5fd' : 'rgba(255,255,255,0.75)', fontSize: 15, fontWeight: l.label === activePage ? 700 : 500, textDecoration: 'none', transition: 'all 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(108,71,255,0.12)'; e.currentTarget.style.color = 'white'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = l.label === activePage ? '#c4b5fd' : 'rgba(255,255,255,0.75)'; }}>
              {l.label}
            </Link>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <Link href="/login" style={{ flex: 1, padding: '10px', textAlign: 'center', borderRadius: 10, border: '1.5px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.85)', fontWeight: 600, fontSize: 14, textDecoration: 'none', background: 'rgba(255,255,255,0.05)' }}>Log in</Link>
            <Link href="/signup" style={{ flex: 1, padding: '10px', textAlign: 'center', borderRadius: 10, background: 'linear-gradient(135deg,#6c47ff,#8b5cf6)', color: 'white', fontWeight: 700, fontSize: 14, textDecoration: 'none', boxShadow: '0 4px 12px rgba(108,71,255,0.4)' }}>Get Started</Link>
          </div>
        </div>
      )}

      <style suppressHydrationWarning>{`
        #pnav-mob-btn { display: none; }
        @media (max-width: 800px) {
          #pnav-mob-btn { display: flex !important; }
          .pnav-links, .pnav-login { display: none !important; }
        }
      `}</style>
    </>
  );
}
