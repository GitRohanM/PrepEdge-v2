/** @jest-environment node */
import { PUT as stage } from '@/app/api/company/applicants/route';
import { POST as create, PUT as update } from '@/app/api/company/jobs/route';
import { GET as browse } from '@/app/api/jobs/route';
import { POST as apply, PUT as share } from '@/app/api/jobs/apply/route';
import { JobApplication, JobListing, Session, User } from '@/lib/models';
import { sendNotification } from '@/lib/api';
import { sendApplicationStatusEmail } from '@/lib/email';
import { listingWindow } from '@/lib/hiring';

jest.mock('@/lib/middleware', () => ({
  requireAuth: async () => ({ userId: 'owner', user: { companyName: 'Orbit Studio' } }),
}));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/api', () => ({
  safeJson: req => req.json(),
  jsonError: (message, status = 400) => Response.json({ success: false, message }, { status }),
  sendNotification: jest.fn(),
}));
jest.mock('@/lib/email', () => ({ sendApplicationStatusEmail: jest.fn() }));
jest.mock('@/lib/models', () => ({
  JobListing: {
    find: jest.fn(), findById: jest.fn(), updateOne: jest.fn(), create: jest.fn(),
    findOneAndUpdate: jest.fn(), aggregate: jest.fn(), countDocuments: jest.fn(),
  },
  JobApplication: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), create: jest.fn() },
  Session: { find: jest.fn() },
  User: { findById: jest.fn() },
}));

const id = '0123456789abcdef01234567';
const req = fields => ({ json: async () => fields });
const selected = value => ({ select: () => ({ lean: async () => value }) });
const live = { isActive: true, createdAt: new Date() };
const expired = new Date(Date.now() - listingWindow - 60000);

beforeEach(() => {
  jest.resetAllMocks();
  JobListing.find.mockReturnValue(selected([{ _id: 'owned-job' }]));
  User.findById.mockReturnValue({ lean: async () => ({ name: 'Candidate' }) });
  JobListing.findById.mockReturnValue({ lean: async () => live });
  JobListing.updateOne.mockResolvedValue({ matchedCount: 1 });
  sendApplicationStatusEmail.mockResolvedValue(undefined);
});

test('only an owned application at the expected stage may change', async () => {
  expect((await stage(req({ appId: id, status: 'invalid' }))).status).toBe(400);
  JobApplication.findOne.mockReturnValueOnce(selected(null)).mockReturnValueOnce(selected({ status: 'hired' }));
  const change = req({ appId: id, status: 'rejected', previousStatus: 'applied' });
  expect((await stage(change)).status).toBe(404);
  expect(JobListing.find).toHaveBeenCalledWith({ company: 'owner' });
  expect(JobApplication.findOne).toHaveBeenCalledWith({ _id: id, job: { $in: ['owned-job'] } });
  expect((await stage(change)).status).toBe(409);
  expect(JobApplication.findOneAndUpdate).not.toHaveBeenCalled();
  expect(sendApplicationStatusEmail).not.toHaveBeenCalled();
  expect(sendNotification).not.toHaveBeenCalled();
});

test.each(['interviewed', 'hired', 'rejected'])('records %s and the previous stage, and notifies once', async status => {
  JobApplication.findOne.mockReturnValueOnce(selected({ status: 'shortlisted' })).mockReturnValueOnce(selected({ status }));
  const app = {
    _id: id, job: { _id: 'owned-job', title: 'Engineer', companyName: 'Orbit Studio' },
    student: { _id: 'candidate', name: 'Candidate', email: 'candidate@example.invalid' },
  };
  JobApplication.findOneAndUpdate.mockReturnValue({ populate: () => ({ populate: async () => app }) });
  const change = req({ appId: id, status, previousStatus: 'shortlisted' });
  expect((await stage(change)).status).toBe(200);
  expect((await stage(change)).status).toBe(200);
  expect(JobApplication.findOneAndUpdate).toHaveBeenCalledTimes(1);
  expect(JobApplication.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: id, status: 'shortlisted', job: { $in: ['owned-job'] } },
    { $set: { status }, $addToSet: { stagesReached: { $each: ['shortlisted', status] } } },
    { new: true, runValidators: true }
  );
  expect(sendApplicationStatusEmail).toHaveBeenCalledTimes(1);
  expect(sendNotification).toHaveBeenCalledTimes(1);
});

