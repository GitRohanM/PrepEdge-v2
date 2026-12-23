/** @jest-environment node */
import { POST as confirmPayment } from '@/app/api/bookings/create/route';
import { GET as bookings, PUT as updateBooking } from '@/app/api/bookings/mine/route';
import { DELETE as deleteJob } from '@/app/api/company/jobs/route';
import { GET as applications, POST as apply, PUT as share } from '@/app/api/jobs/apply/route';
import { createBookingCalendarEvent } from '@/lib/calendar';
import { Booking, InterviewerService, JobApplication, JobListing, Session, TimeSlot, User } from '@/lib/models';
import { withTemporaryDatabase } from '../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/calendar', () => ({ createBookingCalendarEvent: jest.fn(async () => ({ meetLink: 'https://meet.example/room' })) }));
jest.mock('@/lib/razorpay', () => ({ razorpayKeys: () => ({ secret: 'test-only' }), signatureMatches: () => true, mockPaymentsAllowed: () => false }));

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
});
