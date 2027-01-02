'use client';

import { useEffect, useEffectEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import './FoldSend.css';

// The same three lines as a flat sheet, half folded and as a plane.
const SHEET = ['M4 12 Q2 11 4 10.4 L26 3.8 Q29 3 28 6 L21 28 Q20.4 30 19.3 28 L14 18 Q13.8 17.5 13.2 17.2 Z', 'M14 18 L27.5 4.5', 'M14 18 L14 18 L14 18'];
const HALF = ['M4 11 Q2 10 4 10 L28 9 Q30 9 28 11 L9 23 Q7 24 8 22 L12 16 Q12.5 15 11 14.5 Z', 'M12 15 L28 10', 'M12 15 L9 22 L15 18'];
const PLANE = ['M4 9 Q2 7 5 7.4 L29 11 Q31 11.4 29 13 L9 27 Q7 28 8 26 L11 16 Q11.2 15.4 10.5 15 Z', 'M11 15.5 L29 12', 'M11 15.5 L16 22 L17 14.5'];
const FLIGHT = 620; // milliseconds, as in the CSS

/**
 * The submit button of a form. Its paper folds into a plane while `state` is “sending” and takes off when it is “sent”.
 * `onGone` is called when the plane has left. For people who prefer less motion that is at once.
 * Shortened from FoldSend of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function FoldSend({ state, labels, onGone }) {
  const still = useReducedMotion();
  const gone = useEffectEvent(() => onGone());
  useEffect(() => {
    if (state !== 'sent') return;
    const timer = setTimeout(gone, still ? 0 : FLIGHT);
    return () => clearTimeout(timer);
  }, [state, still]);

  const ready = state === 'ready';
  return (
    <button type="submit" className="ink-button fold-send" data-state={state} disabled={!ready}>
      <span aria-hidden="true">
        <svg viewBox="0 0 32 32">
          {SHEET.map((sheet, i) => (
            <motion.path key={i} initial={false} animate={{ d: ready || still ? sheet : [sheet, HALF[i], PLANE[i]] }} transition={{ duration: ready || still ? 0 : 0.45, ease: 'easeInOut' }} />
          ))}
        </svg>
      </span>
      {labels[state]}
    </button>
  );
}