test('drafts are private and the original create request still publishes', async () => {
  const role = { title: 'Engineer' };
  expect((await create(req({ ...role, isDraft: 'true' }))).status).toBe(400);
  await create(req({ ...role, isDraft: true }));
  await create(req(role));
  expect(JobListing.create).toHaveBeenCalledTimes(2);
  expect(JobListing.create).toHaveBeenNthCalledWith(1, expect.objectContaining({
    company: 'owner', isDraft: true, isActive: false, publishedAt: null,
  }));
  expect(JobListing.create).toHaveBeenNthCalledWith(2, expect.objectContaining({
    companyName: 'Orbit Studio', isActive: true, isDraft: false, publishedAt: expect.any(Date),
  }));
});

test('publishing a draft starts a fresh window, closing only affects an owned live listing', async () => {
  JobListing.findOneAndUpdate.mockResolvedValueOnce(live).mockResolvedValueOnce(null);
  expect((await update(req({ id, title: 'Engineer', isDraft: false }))).status).toBe(200);
  expect(JobListing.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: id, company: 'owner', isDraft: true },
    { $set: expect.objectContaining({ isActive: true, isDraft: false, publishedAt: expect.any(Date) }) },
    expect.anything()
  );
  expect((await update(req({ id, close: true }))).status).toBe(409);
  expect(JobListing.findOneAndUpdate).toHaveBeenLastCalledWith(
    { _id: id, company: 'owner', isActive: true, isDraft: { $ne: true } },
    { $set: { isActive: false } }, expect.anything()
  );
});

test('public listings and pagination both exclude drafts, closed jobs and old posts', async () => {
  JobListing.aggregate.mockResolvedValue([]);
  JobListing.countDocuments.mockResolvedValue(0);
  expect((await browse({ url: 'https://example.invalid/api/jobs' })).status).toBe(200);
  const match = JobListing.aggregate.mock.calls[0][0][0].$match;
  expect(match).toEqual({
    isActive: true, isDraft: { $ne: true },
    $expr: { $gt: [{ $ifNull: ['$publishedAt', '$createdAt'] }, expect.any(Date)] },
  });
  expect(JobListing.countDocuments).toHaveBeenCalledWith(match);
});

test.each([{ ...live, isDraft: true }, { ...live, isActive: false }, { ...live, createdAt: expired }])(
  'applications cannot bypass listing state %#', async listing => {
    JobListing.findById.mockReturnValue({ lean: async () => listing });
    expect((await apply(req({ jobId: id }))).status).toBe(400);
    expect(JobApplication.create).not.toHaveBeenCalled();
  }
);

test('applications ignore client scores, default to private and average only completed scored rounds on opt-in', async () => {
  JobListing.findById.mockReturnValue({ lean: async () => ({ ...live, createdAt: expired, publishedAt: new Date() }) });
  await apply(req({ jobId: id, mockScore: 100 }));
  expect(JobApplication.create).toHaveBeenCalledWith(expect.objectContaining({ mockScore: null }));
  expect(Session.find).not.toHaveBeenCalled();
  Session.find.mockReturnValue(selected([
    { summary: { avgScore: 91, answeredQuestions: 4 } },
    { summary: { avgScore: 0, answeredQuestions: 1 } },
    { summary: { avgScore: 0, answeredQuestions: 0 } },
    { summary: { avgScore: null } },
    { summary: { avgScore: 90, answeredQuestions: 2 }, answers: [{ evaluation: { modelUsed: 'groq/test' } }, { evaluation: { modelUsed: 'rule-based-fallback' } }] },
  ]));
  await apply(req({ jobId: id, shareScore: true, mockScore: 100 }));
  expect(Session.find).toHaveBeenCalledWith({ user: 'owner', status: 'completed' });
  expect(JobApplication.create).toHaveBeenLastCalledWith(expect.objectContaining({ mockScore: 46, student: 'owner' }));
});

test('sharing can be withdrawn per owned application, and no score is invented for empty history', async () => {
  JobApplication.findOneAndUpdate.mockResolvedValueOnce({ mockScore: null });
  expect((await share(req({ appId: id, shareScore: false }))).status).toBe(200);
  expect(JobApplication.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: id, student: 'owner' }, { $set: { mockScore: null } }, expect.anything()
  );
  Session.find.mockReturnValue(selected([]));
  expect((await share(req({ appId: id, shareScore: true }))).status).toBe(400);
  expect(JobApplication.findOneAndUpdate).toHaveBeenCalledTimes(1);
});
