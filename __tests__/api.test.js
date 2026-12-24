/**
 * @jest-environment node
 */
import { sendNotification } from '@/lib/api';
import { logError } from '@/lib/logger';

// Mock the models module
jest.mock('@/lib/models', () => ({
  Notification: {
    create: jest.fn()
  },
  User: { exists: jest.fn(async () => ({ _id: 'user123' })) }
}));

jest.mock('@/lib/logger', () => ({
  logError: jest.fn(),
  logWarn:  jest.fn(),
  logInfo:  jest.fn(),
}));

describe('API Utilities', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('sendNotification', () => {
    it('creates a notification successfully', async () => {
      const mockNotification = {
        _id: '123',
        user: 'user123',
        type: 'booking_confirmed',
        title: 'Booking Confirmed',
        message: 'Your booking has been confirmed',
        data: { bookingId: 'booking123' },
        actionUrl: '/dashboard/bookings'
      };

      // Mock the Notification model
      const mockCreate = jest.fn().mockResolvedValue(mockNotification);
      require('@/lib/models').Notification.create = mockCreate;

      await sendNotification(
        'user123',
        'booking_confirmed',
        'Booking Confirmed',
        'Your booking has been confirmed',
        { bookingId: 'booking123' },
        '/dashboard/bookings'
      );

      expect(mockCreate).toHaveBeenCalledWith({
        user: 'user123',
        type: 'booking_confirmed',
        title: 'Booking Confirmed',
        message: 'Your booking has been confirmed',
        data: { bookingId: 'booking123' },
        actionUrl: '/dashboard/bookings'
      });
    });

    it('writes nothing for an account that is gone', async () => {
      const { Notification, User } = require('@/lib/models');
      Notification.create = jest.fn();
      User.exists.mockResolvedValueOnce(null);
      await sendNotification('user123', 'test', 'Test', 'Test message');
      expect(Notification.create).not.toHaveBeenCalled();
    });

    it('handles errors gracefully via the structured logger', async () => {
      // Mock the Notification model to throw an error
      const mockCreate = jest.fn().mockRejectedValue(new Error('Database error'));
      require('@/lib/models').Notification.create = mockCreate;

      await sendNotification('user123', 'test', 'Test', 'Test message');

      expect(logError).toHaveBeenCalledWith(
        'notification.create_failed',
        expect.objectContaining({
          message: 'Database error',
          userId:  'user123',
          type:    'test',
        })
      );
    });
  });
});