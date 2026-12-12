import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { NotificationBell } from '@/components/ui/notification-bell';

// Mock fetch globally
global.fetch = jest.fn();

describe('NotificationBell', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock — resolves with empty notifications
    global.fetch.mockResolvedValue({
      json: () => Promise.resolve({ success: true, notifications: [] }),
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
    });
  });

  it('shows unread count badge when there are unread notifications', async () => {
    global.fetch.mockResolvedValueOnce({
      json: () => Promise.resolve({
        success: true,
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
    global.fetch.mockResolvedValueOnce({
      json: () => Promise.resolve({
        success: true,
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
});
