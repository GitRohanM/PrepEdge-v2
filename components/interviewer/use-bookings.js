import { usePagedList } from '@/components/ui/use-paged-list';
import { sendJson } from '@/lib/send-json';

/** The expert's sessions. Open ones all come at once, and the ones that are over page by page, or not at all with `openOnly`. */
export function useBookings({ openOnly = false } = {}) {
  const list = usePagedList('/api/bookings/mine' + (openOnly ? '?view=open' : ''), 'bookings');

  async function update(id, changes) {
    const { booking } = await sendJson('/api/bookings/mine', 'PUT', { id, ...changes });
    list.setItems(items => items.map(item => item._id === id ? booking : item));
    // Money counts from the moment the expert accepts.
    if (changes.status === 'confirmed') list.setData(data => ({ ...data, totals: { ...data.totals, paid: data.totals.paid + (booking.amount || 0) } }));
    return booking;
  }

  return { ...list, totals: list.data?.totals, loading: list.status === 'loading', failed: list.status === 'failed', update };
}
