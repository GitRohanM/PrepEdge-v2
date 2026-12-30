/** @jest-environment node */
import { POST as makeAdmin } from '@/app/api/admin/make-admin/route';
import { GET as analytics } from '@/app/api/analytics/overview/route';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as register } from '@/app/api/auth/register/route';
import { GET as verifyEmail } from '@/app/api/auth/verify-email/route';
import { POST as resetPassword } from '@/app/api/auth/reset-password/route';
import { POST as rate } from '@/app/api/bookings/rate/route';
import { POST as answer } from '@/app/api/interviews/answer/route';
import { POST as complete } from '@/app/api/interviews/complete/route';
import { DELETE as removeRound, GET as rounds } from '@/app/api/interviews/sessions/route';
import { POST as start } from '@/app/api/interviews/start/route';
import { POST as transcribe } from '@/app/api/interviews/transcribe/route';
import { GET as applications, POST as apply, PUT as share } from '@/app/api/jobs/apply/route';
import { GET as report } from '@/app/api/report/route';
import { POST as analyze } from '@/app/api/resume/analyze/route';
import { GET as resumes } from '@/app/api/resume/history/route';
import { GET as coachHistory, POST as coach } from '@/app/api/users/coach/route';
import { GET as studyPlan } from '@/app/api/users/study-plan/route';
import { POST as forgotPassword } from '@/app/api/auth/forgot-password/route';
import { POST as resend } from '@/app/api/auth/resend-verification/route';
import { generateAccessToken } from '@/lib/accounts/auth';
import { sendPasswordResetEmail, sendVerificationEmail } from '@/lib/email/email';
import { hashOfCode } from '@/lib/accounts/email-codes';
import { AdminEvent, AdminSetup, JobApplication, JobListing, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockToken;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/accounts/auth', () => {
  // The module reads its secrets once, when it loads. CI has no .env file to supply them.
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'test-only', JWT_REFRESH_SECRET: 'test-only' });
  return jest.requireActual('@/lib/accounts/auth');
});
jest.mock('@/lib/email/email', () => ({ mailConfigured: () => true, sendVerificationEmail: jest.fn(), sendPasswordResetEmail: jest.fn(async () => {}) }));
jest.mock('@/services/langchain', () => ({}));
jest.mock('next/headers', () => ({ cookies: async () => ({ get: name => name === 'accessToken' && mockToken ? { value: mockToken } : undefined }) }));

withTemporaryDatabase();

let calls = 0;
const request = (method = 'POST', body = {}) => new Request('https://example.invalid/api', {
  method, headers: { 'x-forwarded-for': '10.0.1.' + (++calls % 250) }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
});
const person = (name, fields) => User.create({ name, email: name + '@example.com', password: 'First!Pass1', isVerified: true, ...fields });
const of = length => 'Aa1!' + 'x'.repeat(length - 4);
beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => { mockToken = undefined; jest.restoreAllMocks(); delete process.env.ADMIN_SECRET; });

describe('passwords', () => {
  const link = email => User.updateOne({ email }, { resetPasswordToken: hashOfCode('reset'), resetPasswordExpires: new Date(Date.now() + 60000) });
  const reset = password => resetPassword(request('POST', { token: 'reset', password }));
  const signIn = (email, password) => login(request('POST', { email, password }));

  test('any password that signup or reset accepts also works at login', async () => {
    await person('asha');
    await link('asha@example.com');
    for (const bad of [of(7), of(73), 'Aa1!' + 'é'.repeat(35), 'Aa1!' + '🎉'.repeat(18), undefined, { $ne: null }]) expect((await reset(bad)).status).toBe(400);
    expect((await signIn('asha@example.com', 'First!Pass1')).status).toBe(200);

    for (const password of [of(8), of(72), 'Aa1!' + 'é'.repeat(34), 'Aa1!' + '🎉'.repeat(17)]) {
      await link('asha@example.com');
      expect((await reset(password)).status).toBe(200);
      expect((await signIn('asha@example.com', password)).status).toBe(200);
      expect((await signIn('asha@example.com', password.slice(0, -2) + 'zz')).status).toBe(401); // every character counts
    }
    const account = password => register(request('POST', { name: 'Ravi', email: 'ravi@example.com', password }));
    expect((await (await account(of(73))).json()).message).toBe('Password requirement not met: 8 to 72 characters');
    expect((await (await account('Aa1!' + 'é'.repeat(35))).json()).message).toMatch(/too long.*Accented letters/);
    expect((await account(of(72))).status).toBe(201);
  }, 30000); // scrambling a password is slow on purpose, and this does it many times

  test('a longer password from before still opens its account', async () => {
    await person('asha', { password: of(128) });
    expect((await signIn('asha@example.com', of(128))).status).toBe(200);
  });

  test('a reset link works once, even when it is sent twice together', async () => {
    await person('asha');
    await link('asha@example.com');
    const both = await Promise.all([reset('Second!Pass2'), reset('Third!Pass3')]);
    expect(both.map(r => r.status).sort()).toEqual([200, 400]);
    const winner = both[0].status === 200 ? 'Second!Pass2' : 'Third!Pass3';
    expect((await signIn('asha@example.com', winner)).status).toBe(200);
    expect((await reset('Fourth!Pass4')).status).toBe(400);
  });
});

