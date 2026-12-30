import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { parseWithSchema, razorpayOrderSchema } from '@/lib/validation';
import { publicInterviewer } from '@/lib/bookings/interviewer-visibility';
import { connectDB } from '@/lib/db';
import { InterviewerService, TimeSlot, User } from '@/lib/models';
import { cancelReservation, HOLD_MS, reserveSession, saveOrder } from '@/lib/bookings/booking-payments';
import { createRazorpayOrder, mockPaymentsAllowed, razorpayKeys } from '@/lib/payments/razorpay';
import { getPlanLimits, sessionPrice } from '@/lib/payments/plans';
import { sessionFits } from '@/lib/bookings/booking-time';
import { logError } from '@/lib/logger';

const unavailable = () => jsonError('Selected slot is no longer available', 409);

/**
 * Starts checkout for one session. Before Razorpay is asked for an order, the slot is held and
 * a pending booking fixes the student, service, slot and price.
 */
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  const limited = await applyRouteRateLimit(request, 'payments:order', {
    subject: auth.userId, limit: 20, windowMs: 60 * 60 * 1000,
    message: 'Payment order limit reached for this hour.',
  });
  if (limited) return limited;

  const parsed = parseWithSchema(razorpayOrderSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message, 400, { issues: parsed.issues });
  const { serviceId, slotId, studentNotes } = parsed.data;

  await connectDB();
  const service = await InterviewerService.findById(serviceId).lean();
  if (!service?.isActive || !await User.exists({ ...publicInterviewer, _id: service.interviewer })) {
    return jsonError('Service not found or no longer available', 404);
  }
  const price = Number(service.price);
  if (!Number.isFinite(price) || price <= 0) return jsonError('This service has no valid price configured');

  const keys = razorpayKeys();
  if (!keys && !mockPaymentsAllowed()) return jsonError('Payments are unavailable.', 503);

  // Read the plan now, so an expired one never gets the discount.
  const student = await User.findById(auth.userId).select('plan planStatus planExpiresAt').lean();
  const amount = sessionPrice(price, getPlanLimits(student));

  const slot = await TimeSlot.findOne({ _id: slotId, interviewer: service.interviewer }).lean();
  if (!slot) return unavailable();
  // A longer session would run into the next open time, which someone else can book.
  if (!sessionFits(slot, service.duration)) return jsonError('This time is too short for that session. Please choose another time.', 409);
  const booking = await reserveSession({ slotId, service, studentId: auth.userId, amount, studentNotes });
  if (!booking) return unavailable();

  try {
    let orderId = booking.razorpayOrderId;
    if (!orderId) {
      const order = keys
        ? await createRazorpayOrder({
          keys, rupees: amount, receiptPrefix: 'prepedge',
          notes: { kind: 'booking', bookingId: String(booking._id) },
        })
        : { id: `order_mock_${booking._id}` };
      orderId = await saveOrder(booking._id, order.id);
    }
    return NextResponse.json({
      success: true, order: { id: orderId, amount: Math.round(amount * 100), currency: 'INR' }, amount, holdSeconds: HOLD_MS / 1000,
      ...(keys ? { keyId: keys.id } : { keyId: 'rzp_test_mock', isMock: true }),
    });
  } catch (err) {
    await cancelReservation(booking).catch(() => {});
    logError('payments.order_create_failed', { message: err.message });
    return jsonError('Could not start checkout. Please try again.', 502);
  }
}
