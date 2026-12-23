/** @jest-environment node */
import { createHmac } from 'node:crypto';
import mongoose from 'mongoose';
import { POST as startCheckout } from '@/app/api/razorpay/order/route';
import { POST as confirm } from '@/app/api/bookings/create/route';
import { GET as listBookings, PUT as updateBooking } from '@/app/api/bookings/mine/route';
import { DELETE as deleteSlot } from '@/app/api/slots/route';
import { POST as webhook } from '@/app/api/razorpay/webhook/route';
import { GET as billing } from '@/app/api/subscriptions/me/route';
import { POST as verifyPlan } from '@/app/api/subscriptions/verify/route';
import { Booking, InterviewerService, Notification, Subscription, TimeSlot, User } from '@/lib/models';
import { withTemporaryDatabase } from '../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/email', () => ({ sendNewBookingEmail: jest.fn() }));

withTemporaryDatabase();

const secret = 'test-only';
const DAY = 86400000;
const sign = text => createHmac('sha256', secret).update(text).digest('hex');
const send = body => new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify(body) });
const as = async (user, handler, body) => {
  mockUserId = user._id;
  const response = await handler(send(body));
  return { status: response.status, ...await response.json() };
};
const payment = (orderId, id = 'pay_' + orderId) => ({
  razorpayOrderId: orderId, razorpayPaymentId: id, razorpaySignature: sign(`${orderId}|${id}`),
});
async function event(name, orderId, id = 'pay_' + orderId) {
  const body = JSON.stringify({ event: name, payload: { payment: { entity: { id, order_id: orderId } } } });
  return webhook(new Request('https://example.invalid/hook', {
    method: 'POST', body, headers: { 'x-razorpay-signature': sign(body) },
  }));
}

// Amounts are in paise, as Razorpay sends them.
const refund = (orderId, amount, refundId = 'rfnd_' + orderId) => {
  const body = JSON.stringify({ event: 'refund.processed', payload: {
    refund: { entity: { id: refundId, amount, payment_id: 'pay_' + orderId } },
    payment: { entity: { id: 'pay_' + orderId, order_id: orderId } },
  } });
  return webhook(new Request('https://example.invalid/hook', {
    method: 'POST', body, headers: { 'x-razorpay-signature': sign(body) },
  }));
};

let coach, asha, ravi, service, slot, orders;
const person = (name, fields) => User.create({ name, email: `${name}@example.com`, isVerified: true, ...fields });

beforeEach(async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env, RAZORPAY_KEY_ID: 'test-only', RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: secret,
    GOOGLE_CALENDAR_REFRESH_TOKEN: '',
  });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  orders = [];
  global.fetch = jest.fn(async (url, { body }) => {
    orders.push(JSON.parse(body));
    return Response.json({ id: 'order_' + orders.length, ...JSON.parse(body) });
  });
  coach = await person('coach', { accountType: 'interviewer', isApprovedInterviewer: true });
  asha = await person('asha');
  ravi = await person('ravi');
  service = await InterviewerService.create({ interviewer: coach._id, type: 'Mock interview', duration: 60, price: 500 });
  slot = await TimeSlot.create({ interviewer: coach._id, date: '2035-05-01', startTime: '10:00', endTime: '11:00' });
});
afterEach(() => jest.restoreAllMocks());

const checkout = (user, extra) => as(user, startCheckout, { serviceId: service.id, slotId: slot.id, ...extra });

