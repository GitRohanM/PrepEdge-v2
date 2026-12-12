'use client';
import { useRef, useCallback } from 'react';

export default function TiltCard({ children, className = '', style = {}, maxTilt = 12, scale = 1.02, glare = true, disabled = false }) {
  const ref = useRef(null);

  const handleMove = useCallback((e) => {
    if (disabled || !ref.current) return;
    // Disable on touch/mobile if prefer-reduced-motion
    if (window.matchMedia('(max-width: 768px)').matches) return;

    const card = ref.current;
    const rect = card.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (e.clientX - cx) / (rect.width / 2);
    const dy = (e.clientY - cy) / (rect.height / 2);
    const rotX = -dy * maxTilt;
    const rotY =  dx * maxTilt;

    card.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${scale})`;
    card.style.transition = 'transform 0.1s ease';

    // Glare effect
    const glareEl = card.querySelector('.tilt-glare');
    if (glare && glareEl) {
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      glareEl.style.background = `linear-gradient(${angle}deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 60%)`;
      glareEl.style.opacity = Math.min(Math.sqrt(dx*dx + dy*dy), 0.4).toString();
    }
  }, [disabled, maxTilt, scale, glare]);

  const handleLeave = useCallback(() => {
    if (!ref.current) return;
    ref.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)';
    ref.current.style.transition = 'transform 0.5s ease';
    const glareEl = ref.current.querySelector('.tilt-glare');
    if (glare && glareEl) glareEl.style.opacity = '0';
  }, [glare]);

  return (
    <div
      ref={ref}
      className={`tilt-card ${className}`}
      style={{ ...style, position: 'relative', transformStyle: 'preserve-3d', willChange: 'transform' }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {glare && (
        <div
          className="tilt-glare"
          style={{
            position: 'absolute', inset: 0, borderRadius: 'inherit',
            opacity: 0, pointerEvents: 'none', zIndex: 9,
            transition: 'opacity 0.3s ease',
          }}
        />
      )}
      {children}
    </div>
  );
}
