'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarCheck2 } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { NextSession, SetupProgress, WeekSchedule } from '@/components/interviewer/agenda-panels';
import { BookingCard } from '@/components/interviewer/booking-card';
import { useBookings } from '@/components/interviewer/use-bookings';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { LoadMore } from '@/components/ui/use-paged-list';
import { bookingGroups, interviewerAgenda, setupSteps } from '@/lib/bookings/interviewer-agenda';

export default function InterviewerDashboard() {
  const user = useWorkspaceUser();
  const bookings = useBookings();
  const { now } = bookings;
  const services = useWorkspaceList('/api/services?interviewer=' + encodeURIComponent(user._id), 'services');
  const slots = useWorkspaceList('/api/slots', 'slots');
  const [notice, setNotice] = useState('');

  const lists = [bookings, services, slots];
  if (lists.some(list => list.failed)) return <ErrorCard message="We couldn’t load your dashboard." onRetry={() => lists.forEach(list => list.retry())} />;
  if (lists.some(list => list.loading)) return <SkeletonCard label="Loading your dashboard" />;

  const { next, open, week } = interviewerAgenda(bookings.items, slots.items, now);
  const { requests, toFinish } = bookingGroups(bookings.items, now);
  const steps = setupSteps(user, services.items, slots.items);
  const ready = steps.every(step => step.done);
  const { paid, ratings, average } = bookings.totals;

  async function update(id, changes) {
    const booking = await bookings.update(id, changes);
    // Declining opens the time again.
    if (booking.status === 'cancelled' && booking.slot?.isBooked === false) {
      slots.setItems(items => items.map(slot => slot._id === booking.slot._id ? { ...slot, isBooked: false } : slot));
    }
    return booking;
  }

  return (
    <div className="tool-page connect-page expert-home">
      <header>
        <div><h1>Welcome, {user.name?.split(' ')[0] || 'there'}</h1>{ready && !next && <p>You’re set up, and students can book you.</p>}</div>
        <Link className="ink-button" href="/interviewer/slots">Add times</Link>
      </header>
      {next && <NextSession booking={next} now={now} />}
      {!ready && <SetupProgress steps={steps} />}
      <p className="connect-notice" role="status">{notice}</p>
      <div className="tool-columns">
        <div>
          <section aria-labelledby="requests-title">
            <h2 id="requests-title">Requests</h2>
            {requests.length ? <ul className="bookings">{requests.map(row => <BookingCard key={row.booking._id} row={row} update={update} onChanged={setNotice} />)}</ul>
              : !bookings.hasMore && <EmptyState compact icon={CalendarCheck2} title="No requests waiting" description="New bookings appear here for you to accept or decline." />}
            {bookings.hasMore && <p>Load more open bookings to see the rest of your schedule and any missed requests.</p>}
            <LoadMore list={bookings} label="Show more open bookings" />
          </section>
          {toFinish.length > 0 && (
            <section aria-labelledby="finish-title">
              <h2 id="finish-title">Needs closing</h2>
              <ul className="bookings">{toFinish.map(row => <BookingCard key={row.booking._id} row={row} update={update} onChanged={setNotice} />)}</ul>
            </section>
          )}
        </div>
        <aside>
          <WeekSchedule week={week} />
          <section aria-labelledby="numbers-title">
            <h2 id="numbers-title">So far</h2>
            <dl className="expert-numbers">
              <div><dt>Open times</dt><dd>{open.length}</dd></div>
              <div><dt>Rating</dt><dd>{ratings ? `${average.toFixed(1)} from ${ratings}` : 'No reviews yet'}</dd></div>
              <div><dt>Paid by students</dt><dd>₹{paid.toLocaleString('en-IN')}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
