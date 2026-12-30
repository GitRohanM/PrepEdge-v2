/** @jest-environment node */
// Experts, companies and links that an admin has to approve, against a temporary database.
import { PUT as review } from '@/app/api/admin/resources/route';
import { GET as accounts, PUT as change } from '@/app/api/admin/users/route';
import { GET as stats } from '@/app/api/admin/stats/route';
import { POST as addJob, PUT as editJob } from '@/app/api/company/jobs/route';
import { POST as apply } from '@/app/api/jobs/apply/route';
import { GET as openJobs } from '@/app/api/jobs/route';
import { GET as me } from '@/app/api/users/me/route';
import { AdminEvent, JobApplication, JobListing, Notification, Resource, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUser;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUser._id), user: mockUser }) }));

withTemporaryDatabase();

const as = async (user, handler, body, query = '') => {
  mockUser = user;
  const response = await handler(new Request('https://example.invalid/api?' + query, body && { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const person = (name, fields) => User.create({ name, email: name.toLowerCase() + '@example.com', isVerified: true, ...fields });
const waiting = async (query = '') => (await as(admin, accounts, null, 'status=pending' + query)).users.map(user => user.name);
const told = async user => (await Notification.find({ user: user._id }).sort({ _id: 1 }).lean()).map(({ title, actionUrl }) => [title, actionUrl]);
const onBoard = async () => (await as(admin, openJobs)).jobs.map(job => job.title);
const post = { title: 'Developer', isDraft: false };
let admin, orbit, asha;
beforeEach(async () => {
  admin = await person('Dev', { isAdmin: true, accountType: 'company' }); // an admin can have any kind of account
  orbit = await person('Orbit', { accountType: 'company', isApprovedCompany: false });
  asha = await person('Asha');
});

test('a new company writes drafts, and publishes once an admin has approved it', async () => {
  expect(await as(orbit, addJob, post)).toMatchObject({ status: 403, code: 'NOT_APPROVED' });
  const { job } = await as(orbit, addJob, { ...post, isDraft: true });
  expect((await as(orbit, editJob, { ...post, id: job._id })).status).toBe(403);
  expect((await as(orbit, editJob, { ...post, id: job._id, title: 'Engineer', isDraft: true })).status).toBe(200);
  expect(await onBoard()).toEqual([]);
  expect((await as(orbit, me)).user.isApprovedCompany).toBe(false);
  expect(await waiting()).toEqual(['Orbit']);

  expect((await as(admin, change, { userId: orbit.id, isApprovedCompany: true })).status).toBe(200);
  expect((await as(admin, change, { userId: orbit.id, isApprovedCompany: true })).status).toBe(409); // once is enough
  expect(await told(orbit)).toEqual([['You’re approved', '/company/jobs']]);
  expect(await waiting()).toEqual([]);
  expect((await as(orbit, editJob, { ...post, id: job._id, title: 'Engineer' })).status).toBe(200);
  expect(await onBoard()).toEqual(['Engineer']);
  expect((await AdminEvent.findOne()).action).toBe('Approved company');
});

test('withdrawing the approval closes its jobs, and nobody can apply any more', async () => {
  await as(admin, change, { userId: orbit.id, isApprovedCompany: true });
  const { job } = await as(orbit, addJob, post);
  expect((await as(asha, apply, { jobId: job._id })).status).toBe(200);
  await as(admin, change, { userId: orbit.id, isApprovedCompany: false });
  expect(await onBoard()).toEqual([]);
  expect((await as(orbit, addJob, post)).status).toBe(403);
  // A job that was being published in the same moment.
  const late = await JobListing.create({ company: orbit._id, companyName: 'Orbit', title: 'Late', isActive: true, publishedAt: new Date() });
  expect(await as(asha, apply, { jobId: late.id })).toMatchObject({ success: false, message: 'This job is no longer active' });
  expect(await JobApplication.countDocuments()).toBe(1);
  expect((await told(orbit)).at(-1)).toEqual(['Your approval was withdrawn', '/company/jobs']);
});

test('a company from before this rule keeps publishing if it already did, and otherwise waits', async () => {
  const [busy, quiet] = [await person('Busy', { accountType: 'company' }), await person('Quiet', { accountType: 'company' })];
  await JobListing.create({ company: busy._id, companyName: 'Busy', title: 'Old job', isActive: false, publishedAt: new Date(0) });
  await JobListing.create({ company: quiet._id, companyName: 'Quiet', title: 'Draft', isActive: false, isDraft: true });
  expect((await as(busy, addJob, post)).status).toBe(200);
  expect((await as(quiet, addJob, post)).status).toBe(403);
  expect(await waiting()).toEqual(['Orbit', 'Quiet']);
  const shown = Object.fromEntries((await as(admin, accounts, null, 'role=company')).users.map(user => [user.name, user.isApprovedCompany]));
  expect(shown).toMatchObject({ Busy: true, Quiet: false, Orbit: false });

  await as(admin, change, { userId: busy.id, isApprovedCompany: false }); // its old job doesn't bring the approval back
  expect((await as(busy, addJob, post)).status).toBe(403);
});

test('experts and companies wait in one list that can be searched, without anybody who is not ready', async () => {
  await person('Meera', { accountType: 'interviewer' });
  await person('Unverified', { accountType: 'company', isApprovedCompany: false, isVerified: false });
  await person('Suspended', { accountType: 'company', isApprovedCompany: false, isActive: false });
  expect(await waiting()).toEqual(['Orbit', 'Meera']);
  expect(await waiting('&search=meer')).toEqual(['Meera']);
  const { stats: { pendingCount }, queue } = await as(admin, stats);
  expect([pendingCount, queue.map(user => user.name)]).toEqual([2, ['Orbit', 'Meera']]);
});

test('an expert hears about an approval and its withdrawal, and an approval fits only its own kind of account', async () => {
  const meera = await person('Meera', { accountType: 'interviewer' });
  expect((await as(admin, change, { userId: meera.id, isApprovedCompany: true })).status).toBe(409);
  expect((await as(admin, change, { userId: orbit.id, isApprovedInterviewer: true })).status).toBe(409);
  expect((await as(admin, change, { userId: meera.id, isApprovedInterviewer: true, isApprovedCompany: true })).status).toBe(400);
  expect(await Notification.countDocuments()).toBe(0);
  await as(admin, change, { userId: meera.id, isApprovedInterviewer: true });
  await as(admin, change, { userId: meera.id, isApprovedInterviewer: false });
  expect(await told(meera)).toEqual([['You’re approved', '/interviewer'], ['Your approval was withdrawn', '/interviewer']]);
});

test('somebody who shared a link hears when it is accepted, and only then', async () => {
  const link = title => Resource.create({ title, url: 'https://a.com', category: 'Frontend', isApproved: false, addedBy: asha._id });
  const [good, bad] = [await link('Closures'), await link('Spam')];
  await as(admin, review, { resourceId: good.id, action: 'approve' });
  await as(admin, review, { resourceId: bad.id, action: 'reject' });
  expect(await told(asha)).toEqual([['Your link is live', '/dashboard/resources']]);
});
