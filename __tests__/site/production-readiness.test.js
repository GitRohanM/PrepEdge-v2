/** @jest-environment node */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { GET as health } from '@/app/api/health/route';
import { POST as createBooking } from '@/app/api/bookings/create/route';
import { POST as verifySubscription } from '@/app/api/subscriptions/verify/route';
import { POST as order } from '@/app/api/razorpay/order/route';
import { POST as register } from '@/app/api/auth/register/route';
import { InterviewerService, User } from '@/lib/models';
import config from '../../next.config';
import vercel from '../../vercel.json';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/email/email', () => ({ mailConfigured: () => true, sendVerificationEmail: jest.fn() }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logInfo: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: 'student' }) }));
jest.mock('@/lib/api', () => ({
  ...jest.requireActual('@/lib/api'),
  applyRouteRateLimit: jest.fn(),
}));
jest.mock('@/lib/site/service-health', () => ({ serviceHealth: async () => [] })); // tested in service-health-database.test.js
jest.mock('@/lib/models', () => ({
  InterviewerService: { findById: jest.fn() },
  User: { exists: jest.fn(), findOne: jest.fn(), create: jest.fn() },
}));

const request = body => new Request('https://example.invalid/api', {
  method: 'POST', body: JSON.stringify(body),
});
const serviceId = 'a123456789abcdef01234567';
const booking = {
  serviceId, interviewerId: 'coach', date: '2030-05-01', startTime: '10:00',
  razorpayOrderId: 'order_mock_fixture', razorpayPaymentId: 'pay_fixture', razorpaySignature: 'mock_signature',
};

beforeEach(() => {
  jest.replaceProperty(process, 'env', { ...process.env, RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '' });
  InterviewerService.findById.mockReturnValue({
    lean: async () => ({ _id: serviceId, interviewer: 'coach', isActive: true, price: 100 }),
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('new interviewers can sign in after verification and still need approval', async () => {
  const result = await register(request({
    name: 'Test Coach', email: 'coach@example.com', password: 'Example!123', accountType: 'interviewer',
  }));
  expect(result.status).toBe(201);
  expect(User.create).toHaveBeenCalledWith(expect.objectContaining({
    accountType: 'interviewer', isActive: true, isApprovedInterviewer: false, isVerified: false,
  }));
});

test('checkout requires a visible interviewer and configured payment provider', async () => {
  User.exists.mockResolvedValueOnce(null).mockResolvedValueOnce(true);
  expect((await order(request({ serviceId }))).status).toBe(400); // a slot is required
  expect((await order(request({ serviceId, slotId: serviceId }))).status).toBe(404);
  expect(User.exists).toHaveBeenCalledWith({
    _id: 'coach', accountType: 'interviewer', isActive: true, isVerified: true, isApprovedInterviewer: true,
  });
  expect((await order(request({ serviceId, slotId: serviceId }))).status).toBe(503);
  expect((await createBooking(request(booking))).status).toBe(503);
});

test('demo confirmations cannot replace provider verification', async () => {
  process.env.RAZORPAY_KEY_ID = 'fixture';
  process.env.RAZORPAY_KEY_SECRET = 'fixture';
  expect((await createBooking(request(booking))).status).toBe(400);
  expect(InterviewerService.findById).not.toHaveBeenCalled();
  expect((await verifySubscription(request({
    razorpay_order_id: booking.razorpayOrderId,
    razorpay_payment_id: booking.razorpayPaymentId,
    razorpay_signature: booking.razorpaySignature,
  }))).status).toBe(400);
});

test('deployment functions exist and voice interviews can use the microphone', async () => {
  for (const path of Object.keys(vercel.functions)) expect(existsSync(path)).toBe(true);
  const headers = await config.headers();
  expect(headers.find(rule => rule.source === '/:path*').headers).toContainEqual({
    key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()',
  });
  expect(headers.find(rule => rule.source === '/api/:path*').headers).toContainEqual({
    key: 'Cache-Control', value: 'private, no-store',
  });
});

test('the health check tells which commit is live, the way the last check after a merge reads it', async () => {
  Object.defineProperty(mongoose.connection, 'db', { configurable: true, value: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } });
  process.env.VERCEL_GIT_COMMIT_SHA = '0123456789abcdef0123456789abcdef01234567';
  const response = await health();
  expect(response.status).toBe(200);
  const [, pattern] = /grep -oE '(.*?)'/.exec(readFileSync('.github/workflows/ci.yml', 'utf8'));
  expect((await response.text()).match(pattern)[0]).toContain(process.env.VERCEL_GIT_COMMIT_SHA);

  delete process.env.VERCEL_GIT_COMMIT_SHA; // on a developer's computer
  expect(await (await health()).json()).toMatchObject({ status: 'ok', problems: [], commit: null });
  delete mongoose.connection.db;
});

test('the last check after a merge gives up before GitHub stops it, so it can say what is wrong', () => {
  const [, job] = readFileSync('.github/workflows/ci.yml', 'utf8').split('\n  deploy:');
  const seconds = pattern => Number(pattern.exec(job)[1]);
  // It can start one more try just before its own limit.
  const longest = seconds(/-lt (\d+)/) + seconds(/--max-time (\d+)/) + seconds(/timeout (\d+) git/) + seconds(/sleep (\d+)/);
  expect(longest).toBeLessThan((seconds(/timeout-minutes: (\d+)/) - 1) * 60);
});

test('browser tabs and phones get the logo in every form they need', () => {
  expect(readFileSync('app/icon.svg', 'utf8')).toContain('<svg');
  const tab = readFileSync('app/favicon.ico'); // Safari and search engines ask for this one
  const sizes = Array.from({ length: tab.readUInt16LE(4) }, (_, i) => tab.readUInt8(6 + 16 * i));
  expect(sizes).toEqual([16, 32, 48]);
  const phone = readFileSync('app/apple-icon.png');
  expect([phone.readUInt32BE(16), phone.readUInt32BE(20)]).toEqual([180, 180]);
  // Next.js names these files itself, with a new address for every new picture. A copy in public would get in the way.
  expect(readdirSync('public').filter(name => /favicon|mark/.test(name))).toEqual([]);
});

test('the README gives the real number of API routes', () => {
  const routes = readdirSync('app/api', { recursive: true }).filter(name => /(^|[\\/])route\.js$/.test(name)).length;
  expect(readFileSync('README.md', 'utf8')).toContain(`${routes} API routes`);
});
