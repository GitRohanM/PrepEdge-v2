/** @jest-environment node */
// What an expert can do with a booking, against a temporary database.
import { PUT } from '@/app/api/bookings/mine/route';
import { createBookingCalendarEvent } from '@/lib/bookings/calendar';
import { refundsDue } from '@/lib/payments/refunds';
import { confirmationOpen } from '@/lib/bookings/booking-payments';
import { Booking, InterviewerService, Notification, TimeSlot, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/bookings/calendar', () => ({ createBookingCalendarEvent: jest.fn() }));

withTemporaryDatabase();

let coach, asha, service;
const person = (name, fields) => User.create({ name, email: name + '@example.com', isVerified: true, ...fields });
const put = async (booking, fields, expert = coach) => {
  mockUserId = expert._id;
  const response = await PUT(new Request('https://example.invalid/api', { method: 'PUT', body: JSON.stringify({ id: String(booking._id), ...fields }) }));
  return { status: response.status, ...await response.json() };
};
async function paidBooking(startTime = '10:00', { noted = true } = {}) {
  const slot = await TimeSlot.create({ interviewer: coach._id, date: '2035-05-01', startTime, endTime: startTime.replace(':00', ':45'), isBooked: true });
  const booking = await Booking.create({
    student: asha._id, interviewer: coach._id, service: service._id, slot: slot._id, date: '2035-05-01', startTime,
    amount: 500, status: 'paid', razorpayPaymentId: 'pay_' + startTime,
  });
  if (noted) await TimeSlot.updateOne({ _id: slot._id }, { bookedBy: booking._id });
  return booking;
}
const slotOf = booking => TimeSlot.findById(booking.slot).lean();

const env = process.env;
beforeEach(async () => {
  process.env = { ...env, GOOGLE_CALENDAR_REFRESH_TOKEN: 'sample' };
  createBookingCalendarEvent.mockReset().mockResolvedValue({ meetLink: 'https://meet.example/room' });
  coach = await person('Coach', { accountType: 'interviewer' });
  asha = await person('Asha');
  service = await InterviewerService.create({ interviewer: coach._id, type: 'Mock interview', duration: 45, price: 500 });
});
afterEach(() => { process.env = env; jest.restoreAllMocks(); });

test('accepting needs a paid booking of their own, and creates one calendar invitation', async () => {
  const booking = await paidBooking();
  expect((await put(booking, { status: 'confirmed' }, await person('Other', { accountType: 'interviewer' }))).status).toBe(404);
  const accepted = await put(booking, { status: 'confirmed' });
  expect(accepted).toMatchObject({ status: 200, booking: { status: 'confirmed', meetingLink: 'https://meet.example/room', student: { name: 'Asha' }, slot: { isBooked: true } } });
  expect((await put(booking, { status: 'confirmed' })).status).toBe(409);

  expect(createBookingCalendarEvent).toHaveBeenCalledTimes(1);
  expect(createBookingCalendarEvent).toHaveBeenCalledWith(expect.objectContaining({ durationMinutes: 45, studentEmail: 'asha@example.com', interviewerEmail: 'coach@example.com' }));
  expect((await Booking.findById(booking._id).lean()).meetingLink).toBe('https://meet.example/room');
  expect(await Notification.find().lean()).toEqual([expect.objectContaining({
    user: asha._id, type: 'booking_confirmed', message: expect.stringContaining('Tue, 1 May · 10:00 AM IST'), data: { bookingId: booking._id }, actionUrl: '/dashboard/bookings',
  })]);
});

test('acceptance closes at the same instant that refund handling begins in IST', async () => {
  await paidBooking();
  for (const [clock, open] of [['09:59:59', 1], ['10:00:00', 0], ['10:15:00', 0]]) {
    const now = new Date('2035-05-01T' + clock + '+05:30');
    expect(await Booking.countDocuments(confirmationOpen(now))).toBe(open);
    expect(await Booking.countDocuments(refundsDue(now))).toBe(1 - open);
  }
});

test('a delayed acceptance cannot remove a missed request from the refund queue', async () => {
  const booking = await paidBooking();
  await Booking.updateOne({ _id: booking._id }, { date: '2025-05-01' });
  expect(await Booking.countDocuments(refundsDue())).toBe(1);
  expect(await put(booking, { status: 'confirmed' })).toMatchObject({ status: 409, code: 'CONFIRMATION_CLOSED' });
  expect(await Booking.countDocuments(refundsDue())).toBe(1);
  expect((await Booking.findById(booking._id)).status).toBe('paid');
  expect(createBookingCalendarEvent).not.toHaveBeenCalled();
  expect(await Notification.countDocuments()).toBe(0);
  await Booking.updateOne({ _id: booking._id }, { status: 'refunded' });
  expect((await put(booking, { status: 'confirmed' })).status).toBe(409);
  expect(await Booking.countDocuments(refundsDue())).toBe(0);
});

test('a session cannot be completed before it has started', async () => {
  const booking = await paidBooking();
  await put(booking, { status: 'confirmed' });
  expect(await put(booking, { status: 'completed' })).toMatchObject({ status: 409, message: expect.stringContaining('hasn’t started') });
  expect((await Booking.findById(booking._id)).status).toBe('confirmed');
  await Booking.updateOne({ _id: booking._id }, { date: '2026-01-05' });
  expect((await put(booking, { status: 'completed' })).status).toBe(200);
});

test('declining opens the time once, and leaves the payment for separate handling', async () => {
  const booking = await paidBooking();
  expect(await put(booking, { status: 'cancelled' })).toMatchObject({ status: 200, booking: { status: 'cancelled', slot: { isBooked: false } } });
  expect(await Booking.findById(booking._id).lean()).toMatchObject({ status: 'cancelled', razorpayPaymentId: 'pay_10:00' });

  // Someone else books it. Declining again must not take it from them.
  const next = await Booking.create({ ...booking.toObject(), _id: undefined, razorpayPaymentId: 'pay_next' });
  await TimeSlot.updateOne({ _id: booking.slot }, { isBooked: true, bookedBy: next._id });
  expect((await put(booking, { status: 'cancelled' })).status).toBe(409);
  expect(await slotOf(booking)).toMatchObject({ isBooked: true, bookedBy: next._id });
  expect(await Notification.countDocuments()).toBe(1);
  expect(createBookingCalendarEvent).not.toHaveBeenCalled();
});

test('declining also opens an older time that does not say which booking took it', async () => {
  const booking = await paidBooking('12:00', { noted: false });
  expect((await put(booking, { status: 'cancelled' })).status).toBe(200);
  expect((await slotOf(booking)).isBooked).toBe(false);
});

test('a decline that fails halfway changes nothing and can be tried again', async () => {
  const booking = await paidBooking();
  jest.spyOn(TimeSlot, 'updateOne').mockImplementationOnce(() => { throw new Error('offline'); });
  await expect(put(booking, { status: 'cancelled' })).rejects.toThrow('offline');
  expect((await Booking.findById(booking._id).lean()).status).toBe('paid');
  expect(await Notification.countDocuments()).toBe(0);
  expect((await put(booking, { status: 'cancelled' })).status).toBe(200);
  expect((await slotOf(booking)).isBooked).toBe(false);
});

test('unsafe links and payment changes are refused, and a request cannot be completed before it is accepted', async () => {
  const booking = await paidBooking();
  expect((await put(booking, { meetingLink: 'javascript:alert(1)' })).status).toBe(400);
  expect((await put(booking, { status: 'refunded' })).status).toBe(400);
  expect((await put(booking, {})).status).toBe(400);
  expect((await put(booking, { status: 'completed' })).status).toBe(409);
  expect(await Booking.findById(booking._id).lean()).toMatchObject({ status: 'paid', meetingLink: '' });
  expect(await Notification.countDocuments()).toBe(0);
  expect((await put(booking, { meetingLink: ' https://meet.example/mine ', interviewerNotes: 'Bring a project' })).booking).toMatchObject({ meetingLink: 'https://meet.example/mine', interviewerNotes: 'Bring a project' });
});
