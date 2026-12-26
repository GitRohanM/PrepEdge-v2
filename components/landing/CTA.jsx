import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DEMO_LINK } from '@/lib/demo/mode';

export function RoomActions({ dashboardHref, onSeat, seatRef }) {
  const primary = 'ink-button light-button';
  return (
    <div className="room-start">
      {dashboardHref ? (
        <Link className={primary} href={dashboardHref}>Go to dashboard <ArrowRight size={18} aria-hidden="true" /></Link>
      ) : DEMO_LINK && (
        <a className={primary} href={DEMO_LINK}>Try the demo <ArrowRight size={18} aria-hidden="true" /></a>
      )}
      <button type="button" ref={seatRef} className={dashboardHref || DEMO_LINK ? 'room-preview' : primary} onClick={onSeat}>
        Preview 3 questions
      </button>
    </div>
  );
}

export function CTA({ dashboardHref, onSeat }) {
  return (
    <section className="empty-chair" aria-labelledby="chair-title">
      <div className="wrap">
        <h2 id="chair-title">The chair is empty.</h2>
        <RoomActions dashboardHref={dashboardHref} onSeat={onSeat} />
      </div>
    </section>
  );
}
