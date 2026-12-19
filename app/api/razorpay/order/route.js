import { publicInterviewer } from '@/lib/interviewer-visibility';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import crypto from 'crypto';
import { applyRouteRateLimit, safeJson } from '@/lib/api';
import { parseWithSchema, razorpayOrderSchema } from '@/lib/validation';
import { connectDB } from '@/lib/db';
import { InterviewerService, TimeSlot, User } from '@/lib/models';
import { logError } from '@/lib/logger';

export async function POST(request) {
  const rateLimitResponse = await applyRouteRateLimit(request, 'payments:order', {
    limit: 20,
    windowMs: 60 * 60 * 1000,
    message: 'Payment order limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;

  const auth = await requireAuth(request, { accountType: 'student', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;

  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  const parsed = parseWithSchema(razorpayOrderSchema, body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.message, issues: parsed.issues },
      { status: 400 }
    );
  }
  const { serviceId, slotId, currency, notes } = parsed.data;

  // SECURITY: derive amount strictly from server-side service record.
  // Never trust the client. The previous version accepted `amount` from the body
  // which allowed payment tampering.
  await connectDB();
  const service = await InterviewerService.findById(serviceId).lean();
  if (!service?.isActive || !await User.exists({ ...publicInterviewer, _id: service.interviewer })) {
    return NextResponse.json(
      { success: false, message: 'Service not found or no longer available' },
      { status: 404 }
    );
  }

  // Optional slot availability pre-check (slot is finally locked at booking time)
  if (slotId) {
    const slot = await TimeSlot.findById(slotId).lean();
    if (!slot || slot.isBooked) {
      return NextResponse.json(
        { success: false, message: 'Selected slot is no longer available' },
        { status: 409 }
      );
    }
    if (String(slot.interviewer) !== String(service.interviewer)) {
      return NextResponse.json(
        { success: false, message: 'Slot does not belong to this interviewer' },
        { status: 400 }
      );
    }
  }

  const amount   = Number(service.price);
  const currency3 = currency.toUpperCase();
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { success: false, message: 'This service has no valid price configured' },
      { status: 400 }
    );
  }

  const serverNotes = {
    ...notes,
    serviceId:     String(service._id),
    interviewerId: String(service.interviewer),
    serviceType:   service.type,
    serverPrice:   String(amount),
  };

  const keyId     = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    if (process.env.NODE_ENV !== 'development' || keyId || keySecret) {
      return NextResponse.json({ success: false, message: 'Payments are unavailable.' }, { status: 503 });
    }
    return NextResponse.json({
      success: true,
      order: {
        id: `order_mock_${Date.now()}`,
        amount: amount * 100,
        currency: currency3,
        notes: serverNotes,
      },
      keyId: 'rzp_test_mock',
      amount,
      isMock: true
    });
  }

  try {
    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const receiptId   = `prepedge_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Authorization': `Basic ${credentials}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amount * 100, currency: currency3, receipt: receiptId, notes: serverNotes }),
    });

    const order = await res.json();
    if (!res.ok) throw new Error(order.error?.description || 'RazorPay error');

    return NextResponse.json({ success: true, order, keyId, amount });
  } catch (err) {
    logError('payments.order_create_failed', { message: err.message });
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