describe('a code in an email', () => {
  const inDatabase = async () => JSON.stringify(await User.collection.find().toArray());
  const sentBy = mail => mail.mock.calls.at(-1).at(-1);

  test('is never in the database, and what is there cannot be used instead', async () => {
    await register(request('POST', { name: 'Asha', email: 'asha@example.com', password: 'First!Pass1' }));
    const first = sentBy(sendVerificationEmail);
    await resend(request('POST', { email: 'asha@example.com' }));
    const second = sentBy(sendVerificationEmail);
    await forgotPassword(request('POST', { email: 'asha@example.com' }));
    const reset = sentBy(sendPasswordResetEmail);
    expect(new Set([first, second, reset]).size).toBe(3);
    const everything = await inDatabase();
    for (const code of [first, second, reset]) { expect(code).toMatch(/^[0-9a-f]{64}$/); expect(everything).not.toContain(code); }

    const { resetPasswordToken: stolen } = await User.collection.findOne();
    expect((await resetPassword(request('POST', { token: stolen, password: 'Thief!Pass1' }))).status).toBe(400);
    expect((await resetPassword(request('POST', { token: reset, password: 'Second!Pass2' }))).status).toBe(200);
  });

  test('that resets a password also proves the address, so the login works at once', async () => {
    await register(request('POST', { name: 'Asha', email: 'asha@example.com', password: 'First!Pass1' }));
    const signIn = password => login(request('POST', { email: 'asha@example.com', password }));
    expect((await signIn('First!Pass1')).status).toBe(403);
    await forgotPassword(request('POST', { email: 'asha@example.com' }));
    await resetPassword(request('POST', { token: sentBy(sendPasswordResetEmail), password: 'Second!Pass2' }));
    expect((await signIn('Second!Pass2')).status).toBe(200);
  });
});

describe('the link in the verification email', () => {
  const token = 'a'.repeat(64);
  const openLink = async (value = token) => {
    const response = await verifyEmail(new Request('https://example.invalid/api/auth/verify-email?token=' + value));
    return response.headers.get('location')?.split('verified=')[1] ?? response.status;
  };
  const newcomer = hours => person('asha', { isVerified: false, verificationToken: hashOfCode(token), verificationExpires: new Date(Date.now() + hours * 3600000) });
  const isVerified = async () => (await User.findOne({ email: 'asha@example.com' })).isVerified;

  test('works, and opening it again says that all is well', async () => {
    await newcomer(1);
    expect(await openLink()).toBe('true');
    expect(await isVerified()).toBe(true);
    expect(await openLink()).toBe('already');
    await User.updateOne({}, { verificationExpires: new Date(0) });
    expect(await openLink()).toBe('already'); // also days later
  });

  test('does nothing when it is too old, wrong or missing', async () => {
    await newcomer(-1);
    expect(await openLink()).toBe('expired');
    expect(await openLink('b'.repeat(64))).toBe('invalid');
    expect(await openLink('')).toBe(400);
    expect(await isVerified()).toBe(false);
  });

  test('never shows an internal message', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(User, 'findOne').mockImplementation(() => { throw new Error('secret-host:27017'); });
    const response = await verifyEmail(new Request('https://example.invalid/api/auth/verify-email?token=' + token));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret-host');
  });
});

