/** @jest-environment node */
import mongoose from 'mongoose';
import { DELETE as removePost, GET as listPosts } from '@/app/api/admin/community/route';
import { PUT as changeAccount } from '@/app/api/admin/users/route';
import { GET as listResources, PUT as review } from '@/app/api/admin/resources/route';
import { POST as writePost } from '@/app/api/community/posts/route';
import { POST as reply } from '@/app/api/community/reply/route';
import { GET as openJobs } from '@/app/api/jobs/route';
import { POST as apply } from '@/app/api/jobs/apply/route';
import { POST as shareLink } from '@/app/api/resources/route';
import { AdminEvent, CommunityPost, JobApplication, JobListing, Resource, User } from '@/lib/models';
import { withTemporaryDatabase } from '../test-utils/database';

const mockAdmin = { userId: '507f1f77bcf86cd799439011', user: { name: 'Admin' } };
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => mockAdmin }));

withTemporaryDatabase();

const call = async (handler, body, query = '') => {
  const response = await handler(new Request('https://example.invalid/api?' + query, body && { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const log = async () => (await AdminEvent.find().sort({ _id: 1 }).lean()).map(event => [event.area, event.action, event.target]);

test('a link is approved once, and a stale tab cannot delete it afterwards', async () => {
  const asha = await User.create({ name: 'Asha', email: 'asha@example.com' });
  const link = await Resource.create({ title: 'Guide', url: 'https://a.com', category: 'Frontend', isApproved: false, addedBy: asha._id });
  expect((await call(listResources)).resources).toEqual([expect.objectContaining({ title: 'Guide', addedBy: expect.objectContaining({ name: 'Asha' }) })]);
  expect((await call(review, { resourceId: link.id, action: 'remove' })).status).toBe(409);
  expect((await call(review, { resourceId: link.id, action: 'approve' })).status).toBe(200);
  expect((await call(review, { resourceId: link.id, action: 'approve' })).status).toBe(409);
  expect((await call(review, { resourceId: link.id, action: 'reject' })).status).toBe(409);
  expect((await call(listResources)).resources).toEqual([]);
  expect((await call(listResources, null, 'status=approved')).pagination.total).toBe(1);
  expect((await call(review, { resourceId: link.id, action: 'toString' })).status).toBe(400);
  expect((await call(review, { resourceId: link.id, action: 'remove' })).status).toBe(200);
  expect(await Resource.countDocuments()).toBe(0);
  expect(await log()).toEqual([['resources', 'Approved resource', 'Guide'], ['resources', 'Removed resource', 'Guide']]);
});

test('removing a reply leaves the rest of the post, and each removal is logged', async () => {
  const author = new mongoose.Types.ObjectId();
  const post = await CommunityPost.create({ author, title: 'Hello', body: 'A question', upvotedBy: [author], replies: [{ author, body: 'Good' }, { author, body: 'Spam link' }] });
  const { posts } = await call(listPosts, null, 'search=spam');
  expect(posts).toHaveLength(1);
  expect(posts[0]).not.toHaveProperty('upvotedBy');
  const spam = post.replies[1].id;
  expect((await call(removePost, { postId: post.id, replyId: spam })).status).toBe(200);
  expect((await call(removePost, { postId: post.id, replyId: spam })).status).toBe(409);
  expect((await CommunityPost.findById(post._id).lean()).replies.map(reply => reply.body)).toEqual(['Good']);
  expect((await call(removePost, { postId: post.id, replyId: null })).status).toBe(400); // never falls through to the whole post
  expect((await call(removePost, { postId: post.id })).status).toBe(200);
  expect(await CommunityPost.countDocuments()).toBe(0);
  expect(await log()).toEqual([['community', 'Removed reply', 'Hello'], ['community', 'Removed post', 'Hello']]);
});

test('what people write between < and > is kept, in posts, replies and links', async () => {
  const title = 'What does Array<string> mean?', code = 'I wrote Map<string, number> and if (a < b && c > d) return;';
  const { status, post } = await call(writePost, { title: ` ${title} `, body: code, tags: ['List<T>', { $ne: 1 }, ''] });
  expect(status).toBe(201);
  expect(post).toMatchObject({ title, body: code, tags: ['List<T>'] });
  expect((await call(reply, { postId: post._id, body: 'Use Set<string>' })).post.replies[0].body).toBe('Use Set<string>');
  const { resource } = await call(shareLink, { title: 'Promise<T> explained', url: 'https://a.com', description: 'Covers Promise<void>', category: 'Frontend', tags: ['Promise<T>'] });
  expect(resource).toMatchObject({ title: 'Promise<T> explained', description: 'Covers Promise<void>', tags: ['Promise<T>'] });
  expect((await call(writePost, { title: { a: 1 }, body: code })).status).toBe(400);
});

test('suspending a company closes its jobs, and nobody can send it their details', async () => {
  const [orbit, other] = await User.create([{ name: 'Orbit', email: 'o@example.com', accountType: 'company' }, { name: 'Nova', email: 'n@example.com', accountType: 'company' }]);
  await User.create({ _id: mockAdmin.userId, name: 'Asha', email: 'asha@example.com' });
  const job = (company, title, more) => JobListing.create({ company, companyName: 'X', title, isActive: true, publishedAt: new Date(), ...more });
  const mine = await job(orbit._id, 'Developer');
  await job(orbit._id, 'Draft', { isActive: false, isDraft: true });
  await job(other._id, 'Designer');
  const shown = async () => (await call(openJobs)).jobs.map(item => item.title).sort();
  const suspend = isActive => call(changeAccount, { userId: orbit.id, isActive });
  expect(await shown()).toEqual(['Designer', 'Developer']);

  expect((await suspend(false)).status).toBe(200);
  expect(await shown()).toEqual(['Designer']);
  expect((await call(apply, { jobId: mine.id })).status).toBe(400);
  // A job of an account suspended before jobs were closed with it.
  await JobListing.updateOne({ _id: mine._id }, { isActive: true });
  expect(await call(apply, { jobId: mine.id })).toMatchObject({ success: false, message: 'This job is no longer active' });
  expect(await JobApplication.countDocuments()).toBe(0);
  expect((await JobListing.findById(mine._id)).applicants).toBe(0);

  expect((await suspend(false)).status).toBe(409);
  await JobListing.updateOne({ _id: mine._id }, { isActive: false });
  expect((await suspend(true)).status).toBe(200);
  expect(await shown()).toEqual(['Designer']); // the company decides what to post again
});
