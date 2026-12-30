'use client';

import Link from 'next/link';
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Calendar, Star, Video } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useNow } from '@/components/ui/use-now';
import { LoadMore, usePagedList } from '@/components/ui/use-paged-list';
import { problemClass } from '@/lib/demo/mode';
import { formatBooking, startOfSession } from '@/lib/bookings/booking-time';
import { meetingUrl } from '@/lib/bookings/interviewer-agenda';
import { fetchWithSession } from '@/lib/fetch-with-session';
import '../book/booking.css';

const contact = '/contact?subject=' + encodeURIComponent('Help with a booked session');
const MINUTE = 60000;

// Unknown times stay in the upcoming list, so a paid session is never hidden among old ones.
function hasEnded(booking, now) {
  const start = startOfSession(booking);
  // A paid request expires at the start. Only a confirmed session runs for its duration.
  if (booking.status === 'paid') return start <= now;
  return Number.isFinite(start) && start + (Number(booking.service?.duration) || 60) * MINUTE <= now;
}

function describe(booking, ended) {
  const expert = booking.interviewer?.name || 'The expert';
  switch (booking.status) {
    case 'paid': return ended ? ['Never confirmed', `${expert} didn’t confirm in time. We’ll send your money back. Contact us if it hasn’t arrived in ten days.`, true] : ['Waiting for confirmation', `${expert} still needs to confirm. We’ll notify you.`];
    case 'confirmed': return ended ? ['Finished', `Waiting for ${expert} to mark it as complete. You can rate it after that.`]
      : ['Confirmed', meetingUrl(booking.meetingLink) ? 'Use the link to join at the start time.' : 'The link to join will appear here before the session.'];
    case 'completed': return ['Completed', ''];
    case 'cancelled': return ['Declined', `${expert} couldn’t take this session. We’ll send your money back. Contact us if it hasn’t arrived in ten days.`, true];
    case 'refund_due': return ['Refund due', 'You paid, but this time was already taken. Your full payment is owed back to you.', true];
    case 'refunded': return ['Refunded', 'Your payment was returned.'];
    default: return ['Status unavailable', ''];
  }
}

function RateSession({ booking, onRated }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    if (saving || !rating) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetchWithSession('/api/bookings/rate', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookingId: booking._id, rating }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      setOpen(false);
      onRated(booking._id, rating);
    } catch (problem) {
      setError(problem.message || 'We couldn’t save your rating. Please try again.');
    }
    setSaving(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="ink-button small outline-button">Rate session</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="practice-mask" />
        <Dialog.Content className="room-theme practice-dialog">
          <Dialog.Title>How was your session?</Dialog.Title>
          <Dialog.Description>Your rating counts toward {booking.interviewer?.name || 'the expert'}’s average.</Dialog.Description>
          <form onSubmit={save}>
            <fieldset className="stars">
              <legend className="sr-only">Rating</legend>
              {[1, 2, 3, 4, 5].map(value => (
                <label key={value} className={value <= rating ? 'is-on' : undefined}>
                  <input type="radio" name="rating" checked={rating === value} onChange={() => setRating(value)} />
                  <span className="sr-only">{value} {value === 1 ? 'star' : 'stars'}</span><Star size={36} aria-hidden="true" />
                </label>
              ))}
            </fieldset>
            {error && <p className={problemClass(error)} role="alert">{error}</p>}
            <div>
              <button type="submit" className="ink-button" disabled={!rating || saving}>{saving ? 'Saving…' : 'Save rating'}</button>
              <Dialog.Close className="ink-button outline-button">Cancel</Dialog.Close>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Booking({ booking, ended, onRated }) {
  const [status, detail, needsHelp] = describe(booking, ended);
  const link = !ended && booking.status === 'confirmed' && meetingUrl(booking.meetingLink);
  return (
    <li>
      <div>
        <p className="booking-when">{formatBooking(booking).replace(' · ', ', ')} IST</p>
        <h3>{booking.service?.type || 'Expert session'}{booking.interviewer?.name && ' with ' + booking.interviewer.name}</h3>
        <p><b className="booking-status" data-status={needsHelp ? 'help' : booking.status}>{status}</b> {detail}</p>
        {booking.interviewerNotes && <blockquote><b>Note from your expert</b>{booking.interviewerNotes}</blockquote>}
      </div>
      <div className="booking-action">
        {link && <a className="ink-button small" href={booking.meetingLink} target="_blank" rel="noreferrer"><Video size={18} aria-hidden="true" /> Join session</a>}
        {needsHelp && <Link className="ink-button small outline-button" href={contact}>Contact us</Link>}
        {booking.status === 'completed' && (booking.rating > 0
          ? <p className="your-rating"><Star size={18} aria-hidden="true" /> You gave {booking.rating} of 5</p> : <RateSession booking={booking} onRated={onRated} />)}
      </div>
    </li>
  );
}

export default function BookingsPage() {
  const open = usePagedList('/api/bookings/mine?view=open', 'bookings');
  const history = usePagedList('/api/bookings/mine?view=closed', 'bookings');
  const items = [...open.items, ...history.items];
  const loading = open.status === 'loading' || history.status === 'loading';
  const failed = open.status === 'failed' || history.status === 'failed';
  const retry = () => { open.retry(); history.retry(); };
  const now = useNow();

  const rows = items.map(booking => ({ booking, ended: hasEnded(booking, now) }));
  const isNext = ({ booking, ended }) => !ended && ['paid', 'confirmed'].includes(booking.status);
  const next = rows.filter(isNext).sort((a, b) => (startOfSession(a.booking) || 0) - (startOfSession(b.booking) || 0));
  const earlier = rows.filter(row => !isNext(row)).sort((a, b) => (startOfSession(b.booking) || 0) - (startOfSession(a.booking) || 0));
  const rate = (id, rating) => history.setItems(all => all.map(booking => booking._id === id ? { ...booking, rating } : booking));

  return (
    <div className="booking-page">
      <header>
        <h1>My bookings</h1>
        {items.length > 0 && <Link className="ink-button" href="/dashboard/book">Book an expert</Link>}
      </header>
      {loading ? <SkeletonCard label="Loading your bookings" />
        : failed ? <ErrorCard message="We couldn’t load your bookings." onRetry={retry} />
        : !items.length ? <EmptyState icon={Calendar} title="No bookings yet" description="Pick an expert and a time for your first one-on-one session."><Link className="ink-button small" href="/dashboard/book">Book an expert</Link></EmptyState>
        : <>{[['Coming up', next], ['Earlier', earlier]].map(([title, group]) => group.length > 0 && (
          <section key={title}>
            <h2>{title}</h2>
            <ul className="bookings">{group.map(({ booking, ended }) => <Booking key={booking._id} booking={booking} ended={ended} onRated={rate} />)}</ul>
          </section>
        ))}<LoadMore list={open} label="Show more open bookings" /><LoadMore list={history} label="Show older sessions" /></>}
    </div>
  );
}
