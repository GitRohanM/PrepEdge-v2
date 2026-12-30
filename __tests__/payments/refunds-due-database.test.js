/** @jest-environment node */
// Which students are owed money, and who hears about it, against a temporary database.
import { GET as listRefunds } from '@/app/api/admin/refunds/route';
import { GET as stats } from '@/app/api/admin/stats/route';
import { PUT as decide } from '@/app/api/bookings/mine/route';
import { settleBookingPayment } from '@/lib/bookings/booking-payments';
import { dateKey, timeKey } from '@/lib/bookings/booking-time';
import { Booking, InterviewerService, Notification, TimeSlot, User } from '@/lib/models';
import { refundsDue, settleRefund } from '@/lib/payments/refunds';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/email/email', () => ({ sendNewBookingEmail: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId), user: { name: 'Admin' } }) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

let asha, meera, admin, service, count = 0;
const booking = fields => Booking.create({ student: asha._id, interviewer: meera._id, service: service._id, date: '2035-05-01', startTime: '10:00', amount: 799, status: 'paid', paidAt: new Date(), razorpayPaymentId: 'pay_' + ++count, razorpayOrderId: 'order_' + count, ...fields });
const listed = async (query = '') => (await (await listRefunds(new Request('https://example.invalid/api?' + query))).json()).refunds;
const heard = async user => (await Notification.find({ user: user._id }).lean()).map(({ title, message, actionUrl }) => [title, message, actionUrl]);

beforeEach(async () => {
  asha = await User.create({ name: 'Asha', email: 'asha@example.com' });
  meera = await User.create({ name: 'Meera', email: 'meera@example.com', accountType: 'interviewer' });
  admin = await User.create({ name: 'Dev', email: 'dev@example.com', isAdmin: true });
  await User.create({ name: 'Old admin', email: 'old@example.com', isAdmin: true, isActive: false });
  service = await InterviewerService.create({ interviewer: meera._id, type: 'Mock interview', duration: 45, price: 799 });
  mockUserId = admin._id;
});

test('lists money for sessions that will not happen, longest wait first, and nothing else', async () => {
  const day = 86400000, at = days => new Date(Date.now() - days * day);
  await booking({ status: 'cancelled', paidAt: at(1) });
  await booking({ status: 'refund_due', paidAt: at(3) });
  await booking({ date: '2026-01-05', paidAt: at(2) }); // never answered
  await booking(); // still waiting for an answer
  for (const status of ['confirmed', 'completed', 'refunded']) await booking({ status, date: '2026-01-05' });
  await booking({ status: 'cancelled', razorpayPaymentId: '' }); // no money ever arrived

  const rows = await listed();
  expect(rows.map(row => row.status)).toEqual(['refund_due', 'paid', 'cancelled']);
  expect(rows[0]).toMatchObject({ student: { name: 'Asha', email: 'asha@example.com' }, interviewer: { name: 'Meera' }, amount: 799, returned: 0 });
  expect(rows[0].interviewer).not.toHaveProperty('email');
  expect((await listed('search=' + rows[1].razorpayPaymentId)).map(row => row._id)).toEqual([rows[1]._id]);
  expect((await (await stats(new Request('https://example.invalid/api'))).json()).stats.refunds).toBe(3);
});

test('a request that nobody answered counts from the minute the session starts, in Indian time', async () => {
  const now = new Date('2026-05-01T20:00:00Z'); // 1:30 in the night of 2 May in India
  expect([dateKey(now), timeKey(now)]).toEqual(['2026-05-02', '01:30']);
  for (const [date, startTime] of [['2026-05-01', '23:00'], ['2026-05-02', '01:30'], ['2026-05-02', '01:31'], ['2026-05-03', '00:00']]) await booking({ date, startTime });
  expect((await Booking.find(refundsDue(now)).sort({ _id: 1 })).map(row => row.startTime)).toEqual(['23:00', '01:30']);
});

test('a part refund stays on the list with the rest, and a full one leaves it', async () => {
  const { razorpayPaymentId: id } = await booking({ status: 'cancelled' });
  await settleRefund({ payment: { id }, refund: { id: 'r1', amount: 30000 } });
  expect(await listed()).toEqual([expect.objectContaining({ amount: 799, returned: 300 })]);
  await settleRefund({ payment: { id }, refund: { id: 'r2', amount: 49900 } });
  expect(await listed()).toEqual([]);
});

test('active admins are told when an expert declines', async () => {
  const slot = await TimeSlot.create({ interviewer: meera._id, date: '2035-05-01', startTime: '10:00', endTime: '10:45', isBooked: true });
  const { id } = await booking({ slot: slot._id });
  mockUserId = meera._id;
  expect((await decide(new Request('https://example.invalid/api', { method: 'PUT', body: JSON.stringify({ id, status: 'cancelled' }) }))).status).toBe(200);
  expect(await heard(admin)).toEqual([['Refund to send', expect.stringMatching(/Asha paid for .* and the expert declined/), '/admin?tab=refunds']]);
  expect(await Notification.countDocuments()).toBe(2); // the admin and the student
  expect((await heard(asha))[0][1]).toContain('We’ll send your money back');
});

test('active admins are told once when a payment arrives too late', async () => {
  const slot = await TimeSlot.create({ interviewer: meera._id, date: '2035-05-01', startTime: '10:00', endTime: '10:45', isBooked: true });
  await booking({ slot: slot._id, status: 'pending_payment', razorpayPaymentId: '', razorpayOrderId: 'order_late' });
  for (let i = 0; i < 2; i++) expect((await settleBookingPayment({ orderId: 'order_late', paymentId: 'pay_late' })).outcome).toBe('refund_due');
  expect(await heard(admin)).toEqual([['Refund to send', expect.stringContaining('already taken'), '/admin?tab=refunds']]);
  expect((await listed()).map(row => row.razorpayPaymentId)).toEqual(['pay_late']);
});
