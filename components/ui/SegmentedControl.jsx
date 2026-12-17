'use client';

import { useId } from 'react';

export default function SegmentedControl({ options, value, onChange, ariaLabel }) {
  const group = useId();
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="segments">
      {options.map(option => (
        <label key={option.value}>
          <input type="radio" name={group} value={option.value} checked={option.value === value}
            onChange={() => onChange(option.value)} className="sr-only" />
          <span>{option.icon}{option.label}</span>
        </label>
      ))}
    </div>
  );
}
