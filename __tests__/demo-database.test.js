/** @jest-environment node */
import { readdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { withTemporaryDatabase } from '@/test-utils/database';
import * as models from '@/lib/models';
import * as mode from '@/lib/demo/mode';
import { enterDemo, renewDemo } from '@/lib/demo/server';
import { SHARED_ACCOUNTS } from '@/lib/demo/world';
import { POST as openDemo } from '@/app/api/auth/demo/route';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/auth', () => {
  // The module reads its secrets once, when it loads. CI has no .env file to supply them.
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'test-only', JWT_REFRESH_SECRET: 'test-only' });
  return jest.requireActual('@/lib/auth');
});
jest.mock('@/lib/auth-options', () => ({ auth: jest.fn(), handlers: {} }));
jest.mock('@/lib/demo/mode', () => ({ ...jest.requireActual('@/lib/demo/mode'), __esModule: true, DEMO: true }));

withTemporaryDatabase('prepedge_demo');
beforeEach(() => { mode.DEMO = true; });

const HOUR = 3600000;
const names = ['User', 'Session', 'InterviewerService', 'TimeSlot', 'Booking', 'JobListing', 'JobApplication', 'CommunityPost', 'Resource', 'Question', 'Notification', 'AdminEvent', 'Resume', 'CoachMemory', 'Subscription'];
const counts = async () => Object.fromEntries(await Promise.all(names.map(async name => [name, await models[name].countDocuments()])));
const post = role => openDemo(new Request('http://demo.test/api/auth/demo', { method: 'POST', body: JSON.stringify({ role }) }));

describe('changes on the demo site', () => {
  // A new route is refused until someone adds it here and in lib/demo/rules.js on purpose.
  const open = [
    'POST /api/auth/demo', 'POST /api/auth/logout', 'POST /api/auth/refresh', 'PUT /api/notifications', 'POST /api/users/coach', 'POST /api/users/study-plan',
    'POST /api/interviews/start', 'POST /api/interviews/answer', 'POST /api/interviews/complete', 'POST /api/interviews/transcribe', 'POST /api/interviews/live-token', 'DELETE /api/interviews/sessions',
  ];
  const api = path.join(process.cwd(), 'app/api');
  const routes = readdirSync(api, { recursive: true }).filter(file => file.endsWith('route.js')).map(file => file.replaceAll('\\', '/').replace(/\/?route\.js$/, ''));

  test('are refused by every route except the ones a visitor needs', async () => {
    const accepted = [];
    for (const route of routes) {
      const handlers = await import('@/app/api/' + route + '/route.js');
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'].filter(name => handlers[name])) {
        const request = new Request(`http://demo.test/api/${route}`, { method, body: '{}' });
        const response = await handlers[method](request, { params: Promise.resolve({ id: '0'.repeat(24) }) }).catch(() => null);
        const body = await response?.json().catch(() => null);
        if (response?.status !== 403 || body?.code !== 'DEMO') accepted.push(`${method} /api/${route}`);
      }
    }
    expect(accepted.sort()).toEqual(open.sort());
  }, 60000);
});

describe('demo data', () => {
  test('is the same after visitors arrive together and after it renews', async () => {
    const now = new Date();
    await Promise.all([renewDemo(now), renewDemo(now), renewDemo(now)]);
    const first = await counts();
    expect(first.User).toBeGreaterThan(15);
    expect(first.JobApplication).toBeGreaterThan(5);
    expect(await renewDemo(new Date(+now + HOUR))).toBe(false);
    expect(await renewDemo(new Date(+now + 7 * HOUR))).toBe(true);
    for (let day = 1; day <= 14; day++) expect(await renewDemo(new Date(+now + (day * 24 + 7) * HOUR))).toBe(true);
    expect(await renewDemo(new Date(+now + 40 * 24 * HOUR))).toBe(true);
    expect(await counts()).toEqual(first);
    expect(await models.TimeSlot.countDocuments({ isBooked: false, date: { $lt: new Date(+now + 39 * 24 * HOUR).toISOString().slice(0, 10) } })).toBe(0);
  }, 30000);

  test('keeps a visitor for a day, then removes everything they had', async () => {
    const now = new Date();
    const student = await enterDemo('student', now);
    const other = await enterDemo('student', now);
    expect(String(student._id)).not.toBe(String(other._id));
    expect(await models.Session.countDocuments({ user: student._id })).toBe(8);

    await renewDemo(new Date(+now + 7 * HOUR));
    expect(await models.Session.countDocuments({ user: student._id })).toBe(8);

    await renewDemo(new Date(+now + 25 * HOUR));
    for (const [name, field] of [['User', '_id'], ['Session', 'user'], ['Booking', 'student'], ['JobApplication', 'student'], ['CoachMemory', 'user'], ['Resume', 'user'], ['Subscription', 'user'], ['Notification', 'user']]) {
      expect([name, await models[name].countDocuments({ [field]: student._id })]).toEqual([name, 0]);
    }
  }, 30000);

  test('never goes into another database, or into the main site', async () => {
    const real = await models.User.create({ name: 'Real', email: 'real@example.com', password: 'x'.repeat(60) });
    mode.DEMO = false;
    await expect(enterDemo('student')).rejects.toThrow('_demo');
    mode.DEMO = true;
    const { name } = mongoose.connection;
    mongoose.connection.name = 'prepedge';
    await expect(enterDemo('admin')).rejects.toThrow('_demo');
    mongoose.connection.name = name;
    expect(await models.User.countDocuments()).toBe(1);
    expect(await models.User.findById(real._id)).not.toBeNull();
  });
});

describe('opening the demo', () => {
  test.each(['interviewer', 'company', 'admin'])('signs in to the shared %s account', async role => {
    const response = await post(role);
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('accessToken=');
    expect(await models.User.findById(SHARED_ACCOUNTS[role])).toMatchObject(role === 'admin' ? { isAdmin: true, accountType: 'company' } : { accountType: role });
  });

  test('refuses an unknown role, and does not exist on the main site', async () => {
    expect((await post('owner')).status).toBe(400);
    mode.DEMO = false;
    expect((await post('admin')).status).toBe(404);
    expect(await models.User.countDocuments()).toBe(0);
  });
});
