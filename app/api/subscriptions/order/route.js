import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, safeJson } from '@/lib/api';
import { parseWithSchema, subscriptionOrderSchema } from '@/lib/validation';
import { connectDB } from '@/lib/db';
import { Subscription } from '@/lib/models';
import { priceFor, PLANS } from '@/lib/plans';
import { logError } from '@/lib/logger';

/**
 * POST /api/subscriptions/order
 * Body: { plan: 'pro'|'elite', billingCycle: 'monthly'|'annual' }
 *
 * Creates a Razorpay order for the requested plan + cycle. The price is
 * derived strictly from lib/plans.js — the client never supplies an amount.
 * A `Subscription` row is created in `pending` status and updated to
 * `active` once /verify (or the webhook) confirms the payment.
 */
export async function POST(request) {
  const limited = await applyRouteRateLimit(request, 'subscriptions:order', {
    limit:    10,
    windowMs: 60 * 60 * 1000,
    message:  'Too many checkout attempts. Try again in a few minutes.',
  });
  if (limited) return limited;

  const auth = await requireAuth(request, {
    accountType:     'student',
    requireActive:   true,
    requireVerified: true,
  });
  if (auth.error) return auth.error;

  const body = await safeJson(request);
  if (!body) {
    return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  }

  const parsed = parseWithSchema(subscriptionOrderSchema, body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.message, issues: parsed.issues },
      { status: 400 }
    );
  }

  const { plan, billingCycle } = parsed.data;
  const amount = priceFor(plan, billingCycle);
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { success: false, message: 'This plan is not currently purchasable.' },
      { status: 400 }
    );
  }

  const keyId     = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json(
      { success: false, message: 'Payment provider is not configured.' },
      { status: 503 }
    );
  }

  try {
    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const receiptId   = `prepedge_sub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        amount:   amount * 100,    // paise
        currency: 'INR',
        receipt:  receiptId,
        notes: {
          kind:         'subscription',
          plan,
          billingCycle,
          userId:       String(auth.userId),
          serverPrice:  String(amount),
        },
      }),
    });

    const order = await res.json();
    if (!res.ok) throw new Error(order.error?.description || 'Razorpay error');

    await connectDB();
    await Subscription.create({
      user:            auth.userId,
      plan,
      billingCycle,
      amount,
      currency:        'INR',
      status:          'pending',
      razorpayOrderId: order.id,
      source:          'checkout',
    });

    return NextResponse.json({
      success: true,
      order,
      keyId,
      amount,
      plan,
      billingCycle,
      planName: PLANS[plan].name,
    });
  } catch (err) {
    logError('subscriptions.order_create_failed', { message: err.message, plan, billingCycle });
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
