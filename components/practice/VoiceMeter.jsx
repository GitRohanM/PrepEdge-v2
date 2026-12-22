'use client';

import { useEffect, useRef } from 'react';

const BARS = 48;

/** Yellow bars that follow the student's real voice. They stay flat for people who prefer less motion. */
export function VoiceMeter({ live, level }) {
  const meter = useRef(null);

  useEffect(() => {
    const bars = [...meter.current.children];
    const flat = () => bars.forEach(bar => { bar.style.transform = ''; });
    if (!live || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return flat();
    const heights = Array(BARS).fill(0);
    const clock = setInterval(() => {
      heights.shift();
      heights.push(level());
      bars.forEach((bar, i) => { bar.style.transform = `scaleY(${0.08 + heights[i] * 0.92})`; });
    }, 70);
    return () => clearInterval(clock);
  }, [live, level]);

  return <div ref={meter} className="voice-meter" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</div>;
}
