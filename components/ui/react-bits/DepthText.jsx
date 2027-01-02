'use client';

import { useEffect, useRef } from 'react';
import './DepthText.css';

const LAYERS = 8;
const side = Array.from({ length: LAYERS }, (_, i) => `calc(var(--x) * ${i + 1}) calc(var(--y) * ${i + 1}) 0 var(--side)`);
const wall = [2.2, 3].map(far => `calc(var(--x) * ${LAYERS * far}) calc(var(--y) * ${LAYERS * far}) ${far * 0.01}em #031c5a`);

/**
 * Letters with a side and a shadow, like the ones on the wall of the homepage. They turn a little with the mouse.
 * It is one normal text: the depth is drawn by its shadows, so nothing is there twice.
 * The idea and the movement come from DepthText of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function DepthText({ children }) {
  const text = useRef(null);

  useEffect(() => {
    const element = text.current;
    const moves = window.matchMedia?.('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (!moves?.matches) return;
    function turn({ clientX, clientY }) {
      const { left, top, width, height } = element.getBoundingClientRect();
      const reach = (distance, size) => Math.max(-1, Math.min(1, distance / size));
      element.style.setProperty('--turn-x', reach(clientX - left - width / 2, width));
      element.style.setProperty('--turn-y', reach(clientY - top - height / 2, height * 3));
    }
    // It listens only while the letters are on screen.
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      if (isIntersecting) window.addEventListener('pointermove', turn, { passive: true });
      else window.removeEventListener('pointermove', turn);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.removeEventListener('pointermove', turn);
    };
  }, []);

  return <span ref={text} className="depth-text" style={{ textShadow: [...side, ...wall].join(', ') }}>{children}</span>;
}
