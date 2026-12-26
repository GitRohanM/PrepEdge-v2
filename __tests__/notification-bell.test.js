import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { NotificationBell } from '@/components/ui/notification-bell';

// Mock fetch globally
global.fetch = jest.fn();

describe('NotificationBell', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock — resolves with empty notifications
    global.fetch.mockResolvedValue({
      json: () => Promise.resolve({ success: true, notifications: [], unreadCount: 0 }),
    });
  });

  it('renders notification bell button', async () => {
    await act(async () => { render(<NotificationBell />); });
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('fetches notifications on mount', async () => {
    await act(async () => { render(<NotificationBell />); });
    expect(global.fetch).toHaveBeenCalledWith('/api/notifications?limit=10', {
      credentials: 'include',
      signal: expect.any(AbortSignal),
    });
  });

  it('does not restore a stale count when a poll returns after a read', async () => {
    let finish;
    global.fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<NotificationBell />);
    const pending = global.fetch.mock.calls[0][1].signal;
    await act(async () => {
      window.dispatchEvent(new CustomEvent('prepedge:notifications-changed', { detail: { unreadCount: 0 } }));
    });
    expect(pending.aborted).toBe(true);
    await act(async () => finish({ json: async () => ({ success: true, notifications: [], unreadCount: 3 }) }));
    expect(screen.getByRole('button')).toHaveAccessibleName('Notifications');
  });

  it('shows unread count badge when there are unread notifications', async () => {
    global.fetch.mockResolvedValueOnce({
      json: () => Promise.resolve({
        success: true, unreadCount: 1,
        notifications: [{
          _id: '1', title: 'Test Notification',
          message: 'This is a test message',
          isRead: false, createdAt: new Date().toISOString(), type: 'system',
        }],
      }),
    });

    await act(async () => { render(<NotificationBell />); });

    await waitFor(() => {
      expect(screen.getByText('1')).toBeInTheDocument();
    });
  });

  it('opens dropdown when bell is clicked', async () => {
    await act(async () => { render(<NotificationBell />); });

    await act(async () => { fireEvent.click(screen.getByRole('button')); });

    await waitFor(() => {
      expect(screen.getByText('Notifications')).toBeInTheDocument();
    });
  });

  it('shows empty state when no notifications', async () => {
    await act(async () => { render(<NotificationBell />); });

    await act(async () => { fireEvent.click(screen.getByRole('button')); });

    await waitFor(() => {
      expect(screen.getByText('No notifications yet')).toBeInTheDocument();
    });
  });

  it('shows notification title in dropdown when notifications exist', async () => {
    global.fetch.mockResolvedValue({
      json: () => Promise.resolve({
        success: true, unreadCount: 1,
        notifications: [{
          _id: '2', title: 'Session Confirmed',
          message: 'Your session is booked',
          isRead: false, createdAt: new Date().toISOString(), type: 'booking_confirmed',
        }],
      }),
    });

    await act(async () => { render(<NotificationBell />); });
    await act(async () => { fireEvent.click(screen.getByRole('button')); });

    await waitFor(() => {
      expect(screen.getByText('Session Confirmed')).toBeInTheDocument();
    });
  });

  describe('with more unread notifications than it shows', () => {
    const note = (id, isRead = false) => ({ _id: id, title: 'Note ' + id, message: 'Hello', isRead, createdAt: new Date().toISOString(), type: 'system' });
    const answer = data => ({ json: async () => data });
    let saved, serverSays;
    beforeEach(() => {
      saved = { success: true, notifications: [note('1'), note('2')], unreadCount: 14 };
      serverSays = { success: true };
      global.fetch.mockImplementation(async (url, options = {}) => {
        if (!options.method) return answer(saved);
        if (serverSays.success) saved = { ...saved, notifications: [note('1', true), note('2', true)], unreadCount: 12 };
        return answer(serverSays);
      });
    });
    const sent = () => global.fetch.mock.calls.filter(([, options]) => options?.method).map(([, options]) => JSON.parse(options.body));

    it('counts them all, and opening it reads only the ones on screen', async () => {
      render(<NotificationBell />);
      fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 9+ unread' }));
      await waitFor(() => expect(sent()).toEqual([{ notificationIds: ['1', '2'] }]));
      expect(screen.getByRole('button', { name: 'Mark all read' })).toBeInTheDocument(); // older ones are still unread
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('keeps the count and says so when the server refuses a change', async () => {
      serverSays = { success: false, message: 'Try later.' };
      render(<NotificationBell />);
      fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 9+ unread' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Try later.');
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete notification' })[0]);
      await waitFor(() => expect(sent()).toHaveLength(2));
      expect(screen.getByText('Note 1')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Notifications, 9+ unread' })).toBeInTheDocument();
    });

    it('stops checking while the page is hidden', async () => {
      jest.useFakeTimers();
      const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      await act(async () => { render(<NotificationBell />); });
      await act(async () => { jest.advanceTimersByTime(90000); });
      expect(global.fetch).toHaveBeenCalledTimes(1);
      hidden.mockReturnValue(false);
      await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
      expect(global.fetch).toHaveBeenCalledTimes(2);
      hidden.mockRestore();
      jest.useRealTimers();
    });
  });
});