describe('booking payments', () => {
  test('closing the browser after paying still produces one booking', async () => {
    const { order } = await checkout(asha, { studentNotes: 'Focus on React' });
    expect((await event('payment.captured', order.id)).status).toBe(200);
    expect(await Booking.find().lean()).toEqual([expect.objectContaining({
      status: 'paid', amount: 500, date: '2035-05-01', studentNotes: 'Focus on React',
      razorpayPaymentId: 'pay_order_1', student: asha._id, slot: slot._id,
    })]);
    expect((await as(asha, confirm, payment(order.id))).status).toBe(200);
    expect(await Booking.countDocuments()).toBe(1);
  });

  test('repeated and simultaneous confirmations settle once and notify once', async () => {
    const { order } = await checkout(asha);
    await Promise.all([
      as(asha, confirm, payment(order.id)), event('payment.captured', order.id), event('order.paid', order.id),
      as(asha, confirm, payment(order.id)), event('payment.captured', order.id),
    ]);
    expect(await Booking.countDocuments({ status: 'paid' })).toBe(1);
    expect(await Notification.countDocuments()).toBe(2); // one each for student and interviewer
    expect((await TimeSlot.findById(slot._id).lean()).isBooked).toBe(true);
  });

  test('a payment cannot be reused, moved to another session or claimed by someone else', async () => {
    const dear = await InterviewerService.create({ interviewer: coach._id, type: 'Premium', duration: 90, price: 50000 });
    const { order } = await checkout(asha);
    await as(asha, confirm, payment(order.id));
    const again = await as(asha, confirm, {
      ...payment(order.id), serviceId: dear.id, interviewerId: coach.id, date: '2035-06-01', startTime: '12:00',
    });
    expect(again.booking).toMatchObject({ amount: 500, date: '2035-05-01' });
    expect((await as(ravi, confirm, payment(order.id))).status).toBe(404);
    expect(await Booking.countDocuments()).toBe(1);
  });

  test('the server alone decides the price and currency', async () => {
    const result = await checkout(asha, { currency: 'IDR', amount: 1, notes: { kind: 'subscription' } });
    expect(result.status).toBe(200);
    expect(orders[0]).toMatchObject({ amount: 50000, currency: 'INR', notes: { kind: 'booking' } });
  });

  test('only a current Elite plan gets the discount, and the booking records it', async () => {
    const plan = (plan, days) => User.updateOne({ _id: asha._id }, { plan, planExpiresAt: new Date(Date.now() + days * DAY) });
    await plan('elite', 5);
    const { order, amount } = await checkout(asha);
    expect(amount).toBe(400);
    expect(orders[0].amount).toBe(40000);
    expect(await Booking.findOne({ razorpayOrderId: order.id }).lean()).toMatchObject({ amount: 400, discount: 100 });
    // The plan ends before paying, so the old cheaper order is not offered again.
    await plan('elite', -1);
    expect(await checkout(asha)).toMatchObject({ amount: 500, order: { id: 'order_2', amount: 50000 } });
    await plan('pro', 5);
    expect((await checkout(asha)).amount).toBe(500);
    expect((await as(asha, confirm, payment('order_2'))).booking).toMatchObject({ amount: 500, discount: 0 });
  });

  test('a session longer than the open time is refused before anything is held or charged', async () => {
    const long = await InterviewerService.create({ interviewer: coach._id, type: 'Long', duration: 90, price: 900 });
    expect((await checkout(asha, { serviceId: long.id })).status).toBe(409);
    expect(orders).toHaveLength(0);
    expect(await Booking.countDocuments()).toBe(0);
    expect((await TimeSlot.findById(slot._id).lean()).holdUntil).toBeUndefined();
    expect((await checkout(ravi)).status).toBe(200); // exactly 60 minutes still fits
  });

  test('two students racing for one slot cannot both reach payment', async () => {
    const results = [];
    // Each request resolves its user before the first database call, so start them in turn.
    for (const user of [asha, ravi]) {
      mockUserId = user._id;
      results.push(startCheckout(send({ serviceId: service.id, slotId: slot.id })));
      await Promise.resolve();
    }
    const statuses = (await Promise.all(results)).map(r => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    expect(orders).toHaveLength(1);
  });

  test('an overlapping copy of a booked time cannot be sold', async () => {
    const copy = await TimeSlot.create({ interviewer: coach._id, date: '2035-05-01', startTime: '09:30', endTime: '10:30' });
    const next = await TimeSlot.create({ interviewer: coach._id, date: '2035-05-01', startTime: '11:00', endTime: '12:00' });
    const { order } = await checkout(asha);
    await as(asha, confirm, payment(order.id));
    expect((await checkout(ravi, { slotId: copy.id })).status).toBe(409);
    expect(orders).toHaveLength(1);
    expect((await checkout(ravi, { slotId: next.id })).status).toBe(200);
  });

  test('a payment after the hold expired never takes the slot from the next student', async () => {
    const first = await checkout(asha);
    await TimeSlot.updateOne({ _id: slot._id }, { holdUntil: new Date(Date.now() - 1000) });
    const second = await checkout(ravi);
    expect((await as(ravi, confirm, payment(second.order.id))).status).toBe(200);
    const late = await as(asha, confirm, payment(first.order.id));
    expect(late).toMatchObject({ status: 409, code: 'REFUND_DUE' });
    const winner = await Booking.findOne({ student: ravi._id }).lean();
    expect((await TimeSlot.findById(slot._id).lean()).bookedBy).toEqual(winner._id);
    expect((await Booking.findOne({ student: asha._id }).lean()).status).toBe('refund_due');
  });

  test('a failed save is reported to Razorpay, and its retry finishes the booking', async () => {
    const { order } = await checkout(asha);
    jest.spyOn(Booking, 'findOneAndUpdate').mockImplementationOnce(() => ({ lean: async () => { throw new Error('offline'); } }));
    expect((await event('payment.captured', order.id)).status).toBe(500);
    // The slot was claimed before the failure. The retry must recognise its own claim.
    expect((await TimeSlot.findById(slot._id).lean()).isBooked).toBe(true);
    expect((await event('payment.captured', order.id)).status).toBe(200);
    expect((await Booking.findOne().lean()).status).toBe('paid');
  });

  test('reopening checkout continues the same order, and a failed attempt can be retried', async () => {
    const first = await checkout(asha);
    await event('payment.failed', first.order.id);
    const second = await checkout(asha);
    expect(second.order.id).toBe(first.order.id);
    expect((await as(asha, confirm, payment(second.order.id))).status).toBe(200);
  });

  test('unpaid checkouts stay private and hold the slot until they expire', async () => {
    await checkout(asha);
    for (const user of [asha, coach]) expect((await as(user, listBookings)).bookings).toEqual([]);
    expect((await as(coach, deleteSlot, { id: slot.id })).status).toBe(409);
    await TimeSlot.updateOne({ _id: slot._id }, { holdUntil: new Date(Date.now() - 1000) });
    expect((await as(coach, deleteSlot, { id: slot.id })).status).toBe(200);
  });

  test('declining a paid booking opens the slot for another student', async () => {
    const { order } = await checkout(asha);
    const { booking } = await as(asha, confirm, payment(order.id));
    expect((await as(coach, updateBooking, { id: booking._id, status: 'cancelled' })).status).toBe(200);
    expect((await as(asha, confirm, payment(order.id))).status).toBe(409);
    const next = await checkout(ravi);
    expect((await as(ravi, confirm, payment(next.order.id))).status).toBe(200);
  });

  test('a full refund opens the slot again, once, and never takes it from the next student', async () => {
    const { order } = await checkout(asha);
    await as(asha, confirm, payment(order.id));
    await Notification.deleteMany({});
    expect((await refund(order.id, 20000, 'part')).status).toBe(200);
    expect((await Booking.findOne().lean()).status).toBe('paid');
    expect((await TimeSlot.findById(slot._id).lean()).isBooked).toBe(true);

    await refund(order.id, 30000, 'rest');
    expect((await Booking.findOne().lean()).status).toBe('refunded');
    expect((await TimeSlot.findById(slot._id).lean()).isBooked).toBe(false);
    expect(await Notification.countDocuments()).toBe(2); // one each for student and interviewer

    const next = await checkout(ravi);
    expect((await as(ravi, confirm, payment(next.order.id))).status).toBe(200);
    await refund(order.id, 30000, 'rest');
    const taken = await TimeSlot.findById(slot._id).lean();
    expect(taken.isBooked).toBe(true);
    expect(taken.bookedBy).toEqual((await Booking.findOne({ student: ravi._id }).lean())._id);
    expect(await Notification.countDocuments()).toBe(4); // only the new booking added two
  });

  test('a refund that arrives while the payment is being saved leaves the slot open', async () => {
    const { order } = await checkout(asha);
    const claim = TimeSlot.findOneAndUpdate.bind(TimeSlot);
    jest.spyOn(TimeSlot, 'findOneAndUpdate').mockImplementationOnce((...args) => ({
      lean: async () => { const row = await claim(...args).lean(); await Booking.updateOne({}, { status: 'refunded' }); return row; },
    }));
    expect((await as(asha, confirm, payment(order.id))).status).toBe(409);
    expect((await TimeSlot.findById(slot._id).lean()).isBooked).toBe(false);
  });

  test('the database itself refuses a second booking for one payment', async () => {
    const row = () => ({
      student: asha._id, interviewer: coach._id, service: service._id, date: '2035-05-01', startTime: '10:00',
      amount: 1, razorpayPaymentId: 'pay_same', razorpayOrderId: 'order_' + new mongoose.Types.ObjectId(),
    });
    await Booking.create(row());
    await expect(Booking.create(row())).rejects.toMatchObject({ code: 11000 });
    // Older rows without a payment are still allowed.
    await Booking.create([{ ...row(), razorpayPaymentId: '' }, { ...row(), razorpayPaymentId: '' }]);
  });
});

describe('subscription payments', () => {
  const plan = (id, fields) => Subscription.create({
    user: asha._id, plan: 'pro', billingCycle: 'monthly', amount: 499, razorpayOrderId: id, ...fields,
  });
  const verify = (id, user = asha) => as(user, verifyPlan, {
    razorpay_order_id: id, razorpay_payment_id: 'pay_' + id, razorpay_signature: sign(`${id}|pay_${id}`),
  });
  const daysLeft = async () => Math.round(((await User.findById(asha._id).lean()).planExpiresAt - Date.now()) / DAY);

  test('the browser and webhook together add the paid time once', async () => {
    await plan('one');
    await Promise.all([verify('one'), event('payment.captured', 'one'), event('order.paid', 'one'), verify('one')]);
    expect(await daysLeft()).toBe(30);
    expect(await Subscription.findOne().lean()).toMatchObject({ status: 'active', razorpayPaymentId: 'pay_one' });
    expect(await Notification.countDocuments()).toBe(1);
    expect(await verify('one')).toMatchObject({ status: 200, already: true, name: 'Pro' });
  });

  test('two renewals paid at the same moment both count', async () => {
    await Promise.all([plan('one'), plan('two')]);
    await Promise.all([event('payment.captured', 'one'), event('payment.captured', 'two')]);
    expect(await daysLeft()).toBe(60);
  });

  test('an interrupted activation is completed without adding time twice', async () => {
    await plan('one');
    jest.spyOn(Subscription, 'updateOne').mockRejectedValueOnce(new Error('offline'));
    expect((await event('payment.captured', 'one')).status).toBe(500);
    expect((await event('payment.captured', 'one')).status).toBe(200);
    expect(await daysLeft()).toBe(30);
    expect((await Subscription.findOne().lean()).status).toBe('active');
  });

  test('a refunded payment cannot switch the plan back on', async () => {
    await plan('one');
    await verify('one');
    expect((await refund('one', 49900)).status).toBe(200);
    expect((await verify('one')).status).toBe(409);
    await event('payment.captured', 'one');
    expect((await User.findById(asha._id).lean()).plan).toBe('free');
  });

  const account = () => User.findById(asha._id).lean();
  // Moves everything already paid into the past, as if the days had gone by.
  const wait = async days => {
    const shift = async (Model, fields) => Promise.all((await Model.find().lean()).map(row => Model.updateOne(
      { _id: row._id }, { $set: Object.fromEntries(fields.filter(key => row[key]).map(key => [key, new Date(row[key] - days * DAY)])) }
    )));
    await shift(Subscription, ['paidAt', 'startedAt', 'expiresAt']);
    await shift(User, ['planStartedAt', 'planExpiresAt']);
  };

  test('refunding one of two payments keeps the time the other one bought', async () => {
    await plan('one'); await verify('one');
    await plan('two'); await verify('two');
    expect(await daysLeft()).toBe(60);
    await refund('one', 49900);
    expect((await account()).plan).toBe('pro');
    expect(await daysLeft()).toBe(30);
    await refund('one', 49900); // sent again
    expect(await daysLeft()).toBe(30);

    // Checking the other payment again must not bring the old end date back. Only the plan itself has one.
    const again = await verify('two');
    expect(again).toEqual({ status: 200, success: true, plan: 'pro', name: 'Pro', already: true });
    const { plan: current, history } = await as(asha, billing);
    expect(Math.round((new Date(current.expiresAt) - Date.now()) / DAY)).toBe(30);
    expect(JSON.stringify(history)).not.toContain('expiresAt');
    expect(await Notification.countDocuments({ title: 'Pro payment refunded' })).toBe(1);
    await refund('two', 49900);
    expect((await account()).plan).toBe('free');
  });

  test('part refunds keep the plan until together they return the whole payment', async () => {
    await plan('one'); await verify('one');
    await Promise.all([refund('one', 10000, 'a'), refund('one', 10000, 'a'), refund('one', 20000, 'b')]);
    expect(await daysLeft()).toBe(30);
    expect(await Subscription.findOne().lean()).toMatchObject({ status: 'active' });
    expect((await as(asha, billing)).history[0]).toMatchObject({ status: 'active', refundedAmount: 300 });
    await refund('one', 19900, 'c');
    expect((await account()).plan).toBe('free');
    expect((await Subscription.findOne().lean()).status).toBe('refunded');
  });

  test('refunding a switch to Elite brings back the Pro time it replaced', async () => {
    await plan('one', { billingCycle: 'annual', amount: 4999 }); await verify('one');
    await wait(10);
    await plan('two', { plan: 'elite', amount: 999 }); await verify('two');
    expect(await account()).toMatchObject({ plan: 'elite' });
    await refund('two', 99900);
    expect(await account()).toMatchObject({ plan: 'pro', planStatus: 'active', planBillingCycle: 'annual' });
    expect(await daysLeft()).toBe(355);
  });

  test('a refund for a plan that ended long ago does not shorten the current one', async () => {
    await plan('one'); await verify('one');
    await wait(90);
    await plan('two'); await verify('two');
    await refund('one', 49900);
    expect((await account()).plan).toBe('pro');
    expect(await daysLeft()).toBe(30);
  });

  test('refunds and a new payment at the same moment all count', async () => {
    for (const id of ['one', 'two', 'three']) await plan(id);
    await verify('one'); await verify('two');
    const replies = await Promise.all([refund('one', 49900), refund('two', 49900), event('payment.captured', 'three')]);
    expect(replies.map(reply => reply.status)).toEqual([200, 200, 200]);
    expect((await account()).plan).toBe('pro');
    expect(await daysLeft()).toBe(30);
  });

  test('a refund that failed halfway is finished when Razorpay sends it again', async () => {
    await plan('one'); await verify('one');
    jest.spyOn(User, 'updateOne').mockRejectedValueOnce(new Error('offline'));
    expect((await refund('one', 49900)).status).toBe(500);
    expect((await refund('one', 49900)).status).toBe(200);
    expect((await account()).plan).toBe('free');
  });

  test('a refund that arrives while the payment is being saved leaves no paid time', async () => {
    await plan('one');
    const extend = User.findOneAndUpdate.bind(User);
    jest.spyOn(User, 'findOneAndUpdate').mockImplementationOnce((...args) => ({
      lean: async () => { await refund('one', 49900); return extend(...args).lean(); },
    }));
    expect((await verify('one')).status).toBe(409);
    expect((await account()).plan).toBe('free');
  });

  test('one account cannot use another account’s order', async () => {
    await plan('one');
    expect((await verify('one', ravi)).status).toBe(403);
    expect((await User.findById(ravi._id).lean()).plan).toBe('free');
  });
});
