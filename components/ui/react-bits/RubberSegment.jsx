'use client';

import { useLayoutEffect, useRef } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import './RubberSegment.css';

const DRAG_STARTS = 5; // pixels, so that a click with a shaky hand stays a click

/**
 * A choice between a few things, with a thumb that slides to the chosen one and can be dragged.
 * `items` holds [value, label] pairs. Add the class "on-blue" on a blue background.
 * Shortened from RubberSegment of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function RubberSegment({ items, value, onChange, label, className = '' }) {
  const still = useReducedMotion();
  const track = useRef(null);
  const drag = useRef(null);
  const left = useMotionValue(0);
  const right = useMotionValue(0);
  const clipPath = useTransform([left, right], ([from, to]) => `inset(0 calc(100% - ${to}px) 0 ${from}px round 4px)`);
  const chosen = items.findIndex(([name]) => name === value);

  const edges = index => {
    const { offsetLeft, offsetWidth } = track.current.querySelectorAll('button')[index];
    return [offsetLeft, offsetLeft + offsetWidth];
  };

  function slide(index) {
    const [from, to] = edges(index);
    const quick = { type: 'spring', visualDuration: 0.16, bounce: 0 };
    const slow = { type: 'spring', visualDuration: 0.3, bounce: 0.15 };
    // The front edge arrives first, which stretches the thumb like rubber.
    const forward = from > left.get();
    if (still) {
      left.jump(from);
      right.jump(to);
    } else {
      animate(left, from, forward ? slow : quick);
      animate(right, to, forward ? quick : slow);
    }
  }

  const placed = useRef(false);
  useLayoutEffect(() => {
    if (placed.current) slide(chosen);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new choice moves the thumb
  }, [chosen]);

  // The first place, and after every change of size, without sliding.
  useLayoutEffect(() => {
    const element = track.current;
    function place() {
      const [from, to] = edges(chosen);
      left.jump(from);
      right.jump(to);
      placed.current = true;
      element.dataset.placed = '';
    }
    if (!placed.current) place();
    let width;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (width !== undefined && contentRect.width !== width) place();
      width = contentRect.width;
    });
    observer.observe(element);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `place` needs nothing else that changes
  }, [chosen]);

  function down(event) {
    const x = event.clientX - track.current.getBoundingClientRect().left - track.current.clientLeft;
    const onThumb = event.button === 0 && x >= left.get() && x <= right.get();
    drag.current = onThumb ? { x, from: left.get(), width: right.get() - left.get(), moving: false } : null;
  }

  function move(event) {
    const held = drag.current;
    if (!held) return;
    const by = event.clientX - track.current.getBoundingClientRect().left - track.current.clientLeft - held.x;
    if (!held.moving) {
      if (Math.abs(by) < DRAG_STARTS) return;
      held.moving = true;
      track.current.setPointerCapture(event.pointerId);
    }
    const from = Math.max(0, Math.min(track.current.clientWidth - held.width, held.from + by));
    left.jump(from);
    right.jump(from + held.width);
  }

  function up(event) {
    const held = drag.current;
    if (!held?.moving) return void (drag.current = null);
    const middle = (left.get() + right.get()) / 2;
    const away = items.map((_, index) => Math.abs(edges(index)[0] + edges(index)[1] - 2 * middle));
    const nearest = event.type === 'pointerup' ? away.indexOf(Math.min(...away)) : chosen;
    if (nearest === chosen) slide(chosen);
    else onChange(items[nearest][0]);
    setTimeout(() => { drag.current = null; }); // after the click that ends a drag
  }

  return (
    <div ref={track} className={`rubber-segment ${className}`.trim()} role="group" aria-label={label}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClickCapture={event => { if (drag.current?.moving) event.stopPropagation(); }}>
      <motion.span className="rubber-thumb" aria-hidden="true" style={{ clipPath }} />
      {items.map(([name, text]) => (
        <button type="button" key={name} aria-pressed={name === value} onClick={() => onChange(name)}>{text}</button>
      ))}
    </div>
  );
}