describe('student tools', () => {
  const tools = {
    start: () => start(request()), answer: () => answer(request()), complete: () => complete(request()),
    rounds: () => rounds(request('GET')), removeRound: () => removeRound(request('DELETE')), transcribe: () => transcribe(request()),
    analytics: () => analytics(request('GET')), report: () => report(request('GET')), rate: () => rate(request()),
    analyze: () => analyze(request()), resumes: () => resumes(request('GET')), studyPlan: () => studyPlan(request('GET')),
    coach: () => coach(request()), coachHistory: () => coachHistory(request('GET')),
    applications: () => applications(request('GET')), apply: () => apply(request()), share: () => share(request('PUT')),
  };

  test.each(['company', 'interviewer'])('are closed to a %s account', async accountType => {
    mockToken = generateAccessToken(await person('other', { accountType }));
    for (const [name, call] of Object.entries(tools)) expect([name, (await call()).status]).toEqual([name, 403]);
  });

  test('stay open to a student, who can apply for a job', async () => {
    const student = await person('asha');
    mockToken = generateAccessToken(student);
    for (const [name, call] of Object.entries(tools)) {
      if (name === 'studyPlan') continue; // a paid tool
      expect([name, (await call()).status]).not.toEqual([name, 403]);
    }
    const job = await JobListing.create({ company: student._id, companyName: 'Orbit', title: 'Developer' });
    expect((await apply(request('POST', { jobId: job.id }))).status).toBe(200);
    expect(await JobApplication.countDocuments({ student: student._id })).toBe(1);
  });
});

describe('the first admin', () => {
  const setUp = (email, more) => makeAdmin(request('POST', { email, secret: 'setup', ...more }));
  const admins = () => User.find({ isAdmin: true, isActive: true }).distinct('name');
  beforeEach(() => { process.env.ADMIN_SECRET = 'setup'; });

  test('must be a verified, active account', async () => {
    await person('new', { isVerified: false });
    await person('gone', { isActive: false });
    for (const name of ['new', 'gone', 'nobody']) expect((await setUp(name + '@example.com')).status).toBe(404);
    expect(await User.countDocuments({ isAdmin: true })).toBe(0);
    expect(await AdminSetup.countDocuments()).toBe(0); // a failed try doesn't use up the first grant
  });

  test('can be set up once, and the change is recorded', async () => {
    await person('asha');
    await person('ravi');
    expect((await setUp('asha@example.com', { secret: 'wrong' })).status).toBe(403);
    expect((await setUp('asha@example.com')).status).toBe(200);
    expect((await setUp('ravi@example.com')).status).toBe(409);
    expect((await setUp('ravi@example.com', { recover: true })).status).toBe(409);
    expect(await admins()).toEqual(['asha']);
    expect(await AdminEvent.find().lean()).toEqual([expect.objectContaining({ actor: 'Admin setup', action: 'Granted admin access', target: 'asha' })]);
  });

  test('goes to only one of two people who ask at the same moment', async () => {
    const names = ['asha', 'ravi', 'meera'];
    await Promise.all(names.map(name => person(name)));
    const replies = await Promise.all(names.map(name => setUp(name + '@example.com')));
    expect(replies.map(reply => reply.status).sort()).toEqual([200, 409, 409]);
    expect(await admins()).toHaveLength(1);
    expect(await AdminEvent.countDocuments()).toBe(1);
  });

  test('is not made when the history cannot be saved, and can be made afterwards', async () => {
    await person('asha');
    const broken = jest.spyOn(AdminEvent, 'create').mockRejectedValueOnce(new Error('offline'));
    expect((await setUp('asha@example.com')).status).toBe(500);
    broken.mockRestore();
    expect(await admins()).toEqual([]);
    expect(await AdminSetup.countDocuments()).toBe(0);
    expect((await setUp('asha@example.com')).status).toBe(200);
    expect(await admins()).toEqual(['asha']);
  });

  test('can be replaced on purpose once every admin is suspended', async () => {
    await Promise.all(['asha', 'ravi', 'meera'].map(name => person(name)));
    await setUp('asha@example.com');
    await User.updateOne({ name: 'asha' }, { isActive: false });
    const refused = await setUp('ravi@example.com');
    expect(refused.status).toBe(409);
    expect((await refused.json()).message).toContain('"recover": true');
    expect(await admins()).toEqual([]);

    const both = await Promise.all(['ravi', 'meera'].map(name => setUp(name + '@example.com', { recover: true })));
    expect(both.map(reply => reply.status).sort()).toEqual([200, 409]);
    expect(await admins()).toHaveLength(1);
    expect(await AdminEvent.distinct('action')).toEqual(['Granted admin access', 'Restored admin access']);
  });

  test('a site from before this rule also needs the recovery step', async () => {
    await person('old', { isAdmin: true, isActive: false }); // no setup row was saved back then
    await person('asha');
    expect((await setUp('asha@example.com')).status).toBe(409);
    expect((await setUp('asha@example.com', { recover: true })).status).toBe(200);
  });
});
