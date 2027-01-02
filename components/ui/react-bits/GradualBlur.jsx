'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import './GradualBlur.css';

/**
 * A soft lower edge for a list that scrolls, which says that there is more below. It fades away near the end.
 * `pane` is the ref of the list. Both sit in an element with `position: relative`.
 * Shortened from GradualBlur of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function GradualBlur({ pane }) {
  const edge = useRef(null);

  function update() {
    const { scrollHeight, clientHeight, scrollTop } = pane.current;
    edge.current.style.opacity = Math.max(0, Math.min(1, (scrollHeight - clientHeight - scrollTop) / edge.current.offsetHeight || 0));
  }
  useLayoutEffect(update); // after every change of the list, such as a new piece of a reply
  useEffect(() => {
    const list = pane.current;
    const sizes = new ResizeObserver(update);
    sizes.observe(list);
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      sizes.disconnect();
      list.removeEventListener('scroll', update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `update` reads only refs
  }, [pane]);

  return <div ref={edge} className="gradual-blur" aria-hidden="true"><i /><i /><i /></div>;
}
