'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import './FuseButton.css';

const DOUBLE_CLICK = 400; // milliseconds in which a second click is not an “Undo”

/**
 * A button for something that can't be taken back. It waits a few seconds first, and meanwhile it says Undo.
 * `onCommit` does the work once the time is up, or at once when somebody leaves the page, because they did ask for it.
 * With `seconds={0}` there is no wait. `name` completes the sentence for screen readers, such as “10:00 AM”.
 * Shortened from FuseButton of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function FuseButton({ label, busyLabel, name, seconds = 6, onCommit }) {
  const [phase, setPhase] = useState('idle'); // idle, armed or busy
  const [left, setLeft] = useState(seconds);
  const armedAt = useRef(0); // 0 while nothing waits

  async function commit() {
    armedAt.current = 0;
    setPhase('busy');
    await onCommit();
    setPhase('idle'); // still here only if it failed
  }
  const finish = useEffectEvent(() => { if (armedAt.current) commit(); });

  useEffect(() => {
    if (phase !== 'armed') return;
    const clock = setInterval(() => {
      const rest = Math.ceil(seconds - (Date.now() - armedAt.current) / 1000);
      if (rest > 0) setLeft(rest);
      else finish();
    }, 100);
    return () => clearInterval(clock);
  }, [phase, seconds]);

  // Another page of the app, or a closed tab
  useEffect(() => {
    const leave = () => finish();
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);

  function click() {
    if (phase === 'idle' && !seconds) return commit();
    if (phase === 'idle') {
      armedAt.current = Date.now();
      setLeft(seconds);
      setPhase('armed');
    } else if (phase === 'armed' && Date.now() - armedAt.current > DOUBLE_CLICK) {
      armedAt.current = 0;
      setPhase('idle');
    }
  }

  return <>
    <button type="button" className="fuse-button" data-phase={phase} disabled={phase === 'busy'} onClick={click}
      aria-label={(phase === 'armed' ? 'Undo: ' + label.toLowerCase() : label) + ' ' + name}>
      {phase === 'armed' ? <>
        <span className="fuse-clock" aria-hidden="true">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" /><circle cx="12" cy="12" r="10.5" pathLength="1" style={{ animationDuration: seconds + 's' }} /></svg>{left}
        </span>Undo
      </> : phase === 'busy' ? busyLabel : label}
    </button>
    <span className="sr-only" role="status">{phase === 'armed' && `You have ${seconds} seconds to undo.`}</span>
  </>;
}
