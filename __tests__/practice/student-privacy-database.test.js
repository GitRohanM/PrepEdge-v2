/** @jest-environment node */
import { POST as confirmPayment } from '@/app/api/bookings/create/route';
import { GET as bookings, PUT as updateBooking } from '@/app/api/bookings/mine/route';
import { DELETE as deleteJob } from '@/app/api/company/jobs/route';
import { GET as applications, POST as apply, PUT as share } from '@/app/api/jobs/apply/route';
import { createBookingCalendarEvent } from '@/lib/bookings/calendar';
import { eraseForgottenApplications, forgottenApplications, overlappingTimes } from '@/lib/site/data-check';
import { Booking, InterviewerService, JobApplication, JobListing, Session, TimeSlot, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/bookings/calendar', () => ({ createBookingCalendarEvent: jest.fn(async () => ({ meetLink: 'https://meet.example/room' })) }));
jest.mock('@/lib/payments/razorpay', () => ({ razorpayKeys: () => ({ secret: 'test-only' }), signatureMatches: () => true, mockPaymentsAllowed: () => false }));

withTemporaryDatabase();

const as = async (user, handler, body) => {
  mockUserId = user._id;
  const response = await handler(new Request('https://example.invalid/api', body && { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const person = (name, fields) => User.create({ name, email: name + '@example.com', isVerified: true, ...fields });
let asha;
beforeEach(async () => { asha = await person('asha', { phone: '9000000001', city: 'Pune' }); });

describe('a booking', () => {
  let coach, booking;
  beforeEach(async () => {
    process.env.GOOGLE_CALENDAR_REFRESH_TOKEN = 'test-only';
    coach = await person('coach', { accountType: 'interviewer', phone: '9000000002' });
    const service = await InterviewerService.create({ interviewer: coach._id, type: 'Mock interview', duration: 60, price: 500 });
    const slot = await TimeSlot.create({ interviewer: coach._id, date: '2035-05-01', startTime: '10:00', endTime: '11:00', isBooked: true });
    booking = await Booking.create({
      student: asha._id, interviewer: coach._id, service: service._id, slot: slot._id, date: '2035-05-01', startTime: '10:00', amount: 500, status: 'paid',
      razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: 'signature_1', studentNotes: 'I froze in my last interview',
    });
  });
  afterEach(() => { delete process.env.GOOGLE_CALENDAR_REFRESH_TOKEN; });

  test('shows neither side a phone number or payment reference, on reading or changing it', async () => {
    const seen = [
      await as(coach, bookings), await as(asha, bookings),
      await as(coach, updateBooking, { id: booking.id, status: 'confirmed' }),
      await as(asha, confirmPayment, { razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: 'signature_1' }),
    ];
    expect(seen.map(s => s.status)).toEqual([200, 200, 200, 200]);
    expect(JSON.stringify(seen)).not.toMatch(/razorpay|order_1|pay_1|signature_1|90000000|phone|Pune/);
    // What the expert needs is still there.
    expect(seen[0].bookings[0]).toMatchObject({
      status: 'paid', amount: 500, studentNotes: 'I froze in my last interview',
      student: { name: 'asha', email: 'asha@example.com' }, service: { type: 'Mock interview', duration: 60 },
    });
    expect(seen[1].bookings[0].interviewer.name).toBe('coach');
    expect(seen[2].booking).toMatchObject({ status: 'confirmed', meetingLink: 'https://meet.example/room' });
  });

  test('keeps the student’s own notes out of the calendar event', async () => {
    await as(coach, updateBooking, { id: booking.id, status: 'confirmed' });
    expect(createBookingCalendarEvent).toHaveBeenCalledWith(expect.objectContaining({ studentEmail: 'asha@example.com', startTime: '10:00' }));
    expect(JSON.stringify(createBookingCalendarEvent.mock.calls)).not.toContain('froze');
  });
});

describe('deleting a job', () => {
  let company, job;
  beforeEach(async () => {
    company = await person('orbit', { accountType: 'company' });
    job = await JobListing.create({ company: company._id, companyName: 'Orbit', title: 'Developer' });
    await Session.create({ user: asha._id, status: 'completed', summary: { answeredQuestions: 1, avgScore: 80 }, answers: [{ userAnswer: 'I added the missing index.', evaluation: { score: 80, modelUsed: 'groq/test' } }] });
  });

  test('erases what applicants sent, and leaves the student a line about it', async () => {
    const other = await JobListing.create({ company: company._id, companyName: 'Orbit', title: 'Designer' });
    for (const jobId of [job.id, other.id]) await as(asha, apply, { jobId, message: 'Call me on 9000000001', shareScore: true, shownScore: 80 });
    expect((await as(await person('rival', { accountType: 'company' }), deleteJob, { id: job.id })).status).toBe(404);
    expect((await as(company, deleteJob, { id: job.id })).status).toBe(200);

    expect(await JobListing.countDocuments()).toBe(1);
    const [erased] = await JobApplication.find({ job: job._id }).lean();
    expect(erased).toMatchObject({ mockScore: null, removedJob: { title: 'Developer', companyName: 'Orbit' } });
    for (const field of ['name', 'email', 'message', 'resumeUrl']) expect(erased).not.toHaveProperty(field);
    expect(await JobApplication.findOne({ job: other._id }).lean()).toMatchObject({ name: 'asha', message: 'Call me on 9000000001', mockScore: 80 });

    const mine = (await as(asha, applications)).applications.find(a => !a.job);
    expect(mine.removedJob.title).toBe('Developer');
    expect((await as(asha, share, { appId: mine._id, shareScore: true, shownScore: 80 })).status).toBe(404);
    expect((await as(asha, share, { appId: mine._id, shareScore: false })).status).toBe(200);
  });

  test('counts one application when a student presses Apply twice', async () => {
    const replies = await Promise.all([1, 2, 3].map(() => as(asha, apply, { jobId: job.id, message: 'Hello' })));
    expect(replies.map(reply => reply.status).sort()).toEqual([200, 400, 400]);
    expect(replies.filter(reply => reply.code === 'ALREADY_APPLIED')).toHaveLength(2);
    expect(await JobApplication.countDocuments()).toBe(1);
    expect((await JobListing.findById(job._id)).applicants).toBe(1);
  });

  test('erases a score that is shared at the same moment', async () => {
    for (let round = 0; round < 6; round++) {
      const next = await JobListing.create({ company: company._id, companyName: 'Orbit', title: 'Designer' });
      const { application } = await as(asha, apply, { jobId: next.id, message: 'Call me' });
      const both = [
        () => as(asha, share, { appId: application._id, shareScore: true, shownScore: 80 }),
        () => as(company, deleteJob, { id: next.id }),
      ];
      const running = [];
      for (const call of round % 2 ? both.reverse() : both) { running.push(call()); await Promise.resolve(); }
      await Promise.all(running);
      const row = await JobApplication.findById(application._id).lean();
      expect(row).toMatchObject({ mockScore: null, removedJob: { title: 'Designer' } });
      for (const field of ['name', 'email', 'message']) expect(row).not.toHaveProperty(field);
    }
  });

  test('is all or nothing: when the details cannot be erased, the job stays', async () => {
    await as(asha, apply, { jobId: job.id, message: 'Hello' });
    const broken = jest.spyOn(JobApplication, 'updateMany').mockImplementationOnce(() => { throw new Error('offline'); });
    await expect(as(company, deleteJob, { id: job.id })).rejects.toThrow('offline');
    broken.mockRestore();
    expect(await JobListing.countDocuments()).toBe(1);
    expect(await JobApplication.findOne().lean()).toMatchObject({ message: 'Hello' });
    expect((await as(company, deleteJob, { id: job.id })).status).toBe(200);
  });

  test('leaves no details behind from students applying at the same moment', async () => {
    const students = await Promise.all(Array.from({ length: 8 }, (_, i) => person('student' + i)));
    await Promise.all([
      ...students.slice(0, 4).map(s => as(s, apply, { jobId: job.id, message: 'Hello' })),
      as(company, deleteJob, { id: job.id }),
      ...students.slice(4).map(s => as(s, apply, { jobId: job.id, message: 'Hello' })),
    ]);
    expect(await JobListing.countDocuments()).toBe(0);
    expect(await JobApplication.countDocuments({ $or: [{ email: { $exists: true } }, { message: { $exists: true } }, { removedJob: null }] })).toBe(0);
  });

  // Jobs deleted before the app erased anything left applications like this one behind.
  describe('that was deleted long ago', () => {
    let left, kept;
    beforeEach(async () => {
      const other = await JobListing.create({ company: company._id, companyName: 'Orbit', title: 'Designer' });
      left = (await as(asha, apply, { jobId: job.id, message: 'Call me on 9000000001', shareScore: true, shownScore: 80 })).application;
      kept = (await as(asha, apply, { jobId: other.id, message: 'Hello', shareScore: true, shownScore: 80 })).application;
      await JobListing.deleteOne({ _id: job._id });
    });

    test('gets no new score, but a shared one can still be taken back', async () => {
      expect((await as(asha, share, { appId: left._id, shareScore: false })).status).toBe(200);
      expect(await as(asha, share, { appId: left._id, shareScore: true, shownScore: 80 })).toMatchObject({ status: 404, message: expect.stringContaining('job was removed') });
      expect((await JobApplication.findById(left._id)).mockScore).toBeNull();
      expect((await as(asha, share, { appId: kept._id, shareScore: true, shownScore: 80 })).status).toBe(200);
    });

    test('has its applications erased by the check of older data, once', async () => {
      // An erased one that kept a detail by mistake is found too, and keeps its own line.
      const half = await JobApplication.create({ job: job._id, student: company._id, email: 'left@example.com', removedJob: { title: 'Developer', companyName: 'Orbit' } });
      expect((await forgottenApplications()).map(row => String(row._id)).sort()).toEqual([left._id, half.id].map(String).sort());
      expect(await eraseForgottenApplications(1)).toBe(2);
      for (const [id, title] of [[left._id, 'Removed job'], [half._id, 'Developer']]) {
        const row = await JobApplication.findById(id).lean();
        expect(row).toMatchObject({ mockScore: null, removedJob: { title } });
        for (const field of ['name', 'email', 'message', 'resumeUrl']) expect(row).not.toHaveProperty(field);
      }
      expect(await eraseForgottenApplications()).toBe(0);
      expect(await JobApplication.findById(kept._id).lean()).toMatchObject({ name: 'asha', message: 'Hello', mockScore: 80 });
    });
  });
});

test('the check of older data finds times that overlap, not times that touch', async () => {
  const [coach, other] = await Promise.all([person('coach'), person('other')]);
  const add = (expert, startTime, endTime, date = '2035-05-01') => TimeSlot.create({ interviewer: expert._id, date, startTime, endTime });
  await add(coach, '09:00', '13:00');
  await add(coach, '10:00', '10:30'); // inside the long one
  await add(coach, '11:00', '12:00'); // also inside it, and after the short one
  await add(coach, '13:00', '14:00');
  await add(coach, '09:30', '10:30', '2035-05-02');
  await add(other, '09:30', '10:30');
  expect((await overlappingTimes()).map(pair => pair.map(slot => slot.startTime))).toEqual([['09:00', '10:00'], ['09:00', '11:00']]);
});
