import { useWorkspaceList } from '@/components/ui/use-workspace-list';

export function useBookings() {
  const list = useWorkspaceList('/api/bookings/mine', 'bookings');

  async function update(id, payload) {
    let data;
    try {
      const response = await fetch('/api/bookings/mine', {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload }),
      });
      data = await response.json();
    } catch {
      throw new Error('Couldn’t reach PrepEdge. Check your connection and try again.');
    }
    if (!data?.success || data.booking?._id !== id) {
      throw new Error(data?.message || 'Couldn’t update this booking. Please try again.');
    }
    list.setItems(items => items.map(b => b._id === id ? data.booking : b));
    return data.booking;
  }

  return { ...list, update };
}
