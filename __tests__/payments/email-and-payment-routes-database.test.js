/** @jest-environment node */
import { POST as forgot } from '@/app/api/auth/forgot-password/route';
import { POST as order } from '@/app/api/subscriptions/order/route';
import { mailConfigured, sendPasswordResetEmail } from '@/lib/email/email';
import { hashOfCode } from '@/lib/accounts/email-codes';
import { Subscription, User } from '@/lib/models';
import { priceFor } from '@/lib/payments/plans';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/email/email', () => ({ mailConfigured: jest.fn(), sendPasswordResetEmail: jest.fn() }));

withTemporaryDatabase();

let calls = 0;
const send = async (route, body) => {
  const response = await route(new Request('https://example.invalid/api', { method: 'POST', headers: { 'x-forwarded-for': '10.0.3.' + ++calls }, body: JSON.stringify(body) }));
  return [response.status, await response.json()];
};
let asha;
beforeEach(async () => {
  jest.clearAllMocks();
  mailConfigured.mockReturnValue(true);
  sendPasswordResetEmail.mockResolvedValue();
  asha = await User.create({ name: 'Asha', email: 'asha@example.com', password: 'First!Pass1', isVerified: true });
  mockUserId = asha._id;
});

describe('forgot password', () => {
  const saved = () => User.findById(asha._id).select('+resetPasswordToken +resetPasswordExpires').lean();

  test('sends a link that works for an hour, however the address is written', async () => {
    expect(await send(forgot, { email: '  Asha@Example.com ' })).toEqual([200, { success: true }]);
    const [[name, email, code]] = sendPasswordResetEmail.mock.calls;
    expect([name, email]).toEqual(['Asha', 'asha@example.com']);
    const { resetPasswordToken, resetPasswordExpires } = await saved();
    expect(resetPasswordToken).toBe(hashOfCode(code));
    expect(Math.round((resetPasswordExpires - Date.now()) / 60000)).toBe(60);
  });

  test('gives the same answer for an unknown address and for an email that can’t be sent', async () => {
    const same = [200, { success: true }];
    expect(await send(forgot, { email: 'nobody@example.com' })).toEqual(same);
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    sendPasswordResetEmail.mockRejectedValue(new Error('Provider down'));
    expect(await send(forgot, { email: 'asha@example.com' })).toEqual(same);
  });

  test('says so when there is no address, or no way to send an email', async () => {
    for (const body of [{}, { email: ' ' }, null]) expect((await send(forgot, body))[0]).toBe(400);
    mailConfigured.mockReturnValue(false);
    expect((await send(forgot, { email: 'asha@example.com' }))[0]).toBe(503);
    expect((await saved()).resetPasswordToken).toBeUndefined();
  });
});

describe('starting to pay for a plan', () => {
  beforeEach(() => {
    Object.assign(process.env, { RAZORPAY_KEY_ID: 'rzp_test_id', RAZORPAY_KEY_SECRET: 'test-secret' });
    fetch.mockReset();
    fetch.mockImplementation(async (url, { body }) => Response.json({ id: 'order_1', ...JSON.parse(body) }));
  });
  afterEach(() => { delete process.env.RAZORPAY_KEY_ID; delete process.env.RAZORPAY_KEY_SECRET; });

  test.each([['pro', 'monthly'], ['pro', 'annual'], ['elite', 'monthly'], ['elite', 'annual']])('%s %s: the server decides the price', async (plan, billingCycle) => {
    const [status, body] = await send(order, { plan, billingCycle, amount: 1, price: 1 });
    const price = priceFor(plan, billingCycle);
    expect(price).toBeGreaterThan(1);
    expect([status, body]).toEqual([200, expect.objectContaining({ success: true, amount: price, keyId: 'rzp_test_id', plan, billingCycle })]);
    expect(JSON.stringify(body)).not.toContain('test-secret');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ amount: price * 100, currency: 'INR' });
    // Nothing is active before the money has arrived.
    expect(await Subscription.find().lean()).toMatchObject([{ user: asha._id, plan, billingCycle, amount: price, status: 'pending', razorpayOrderId: 'order_1' }]);
    expect((await User.findById(asha._id)).plan).toBe('free');
  });

  test('nothing is saved for an unknown plan, without keys, or when Razorpay refuses', async () => {
    for (const body of [{ plan: 'free' }, { plan: 'pro', billingCycle: 'weekly' }, {}, null]) expect((await send(order, body))[0]).toBe(400);
    fetch.mockResolvedValue(Response.json({ error: { description: 'Key rzp_test_id is blocked' } }, { status: 401 }));
    const [status, body] = await send(order, { plan: 'pro' });
    expect([status, body.message]).toEqual([502, 'Could not start checkout. Please try again.']);
    delete process.env.RAZORPAY_KEY_SECRET;
    expect((await send(order, { plan: 'pro' }))[0]).toBe(503);
    expect(await Subscription.countDocuments()).toBe(0);
  });
});
