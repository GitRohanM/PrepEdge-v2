/** @jest-environment node */
import { GET as users, PUT as change } from '@/app/api/admin/users/route';
import { GET as activity } from '@/app/api/admin/activity/route';
import { GET as settings } from '@/app/api/admin/settings/route';
import { GET as stats } from '@/app/api/admin/stats/route';
import { GET as refunds } from '@/app/api/admin/refunds/route';
import { GET as jobs, PATCH as close } from '@/app/api/admin/jobs/route';
import { GET as questions, PUT as edit, POST as add, DELETE as remove } from '@/app/api/admin/questions/route';
import { GET as links, PUT as review } from '@/app/api/admin/resources/route';
import { GET as posts, DELETE as removePost } from '@/app/api/admin/community/route';
import { requireAuth } from '@/lib/middleware';
import { User, Session, Question, Resume, Resource, AdminEvent, JobListing, Booking } from '@/lib/models';
import { chartRange, chartRows, percentage } from '@/lib/admin/metrics';

jest.mock('@/lib/logger', () => ({ logError: jest.fn() }));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/transaction', () => ({ transaction: changes => changes() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn() }));
jest.mock('@/lib/site/service-health', () => ({ serviceHealth: async () => [{ id: 'ai', name: 'The AI', problem: null, okAt: null, failedAt: null }] }));
jest.mock('@/lib/models', () => {
  const model = () => ({
    find: jest.fn(), findOneAndUpdate: jest.fn(), create: jest.fn(), countDocuments: jest.fn(), aggregate: jest.fn(), distinct: jest.fn(async () => []), exists: jest.fn(),
  });
  return { User: model(), Session: model(), Question: model(), Resume: model(), Resource: model(), AdminEvent: model(), JobListing: model(), CommunityPost: model(), Booking: model(), Notification: model() };
});
const admin = 'a123456789abcdef01234567';
const id = 'b123456789abcdef01234567';
const req = (body = {}, params = '') => ({ url: 'https://example.invalid/api/admin/test?' + params, json: async () => body });
const chain = value => ({
  select: jest.fn().mockReturnThis(), sort: jest.fn().mockReturnThis(), skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(value),
});
beforeEach(() => {
  jest.resetAllMocks();
  requireAuth.mockResolvedValue({ userId: admin, user: { name: 'Administrator' } });
});

test('all dashboard endpoints reject non-admin requests before accessing data', async () => {
  requireAuth.mockResolvedValue({ error: Response.json({ success: false }, { status: 403 }) });
  for (const endpoint of [users, change, activity, settings, stats, jobs, close, questions, edit, add, remove, links, review, posts, removePost, refunds]) {
    const request = req();
    expect((await endpoint(request)).status).toBe(403);
    expect(requireAuth).toHaveBeenLastCalledWith(request, expect.objectContaining({ adminOnly: true, requireActive: true }));
  }
  expect(User.find).not.toHaveBeenCalled();
  expect(AdminEvent.create).not.toHaveBeenCalled();
});

test('paginates beyond 100, escapes literal searches and selects only active pending interviewer profiles', async () => {
  const query = chain([{ name: 'Test' }]);
  User.countDocuments.mockResolvedValue(121);
  User.find.mockReturnValue(query);
  const data = await (await users(req({}, 'page=12&limit=10&search=A.%2B&status=pending'))).json();
  expect(data.pagination).toEqual({ total: 121, limit: 10, page: 12, pages: 13 });
  expect(query.skip).toHaveBeenCalledWith(110);
  expect(query.sort).toHaveBeenCalledWith({ createdAt: 1, _id: 1 });
  const filter = User.find.mock.calls[0][0];
  const [search, waiting] = filter.$and;
  expect(waiting).toMatchObject({ isActive: true, isVerified: true });
  expect(waiting.$or[0]).toEqual({ accountType: 'interviewer', isApprovedInterviewer: { $ne: true } });
  expect(search.$or[0].name.$regex).toBe('A\\.\\+');
  expect(query.select.mock.calls[0][0]).not.toMatch(/password|Token/);
});

test('rejects self-promotion, self-suspension and non-boolean account changes', async () => {
  for (const field of ['isAdmin', 'isActive', 'isApprovedInterviewer']) {
    expect((await change(req({ userId: admin.toUpperCase(), [field]: false }))).status).toBe(403);
    expect((await change(req({ userId: id, [field]: 'true' }))).status).toBe(400);
  }
  expect(User.findOneAndUpdate).not.toHaveBeenCalled();
});

test('approval is conditional on an active interviewer, with one event after a successful write', async () => {
  const request = req({ userId: id, isApprovedInterviewer: true, password: 'ignored' });
  User.findOneAndUpdate.mockReturnValueOnce(chain(null)).mockReturnValueOnce(chain({ _id: id, name: 'A', isApprovedInterviewer: false }));
  expect((await change(request)).status).toBe(409);
  expect(AdminEvent.create).not.toHaveBeenCalled();
  expect((await change(request)).status).toBe(200);
  expect(User.findOneAndUpdate).toHaveBeenCalledWith(
    expect.objectContaining({ _id: id, accountType: 'interviewer', isActive: true, isVerified: true }),
    { $set: { isApprovedInterviewer: true } }, expect.anything()
  );
  expect(AdminEvent.create).toHaveBeenCalledTimes(1);
  expect(AdminEvent.create).toHaveBeenCalledWith({
    actorId: admin, actor: 'Administrator', area: 'users', action: 'Approved interviewer', targetId: id, target: 'A',
  });
});

