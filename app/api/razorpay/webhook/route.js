import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking, Subscription, User } from '@/lib/models';
import { signatureMatches } from '@/lib/razorpay';
import { activateSubscription } from '@/lib/subscriptions';
import { settleBookingPayment } from '@/lib/booking-payments';
import { logError, logWarn } from '@/lib/logger';

// Our own records decide what an order was for. Notes in the event are not trusted.
async function settleOrder(orderId, paymentId) {
  const subscription = await activateSubscription({ orderId, paymentId, source: 'webhook' });
  if (subscription.outcome !== 'unknown') return;
  const booking = await settleBookingPayment({ orderId, paymentId });
  if (booking.outcome === 'unknown') logWarn('razorpay.webhook_unknown_order', { orderId, paymentId });
}

export async function POST(request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret?.trim() || secret === 'your_razorpay_webhook_secret') {
    return NextResponse.json({ success: false, message: 'Webhook secret not configured' }, { status: 503 });
  }

  const signature = request.headers.get('x-razorpay-signature');
  const rawBody   = await request.text();

  if (!signature || !signatureMatches(rawBody, signature, secret)) {
    return NextResponse.json({ success: false, message: 'Invalid webhook signature' }, { status: 401 });
  }

  let payload;
  try { payload = JSON.parse(rawBody); }
  catch {
    return NextResponse.json({ success: false, message: 'Invalid JSON payload' }, { status: 400 });
  }
  const event = payload?.event || '';

  try {
    await connectDB();

    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const orderEntity   = payload?.payload?.order?.entity;
      const orderId       = paymentEntity?.order_id || orderEntity?.id;
      const paymentId     = paymentEntity?.id || '';

      if (orderId) await settleOrder(orderId, paymentId);
    }

    // A booking stays pending: Razorpay lets the student retry the same order, and
    // the slot hold expires by itself.
    if (event === 'payment.failed') {
      const orderId = payload?.payload?.payment?.entity?.order_id;
      if (orderId) {
        await Subscription.updateOne(
          { razorpayOrderId: orderId, status: 'pending' },
          { $set: { status: 'failed' } }
        );
      }
    }

    if (event === 'refund.processed') {
      const payment = payload?.payload?.payment?.entity;
      if (payment?.id) {
        // The order ID also finds a refund for a payment we never finished recording.
        const match = { $or: [
          { razorpayPaymentId: payment.id },
          ...(payment.order_id ? [{ razorpayOrderId: payment.order_id }] : []),
        ] };
        const sub = await Subscription.findOne(match).lean();
        if (!sub) {
          await Booking.updateOne(match, { $set: { status: 'refunded' } });
        } else if (sub.status !== 'refunded') {
          if (sub.status === 'active') {
            await User.updateOne(
              { _id: sub.user, plan: sub.plan },
              { $set: { plan: 'free', planStatus: 'expired', planExpiresAt: new Date() } }
            );
          }
          await Subscription.updateOne({ _id: sub._id }, { $set: { status: 'refunded' } });
        }
      }
    }
  } catch (err) {
    logError('razorpay.webhook_handler_failed', { event, message: err.message });
    // Razorpay sends the event again after an error. Every handler above is safe to repeat.
    return NextResponse.json({ success: false, message: 'Event could not be processed' }, { status: 500 });
  }

  return NextResponse.json({ success: true, received: true });
}
