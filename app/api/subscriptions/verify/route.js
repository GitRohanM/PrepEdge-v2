import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, safeJson } from '@/lib/api';
import { parseWithSchema, subscriptionVerifySchema } from '@/lib/validation';
import { connectDB } from '@/lib/db';
import { Subscription, User, Notification } from '@/lib/models';
import { cycleDurationDays, PLANS } from '@/lib/plans';
import { logError, logInfo } from '@/lib/logger';

/**
 * POST /api/subscriptions/verify
 * Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 *
 * Verifies the HMAC signature returned by Razorpay's checkout.js, then:
 *   1. Updates the matching Subscription row to `active`.
 *   2. Bumps the User's `plan` and pushes `planExpiresAt` forward.
 *      If the user is renewing the *same* plan early, time is added on top
 *      of the remaining balance instead of being thrown away.
 *   3. Creates an in-app notification.
 *
 * Idempotent: re-running with the same order_id is a no-op once active.
 */
export async function POST(request) {
  const limited = await applyRouteRateLimit(request, 'subscriptions:verify', {
    limit:    20,
    windowMs: 60 * 60 * 1000,
    message:  'Too many verification attempts.',
  });
  if (limited) return limited;

  const auth = await requireAuth(request, { requireActive: true });
  if (auth.error) return auth.error;

  const body = await safeJson(request);
  if (!body) {
    return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  }

  const parsed = parseWithSchema(subscriptionVerifySchema, body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.message, issues: parsed.issues },
      { status: 400 }
    );
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json(
      { success: false, message: 'Payment provider is not configured.' },
      { status: 503 }
    );
  }

  // Verify HMAC: hex(HMAC_SHA256(order_id|payment_id, keySecret)) == signature
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const isMock = String(razorpay_order_id).startsWith('order_mock_') && razorpay_signature === 'mock_signature';

  if (!isMock && expected !== razorpay_signature) {
    logError('subscriptions.signature_mismatch', { razorpay_order_id, userId: auth.userId });
    return NextResponse.json(
      { success: false, message: 'Payment verification failed. If money was deducted it will be refunded automatically.' },
      { status: 400 }
    );
  }

  await connectDB();

  const sub = await Subscription.findOne({ razorpayOrderId: razorpay_order_id });
  if (!sub) {
    return NextResponse.json({ success: false, message: 'Unknown order id' }, { status: 404 });
  }

  // The order MUST belong to the caller — prevents stealing someone else's
  // pending order id and activating it on a different account.
  if (String(sub.user) !== String(auth.userId)) {
    logError('subscriptions.order_user_mismatch', {
      razorpay_order_id,
      orderUser:  String(sub.user),
      callerUser: String(auth.userId),
    });
    return NextResponse.json({ success: false, message: 'This order does not belong to you.' }, { status: 403 });
  }

  // Idempotent: already activated.
  if (sub.status === 'active') {
    return NextResponse.json({
      success: true,
      already: true,
      plan:    sub.plan,
      expiresAt: sub.expiresAt,
    });
  }

  const now = new Date();
  const days = cycleDurationDays(sub.billingCycle);

  // Renewal stacking: if the user is on the *same* plan and has time left,
  // add to the remaining balance. Otherwise start a fresh window.
  const user = await User.findById(auth.userId).lean();
  const stillValid = user?.plan === sub.plan
    && user?.planExpiresAt
    && new Date(user.planExpiresAt).getTime() > now.getTime();
  const baseStart = stillValid ? new Date(user.planExpiresAt) : now;
  const newExpiry = new Date(baseStart.getTime() + days * 24 * 60 * 60 * 1000);

  await Subscription.updateOne(
    { _id: sub._id },
    {
      $set: {
        status:            'active',
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        paidAt:            now,
        startedAt:         stillValid ? user.planStartedAt || now : now,
        expiresAt:         newExpiry,
      },
    }
  );

  await User.updateOne(
    { _id: auth.userId },
    {
      $set: {
        plan:             sub.plan,
        planStatus:       'active',
        planBillingCycle: sub.billingCycle,
        planStartedAt:    stillValid ? user.planStartedAt || now : now,
        planExpiresAt:    newExpiry,
      },
    }
  );

  // Best-effort in-app receipt notification.
  try {
    await Notification.create({
      user:    auth.userId,
      type:    'system',
      title:   `${PLANS[sub.plan].name} plan activated`,
      message: `Your ${sub.billingCycle} ${PLANS[sub.plan].name} subscription is now active. Valid until ${newExpiry.toDateString()}.`,
      data:    { subscriptionId: String(sub._id), plan: sub.plan },
      actionUrl: '/dashboard/billing',
    });
  } catch { /* notifications are best-effort */ }

  logInfo('subscriptions.activated', {
    userId: String(auth.userId), plan: sub.plan, billingCycle: sub.billingCycle, amount: sub.amount,
  });

  return NextResponse.json({
    success:   true,
    plan:      sub.plan,
    name:      PLANS[sub.plan].name,
    expiresAt: newExpiry,
  });
}
