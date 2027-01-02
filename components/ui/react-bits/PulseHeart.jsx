'use client';

import { useState } from 'react';
import './PulseHeart.css';

/**
 * A vote with a count. The icon shrinks to a dot and beats back in its new color, while the number rolls up or down.
 * It moves only after a change, never when the page opens. `children` is the icon.
 * Shortened from PulseHeart of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function PulseHeart({ label, count, voted, onClick, children }) {
  const [shown, setShown] = useState({ count, voted });
  const [turn, setTurn] = useState({ beat: 0, roll: 0, up: true }); // a new number starts an animation again
  if (shown.count !== count || shown.voted !== voted) {
    setShown({ count, voted });
    setTurn(({ beat, roll, up }) => ({
      beat: beat + (shown.voted !== voted), roll: roll + (shown.count !== count), up: shown.count === count ? up : count > shown.count,
    }));
  }
  return (
    <button type="button" className="pulse-heart" aria-pressed={voted} aria-label={`${label}, ${count}`} onClick={onClick}>
      <span key={'beat' + turn.beat} className={turn.beat ? 'pulse-icon is-beating' : 'pulse-icon'}>{children}</span>
      {label} <b><span key={turn.roll} className={turn.roll ? 'is-rolling' : undefined} style={{ '--from': turn.up ? '.9em' : '-.9em' }}>{count}</span></b>
    </button>
  );
}
