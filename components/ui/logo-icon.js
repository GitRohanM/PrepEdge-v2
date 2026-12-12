import { Sparkles } from 'lucide-react';

export default function LogoIcon({ size = 40, radius, className = '' }) {
  const calculatedRadius = radius !== undefined ? radius : Math.round(size * 0.22);

  return (
    <img
      src="/logo-active.png?v=21"
      alt="PrepEdge Logo"
      className={`logo-dark-fix ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: calculatedRadius,
        objectFit: 'contain',
        flexShrink: 0,
        transform: 'translateY(-2px)',
        transition: 'filter 0.3s ease',
      }}
    />
  );
}
