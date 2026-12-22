import { Subscription, User } from './models';
import { cycleDurationDays, PLANS } from './plans';
import { sendNotification } from './api';
import { logInfo } from './logger';

/**
 * Extends the user's plan exactly once per order. The order ID is recorded in the
 * same update as the new expiry date, so a repeat or parallel call changes nothing.
 * Renewing the same plan early adds time to what is left.
 */
async function extendPlan(sub, now) {
  const renewing = { $and: [{ $eq: ['$plan', sub.plan] }, { $gt: ['$planExpiresAt', now] }] };
  const fields = 'planStartedAt planExpiresAt';
  const extended = await User.findOneAndUpdate(
    { _id: sub.user, activatedOrders: { $ne: sub.razorpayOrderId } },
    [{ $set: {
      plan: sub.plan,
      planStatus: 'active',
      planBillingCycle: sub.billingCycle,
      planStartedAt: { $cond: [renewing, { $ifNull: ['$planStartedAt', now] }, now] },
      planExpiresAt: { $dateAdd: {
        startDate: { $cond: [renewing, '$planExpiresAt', now] },
        unit: 'day', amount: cycleDurationDays(sub.billingCycle),
      } },
      activatedOrders: { $concatArrays: [{ $ifNull: ['$activatedOrders', []] }, [sub.razorpayOrderId]] },
    } }],
    { returnDocument: 'after', updatePipeline: true, projection: fields }
  ).lean();
  return extended || User.findById(sub.user).select(fields).lean();
}

/**
 * Activates the plan for one verified payment. Used by both the browser callback
 * and the webhook. Outcomes: activated, already, closed (refunded) or unknown.
 */
export async function activateSubscription({ orderId, paymentId, signature, source }) {
  const sub = await Subscription.findOne({ razorpayOrderId: orderId }).lean();
  if (!sub) return { outcome: 'unknown' };
  if (sub.status === 'active') return { outcome: 'already', plan: sub.plan, expiresAt: sub.expiresAt };
  // A refunded order keeps a valid signature. It must not switch the plan back on.
  if (!['pending', 'failed'].includes(sub.status)) return { outcome: 'closed', plan: sub.plan };

  const now = new Date();
  const user = await extendPlan(sub, now);
  if (!user) throw new Error('Subscription owner not found');

  const { modifiedCount } = await Subscription.updateOne(
    { _id: sub._id, status: { $in: ['pending', 'failed'] } },
    { $set: {
      status: 'active',
      razorpayPaymentId: paymentId,
      paidAt: now,
      startedAt: user.planStartedAt,
      expiresAt: user.planExpiresAt,
      source,
      ...(signature ? { razorpaySignature: signature } : {}),
    } }
  );
  const result = { plan: sub.plan, expiresAt: user.planExpiresAt };
  if (!modifiedCount) return { outcome: 'already', ...result };

  const { name } = PLANS[sub.plan];
  await sendNotification(
    sub.user, 'system', `${name} plan activated`,
    `Your ${sub.billingCycle} ${name} subscription is now active. Valid until ${user.planExpiresAt.toDateString()}.`,
    { subscriptionId: String(sub._id), plan: sub.plan }, '/dashboard/billing'
  );
  logInfo('subscriptions.activated', { userId: String(sub.user), plan: sub.plan, orderId, source });
  return { outcome: 'activated', ...result };
}
