'use client';

import { useEffect, useState } from 'react';
import './LatticeLoader.css';

// The light runs clockwise around the eight outer dots. The middle one stays dim.
const ORBIT = [0, 1, 2, 7, null, 3, 6, 5, 4];
const STEP = 108, CYCLE = 864; // milliseconds

/**
 * A wait for the AI: moving dots, what is happening, and the seconds so far.
 * Only the label is read out, so put it in a `role="status"` or a button.
 * Shortened from LatticeLoader of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function LatticeLoader({ label }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const clock = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => clearInterval(clock);
  }, []);

  return (
    <span className="lattice-loader">
      <span className="lattice-dots" aria-hidden="true">
        {ORBIT.map((place, i) => <i key={i} style={place === null ? undefined : { animationDelay: place * STEP - CYCLE + 'ms' }} />)}
      </span>
      <span>{label}</span>
      {/* A quick answer needs no clock. */}
      {seconds > 0 && <span className="lattice-time" aria-hidden="true">{seconds}s</span>}
    </span>
  );
}
