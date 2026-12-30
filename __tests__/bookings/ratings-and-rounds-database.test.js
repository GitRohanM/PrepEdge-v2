/** @jest-environment node */
// Numbers that are worked out when somebody looks, instead of being stored.
import { GET as stats } from '@/app/api/admin/stats/route';
import { POST as rate } from '@/app/api/bookings/rate/route';
import { GET as experts } from '@/app/api/interviewers/route';
import { Booking, InterviewerService, Session, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId), user: { name: 'Admin' } }) }));

withTemporaryDatabase();

test('a finished session is rated by its student, and the expert’s average follows', async () => {
  const asha = await User.create({ name: 'Asha', email: 'asha@example.com' });
  const meera = await User.create({ name: 'Meera', email: 'meera@example.com', accountType: 'interviewer', isVerified: true, isApprovedInterviewer: true });
  const service = await InterviewerService.create({ interviewer: meera._id, type: 'Mock', duration: 45, price: 500 });
  const book = status => Booking.create({ student: asha._id, interviewer: meera._id, service: service._id, date: '2026-01-05', startTime: '10:00', amount: 500, status });
  const [first, second, open] = [await book('completed'), await book('completed'), await book('confirmed')];
  const send = async (booking, rating) => (await rate(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify({ bookingId: booking.id, rating }) }))).status;
  const average = async () => { const { rating, ratingCount } = (await (await experts(new Request('https://example.invalid/api'))).json()).interviewers[0]; return [rating, ratingCount]; };

  mockUserId = asha._id;
  expect(await average()).toEqual([null, 0]);
  expect([await send(first, 5), await send(second, 4)]).toEqual([200, 200]);
  expect(await average()).toEqual([4.5, 2]);
  expect(await send(second, 2)).toBe(200); // changed their mind
  expect(await average()).toEqual([3.5, 2]);
  expect([await send(open, 5), await send(first, 6), await send(first, 4.5), await send(first, null)]).toEqual([400, 400, 400, 400]);
  mockUserId = meera._id;
  expect(await send(first, 5)).toBe(404); // nobody rates themselves
  expect(await average()).toEqual([3.5, 2]);
});

test('an admin sees rounds that nobody touched for two days as abandoned', async () => {
  const hours = count => new Date(Date.now() - count * 3600000);
  const round = (status, quietFor) => ({ user: mockUserId, status, createdAt: hours(quietFor + 1), updatedAt: hours(quietFor) });
  await Session.collection.insertMany([round('completed', 60), round('in_progress', 1), round('in_progress', 47), round('in_progress', 49), round('in_progress', 100)]);
  const { period } = await (await stats(new Request('https://example.invalid/api?days=7'))).json();
  expect(period).toMatchObject({ started: 5, finished: 1, inProgress: 2, abandoned: 2 });
});
