'use client';

import { useEffect, useState } from 'react';

// Keep the formatted value stable for screen readers and preserve units and precision.
export function CountUp({ value }) {
  const label = String(value ?? '—');
  const [frame, setFrame] = useState(null);

  useEffect(() => {
    const parts = /^([+₹-]?)(\d[\d,]*(?:\.\d+)?)(%?)$/.exec(label);
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    setFrame(null);
    if (!parts || preference?.matches) return;

    const [, prefix, digits, suffix] = parts;
    const number = Number(digits.replaceAll(',', ''));
    if (!number || !Number.isFinite(number)) return;
    const places = digits.split('.')[1]?.length ?? 0;
    const format = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: digits.includes(','),
    });
    let request;
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 550));
      if (t === 1 || preference?.matches) {
        setFrame(null);
        return;
      }
      setFrame({ label, text: prefix + format.format(number * (1 - (1 - t) ** 3)) + suffix });
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [label]);

  return (
    <span className="tabular-nums">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{frame?.label === label ? frame.text : label}</span>
    </span>
  );
}
