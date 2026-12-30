/** @jest-environment node */
import { DELETE as removeService } from '@/app/api/services/route';
import { DELETE as removeSlot, POST as addSlots } from '@/app/api/slots/route';
import { InterviewerService, TimeSlot, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));

withTemporaryDatabase();

let coach, other;
beforeEach(async () => {
  const person = name => User.create({ name, email: name + '@example.com', accountType: 'interviewer' });
  coach = await person('coach');
  other = await person('other');
});
const as = async (user, handler, body) => {
  mockUserId = user._id;
  const response = await handler(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const time = (startTime, endTime, date = '2035-05-01') => ({ date, startTime, endTime });

test('an expert waiting for approval can remove their own service, once, and nobody else’s', async () => {
  const service = await InterviewerService.create({ interviewer: coach._id, type: 'Mock interview', duration: 60, price: 500 });
  expect((await as(other, removeService, { id: service.id })).status).toBe(404);
  expect((await as(coach, removeService, { id: service.id })).status).toBe(200);
  expect((await InterviewerService.findById(service._id).lean()).isActive).toBe(false);
  expect((await as(coach, removeService, { id: service.id })).status).toBe(404);
  expect((await as(coach, removeService, { id: { $ne: null } })).status).toBe(404);
});

test('times cannot overlap, but can touch or belong to another expert', async () => {
  expect((await as(coach, addSlots, { slots: [time('10:00', '11:00')] })).status).toBe(201);
  const clash = await as(coach, addSlots, { slots: [time('10:30', '11:30')] });
  expect(clash).toMatchObject({ status: 409, message: 'This overlaps your 10:00 AM to 11:00 AM time on Tue, 1 May.' });
  expect((await as(coach, addSlots, { slots: [time('11:00', '12:00'), time('10:30', '11:30', '2035-05-02')] })).status).toBe(201);
  expect((await as(other, addSlots, { slots: [time('10:30', '11:30')] })).status).toBe(201);
  // One bad time saves nothing.
  expect((await as(coach, addSlots, { slots: [time('14:00', '16:00'), time('15:00', '17:00')] })).status).toBe(409);
  expect(await TimeSlot.countDocuments({ interviewer: coach._id })).toBe(3);
});

test('times saved at the same moment cannot overlap', async () => {
  const save = (...slots) => as(coach, addSlots, { slots });
  const same = await Promise.all([1, 2, 3].map(() => save(time('10:00', '11:00'))));
  expect(same.map(reply => reply.status).sort()).toEqual([201, 409, 409]);
  const partly = await Promise.all([save(time('14:00', '15:00')), save(time('14:30', '15:30'))]);
  expect(partly.map(reply => reply.status).sort()).toEqual([201, 409]);
  const apart = await Promise.all([save(time('16:00', '17:00')), save(time('17:00', '18:00'))]);
  expect(apart.map(reply => reply.status)).toEqual([201, 201]);
  expect(await TimeSlot.countDocuments()).toBe(4);
});

test('a save that fails leaves nothing behind and does not block the next one', async () => {
  const save = () => as(coach, addSlots, { slots: [time('10:00', '11:00'), time('12:00', '13:00')] });
  const insert = TimeSlot.insertMany.bind(TimeSlot);
  jest.spyOn(TimeSlot, 'insertMany').mockImplementationOnce(async ([first], options) => { await insert([first], options); throw new Error('offline'); });
  await expect(save()).rejects.toThrow('offline');
  expect(await TimeSlot.countDocuments()).toBe(0);
  expect((await save()).status).toBe(201);
});

test('saving times does not look like a change to the profile', async () => {
  const { updatedAt } = await User.findById(coach._id).lean();
  await as(coach, addSlots, { slots: [time('10:00', '11:00')] });
  expect(await User.findById(coach._id).lean()).toMatchObject({ updatedAt });
  expect((await User.findById(coach._id)).toJSON()).not.toHaveProperty('calendarRevision');
});

test('the database itself refuses a second copy of one time', async () => {
  const row = { ...time('10:00', '11:00'), interviewer: coach._id };
  await TimeSlot.create(row);
  await expect(TimeSlot.create(row)).rejects.toMatchObject({ code: 11000 });
  await TimeSlot.create({ ...row, interviewer: other._id });
});

test('past, impossible and malformed times are refused', async () => {
  for (const slots of [[time('10:00', '11:00', '2020-01-01')], [time('11:00', '10:00')], [time('10:00', '25:00')], [time('10:00', '11:00', '2035-02-31')], [], 'x', undefined]) {
    expect((await as(coach, addSlots, { slots })).status).toBe(400);
  }
  expect((await as(coach, removeSlot, { id: { $ne: null } })).status).toBe(409);
});
