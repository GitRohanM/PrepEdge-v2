'use client';

import { useEffect, useRef } from 'react';

const BARS = 48;

/**
 * Yellow bars that follow the student's real voice. People who prefer less motion get a
 * volume bar that fills in place, because everyone needs to see that the microphone hears them.
 */
export function VoiceMeter({ live, level }) {
  const meter = useRef(null);

  useEffect(() => {
    const bars = [...meter.current.children];
    bars.forEach(bar => { bar.style.transform = ''; });
    if (!live) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      const clock = setInterval(() => {
        const filled = Math.round(level() * BARS);
        bars.forEach((bar, i) => { bar.style.transform = i < filled ? 'scaleY(.5)' : ''; });
      }, 250);
      return () => clearInterval(clock);
    }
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
