/** @jest-environment node */
import { GET } from '@/app/api/interviewers/route';
import { Booking, InterviewerService, TimeSlot, User } from '@/lib/models';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/models', () => ({ User: { find: jest.fn() }, InterviewerService: { find: jest.fn() }, TimeSlot: { find: jest.fn() }, Booking: { aggregate: jest.fn() } }));
const query = rows => ({ select() { return this; }, lean: async () => rows });

test('ratings come from real reviews, and times that have passed or are too short are not counted', async () => {
  User.find.mockReturnValue(query([{ _id: 'new', name: 'New' }, { _id: 'known', name: 'Known' }]));
  InterviewerService.find.mockReturnValue(query([{ interviewer: 'new', price: 300, duration: 45 }, { interviewer: 'known', price: 900 }, { interviewer: 'known', price: 500 }]));
  TimeSlot.find.mockReturnValue(query([{ interviewer: 'new', date: '2020-01-01', startTime: '09:00', endTime: '10:00' }, { interviewer: 'new', date: '2035-01-01', startTime: '09:00', endTime: '10:00' }, { interviewer: 'new', date: '2035-01-01', startTime: '11:00', endTime: '11:30' }]));
  Booking.aggregate.mockResolvedValue([{ _id: 'known', average: 4.5, count: 2 }]);
  const { interviewers } = await (await GET(new Request('http://test/api/interviewers'))).json();
  expect(interviewers).toEqual([
    expect.objectContaining({ name: 'New', rating: null, ratingCount: 0, openSlotCount: 1, minPrice: 300 }),
    expect.objectContaining({ name: 'Known', rating: 4.5, ratingCount: 2, openSlotCount: 0, minPrice: 500 }),
  ]);
  expect(Booking.aggregate.mock.calls[0][0][0].$match).toMatchObject({ status: 'completed', rating: { $gt: 0 } });
});
