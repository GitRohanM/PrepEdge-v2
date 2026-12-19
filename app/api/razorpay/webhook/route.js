import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import { Booking, Subscription, User, Notification } from '@/lib/models';
import { cycleDurationDays, PLANS } from '@/lib/plans';
import { logInfo, logError } from '@/lib/logger';

function verifyWebhookSignature(body, signature, secret) {
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return expected === signature;
}

/**
 * Activates a subscription order from a webhook event. This duplicates what
 * /api/subscriptions/verify does so the user's plan still flips on even if
 * the browser was closed before the verify call could fire. Idempotent.
 */
async function activateSubscriptionFromWebhook(orderId, paymentId) {
  if (!orderId) return;
  const sub = await Subscription.findOne({ razorpayOrderId: orderId });
  if (!sub || sub.status === 'active') return;

  const now  = new Date();
  const days = cycleDurationDays(sub.billingCycle);
  const user = await User.findById(sub.user).lean();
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
        razorpayPaymentId: paymentId || sub.razorpayPaymentId,
        paidAt:            now,
        startedAt:         stillValid ? user.planStartedAt || now : now,
        expiresAt:         newExpiry,
        source:            'webhook',
      },
    }
  );

  await User.updateOne(
    { _id: sub.user },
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

  try {
    await Notification.create({
      user:    sub.user,
      type:    'system',
      title:   `${PLANS[sub.plan].name} plan activated`,
      message: `Your ${sub.billingCycle} ${PLANS[sub.plan].name} subscription is now active. Valid until ${newExpiry.toDateString()}.`,
      data:    { subscriptionId: String(sub._id), plan: sub.plan },
      actionUrl: '/dashboard/billing',
    });
  } catch { /* notifications are best-effort */ }

  logInfo('subscriptions.webhook_activated', { userId: String(sub.user), plan: sub.plan, orderId });
}

export async function POST(request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret?.trim() || secret === 'your_razorpay_webhook_secret') {
    return NextResponse.json({ success: false, message: 'Webhook secret not configured' }, { status: 503 });
  }

  const signature = request.headers.get('x-razorpay-signature');
  const rawBody   = await request.text();

  if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ success: false, message: 'Invalid webhook signature' }, { status: 401 });
  }

  let payload;
  try { payload = JSON.parse(rawBody); }
  catch {
    return NextResponse.json({ success: false, message: 'Invalid JSON payload' }, { status: 400 });
  }
  const event = payload?.event || '';

  await connectDB();

  try {
    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const orderEntity   = payload?.payload?.order?.entity;
      const orderId       = paymentEntity?.order_id || orderEntity?.id;
      const paymentId     = paymentEntity?.id || '';
      const notes         = paymentEntity?.notes || orderEntity?.notes || {};

      if (orderId) {
        if (notes.kind === 'subscription') {
          // Subscription purchase
          await activateSubscriptionFromWebhook(orderId, paymentId);
        } else {
          // Payment and interviewer acceptance are separate. Late or repeated
          // capture events must never confirm or reopen a session.
          await Booking.findOneAndUpdate(
            { razorpayOrderId: orderId, status: 'pending_payment' },
            { $set: { status: 'paid', ...(paymentId ? { razorpayPaymentId: paymentId } : {}) } },
            { sort: { createdAt: -1 } }
          );
        }
      }
    }

    if (event === 'payment.failed') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const orderId       = paymentEntity?.order_id;
      const notes         = paymentEntity?.notes || {};

      if (orderId) {
        if (notes.kind === 'subscription') {
          await Subscription.updateOne(
            { razorpayOrderId: orderId, status: 'pending' },
            { $set: { status: 'failed' } }
          );
        } else {
          await Booking.findOneAndUpdate(
            { razorpayOrderId: orderId, status: 'pending_payment' },
            { $set: { status: 'cancelled' } },
            { sort: { createdAt: -1 } }
          );
        }
      }
    }

    if (event === 'refund.processed') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const paymentId     = paymentEntity?.id;

      if (paymentId) {
        const sub = await Subscription.findOne({ razorpayPaymentId: paymentId });
        if (sub) {
          await Subscription.updateOne({ _id: sub._id }, { $set: { status: 'refunded' } });
          await User.updateOne(
            { _id: sub.user, plan: sub.plan },
            { $set: { plan: 'free', planStatus: 'expired', planExpiresAt: new Date() } }
          );
        } else {
          await Booking.findOneAndUpdate(
            { razorpayPaymentId: paymentId },
            { $set: { status: 'refunded' } },
            { sort: { createdAt: -1 } }
          );
        }
      }
    }
  } catch (err) {
    logError('razorpay.webhook_handler_failed', { event, message: err.message });
    // Still return 200 so Razorpay does not retry indefinitely on bugs in our code.
  }

  return NextResponse.json({ success: true, received: true });
}
