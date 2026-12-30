import { Subscription, User } from '../models';
import { cycleDurationDays, PLANS } from './plans';
import { notifyAdmins, sendNotification } from '../api';
import { logInfo } from '../logger';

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

const DAY = 86400000;

/** The plan that these paid orders add up to, by the same rules as extendPlan. */
function planFromOrders(orders) {
  return orders.sort((a, b) => a.paidAt - b.paidAt).reduce((current, { plan, billingCycle, paidAt }) => {
    const renewing = current?.plan === plan && current.planExpiresAt > paidAt;
    return {
      plan,
      planBillingCycle: billingCycle,
      planStartedAt: renewing ? current.planStartedAt : paidAt,
      planExpiresAt: new Date((renewing ? current.planExpiresAt : paidAt).getTime() + cycleDurationDays(billingCycle) * DAY),
    };
  }, null);
}

/**
 * Works out the plan again from the orders that still count, as if a refunded one had
 * never been bought. Repeating it changes nothing. Returns the plan fields.
 */
export async function recalculatePlan(userId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const user = await User.findById(userId).select('plan planStatus planExpiresAt activatedOrders').lean();
    if (!user) return null;
    // An order can have added its time just before its own row is marked active.
    const orders = await Subscription.find({ user: userId, $or: [
      { status: 'active' },
      { status: { $in: ['pending', 'failed'] }, razorpayOrderId: { $in: user.activatedOrders || [] } },
    ] }).select('plan billingCycle paidAt').lean();

    const now = new Date();
    const next = planFromOrders(orders.map(order => ({ ...order, paidAt: order.paidAt || now })))
      || { plan: 'free', planStatus: 'expired', planExpiresAt: now };
    // If another payment changed the plan meanwhile, start over with the new facts.
    const { matchedCount } = await User.updateOne(
      { _id: userId, plan: user.plan, planExpiresAt: user.planExpiresAt ?? null }, { $set: next }
    );
    if (matchedCount) return { ...user, ...next };
  }
  throw new Error('Plan kept changing while it was recalculated');
}

/** The money arrived after its owner deleted the account. An admin has to send it back. */
async function paidForNobody(sub, paymentId, now) {
  const { modifiedCount } = await Subscription.updateOne(
    { _id: sub._id, status: { $in: ['pending', 'failed'] } }, { $set: { status: 'cancelled', razorpayPaymentId: paymentId, paidAt: now } }
  );
  if (modifiedCount) {
    await notifyAdmins('Refund to send', `₹${sub.amount.toLocaleString('en-IN')} arrived for a plan after its owner deleted their account. Send it back in Razorpay: ${paymentId}`,
      { subscriptionId: String(sub._id) }, '/admin?tab=refunds');
  }
  return { outcome: 'closed', plan: sub.plan };
}

/**
 * Activates the plan for one verified payment. Used by both the browser callback
 * and the webhook. Outcomes: activated, already, closed (refunded, or the account is gone) or unknown.
 * It says nothing about the end date: other payments and refunds change it, so only the account knows.
 */
export async function activateSubscription({ orderId, paymentId, signature, source }) {
  const sub = await Subscription.findOne({ razorpayOrderId: orderId }).lean();
  if (!sub) return { outcome: 'unknown' };
  if (sub.status === 'active') return { outcome: 'already', plan: sub.plan };
  // A refunded order keeps a valid signature. It must not switch the plan back on.
  if (!['pending', 'failed'].includes(sub.status)) return { outcome: 'closed', plan: sub.plan };

  const now = new Date();
  const user = await extendPlan(sub, now);
  if (!user) return paidForNobody(sub, paymentId, now);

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
  if (!modifiedCount) {
    // A refund can arrive between the first check and the added time. Then the time has to go again.
    if (!await Subscription.exists({ _id: sub._id, status: 'refunded' })) return { outcome: 'already', plan: sub.plan };
    await recalculatePlan(sub.user);
    return { outcome: 'closed', plan: sub.plan };
  }

  const { name } = PLANS[sub.plan];
  await sendNotification(
    sub.user, 'system', `${name} plan activated`,
    `Your ${sub.billingCycle} ${name} subscription is now active. Valid until ${user.planExpiresAt.toDateString()}.`,
    { subscriptionId: String(sub._id), plan: sub.plan }, '/dashboard/billing'
  );
  logInfo('subscriptions.activated', { userId: String(sub.user), plan: sub.plan, orderId, source });
  return { outcome: 'activated', plan: sub.plan };
}
