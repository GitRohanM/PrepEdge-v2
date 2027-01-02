'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './WarmTooltip.css';

const WAIT = 350, WARM = 400; // milliseconds

/**
 * Names for icons, to their right. Everything inside with a `data-tip` gets one. The first name waits a moment,
 * and while one is open, or was just now, the others come at once. The icons need their own names for screen readers.
 * Shortened from WarmTooltip of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function WarmTooltip({ children }) {
  const [tip, setTip] = useState(null); // { text, x, y }
  const icon = useRef(null);
  const timer = useRef(null);
  const closed = useRef(-Infinity);

  function hide() {
    clearTimeout(timer.current);
    if (tip) closed.current = Date.now();
    icon.current = null;
    setTip(null);
  }

  function show(target, atOnce) {
    const next = target.closest('[data-tip]');
    if (next === icon.current) return;
    if (!next) return hide();
    clearTimeout(timer.current);
    icon.current = next;
    const open = () => {
      const { right, top, height } = next.getBoundingClientRect();
      setTip({ text: next.dataset.tip, x: right + 12, y: top + height / 2 });
    };
    if (atOnce || tip || Date.now() - closed.current < WARM) open();
    else timer.current = setTimeout(open, WAIT);
  }

  useEffect(() => () => clearTimeout(timer.current), []);
  const visible = Boolean(tip);
  useEffect(() => {
    if (!visible) return;
    const close = event => { if (event.key === 'Escape') setTip(null); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [visible]);

  return (
    <div className="contents" onPointerOver={event => { if (event.pointerType === 'mouse') show(event.target); }} onPointerLeave={hide} onPointerDown={hide}
      onFocus={event => { if (event.target.matches(':focus-visible')) show(event.target, true); }} onBlur={hide} onScrollCapture={hide}>
      {children}
      {/* Outside the sidebar, which would cut it off. */}
      {tip && createPortal(<span className="warm-tooltip" aria-hidden="true" style={{ transform: `translate(${tip.x}px, ${tip.y}px) translateY(-50%)` }}>{tip.text}</span>, document.body)}
    </div>
  );
}