test('a suspension is saved, and reports a failed history write separately', async () => {
  User.findOneAndUpdate.mockReturnValue(chain({ _id: id, name: 'A', isActive: true }));
  AdminEvent.create.mockRejectedValue(new Error('internal details'));
  const data = await (await change(req({ userId: id, isActive: false }))).json();
  expect(User.findOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { isActive: false } });
  expect(data.success).toBe(true);
  expect(data.warning).toMatch(/activity log/);
  expect(data.warning).not.toMatch(/internal details/);
});

test('moderation never returns drafts and closes an active listing without deleting its applications', async () => {
  JobListing.find.mockReturnValue(chain([]));
  JobListing.countDocuments.mockResolvedValue(0);
  expect((await jobs(req({}, 'status=closed'))).status).toBe(200);
  expect(JobListing.find.mock.calls[0][0]).toMatchObject({ isDraft: { $ne: true }, $expr: { $not: expect.any(Array) } });
  JobListing.findOneAndUpdate.mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: id, title: 'Engineer', companyName: 'Orbit' });
  expect((await close(req({ id, action: 'delete' }))).status).toBe(400);
  expect((await close(req({ id, action: 'close' }))).status).toBe(409);
  expect(AdminEvent.create).not.toHaveBeenCalled();
  expect((await close(req({ id, action: 'close' }))).status).toBe(200);
  expect(JobListing.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: id, isDraft: { $ne: true }, $expr: { $and: expect.any(Array) } }, { $set: { isActive: false } }, { returnDocument: 'after' }
  );
  expect(AdminEvent.create).toHaveBeenCalledTimes(1);
});

test('question updates validate fields, preserve usage counters, check revisions and archive on removal', async () => {
  const q = { text: 'Explain a queue.', role: 'Developer', difficulty: 'Medium', category: 'Technical', keyConcepts: ['FIFO'] };
  Question.create.mockResolvedValue({ ...q, _id: id });
  expect((await add(req({ ...q, text: '   ' }))).status).toBe(400);
  expect((await add(req({ ...q, timesAsked: 99, isActive: false }))).status).toBe(200);
  expect(Question.create).toHaveBeenCalledWith(q);
  Question.findOneAndUpdate.mockResolvedValueOnce(null).mockResolvedValue({ ...q, _id: id });
  const updatedAt = new Date().toISOString();
  const body = req({ ...q, questionId: id, updatedAt });
  expect((await edit(body)).status).toBe(409);
  expect((await edit(body)).status).toBe(200);
  expect(Question.findOneAndUpdate.mock.calls[0][0]).toEqual({ _id: id, isActive: true, updatedAt: new Date(updatedAt) });
  expect((await remove(req({ questionId: id }))).status).toBe(200);
  expect(Question.findOneAndUpdate).toHaveBeenLastCalledWith({ _id: id, isActive: true }, { $set: { isActive: false } });
  expect(AdminEvent.create).toHaveBeenCalledTimes(3);
});

test('date buckets cross midnight in IST and retain zero values and gaps', () => {
  const range = chartRange(2, Date.parse('2026-04-01T18:30:00Z'));
  expect(range.start.toISOString()).toBe('2026-03-31T18:30:00.000Z');
  expect(chartRows(range.dates, [{ _id: '2026-04-02', count: 3 }], [])).toEqual([
    { date: '2026-04-01', users: 0, interviews: 0 }, { date: '2026-04-02', users: 3, interviews: 0 },
  ]);
  expect(percentage(0, 0)).toBeNull();
  expect(percentage(0, 2)).toBe(0);
});

test('stats distinguish completion date from starting cohort and exclude skipped scores', async () => {
  User.aggregate.mockResolvedValueOnce([{ _id: 'student', count: 2 }]).mockResolvedValueOnce([]);
  Session.aggregate.mockResolvedValueOnce([{ average: 0, count: 1 }]).mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ learners: 2, started: 3, finished: 2, inProgress: 1, abandoned: 0 }]);
  User.find.mockReturnValue(chain([]));
  AdminEvent.find.mockReturnValue(chain([]));
  for (const model of [Booking, User, Question, Resume, Resource, Session, JobListing]) model.countDocuments.mockResolvedValue(0);
  const data = await (await stats(req({}, 'days=30'))).json();
  expect(data.series).toHaveLength(30);
  expect(data.period).toMatchObject({ learners: 2, started: 3, inProgress: 1, abandoned: 0, completion: 67 });
  expect(data.stats).toMatchObject({ totalUsers: 2, avgScore: 0 });
  expect(Session.aggregate.mock.calls[0][0][0].$match['summary.answeredQuestions']).toEqual({ $ne: 0 });
  expect(Session.aggregate.mock.calls[1][0][0].$match.completedAt).toBeDefined();
  expect(Session.aggregate.mock.calls[2][0][0].$match.createdAt).toBeDefined();
});

test('configuration output exposes labels only and omits secret values', async () => {
  const previous = process.env;
  process.env = { ...previous, GROQ_API_KEY: 'fixture-never-expose', ADMIN_SECRET: 'fixture-never-expose' };
  try {
    const data = await (await settings(req())).json();
    expect(data.integrations).toContainEqual({ name: 'AI interviews', state: 'Configured' });
    expect(data.health).toMatchObject([{ id: 'ai', problem: null }]);
    expect(JSON.stringify(data)).not.toMatch(/fixture-never-expose|GROQ_API_KEY|ADMIN_SECRET/);
  } finally {
    process.env = previous;
  }
});
