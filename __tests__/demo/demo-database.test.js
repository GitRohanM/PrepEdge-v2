/** @jest-environment node */
import { readdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { withTemporaryDatabase } from '@/test-utils/database';
import { connectDB } from '@/lib/db';
import * as models from '@/lib/models';
import * as mode from '@/lib/demo/mode';
import { enterDemo, maintainDemo, TURN_MS } from '@/lib/demo/server';
import { OWNER } from '@/lib/demo/visits';
import { SHARED_ACCOUNTS } from '@/lib/demo/world';
import { focusSkill, roundNumbers, skills } from '@/lib/practice/student-progress';
import { logNotice } from '@/lib/logger';
import { GET as adminStats } from '@/app/api/admin/stats/route';
import { GET as adminSettings } from '@/app/api/admin/settings/route';
import { GET as adminUsers } from '@/app/api/admin/users/route';
import { POST as openDemo } from '@/app/api/auth/demo/route';
import { POST as refresh } from '@/app/api/auth/refresh/route';
import { GET as cleanUp } from '@/app/api/demo/cleanup/route';
import { GET as experts } from '@/app/api/interviewers/route';
import { POST as finishRound } from '@/app/api/interviews/complete/route';
import { GET as me } from '@/app/api/users/me/route';
import { coachReply, summariseCoachMemory } from '@/services/langchain';

let mockCookies = {};
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn(), logNotice: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: async () => ({ get: name => mockCookies[name] && { value: mockCookies[name] } }) }));
jest.mock('@/lib/accounts/auth', () => {
  // The module reads its secrets once, when it loads. CI has no .env file to supply them.
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'test-only', JWT_REFRESH_SECRET: 'test-only' });
  return jest.requireActual('@/lib/accounts/auth');
});
jest.mock('@/lib/accounts/auth-options', () => ({ auth: jest.fn(), handlers: {} }));
jest.mock('@/lib/demo/mode', () => ({ ...jest.requireActual('@/lib/demo/mode'), __esModule: true, DEMO: true }));

withTemporaryDatabase('prepedge_demo');
const server = command => mongoose.connection.db.admin().command(command);
// MongoDB removes ended visits by itself. Only the test about that wants it to happen on its own.
beforeAll(() => server({ setParameter: 1, ttlMonitorEnabled: false }));
beforeEach(() => {
  jest.clearAllMocks();
  mode.DEMO = true;
  mockCookies = {};
  process.env.CRON_SECRET = 'test-only';
});
afterEach(() => { delete process.env.CRON_SECRET; });

const HOUR = 3600000;
const names = ['User', 'Session', 'InterviewerService', 'TimeSlot', 'Booking', 'JobListing', 'JobApplication', 'CommunityPost', 'Resource', 'Question', 'Notification', 'AdminEvent', 'Resume', 'CoachMemory', 'Subscription'];
const counts = async () => Object.fromEntries(await Promise.all(names.map(async name => [name, await models[name].countDocuments()])));
const post = role => openDemo(new Request('http://demo.test/api/auth/demo', { method: 'POST', body: JSON.stringify({ role }) }));
const daily = (authorization = 'Bearer test-only') => cleanUp(new Request('http://demo.test/api/demo/cleanup', { headers: authorization ? { authorization } : {} }));
/** Signs in the way a browser does, and sends the requests that follow with those cookies. */
async function visit(role) {
  const cookies = (await post(role)).headers.getSetCookie();
  mockCookies = Object.fromEntries(cookies.map(cookie => cookie.split(';')[0].split('=')));
  return JSON.parse(Buffer.from(mockCookies.accessToken.split('.')[1], 'base64url')).id;
}
const read = async (handler, query = '') => (await handler(new Request('http://demo.test/api?' + query))).json();

