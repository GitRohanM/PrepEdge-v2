import { Booking, Subscription } from '../models';
import { releaseBookedSlot, withCalendar } from '../bookings/booking-payments';
import { dateKey, formatBooking, timeKey } from '../bookings/booking-time';
import { recalculatePlan } from './subscriptions';
import { getEffectivePlan, PLANS } from './plans';
import { sendNotification } from '../api';
import { logInfo, logWarn } from '../logger';

// Razorpay counts in paise. Our amounts are in rupees.
const isFull = row => row.refunds.reduce((sum, refund) => sum + refund.amount, 0) >= row.amount * 100;

/**
 * A filter for paid sessions whose money still has to go back: the time was gone when the payment arrived, the expert
 * declined, or the expert never answered and the session has started. A full refund changes the status, so none of
 * those are found again.
 */
export function refundsDue(now = new Date()) {
  const today = dateKey(now);
  return {
    razorpayPaymentId: { $gt: '' },
    $or: [
      { status: { $in: ['refund_due', 'cancelled'] } },
      { status: 'paid', date: { $lt: today } }, { status: 'paid', date: today, startTime: { $lte: timeKey(now) } },
    ],
  };
}

/** Saves the refund on the payment it belongs to. Razorpay may send the same refund more than once. */
async function record(Model, match, refund) {
  await Model.updateOne(
    { ...match, 'refunds.refundId': { $ne: refund.id } },
    { $push: { refunds: { refundId: refund.id, amount: refund.amount } } }
  );
  return Model.findOne(match).lean();
}

/**
 * Applies one processed refund. A part refund is only recorded: the plan or session stays.
 * Once all the money is back, the payment stops counting. Every step can safely run again.
 */
export async function settleRefund({ payment, refund }) {
  if (!payment?.id || !refund?.id || !(refund.amount > 0)) {
    return logWarn('refunds.incomplete_event', { paymentId: payment?.id, refundId: refund?.id });
  }
  // The order ID also finds a refund for a payment we never finished recording.
  const match = { $or: [
    { razorpayPaymentId: payment.id },
    ...(payment.order_id ? [{ razorpayOrderId: payment.order_id }] : []),
  ] };
  const subscription = await record(Subscription, match, refund);
  const row = subscription || await record(Booking, match, refund);
  if (!row) return logWarn('refunds.unknown_payment', { paymentId: payment.id, refundId: refund.id });

  const full = isFull(row);
  logInfo('refunds.recorded', { paymentId: payment.id, refundId: refund.id, full });
  if (!full) return;
  if (subscription) await endSubscription(subscription);
  else await endBooking(row);
}

async function endSubscription(sub) {
  const { modifiedCount } = await Subscription.updateOne(
    { _id: sub._id, status: { $ne: 'refunded' } }, { $set: { status: 'refunded' } }
  );
  const user = await recalculatePlan(sub.user);
  if (!modifiedCount || !user) return;

  const plan = getEffectivePlan(user);
  await sendNotification(
    sub.user, 'system', `${PLANS[sub.plan].name} payment refunded`,
    `We refunded ₹${sub.amount.toLocaleString('en-IN')}. `
      + (plan === 'free' ? 'You are now on the Free plan.' : `Your ${PLANS[plan].name} plan is valid until ${user.planExpiresAt.toDateString()}.`),
    { subscriptionId: String(sub._id) }, '/dashboard/billing'
  );
}

async function endBooking({ _id, interviewer, slot }) {
  const before = await withCalendar(interviewer, async session => {
    const booking = await Booking.findOneAndUpdate(
      { _id, status: { $ne: 'refunded' } }, { $set: { status: 'refunded' } }, { returnDocument: 'before', session }
    ).lean();
    if (['paid', 'confirmed', 'completed'].includes(booking?.status)) await releaseBookedSlot(slot, _id, session);
    return booking;
  });
  if (!before) return;

  const when = formatBooking(before) + ' IST';
  const data = { bookingId: _id };
  await sendNotification(before.student, 'system', 'Session payment refunded',
    `We refunded your payment for the session on ${when}.`, data, '/dashboard/bookings');
  // The expert never saw a booking that was not paid in time, and already knows about one they declined.
  if (['paid', 'confirmed'].includes(before.status)) {
    await sendNotification(before.interviewer, 'booking_cancelled', 'Booking refunded',
      `The session on ${when} was refunded and will not take place.`, data, '/interviewer/bookings');
  }
}
