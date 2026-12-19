import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CalendarCheck2, Clock3, Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { formatBooking, startOfSession } from '@/lib/booking-time';
import { BookingActions, BookingBadges } from './booking-actions';

const filters = { paid: 'Pending', confirmed: 'Confirmed', completed: 'Completed' };

function compare(a, b) {
  return (startOfSession(a) || Infinity) - (startOfSession(b) || Infinity);
}

export function BookingQueue({ bookings, update }) {
  const [filter, setFilter] = useState('paid');
  const [message, setMessage] = useState('');
  const rows = bookings.filter(b => b.status === filter).sort(compare);
  if (filter === 'completed') rows.reverse();

  async function respond(id, payload) {
    const booking = await update(id, payload);
    const name = booking.student?.name || 'Student';
    setMessage(booking.status === 'confirmed' ? `Session confirmed for ${name}.` : `Booking declined for ${name}.`);
  }

  return (
    <section className="card-base booking-queue" id="requests" aria-label="Bookings">
      <div className="iv-title">
        <h2><Users /> Bookings</h2>
        <Link href="/interviewer/bookings">View all <ArrowUpRight /></Link>
      </div>
      <div role="group" aria-label="Filter bookings" className="queue-filters">
        {Object.entries(filters).map(([key, label]) => (
          <button key={key} aria-pressed={filter === key} onClick={() => { setFilter(key); setMessage(''); }}>
            {label}
          </button>
        ))}
      </div>
      <p role="status" className="queue-notice">{message}</p>
      {rows.length === 0 ? (
        <EmptyState compact icon={CalendarCheck2} title={`No ${filters[filter].toLowerCase()} bookings`}
          description={filter === 'paid' ? 'New paid requests will appear here for review.' : undefined} />
      ) : (
        <ul>
          {rows.slice(0, 4).map(b => (
            <li key={b._id}>
              <div className="queue-person">
                <h3>{b.student?.name || 'Student'}</h3>
                <BookingBadges booking={b} />
              </div>
              <p>{b.service?.type || 'Session'}{b.service?.duration && ` · ${b.service.duration} min`}</p>
              <div className="queue-bottom">
                <span><Clock3 size={14} /> {formatBooking(b)}</span>
                <BookingActions booking={b} onUpdate={respond} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 4 && <Link className="queue-more" href="/interviewer/bookings">See all bookings <ArrowUpRight size={15} /></Link>}
    </section>
  );
}
