/** @jest-environment node */
import { PUT as stage } from '@/app/api/company/applicants/route';
import { POST as create, PUT as update } from '@/app/api/company/jobs/route';
import { GET as browse } from '@/app/api/jobs/route';
import { POST as apply } from '@/app/api/jobs/apply/route';
import { JobApplication, JobListing, User } from '@/lib/models';
import { sendNotification } from '@/lib/api';
import { logError } from '@/lib/logger';
import { sendApplicationStatusEmail } from '@/lib/email/email';
import { listingWindow } from '@/lib/hiring/hiring';

jest.mock('@/lib/middleware', () => ({
  requireAuth: async () => ({ userId: 'owner', user: { companyName: 'Orbit Studio' } }),
}));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/api', () => ({
  applyRouteRateLimit: jest.fn(),
  safeJson: req => req.json(),
  jsonError: (message, status = 400) => Response.json({ success: false, message }, { status }),
  sendNotification: jest.fn(),
}));
jest.mock('@/lib/hiring/company-approval', () => ({ companyApproved: async () => true }));
let mockLater = [];
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: work => mockLater.push(work) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn() }));
jest.mock('@/lib/email/email', () => ({ sendApplicationStatusEmail: jest.fn() }));
jest.mock('@/lib/models', () => ({
  JobListing: {
    find: jest.fn(), findById: jest.fn(), create: jest.fn(),
    findOneAndUpdate: jest.fn(), aggregate: jest.fn(), countDocuments: jest.fn(),
  },
  JobApplication: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), create: jest.fn() },
  User: { findById: jest.fn() },
}));

const id = '0123456789abcdef01234567';
const req = fields => ({ json: async () => fields });
const selected = value => ({ select: () => ({ lean: async () => value }) });
const live = { isActive: true, createdAt: new Date() };
const expired = new Date(Date.now() - listingWindow - 60000);

beforeEach(() => {
  jest.resetAllMocks();
  JobListing.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: async () => [{ _id: 'owned-job' }] }) }) });
  mockLater = [];
  User.findById.mockReturnValue({ select: () => ({ lean: async () => ({}) }), lean: async () => ({ name: 'Candidate' }) });
  JobListing.findById.mockReturnValue({ lean: async () => live });
  sendApplicationStatusEmail.mockResolvedValue(undefined);
});

test('only an owned application at the expected stage may change', async () => {
  expect((await stage(req({ appId: id, status: 'invalid' }))).status).toBe(400);
  JobApplication.findOne.mockReturnValueOnce(selected(null)).mockReturnValueOnce(selected({ status: 'hired' }));
  const change = req({ appId: id, status: 'rejected', previousStatus: 'applied' });
  expect((await stage(change)).status).toBe(404);
  expect(JobListing.find).toHaveBeenCalledWith({ company: 'owner' });
  expect(JobApplication.findOne).toHaveBeenCalledWith({ _id: id, job: { $in: ['owned-job'] }, withdrawnAt: null });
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
    { _id: id, status: 'shortlisted', job: { $in: ['owned-job'] }, withdrawnAt: null },
    { $set: { status }, $addToSet: { stagesReached: { $each: ['shortlisted', status] } } },
    { returnDocument: 'after', runValidators: true }
  );
  // The email is handed over to run after the answer. Vercel may stop anything else that is still going on then.
  expect(sendApplicationStatusEmail).not.toHaveBeenCalled();
  expect(mockLater).toHaveLength(1);
  sendApplicationStatusEmail.mockRejectedValueOnce(new Error('Mailbox full'));
  await mockLater[0]();
  expect(logError).toHaveBeenCalledWith('hiring.status_email_failed', expect.objectContaining({ message: 'Mailbox full' }));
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
  const query = { sort: () => query, skip: () => query, limit: () => query, lean: async () => [] };
  JobListing.find.mockReturnValue(query);
  JobListing.countDocuments.mockResolvedValue(0);
  expect((await browse({ url: 'https://example.invalid/api/jobs' })).status).toBe(200);
  const [[match]] = JobListing.find.mock.calls;
  expect(match).toEqual({ isActive: true, isDraft: { $ne: true }, publishedAt: { $gt: expect.any(Date) } });
  expect(JobListing.countDocuments).toHaveBeenCalledWith(match);
});

test.each([{ ...live, isDraft: true }, { ...live, isActive: false }, { ...live, createdAt: expired }])(
  'applications cannot bypass listing state %#', async listing => {
    JobListing.findById.mockReturnValue({ lean: async () => listing });
    expect((await apply(req({ jobId: id }))).status).toBe(400);
    expect(JobApplication.create).not.toHaveBeenCalled();
  }
);
