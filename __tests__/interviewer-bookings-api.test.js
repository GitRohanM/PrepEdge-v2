/** @jest-environment node */
import { createHmac } from 'node:crypto';
import { PUT } from '@/app/api/bookings/mine/route';
import { POST as webhook } from '@/app/api/razorpay/webhook/route';
import { Booking, TimeSlot, User } from '@/lib/models';
import { sendNotification } from '@/lib/api';
import { createBookingCalendarEvent } from '@/lib/calendar';

jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: 'coach' }) }));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/api', () => ({ safeJson: req => req.json(), sendNotification: jest.fn() }));
jest.mock('@/lib/calendar', () => ({ createBookingCalendarEvent: jest.fn() }));
jest.mock('@/lib/models', () => ({
  Booking: { exists: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
  TimeSlot: { updateOne: jest.fn() },
  User: { findById: jest.fn() },
}));

const id = '0123456789abcdef01234567';
const put = fields => PUT({ json: async () => ({ id, ...fields }) });
const base = {
  _id: id, date: '2026-12-18', startTime: '10:00', service: { duration: 45 },
  student: { _id: 's', email: 'student@example.org', name: 'Student' },
};

function resolveBooking(value) {
  const query = { populate: jest.fn() };
  query.populate.mockReturnValueOnce(query).mockReturnValueOnce(query).mockResolvedValueOnce(value);
  Booking.findOneAndUpdate.mockReturnValueOnce(query);
}

const env = process.env;
beforeEach(() => {
  jest.resetAllMocks();
  Booking.exists.mockResolvedValue(true);
  process.env = { ...env, GOOGLE_CALENDAR_REFRESH_TOKEN: 'sample', RAZORPAY_WEBHOOK_SECRET: 'test-only' };
});
afterEach(() => { process.env = env; });

test('acceptance requires an owned paid booking, creates the calendar invite and returns its link', async () => {
  resolveBooking({ ...base, status: 'confirmed', meetingLink: '' });
  User.findById.mockReturnValue({ select: () => ({ lean: async () => ({ name: 'Coach', email: 'coach@example.org' }) }) });
  createBookingCalendarEvent.mockResolvedValue({ meetLink: 'https://meet.example/room' });
  Booking.updateOne.mockResolvedValue({ modifiedCount: 1 });
  const result = await put({ status: 'confirmed' });
  expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: id, interviewer: 'coach', status: 'paid' }, { $set: { status: 'confirmed' } }, expect.anything()
  );
  expect(createBookingCalendarEvent).toHaveBeenCalledWith(expect.objectContaining({ durationMinutes: 45 }));
  expect((await result.json()).booking.meetingLink).toBe('https://meet.example/room');
  expect(sendNotification).toHaveBeenCalledWith('s', 'booking_confirmed', expect.anything(),
    expect.stringContaining('Fri, 18 Dec · 10:00 AM IST'), { bookingId: id }, '/dashboard/bookings');
});

test('declining releases the reserved slot once and leaves the payment for separate handling', async () => {
  resolveBooking({ ...base, status: 'cancelled', slot: { _id: 'slot', isBooked: true } });
  TimeSlot.updateOne.mockResolvedValue({ modifiedCount: 1 });
  const result = await put({ status: 'cancelled' });
  expect(TimeSlot.updateOne).toHaveBeenCalledWith({ _id: 'slot', interviewer: 'coach', isBooked: true }, { $set: { isBooked: false } });
  expect((await result.json()).booking.slot.isBooked).toBe(false);
  resolveBooking(null);
  expect((await put({ status: 'cancelled' })).status).toBe(409);
  expect(TimeSlot.updateOne).toHaveBeenCalledTimes(1);
  expect(sendNotification).toHaveBeenCalledTimes(1);
  expect(createBookingCalendarEvent).not.toHaveBeenCalled();
});

test('rejects unsafe links and payment changes and cannot complete a pending request', async () => {
  expect((await put({ meetingLink: 'javascript:alert(1)' })).status).toBe(400);
  expect((await put({ status: 'refunded' })).status).toBe(400);
  expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
  resolveBooking(null);
  expect((await put({ status: 'completed' })).status).toBe(409);
  expect(Booking.findOneAndUpdate.mock.calls[0][0].status).toBe('confirmed');
  expect(sendNotification).not.toHaveBeenCalled();
});

test.each(['payment.captured', 'order.paid'])('%s only marks unpaid bookings as paid', async event => {
  const body = JSON.stringify({ event, payload: { payment: { entity: { id: 'pay', order_id: 'order' } } } });
  const signature = createHmac('sha256', 'test-only').update(body).digest('hex');
  const res = await webhook({ text: async () => body, headers: { get: () => signature } });
  expect(res.status).toBe(200);
  expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
    { razorpayOrderId: 'order', status: 'pending_payment' },
    { $set: { status: 'paid', razorpayPaymentId: 'pay' } }, expect.anything()
  );
  expect(createBookingCalendarEvent).not.toHaveBeenCalled();
});
