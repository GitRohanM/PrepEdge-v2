'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import './PeekRating.css';

const WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/**
 * One to five stars. They rise toward the mouse, and a word says what the rating means. `value` is 0 until one is chosen.
 * Shortened from PeekRating of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function PeekRating({ value, onChange }) {
  const [peek, setPeek] = useState(0); // the star under the mouse
  const shown = peek || value;
  return (
    <fieldset className="peek-rating" onPointerLeave={() => setPeek(0)}>
      <legend className="sr-only">Rating</legend>
      {WORDS.map((word, i) => {
        const stars = i + 1;
        // The star under the mouse rises most, and the ones before it less and less.
        const lift = peek && stars <= peek ? Math.max(2, 8 - (peek - stars) * 2) : 0;
        return (
          <label key={word} data-lit={stars <= shown} data-chosen={stars === value} style={{ '--lift': -lift + 'px' }}
            onPointerEnter={event => { if (event.pointerType === 'mouse') setPeek(stars); }}>
            <input type="radio" name="rating" checked={value === stars} onChange={() => onChange(stars)} />
            <span className="sr-only">{stars} {stars === 1 ? 'star' : 'stars'}, {word.toLowerCase()}</span>
            {stars === shown && <b aria-hidden="true">{word}</b>}
            <span aria-hidden="true"><Star size={36} /></span>
          </label>
        );
      })}
    </fieldset>
  );
}
