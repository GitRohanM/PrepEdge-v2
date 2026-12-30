import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { parseWithSchema, subscriptionVerifySchema } from '@/lib/validation';
import { connectDB } from '@/lib/db';
import { Subscription } from '@/lib/models';
import { PLANS } from '@/lib/payments/plans';
import { razorpayKeys, signatureMatches } from '@/lib/payments/razorpay';
import { activateSubscription } from '@/lib/payments/subscriptions';
import { logError } from '@/lib/logger';

/**
 * POST /api/subscriptions/verify
 * Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
 *
 * Checks the signature returned by Razorpay checkout, then activates the plan.
 * Safe to repeat: see lib/payments/subscriptions.js, which the webhook also uses.
 * GET /api/subscriptions/me tells when the plan ends.
 */
export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true });
  if (auth.error) return auth.error;
  const limited = await applyRouteRateLimit(request, 'subscriptions:verify', {
    subject: auth.userId, limit: 20, windowMs: 60 * 60 * 1000,
    message: 'Too many verification attempts.',
  });
  if (limited) return limited;

  const parsed = parseWithSchema(subscriptionVerifySchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message, 400, { issues: parsed.issues });
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = parsed.data;

  const keys = razorpayKeys();
  if (!keys) return jsonError('Payment provider is not configured.', 503);
  if (!signatureMatches(`${orderId}|${paymentId}`, signature, keys.secret)) {
    logError('subscriptions.signature_mismatch', { orderId, userId: auth.userId });
    return jsonError('Payment verification failed. Contact support if money was deducted.');
  }

  try {
    await connectDB();
    // The order must belong to the caller.
    const sub = await Subscription.findOne({ razorpayOrderId: orderId }).select('user').lean();
    if (!sub) return jsonError('Unknown order id', 404);
    if (String(sub.user) !== String(auth.userId)) {
      logError('subscriptions.order_user_mismatch', { orderId, callerUser: String(auth.userId) });
      return jsonError('This order does not belong to you.', 403);
    }

    const { outcome, plan } = await activateSubscription({
      orderId, paymentId, signature, source: 'checkout',
    });
    if (outcome === 'closed') return jsonError('This payment was refunded or closed. Contact support if you need help.', 409);
    return NextResponse.json({
      success: true, plan, name: PLANS[plan].name,
      ...(outcome === 'already' ? { already: true } : {}),
    });
  } catch (err) {
    logError('subscriptions.activate_failed', { orderId, message: err.message });
    return jsonError('Your payment was received, but the plan is not active yet. Check again in a few minutes.', 500);
  }
}
