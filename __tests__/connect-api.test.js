/** @jest-environment node */
import { GET as posts } from '@/app/api/community/posts/route';
import { POST as reply, PUT as vote } from '@/app/api/community/reply/route';
import { GET as jobs } from '@/app/api/jobs/route';
import { GET as resources, POST as share } from '@/app/api/resources/route';
import { requireAuth } from '@/lib/middleware';
import { CommunityPost, JobListing, Resource } from '@/lib/models';

jest.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: async () => ({ ok: true }) }));
jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn() }));
jest.mock('@/lib/models', () => ({
  CommunityPost: { find: jest.fn(), countDocuments: jest.fn(), findOneAndUpdate: jest.fn(), findByIdAndUpdate: jest.fn() },
  JobListing: { aggregate: jest.fn(), countDocuments: jest.fn() },
  Resource: { find: jest.fn(), countDocuments: jest.fn(), create: jest.fn() },
}));

const id = 'a'.repeat(24);
const get = path => new Request('http://test' + path);
const send = body => new Request('http://test/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const rows = list => { const query = { lean: async () => list }; for (const name of ['populate', 'sort', 'skip', 'limit']) query[name] = jest.fn(() => query); return query; };

beforeEach(() => {
  jest.resetAllMocks();
  requireAuth.mockResolvedValue({ userId: 'me' });
});

test('posts need a login, name each replier and never list the voters', async () => {
  const query = rows([{ _id: id, title: 'Hi', upvotes: 2, upvotedBy: ['me', 'other'] }]);
  CommunityPost.find.mockReturnValue(query);
  CommunityPost.countDocuments.mockResolvedValue(1);
  const body = await (await posts(get('/api/community/posts'))).json();
  expect(body.posts).toEqual([{ _id: id, title: 'Hi', upvotes: 2, voted: true, mine: false, replies: [] }]);
  expect(query.populate.mock.calls[0][0]).toContainEqual(expect.objectContaining({ path: 'replies.author' }));
  requireAuth.mockResolvedValue({ error: new Response(null, { status: 401 }) });
  expect((await posts(get('/api/community/posts'))).status).toBe(401);
});

test('a vote is added once, then removed, in single database steps', async () => {
  CommunityPost.findOneAndUpdate.mockResolvedValueOnce({ upvotes: 1 });
  expect(await (await vote(send({ postId: id }))).json()).toMatchObject({ voted: true, upvotes: 1 });
  CommunityPost.findOneAndUpdate.mockResolvedValueOnce(null).mockResolvedValueOnce({ upvotes: 0 });
  expect(await (await vote(send({ postId: id }))).json()).toMatchObject({ voted: false, upvotes: 0 });
  expect(CommunityPost.findOneAndUpdate.mock.calls.map(call => call[0].upvotedBy)).toEqual([{ $ne: 'me' }, { $ne: 'me' }, 'me']);
  expect((await reply(send({ postId: { $ne: null }, body: 'hello' }))).status).toBe(400);
});

test.each([
  [{ title: 'Guide', url: 'not a link', category: 'Frontend' }, /full link/],
  [{ title: 'Guide', url: 'javascript:alert(1)', category: 'Frontend' }, /full link/],
  [{ title: 'Guide', url: 'https://a.com', category: 'Frontend', type: 'course' }, /type from the list/],
  [{ url: 'https://a.com', category: 'Frontend' }, /Enter a title/],
])('an invalid resource gets a clear message %#', async (body, message) => {
  const response = await share(send(body));
  expect(response.status).toBe(400);
  expect((await response.json()).message).toMatch(message);
  expect(Resource.create).not.toHaveBeenCalled();
});

test('a valid resource waits for approval', async () => {
  Resource.create.mockImplementation(async data => data);
  expect((await share(send({ title: 'Guide', url: 'https://a.com/x', category: 'Frontend' }))).status).toBe(201);
  expect(Resource.create).toHaveBeenCalledWith(expect.objectContaining({ isApproved: false, addedBy: 'me' }));
});

test('special characters are searched as plain text', async () => {
  JobListing.aggregate.mockResolvedValue([]);
  await jobs(get('/api/jobs?search=' + encodeURIComponent('c++')));
  expect(JobListing.aggregate.mock.calls[0][0][0].$match.$or[0].title.$regex).toBe('c\\+\\+');
  Resource.find.mockReturnValue(rows([]));
  await resources(get('/api/resources?search=' + encodeURIComponent('c++')));
  expect(Resource.find.mock.calls[0][0].$and).toHaveLength(2);
  expect(Resource.find.mock.calls[0][0].$and[1].$or[0].title.$regex).toBe('c\\+\\+');
});
