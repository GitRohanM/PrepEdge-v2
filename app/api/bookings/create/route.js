import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { jsonError, safeJson } from '@/lib/api';
import { bookingPaymentSchema, parseWithSchema } from '@/lib/validation';
import { bookingFields } from '@/lib/bookings/booking-fields';
import { settleBookingPayment } from '@/lib/bookings/booking-payments';
import { mockPaymentsAllowed, razorpayKeys, signatureMatches } from '@/lib/payments/razorpay';
import { logError } from '@/lib/logger';

/**
 * Confirms a payment after checkout. The session details were fixed when the order
 * was created, so the browser sends only the payment reference.
 */
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;

  const parsed = parseWithSchema(bookingPaymentSchema, await safeJson(request));
  if (!parsed.success) return jsonError('Missing required payment fields');
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

  const keys = razorpayKeys();
  if (keys) {
    if (!signatureMatches(`${razorpayOrderId}|${razorpayPaymentId}`, razorpaySignature, keys.secret)) {
      return jsonError('Payment verification failed');
    }
  } else if (!mockPaymentsAllowed()) {
    return jsonError('Payments are unavailable.', 503);
  } else if (!razorpayOrderId.startsWith('order_mock_') || razorpaySignature !== 'mock_signature') {
    return jsonError('Payment verification failed');
  }

  try {
    await connectDB();
    if (!await Booking.exists({ razorpayOrderId, student: auth.userId })) return jsonError('Booking not found', 404);

    const { outcome, booking } = await settleBookingPayment({
      orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature,
    });
    if (outcome === 'paid') return NextResponse.json({ success: true, booking: await Booking.findById(booking._id).select(bookingFields.student).lean() });
    if (outcome === 'refund_due') {
      return jsonError('Your payment arrived, but this slot is no longer available. A refund is due.', 409, { code: 'REFUND_DUE' });
    }
    return jsonError('This booking is already closed. See My Bookings for its status.', 409);
  } catch (err) {
    logError('booking.settle_failed', { orderId: razorpayOrderId, message: err.message });
    return jsonError('Your payment was received, but we could not finish the booking yet. Check My Bookings in a few minutes.', 500);
  }
}