describe('changes on the demo site', () => {
  // A new route is refused until someone adds it here and in lib/demo/rules.js on purpose.
  const open = [
    'POST /api/auth/demo', 'POST /api/auth/logout', 'POST /api/auth/refresh', 'POST /api/errors', 'PUT /api/notifications', 'POST /api/users/coach', 'POST /api/users/study-plan', 'PUT /api/users/study-plan',
    'POST /api/interviews/start', 'POST /api/interviews/answer', 'POST /api/interviews/complete', 'POST /api/interviews/transcribe', 'POST /api/interviews/live-token', 'DELETE /api/interviews/sessions', 'DELETE /api/resume/history',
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

const rowsOf = async id => Object.fromEntries(await Promise.all(Object.entries(OWNER).map(async ([name, owner]) => [name, await models[name].countDocuments({ [owner]: id })])));
const everything = { User: 1, Session: 8, Resume: 1, CoachMemory: 1, Notification: 3, Subscription: 1, Booking: 2, JobApplication: 3 };
const nothing = Object.fromEntries(Object.keys(OWNER).map(name => [name, 0]));
/** Lets one visitor's day run out, and nobody else's. */
const endVisit = id => Promise.all(Object.entries(OWNER).map(([name, owner]) => models[name].updateMany({ [owner]: id }, { $set: { demoExpiresAt: new Date(Date.now() - 1000) } })));

describe('demo data', () => {
  test('gives an expert the same reviews however many visitors arrive', async () => {
    const reviews = async () => (await read(experts)).interviewers.map(({ name, rating, ratingCount }) => [name, rating && rating.toFixed(1), ratingCount]).sort();
    await visit('student');
    const first = await reviews();
    expect(first).toContainEqual(['Arjun Bose', '4.7', 3]);
    await enterDemo('student');
    await enterDemo('student');
    expect(await reviews()).toEqual(first);
  });

  test('has no two applicants with the same message', async () => {
    await enterDemo('company');
    const messages = (await models.JobApplication.find().lean()).map(({ message }) => message).filter(Boolean);
    expect(messages.length).toBeGreaterThan(5);
    expect(new Set(messages).size).toBe(messages.length);
  });

  test('is the same after visitors arrive together and after it renews', async () => {
    const now = new Date();
    const people = await Promise.all(['admin', 'company', 'interviewer'].map(role => enterDemo(role, now)));
    expect(people.map(person => person.isActive)).toEqual([true, true, true]); // even the very first ones find data
    const first = await counts();
    expect(first.User).toBeGreaterThan(15);
    expect(first.JobApplication).toBeGreaterThan(5);
    const renewed = async hours => (await maintainDemo(new Date(+now + hours * HOUR))).renewed;
    expect(await renewed(1)).toBe(false);
    expect(await renewed(7)).toBe(true);
    for (let day = 1; day <= 14; day++) expect(await renewed(day * 24 + 7)).toBe(true);
    expect(await renewed(40 * 24)).toBe(true);
    expect(await counts()).toEqual(first);
    expect(await models.TimeSlot.countDocuments({ isBooked: false, date: { $lt: new Date(+now + 39 * 24 * HOUR).toISOString().slice(0, 10) } })).toBe(0);
  }, 30000);

  test('keeps a visitor for a day, then removes everything they had', async () => {
    const now = new Date();
    const student = await enterDemo('student', now);
    const other = await enterDemo('student', new Date(+now + 3 * HOUR));
    expect(String(student._id)).not.toBe(String(other._id));
    await maintainDemo(new Date(+now + 23 * HOUR));
    expect(await rowsOf(student._id)).toEqual(everything);
    await maintainDemo(new Date(+now + 25 * HOUR));
    expect(await rowsOf(student._id)).toEqual(nothing);
    expect(await rowsOf(other._id)).toEqual(everything);
  }, 30000);

  test('is cleaned by the daily job, which leaves today’s visitors and the made-up people alone', async () => {
    const old = await enterDemo('student');
    await models.CoachMemory.updateOne({ user: old._id }, { $push: { messages: { role: 'user', content: 'Typed by a visitor' } } });
    const fresh = await enterDemo('student');
    const shared = await models.User.find({ provider: 'demo' }).distinct('_id');
    await endVisit(old._id);
    expect(await rowsOf(old._id)).toEqual(everything); // there is something to remove
    const before = await counts();

    expect(await (await daily()).json()).toEqual({ success: true, skipped: false });
    expect(await rowsOf(old._id)).toEqual(nothing);
    expect(await rowsOf(fresh._id)).toEqual(everything);
    expect(await models.User.find({ provider: 'demo' }).distinct('_id')).toEqual(shared);
    const after = await counts();
    for (const name of names) expect([name, before[name] - after[name]]).toEqual([name, everything[name] ?? 0]);
    expect(logNotice).toHaveBeenLastCalledWith('demo.maintained', { ms: expect.any(Number), renewed: false, removed: everything });
  });

  test('from before visits had an end is removed too, also when its owner is long gone', async () => {
    const [old, gone, fresh] = [await enterDemo('student'), await enterDemo('student'), await enterDemo('student')];
    for (const { _id } of [old, gone]) {
      for (const [name, owner] of Object.entries(OWNER)) await models[name].updateMany({ [owner]: _id }, { $unset: { demoExpiresAt: 1 } });
    }
    await models.User.deleteOne({ _id: gone._id });
    await maintainDemo();
    for (const { _id } of [old, gone]) expect(await rowsOf(_id)).toEqual(nothing);
    expect(await rowsOf(fresh._id)).toEqual(everything);
    expect(await models.Session.countDocuments({ demoExpiresAt: null })).toBeGreaterThan(10); // the made-up people keep theirs
  });

  test('a clean-up that fails halfway is finished by the next one', async () => {
    const student = await enterDemo('student');
    await endVisit(student._id);
    const broken = jest.spyOn(models.Booking, 'deleteMany').mockRejectedValueOnce(new Error('offline'));
    expect((await daily()).status).toBe(500);
    broken.mockRestore();
    expect((await rowsOf(student._id)).Booking).toBe(2);
    expect((await daily()).status).toBe(200);
    expect(await rowsOf(student._id)).toEqual(nothing);
  });

  test('of an ended visit is removed by MongoDB itself, even if nobody comes and no job runs', async () => {
    for (const name of Object.keys(OWNER)) {
      const index = (await models[name].collection.indexes()).find(({ key }) => key.demoExpiresAt);
      expect([name, index?.expireAfterSeconds]).toEqual([name, 0]);
    }
    const old = await enterDemo('student');
    const fresh = await enterDemo('student');
    const { User: made } = await counts();
    await endVisit(old._id);
    await server({ setParameter: 1, ttlMonitorSleepSecs: 1 });
    await server({ setParameter: 1, ttlMonitorEnabled: true });
    for (let i = 0; i < 80 && Object.values(await rowsOf(old._id)).some(Boolean); i++) await new Promise(done => setTimeout(done, 250));
    await server({ setParameter: 1, ttlMonitorEnabled: false });
    expect(await rowsOf(old._id)).toEqual(nothing);
    expect(await rowsOf(fresh._id)).toEqual(everything);
    expect((await counts()).User).toBe(made - 1);
  }, 30000);

  test('never goes into another database, or into the main site', async () => {
    const real = await models.User.create({ name: 'Real', email: 'real@example.com', password: 'x'.repeat(60) });
    mode.DEMO = false;
    await expect(enterDemo('student')).rejects.toThrow('_demo');
    mode.DEMO = true;
    const { name } = mongoose.connection;
    mongoose.connection.name = 'prepedge';
    await expect(enterDemo('admin')).rejects.toThrow('_demo');
    await expect(maintainDemo()).rejects.toThrow('_demo');
    expect((await daily()).status).toBe(500);
    mongoose.connection.name = name;
    mode.DEMO = false;
    expect((await daily()).status).toBe(404);
    mode.DEMO = true;
    expect(await models.User.countDocuments()).toBe(1);
    expect(await models.User.findById(real._id)).not.toBeNull();
  });
});

describe('a visit that has ended', () => {
  const says = (...pieces) => fetch.mockImplementationOnce(async () => new Response([...pieces, ''].map((content, i) => 'data: ' + JSON.stringify({
    choices: [{ index: 0, finish_reason: i === pieces.length ? 'stop' : null, delta: { role: 'assistant', content } }],
  }) + '\n\n').join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } }));
  beforeEach(() => { process.env.GROQ_API_KEY = 'test-only'; fetch.mockReset(); });
  afterEach(() => { delete process.env.GROQ_API_KEY; });

  test.each([['the visitor', id => id], ['a visitor who had cleared it before', async id => { await models.CoachMemory.deleteOne({ user: id }); return id; }]])(
    'does not come back when the coach finishes a reply to %s later', async (name, prepare) => {
      const { _id } = await enterDemo('student');
      await prepare(_id);
      says('First say ', 'the result.');
      const reply = coachReply('How do I start?', String(_id), {}, true);
      expect((await reply.next()).value).toBe('First say ');
      expect((await rowsOf(_id)).CoachMemory).toBe(1);

      await endVisit(_id);
      await daily();
      let rest = '';
      for await (const text of reply) rest += text;
      expect(rest).toBe('the result.');
      await summariseCoachMemory(String(_id));
      expect(await rowsOf(_id)).toEqual(nothing);
      await maintainDemo();
      expect(await rowsOf(_id)).toEqual(nothing);
      expect(await models.CoachMemory.countDocuments()).toBe(0);
    });

  test('the sample retry rewards evidence and leaves the round and recommendation based on first attempts', async () => {
    const { _id } = await enterDemo('student');
    const rounds = await models.Session.find({ user: _id }).sort({ completedAt: -1 }).lean();
    const [latest] = rounds;
    const { evaluation, retry } = latest.answers[0];
    expect([evaluation.score, retry.evaluation.score, latest.summary.avgScore]).toEqual([58, 83, 76]);
    expect(retry.evaluation.keywordsMatched).toContain('measuring load time before and after the fix');
    expect(retry.evaluation.problemSolvingApproach - evaluation.problemSolvingApproach)
      .toBeGreaterThan(retry.evaluation.conceptUnderstanding - evaluation.conceptUnderstanding);
    const totals = rounds.map(roundNumbers);
    const dimensions = Object.fromEntries(skills.map(({ key }) => {
      const sum = field => totals.reduce((n, round) => n + round.skills[key][field], 0);
      return [key, Math.round(sum('sum') / sum('count'))];
    }));
    expect(focusSkill(dimensions)).toMatchObject({ name: 'Communication', score: 48, questionType: 'Behavioural' });
  });

  test('gets no new rows, and what is made during a visit ends with it', async () => {
    const now = new Date();
    const { _id } = await enterDemo('student', now);
    const round = { user: _id, role: 'Frontend Engineer', answers: [] };
    const late = await models.Session.create(round);
    expect(+late.demoExpiresAt).toBe(+now + 24 * HOUR);
    await endVisit(_id);
    await expect(models.Session.create(round)).rejects.toThrow('visit has ended');
    await daily();
    await expect(models.Session.create(round)).rejects.toThrow('visit has ended');
    expect(await rowsOf(_id)).toEqual(nothing);
  });

  test('is no error for a public page that only asks who is logged in', async () => {
    const ask = async query => { const response = await me(new Request('http://demo.test/api/users/me' + query)); return [response.status, (await response.json()).success]; };
    expect(await ask('?visitor=1')).toEqual([200, false]);
    expect(await ask('')).toEqual([401, false]);
    await visit('student');
    expect(await ask('?visitor=1')).toEqual([200, true]);
  });

  test('is signed out at once, before anything is removed', async () => {
    const id = await visit('student');
    expect((await me(new Request('http://demo.test/api/users/me'))).status).toBe(200);
    await endVisit(id);
    expect((await me(new Request('http://demo.test/api/users/me'))).status).toBe(401);
    expect((await refresh(new Request('http://demo.test/api/auth/refresh', { method: 'POST' }))).status).toBe(401);
    expect(await rowsOf(id)).toEqual(everything);
  });
});

describe('the demo admin', () => {
  test('reads that a service is off on purpose, not that something is missing', async () => {
    await visit('admin');
    const states = (await read(adminSettings)).integrations.map(({ state }) => state);
    expect(states).toContain('Off in the demo');
    expect(states).not.toContain('Missing configuration');
  });

  test('never sees a visitor, or anything they typed', async () => {
    const visitor = await enterDemo('student');
    await models.User.updateOne({ _id: visitor._id }, { role: 'Typed by a visitor' });
    await visit('admin');
    const made = await models.User.countDocuments({ provider: 'demo' });
    for (const query of ['', 'role=student&status=active', 'search=' + encodeURIComponent(visitor.email)]) {
      const { users, pagination } = await read(adminUsers, query);
      expect(JSON.stringify(users)).not.toMatch(/Typed by a visitor|demo-visitor/);
      expect(users.some(user => user._id === String(visitor._id))).toBe(false);
      if (!query) expect(pagination.total).toBe(made);
    }
    expect((await read(adminStats)).stats.totalUsers).toBe(made);

    mode.DEMO = false; // a normal site shows everyone
    expect((await read(adminUsers)).pagination.total).toBe(made + 1);
  });

  test('sees numbers that are all about the same people', async () => {
    const dashboards = async () => {
      await visit('admin');
      return Promise.all(['days=7', 'days=30'].map(days => read(adminStats, days)));
    };
    const before = await dashboards();
    expect(before[0].stats).toMatchObject({ students: 12, totalResumes: 0 });
    expect(before[1].period.learners).toBeLessThanOrEqual(12);

    // A visitor comes, finishes a round and leaves. Nothing on the dashboard may move.
    const id = await visit('student');
    const { _id } = await models.Session.create({ user: id, role: 'Frontend Engineer', answers: [{ questionText: 'Why?', userAnswer: 'Because it was slow.', evaluation: { score: 100, modelUsed: 'groq/test' } }] });
    const finished = await finishRound(new Request('http://demo.test/api/interviews/complete', { method: 'POST', body: JSON.stringify({ sessionId: String(_id) }) }));
    expect((await finished.json()).summary.avgScore).toBe(100);
    expect(await dashboards()).toEqual(before);
    await endVisit(id);
    await daily();
    expect(await dashboards()).toEqual(before);

    // A round of one of the made-up students moves every number together.
    const student = await models.User.findOne({ provider: 'demo', accountType: 'student' });
    await models.Session.create({ user: student._id, status: 'completed', completedAt: new Date(), summary: { answeredQuestions: 1, totalQuestions: 1, avgScore: 100 } });
    const after = await dashboards();
    for (const i of [0, 1]) {
      expect(after[i].stats.totalSessions).toBe(before[i].stats.totalSessions + 1);
      expect(after[i].stats.scoredSessions).toBe(before[i].stats.scoredSessions + 1);
      expect(after[i].stats.avgScore).toBeGreaterThanOrEqual(before[i].stats.avgScore);
      expect(after[i].period).toMatchObject({ started: before[i].period.started + 1, finished: before[i].period.finished + 1 });
      expect(after[i].series.at(-1).interviews).toBe(before[i].series.at(-1).interviews + 1);
    }

    // On a normal site everyone counts, also someone who isn't one of the made-up people.
    await enterDemo('student');
    mode.DEMO = false;
    expect((await read(adminStats)).stats).toMatchObject({ totalSessions: after[0].stats.totalSessions + 8, totalResumes: 1, students: 13 });
  });
});

describe('the daily job', () => {
  const passes = () => logNotice.mock.calls.filter(([event]) => event === 'demo.maintained').length;

  test('starts only with Vercel’s secret, and does not touch the database without it', async () => {
    const [query, change] = [jest.spyOn(models.DemoState, 'updateOne'), jest.spyOn(models.User, 'deleteMany')];
    for (const authorization of [null, 'Bearer wrong', 'test-only', 'Bearer ']) expect((await daily(authorization)).status).toBe(401);
    delete process.env.CRON_SECRET;
    for (const authorization of [null, 'Bearer undefined', 'Bearer ']) expect((await daily(authorization)).status).toBe(503);
    expect(connectDB).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();

    process.env.CRON_SECRET = 'test-only';
    expect((await daily()).status).toBe(200);
    expect(connectDB).toHaveBeenCalledTimes(1);
  });

  test('runs once when it is started twice while a visitor arrives', async () => {
    await maintainDemo();
    const fresh = await enterDemo('student');
    await models.DemoState.updateOne({}, { renewedAt: new Date(Date.now() - 7 * HOUR) }); // time to renew
    jest.clearAllMocks();

    const [one, two, visitor] = await Promise.all([daily(), daily(), post('student')]);
    expect([one.status, two.status, visitor.status]).toEqual([200, 200, 200]);
    expect(passes()).toBe(1);
    expect(await rowsOf(fresh._id)).toEqual(everything);
    expect(await models.User.countDocuments({ provider: 'demo-visitor' })).toBe(2);
    const state = await models.DemoState.find().lean();
    expect(state).toEqual([expect.objectContaining({ _id: 'demo', renewedAt: expect.any(Date) })]);
    expect(state[0]).not.toHaveProperty('worker'); // the turn was given back
  });

  test('waits for a run that is still going, and takes over from one that was stopped', async () => {
    await maintainDemo();
    const now = Date.now();
    const old = new Date(now - 7 * HOUR);
    // The server was stopped in the middle, so nobody gave the turn back.
    await models.DemoState.updateOne({}, { renewedAt: old, worker: 'stopped', workerUntil: new Date(now + TURN_MS) });
    jest.clearAllMocks();
    expect(await (await daily()).json()).toEqual({ success: true, skipped: true });
    expect((await post('student')).status).toBe(200); // a visitor uses the data that is there
    expect(passes()).toBe(0);
    expect(await models.DemoState.findOne().lean()).toMatchObject({ worker: 'stopped', renewedAt: old });

    expect(await maintainDemo(new Date(now + TURN_MS + 1))).toMatchObject({ renewed: true });
    expect(await models.DemoState.findOne().lean()).not.toHaveProperty('worker');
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
