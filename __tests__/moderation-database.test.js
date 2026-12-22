/** @jest-environment node */
import mongoose from 'mongoose';
import { DELETE as removePost, GET as listPosts } from '@/app/api/admin/community/route';
import { GET as listResources, PUT as review } from '@/app/api/admin/resources/route';
import { AdminEvent, CommunityPost, Resource, User } from '@/lib/models';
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
