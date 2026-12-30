'use client';

import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { BookingCard } from '@/components/interviewer/booking-card';
import { useBookings } from '@/components/interviewer/use-bookings';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { LoadMore, usePagedList } from '@/components/ui/use-paged-list';
import { bookingGroups } from '@/lib/bookings/interviewer-agenda';

const titles = { requests: 'Requests', upcoming: 'Coming up', toFinish: 'Needs closing', earlier: 'Earlier' };

export default function InterviewerBookingsPage() {
  const history = usePagedList('/api/bookings/mine?view=closed', 'bookings');
  const list = useBookings(history);
  const { update, now } = list;
  const items = [...list.items, ...history.items];
  const loading = list.loading || history.status === 'loading';
  const failed = list.failed || history.status === 'failed';
  const retry = () => { list.retry(); history.retry(); };
  const [notice, setNotice] = useState('');

  // The dashboard links straight to one booking's meeting link.
  useEffect(() => {
    if (loading || !location.hash.startsWith('#booking-')) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView?.({ block: 'center' });
    target?.querySelector('input')?.focus({ preventScroll: true });
  }, [loading, list.page]);

  const groups = bookingGroups(items, now);
  return (
    <div className="tool-page connect-page booking-page">
      <header><h1>Bookings</h1></header>
      <p className="connect-notice" role="status">{notice}</p>
      {failed ? <ErrorCard message="We couldn’t load your bookings." onRetry={retry} />
        : loading ? <SkeletonCard label="Loading bookings" />
        : !items.length && !list.hasMore ? <EmptyState icon={Calendar} title="No bookings yet" description="Sessions appear here when students book your open times." />
        : <>{Object.entries(titles).map(([key, title]) => groups[key].length > 0 && (
          <section key={key}>
            <h2>{title}</h2>
            <ul className="bookings">{groups[key].map(row => <BookingCard key={row.booking._id} row={row} update={update} onChanged={setNotice} details />)}</ul>
          </section>
        ))}<LoadMore list={list} label="Show more open bookings" /><LoadMore list={history} label="Show older sessions" /></>}
    </div>
  );
}
