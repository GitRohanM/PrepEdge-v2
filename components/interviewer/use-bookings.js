import { usePagedList } from '@/components/ui/use-paged-list';
import { useClock } from '@/components/ui/use-now';
import { sendJson } from '@/lib/send-json';

/** The dashboard only needs open bookings. The full page also passes its history list. */
export function useBookings(history) {
  const { now, refresh } = useClock();
  const list = usePagedList('/api/bookings/mine?view=open', 'bookings');

  async function update(id, changes) {
    const { booking } = await sendJson('/api/bookings/mine', 'PUT', { id, ...changes }).catch(error => {
      if (error.data?.code === 'CONFIRMATION_CLOSED') {
        refresh();
        list.retry();
      }
      throw error;
    });
    if (['completed', 'cancelled'].includes(booking.status)) {
      // Moving a booking changes the offset of both lists.
      list.setItems(items => items.filter(item => item._id !== id));
      // A late closure may belong on a page we have not loaded yet.
      if (history?.hasMore) history.retry();
      else history?.setItems(items => [booking, ...items.filter(item => item._id !== id)]);
    } else {
      list.setItems(items => items.map(item => item._id === id ? booking : item));
    }
    // Money counts from the moment the expert accepts.
    if (changes.status === 'confirmed') list.setData(data => ({ ...data, totals: { ...data.totals, paid: data.totals.paid + (booking.amount || 0) } }));
    return booking;
  }

  return { ...list, now, totals: list.data?.totals, loading: list.status === 'loading', failed: list.status === 'failed', update };
}
