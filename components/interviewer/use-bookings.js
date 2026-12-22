import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { sendJson } from '@/lib/send-json';

export function useBookings() {
  const list = useWorkspaceList('/api/bookings/mine', 'bookings');

  async function update(id, changes) {
    const { booking } = await sendJson('/api/bookings/mine', 'PUT', { id, ...changes });
    list.setItems(items => items.map(item => item._id === id ? booking : item));
    return booking;
  }

  return { ...list, update };
}
