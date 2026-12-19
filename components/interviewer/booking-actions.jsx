import { useState } from 'react';
import Link from 'next/link';
import { Check, CheckCircle2, Link2, Video, X } from 'lucide-react';
import { bookingStatus, meetingUrl } from '@/lib/interviewer-agenda';
import { formatBooking } from '@/lib/booking-time';

export function BookingBadges({ booking }) {
  const [status, payment] = bookingStatus(booking);
  return (
    <div className="booking-badges">
      <span data-status={status}>{status}</span>
      {payment && <small>{payment === 'Paid' && <CheckCircle2 size={13} />} {payment}</small>}
    </div>
  );
}

export function JoinSession({ booking, editing = false }) {
  const link = meetingUrl(booking.meetingLink);
  if (link) return (
    <a className="ink-button small" href={link} target="_blank" rel="noopener noreferrer"
      aria-label={`Join session with ${booking.student?.name || 'student'} in a new tab`}>
      <Video size={16} /> Join
    </a>
  );
  if (editing) return null;
  return (
    <Link className="outline-button" href={`/interviewer/bookings#booking-${booking._id}`}>
      <Link2 size={15} /> Add link
    </Link>
  );
}

export function BookingActions({ booking, onUpdate, editing = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { _id, status } = booking;
  if (status !== 'paid' && status !== 'confirmed') return null;

  async function change(next) {
    if (busy) return;
    if (next === 'cancelled' && !window.confirm(
      `Decline ${booking.student?.name || 'this student'}’s booking for ${formatBooking(booking)} IST? This cancels the session. Refunds must be handled separately.`
    )) return;
    setError('');
    setBusy(true);
    try {
      await onUpdate(_id, { status: next });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="booking-actions" aria-busy={busy}>
      {status === 'paid' ? <>
        <button className="ink-button small" disabled={busy} onClick={() => change('confirmed')}>
          <Check size={15} /> Accept
        </button>
        <button className="outline-button" disabled={busy} onClick={() => change('cancelled')}>
          <X size={15} /> Decline
        </button>
      </> : <>
        <JoinSession booking={booking} editing={editing} />
        {editing && <button className="outline-button" disabled={busy} onClick={() => change('completed')}>
          <Check size={15} /> Mark as completed
        </button>}
      </>}
      {busy && <small role="status">Updating…</small>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
