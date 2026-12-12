'use client';
import Link from 'next/link';
import LogoIcon from './logo-icon';

/**
 * Shared PrepEdge logo — flat mark + wordmark.
 * Props:
 *   dark   (bool)   — white wordmark for dark backgrounds (default false → dark text)
 *   size   (number) — logo mark size in px (default 38)
 *   href   (string) — link destination (default "/")
 *   noLink (bool)   — render without <Link> wrapper
 */
export default function LogoMark({ dark = false, size = 40, href = '/', noLink = false }) {
  const mark = (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.26, textDecoration: 'none' }}>
      {/* logo box */}
      <LogoIcon size={size} />

      {/* Wordmark */}
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <span style={{
          fontWeight: 900,
          fontSize: size * 0.47,
          letterSpacing: '-0.045em',
          color: dark ? 'white' : '#0f0f1a',
          transition: 'color 0.3s',
          fontFamily: "'Inter', system-ui, sans-serif",
        }}>
          Prep<span style={{
            background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>Edge</span>
        </span>
        <span style={{
          fontSize: size * 0.22,
          fontWeight: 700,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: dark ? 'rgba(167,139,250,0.7)' : 'rgba(59,130,246,0.6)',
          marginTop: 1,
          transition: 'color 0.3s',
        }}>
          AI Interview Prep
        </span>
      </div>
    </div>
  );

  if (noLink) return mark;

  return (
    <Link href={href} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
      {mark}
    </Link>
  );
}

