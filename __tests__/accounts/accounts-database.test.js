/** @jest-environment node */
import jwt from 'jsonwebtoken';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as refresh } from '@/app/api/auth/refresh/route';
import { POST as resetPassword } from '@/app/api/auth/reset-password/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { POST as socialLogin } from '@/app/api/auth/oauth-session/route';
import { auth, authOptions } from '@/lib/accounts/auth-options';
import { applyRouteRateLimit } from '@/lib/api';
import { generateAccessToken, generateRefreshToken, verifyAccessToken } from '@/lib/accounts/auth';
import { OWNER } from '@/lib/demo/visits';
import { hashOfCode } from '@/lib/accounts/email-codes';
import { requireAuth } from '@/lib/middleware';
import * as models from '@/lib/models';
import { findOrCreateSocialUser } from '@/lib/accounts/social-login';
import { consumeUsage, releaseUsage } from '@/lib/payments/usage';
import { withTemporaryDatabase } from '../../test-utils/database';

const { CoachMemory, RateLimitCounter, User } = models;
let mockCookies = [];
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/accounts/auth', () => {
  // The module reads its secrets once, when it loads. CI has no .env file to supply them.
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'test-only', JWT_REFRESH_SECRET: 'test-only' });
  return jest.requireActual('@/lib/accounts/auth');
});
jest.mock('next-auth', () => ({ __esModule: true, default: () => ({ auth: jest.fn(), handlers: {} }) }));
jest.mock('next-auth/providers/google', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('next-auth/providers/github', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('next/headers', () => ({
  cookies: async () => ({ get: name => mockCookies.find(c => c.name === name), getAll: () => mockCookies }),
}));

withTemporaryDatabase();

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const request = (body, ip = '10.0.0.1') => new Request('https://example.invalid/api', {
  method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': ip },
});
const stored = email => User.findOne({ email }).select('+password').lean();
const github = (emails, id = '12345') => {
  global.fetch = jest.fn(async () => Response.json(emails));
  return {
    user: { name: 'Asha', email: emails[0]?.email },
    account: { provider: 'github', providerAccountId: id, access_token: 'test-only' },
    profile: { login: 'asha' },
  };
};
const google = (email, verified) => ({
  user: { name: 'Asha', email }, account: { provider: 'google', providerAccountId: 'g1' },
  profile: { email, email_verified: verified },
});

describe('Google and GitHub accounts', () => {
  test('new accounts have no password, including the one older releases generated', async () => {
    await findOrCreateSocialUser(github([{ email: 'Asha@Example.com', verified: true, primary: true }]));
    expect(await stored('asha@example.com')).toMatchObject({ isVerified: true, providerId: '12345' });
    expect((await stored('asha@example.com')).password).toBeUndefined();
    expect((await login(request({ email: 'asha@example.com', password: 'oauth_github_12345' }))).status).toBe(401);
  });

  test('accounts from older releases reject the generated password but accept a chosen one', async () => {
    const user = await User.create({
      name: 'Old', email: 'old@example.com', isVerified: true,
      provider: 'github', providerId: '777', password: 'oauth_github_777',
    });
    expect((await login(request({ email: user.email, password: 'oauth_github_777' }))).status).toBe(401);
    user.password = 'Chosen!Pass1';
    await user.save();
    expect((await login(request({ email: user.email, password: 'Chosen!Pass1' }))).status).toBe(200);
  });

  test('joining an unconfirmed account removes the password set by whoever created it', async () => {
    await User.create({ name: 'Stranger', email: 'asha@example.com', password: 'Stranger!1', verificationToken: 't' });
    await findOrCreateSocialUser(google('asha@example.com', true));
    expect(await stored('asha@example.com')).toMatchObject({ isVerified: true });
    expect((await login(request({ email: 'asha@example.com', password: 'Stranger!1' }))).status).toBe(401);
  });

  test('joining a confirmed account keeps its password and role', async () => {
    await User.create({ name: 'Asha', email: 'asha@example.com', password: 'Owner!Pass1', isVerified: true, accountType: 'company' });
    const user = await findOrCreateSocialUser(google('asha@example.com', true));
    expect(user.accountType).toBe('company');
    expect((await login(request({ email: 'asha@example.com', password: 'Owner!Pass1' }))).status).toBe(200);
  });

  test('an email the provider has not verified opens nothing', async () => {
    await User.create({ name: 'Asha', email: 'asha@example.com', password: 'Owner!Pass1', isVerified: true });
    expect(await findOrCreateSocialUser(github([{ email: 'asha@example.com', verified: false, primary: true }]))).toBeNull();
    expect(await findOrCreateSocialUser(google('asha@example.com', false))).toBeNull();
    expect(await User.countDocuments()).toBe(1);
  });

  test('a returning person is recognised even after changing their provider email', async () => {
    const first = await findOrCreateSocialUser(github([{ email: 'asha@example.com', verified: true }]));
    const second = await findOrCreateSocialUser(github([{ email: 'new@example.com', verified: true }]));
    expect(second.id).toBe(first.id);
  });

  test('signing out expires the provider session cookies as well', async () => {
    mockCookies = ['__Secure-authjs.session-token.0', '__Secure-authjs.session-token.1', 'authjs.session-token', 'theme']
      .map(name => ({ name, value: 'x' }));
    const expired = (await logout()).headers.getSetCookie().filter(c => c.includes('Max-Age=0'));
    expect(expired).toContainEqual(expect.stringMatching(/^__Secure-authjs\.session-token\.0=;.*Secure/));
    expect(expired).toContainEqual(expect.stringMatching(/^__Secure-authjs\.session-token\.1=;.*Secure/));
    expect(expired).toContainEqual(expect.stringMatching(/^authjs\.session-token=;/));
    expect(expired.some(c => c.startsWith('theme'))).toBe(false);
  });
});

test('signing out keeps the conversation the coach remembers', async () => {
  const user = await User.create({ name: 'Asha', email: 'asha@example.com', plan: 'pro' });
  await CoachMemory.create({ user: user._id, messages: [{ role: 'user', content: 'Explain closures' }] });
  mockCookies = [{ name: 'accessToken', value: generateAccessToken(user) }];
  expect((await logout()).status).toBe(200);
  expect(await CoachMemory.countDocuments({ user: user._id })).toBe(1);
});

describe('usage limits', () => {
  const load = () => User.findOne().select('plan planStatus planExpiresAt usage usageDay').lean();
  const spend = async (key, times) => {
    const user = await load();
    return (await Promise.all(Array.from({ length: times }, () => consumeUsage(user, key)))).filter(r => r.allowed).length;
  };

  test('simultaneous requests cannot pass the free limit', async () => {
    await User.create({ name: 'Asha', email: 'asha@example.com' });
    expect(await spend('interviews', 12)).toBe(5);
    expect((await load()).usage.interviews).toBe(5);
    expect(await consumeUsage(await load(), 'interviews')).toMatchObject({ allowed: false, used: 5, limit: 5, remaining: 0, period: 'month' });
    expect(await spend('resumeAnalyses', 5)).toBe(3);
  });

  test('a new period starts at zero and failed work is given back', async () => {
    await User.create({
      name: 'Asha', email: 'asha@example.com',
      usage: { period: '2020-01', interviews: 5, resumeAnalyses: 3 }, usageDay: { period: '2020-01-01', coachMessages: 10 },
    });
    expect(await spend('interviews', 5)).toBe(5);
    await releaseUsage((await load())._id, 'interviews');
    expect(await spend('interviews', 3)).toBe(1);
    expect(await spend('coachMessages', 11)).toBe(10);
  });

  test('paid plans are unlimited', async () => {
    await User.create({ name: 'Asha', email: 'asha@example.com', plan: 'pro', planExpiresAt: new Date(Date.now() + 1e8) });
    expect(await spend('interviews', 12)).toBe(12);
  });
});

describe('request limits', () => {
  const options = { limit: 2, networkLimit: 5, windowMs: 3600000 };
  const attempt = (subject, ip) => applyRouteRateLimit(request({}, ip), 'demo', { ...options, subject });

  test('each person has their own limit on a shared network', async () => {
    for (let i = 0; i < 2; i++) expect(await attempt('asha@example.com')).toBeNull();
    expect((await attempt('asha@example.com')).status).toBe(429);
    expect((await attempt('asha@example.com', '10.0.0.2')).status).toBe(429);
    expect(await attempt('ravi@example.com')).toBeNull();
    expect(JSON.stringify(await RateLimitCounter.find().lean())).not.toContain('example.com');
  });

  test('one network cannot use unlimited identities', async () => {
    for (let i = 0; i < 5; i++) expect(await attempt('user' + i)).toBeNull();
    expect((await attempt('user6')).status).toBe(429);
  });
});

test('a database problem never shows its details to the visitor', async () => {
  jest.spyOn(User, 'findOne').mockImplementation(() => { throw new Error('connect ECONNREFUSED 127.0.0.1:27017'); });
  const response = await login(request({ email: 'asha@example.com', password: 'Any!Pass1' }));
  expect(response.status).toBe(500);
  const { message } = await response.json();
  expect(message).toMatch(/couldn’t log you in right now/);
  expect(message).not.toMatch(/ECONNREFUSED|27017/);
});

describe('renewing a login', () => {
  let user;
  const renew = token => {
    mockCookies = token ? [{ name: 'refreshToken', value: token }] : [];
    return refresh(request());
  };
  beforeEach(async () => {
    user = await User.create({ name: 'Asha', email: 'asha@example.com', password: 'First!Pass1', isVerified: true });
  });
  afterEach(() => { mockCookies = []; jest.useRealTimers(); });

  test('gives a new access cookie to the same person', async () => {
    const response = await renew(generateRefreshToken(user));
    expect(response.status).toBe(200);
    const access = response.headers.getSetCookie().find(cookie => cookie.startsWith('accessToken='));
    expect(verifyAccessToken(access.split(/[=;]/)[1]).id).toBe(user.id);
    expect(access).toContain('HttpOnly');
  });

  test('is refused without a valid login, or for a suspended account', async () => {
    for (const token of [undefined, 'made-up']) {
      const response = await renew(token);
      expect(response.status).toBe(401);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await renew(generateRefreshToken(user))).status).toBe(401);
  });

  test('stops for older logins after a password reset, but works for new ones', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'], now: Date.now() - 5000 });
    const old = generateRefreshToken(user);
    jest.useRealTimers();
    await User.updateOne({ _id: user._id }, { resetPasswordToken: hashOfCode('reset'), resetPasswordExpires: new Date(Date.now() + 60000) });
    expect((await renew(old)).status).toBe(200);
    expect((await resetPassword(request({ token: 'reset', password: 'Second!Pass2' }))).status).toBe(200);
    expect((await renew(old)).status).toBe(401);
    expect((await renew(generateRefreshToken(await User.findById(user._id)))).status).toBe(200);
  });

  test('a login with the old password ends, even if the reset happens while it is being checked', async () => {
    await User.updateOne({ _id: user._id }, { resetPasswordToken: hashOfCode('reset'), resetPasswordExpires: new Date(Date.now() + 60000) });
    // The old password has just been found right when the reset finishes. The login goes on after it.
    const save = jest.spyOn(User.prototype, 'save').mockImplementationOnce(async function finishResetFirst() {
      expect((await resetPassword(request({ token: 'reset', password: 'Second!Pass2' }))).status).toBe(200);
      await new Promise(resolve => setTimeout(resolve, 5));
    });
    const late = await login(request({ email: user.email, password: 'First!Pass1' }));
    save.mockRestore();
    const cookie = name => late.headers.getSetCookie().find(value => value.startsWith(name + '=')).split(/[=;]/)[1];
    mockCookies = [{ name: 'accessToken', value: cookie('accessToken') }];
    expect((await requireAuth(request())).error.status).toBe(401);
    expect((await renew(cookie('refreshToken'))).status).toBe(401);
  });

  test('logins from the previous release keep working until a reset', async () => {
    const old = secret => jwt.sign({ id: user.id, at: Date.now() }, secret, { expiresIn: '1h' });
    expect((await renew(old(process.env.JWT_REFRESH_SECRET))).status).toBe(200);
    await User.updateOne({ _id: user._id }, { loginsValidFrom: new Date(Date.now() + 1000) });
    expect((await renew(old(process.env.JWT_REFRESH_SECRET))).status).toBe(401);
  });

  test('a password reset ends every other login at once, including Google and GitHub ones', async () => {
    const open = token => {
      mockCookies = [{ name: 'accessToken', value: token }];
      return requireAuth(request());
    };
    // The provider's own cookie, first made at sign-in and then renewed on later visits.
    const { jwt, session } = authOptions.callbacks;
    const provider = async () => {
      const token = await jwt({ token: await jwt({ token: {}, user: { mongoId: user.id, email: user.email } }) });
      return session({ session: { user: { email: user.email } }, token });
    };
    const oldAccess = generateAccessToken(user);
    const oldRefresh = generateRefreshToken(user);
    const oldProvider = await provider();
    auth.mockResolvedValue(oldProvider);
    expect((await open(oldAccess)).userId).toBe(user.id);
    expect((await socialLogin()).status).toBe(200);

    // All of this can happen within one second.
    await new Promise(resolve => setTimeout(resolve, 5));
    await User.updateOne({ _id: user._id }, { resetPasswordToken: hashOfCode('reset'), resetPasswordExpires: new Date(Date.now() + 60000) });
    expect((await resetPassword(request({ token: 'reset', password: 'Second!Pass2' }))).status).toBe(200);

    expect((await open(oldAccess)).error.status).toBe(401);
    expect((await renew(oldRefresh)).status).toBe(401);
    const refused = await socialLogin();
    expect(refused.status).toBe(401);
    expect(refused.headers.getSetCookie()).toEqual([]);

    const fresh = await login(request({ email: user.email, password: 'Second!Pass2' }));
    const access = fresh.headers.getSetCookie().find(cookie => cookie.startsWith('accessToken='));
    expect((await open(access.split(/[=;]/)[1])).userId).toBe(user.id);
    auth.mockResolvedValue(await provider());
    expect((await socialLogin()).status).toBe(200);
  });
});

test('only the demo site removes people by itself, never the main site', async () => {
  for (const name of Object.keys(OWNER)) {
    const timed = (await models[name].collection.indexes()).filter(index => 'expireAfterSeconds' in index);
    expect([name, timed]).toEqual([name, []]);
  }
  const user = await User.create({ name: 'Asha', email: 'asha@example.com' });
  await CoachMemory.create({ user: user._id });
  expect(await stored('asha@example.com')).not.toHaveProperty('demoExpiresAt');
  expect(await CoachMemory.findOne().lean()).not.toHaveProperty('demoExpiresAt');
});
