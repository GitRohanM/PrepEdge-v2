/** @jest-environment node */
// Requests made by hand: too long, badly formed or too many. The pages never send these.
import { PUT as updateBooking } from '@/app/api/bookings/mine/route';
import { POST as rate } from '@/app/api/bookings/rate/route';
import { POST as writePost } from '@/app/api/community/posts/route';
import { POST as reply } from '@/app/api/community/reply/route';
import { POST as addJob, PUT as editJob } from '@/app/api/company/jobs/route';
import { POST as answer } from '@/app/api/interviews/answer/route';
import { DELETE as discard } from '@/app/api/interviews/sessions/route';
import { POST as apply } from '@/app/api/jobs/apply/route';
import { GET as report } from '@/app/api/report/route';
import { POST as shareLink } from '@/app/api/resources/route';
import { POST as addService } from '@/app/api/services/route';
import { POST as coach } from '@/app/api/users/coach/route';
import { PUT as saveProfile } from '@/app/api/users/profile/route';
import { CommunityPost, InterviewerService, JobApplication, JobListing, Resource, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUser;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUser._id), user: mockUser }) }));
jest.mock('@/services/langchain', () => ({}));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

const id = '507f1f77bcf86cd799439011';
const call = async (handler, body, query = '') => {
  const response = await handler(new Request('https://example.invalid/api?' + query, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const post = { title: 'A good question', body: 'How do you test this?', category: 'General' };
const job = { title: 'Developer', location: 'Pune', type: 'Full-time', skills: 'React', description: 'Build things.', salary: '10 LPA', isDraft: false };
const link = { title: 'A guide', url: 'https://a.com', category: 'Frontend' };
const long = 'x'.repeat(6001);

beforeEach(async () => { mockUser = (await User.create({ name: 'Asha', email: 'asha@example.com', companyName: 'Orbit', isApprovedCompany: true })).toObject(); });

test('text longer than the form allows is refused with a reason, and nothing is saved', async () => {
  const refused = {
    'a cover note': [apply, { jobId: id, message: 'x'.repeat(2001) }], 'a post': [writePost, { ...post, body: long }], 'a post title': [writePost, { ...post, title: 'x'.repeat(201) }],
    'a reply': [reply, { postId: id, body: 'x'.repeat(2001) }], 'a job title': [addJob, { ...job, title: 'x'.repeat(121) }], 'a job description': [addJob, { ...job, description: long }],
    'an edited draft': [editJob, { ...job, id, salary: 'x'.repeat(81) }], 'a service': [addService, { type: 'Mock', duration: 60, price: 100, description: 'x'.repeat(601) }],
    'a note for the student': [updateBooking, { id, interviewerNotes: 'x'.repeat(2001) }], 'a meeting link': [updateBooking, { id, meetingLink: 'https://a.com/' + 'x'.repeat(500) }],
    'a shared link': [shareLink, { ...link, title: 'x'.repeat(121) }],
  };
  for (const [name, [handler, body]] of Object.entries(refused)) {
    const { status, message } = await call(handler, body);
    expect([name, status, message]).toEqual([name, 400, expect.stringMatching(/Keep the .* (characters|to \d+)/)]);
  }
  for (const model of [CommunityPost, InterviewerService, JobApplication, JobListing, Resource]) expect(await model.countDocuments()).toBe(0);
});

test('the longest text that the forms allow is accepted', async () => {
  expect((await call(writePost, { ...post, title: 'x'.repeat(200), body: 'x'.repeat(5000) })).status).toBe(201);
  expect((await call(addJob, { ...job, title: 'x'.repeat(120), description: 'x'.repeat(6000) })).status).toBe(200);
  expect((await call(addService, { type: 'Mock', duration: '60', price: '100', description: 'x'.repeat(600) })).service).toMatchObject({ duration: 60, price: 100 });
});

test('ids and texts that are something else get a clear refusal, never a server error', async () => {
  const wrong = ['abc', { a: 1 }, 5, null, ['x']];
  for (const value of wrong) {
    const attempts = {
      rate: [rate, { bookingId: value, rating: 5 }], coach: [coach, { message: value === 'abc' ? 5 : value }], answer: [answer, { sessionId: value, questionIndex: 0, answer: 'A long enough answer.' }],
      apply: [apply, { jobId: value }], note: [apply, { jobId: id, message: { text: 'Hi' } }], reply: [reply, { postId: value, body: 'Hello' }],
      post: [writePost, { ...post, title: { a: 1 } }], tags: [writePost, { ...post, tags: 'react' }], job: [addJob, { ...job, title: { a: 1 } }], jobType: [addJob, { ...job, type: value }],
      booking: [updateBooking, { id: value, status: 'confirmed' }], status: [updateBooking, { id, status: 'constructor' }], service: [addService, { type: value === 'abc' ? 5 : value, duration: 60, price: 100 }],
    };
    for (const [name, [handler, body]] of Object.entries(attempts)) {
      const { status, message } = await call(handler, body);
      expect([name, value, status, typeof message]).toEqual([name, value, 400, 'string']);
      expect(message).not.toMatch(/Cast to|ObjectId|expected/);
    }
  }
  for (const handler of [rate, coach, answer, apply, reply, writePost, addJob, updateBooking, addService]) {
    expect((await handler(new Request('https://example.invalid/api', { method: 'POST', body: '{' }))).status).toBe(400);
  }
  expect((await call(report, undefined, 'sessionId=abc')).status).toBe(400);
  expect((await call(discard, undefined, 'sessionId=abc')).status).toBe(400);
});

test('one person cannot flood the public pages, and does not block anybody else', async () => {
  const statuses = async (times, ...args) => { const all = []; for (let i = 0; i < times; i++) all.push((await call(...args)).status); return all; };
  expect(await statuses(11, writePost, post)).toEqual([...Array(10).fill(201), 429]);
  expect(await statuses(11, shareLink, link)).toEqual([...Array(10).fill(201), 429]);
  const { _id: postId } = await CommunityPost.findOne();
  expect((await statuses(31, reply, { postId, body: 'Hello there' })).filter(status => status === 429)).toHaveLength(1);
  expect((await statuses(31, addJob, job)).filter(status => status === 429)).toHaveLength(1);
  expect((await statuses(31, apply, { jobId: id })).at(-1)).toBe(429);
  expect(await statuses(3, writePost, { ...post, body: long })).toEqual([400, 400, 400]); // a mistake doesn't count

  mockUser = (await User.create({ name: 'Ravi', email: 'ravi@example.com' })).toObject();
  expect((await call(writePost, post)).status).toBe(201);
}, 20000);

test('a profile photo can only be uploaded or removed, never pointed at another address', async () => {
  expect((await call(saveProfile, { profilePhoto: 'https://res.cloudinary.com/x/image/upload/v1/other.jpg' })).status).toBe(400);
  expect((await call(saveProfile, { profilePhoto: '', city: 'Pune' })).user).toMatchObject({ city: 'Pune', profilePhoto: '' });
});
