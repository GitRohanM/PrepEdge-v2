import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { parseWithSchema, razorpayOrderSchema } from '@/lib/validation';
import { publicInterviewer } from '@/lib/interviewer-visibility';
import { connectDB } from '@/lib/db';
import { Booking, InterviewerService, TimeSlot, User } from '@/lib/models';
import { HOLD_MS, holdSlot, releaseHold } from '@/lib/booking-payments';
import { createRazorpayOrder, mockPaymentsAllowed, razorpayKeys } from '@/lib/razorpay';
import { getPlanLimits, sessionPrice } from '@/lib/plans';
import { sessionFits, startOfSession } from '@/lib/booking-time';
import { logError } from '@/lib/logger';

const unavailable = () => jsonError('Selected slot is no longer available', 409);

/**
 * Starts checkout for one session. Before any money moves, this holds the slot and
 * saves a pending booking that fixes the student, service, slot and price.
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
  if (!slot || !(startOfSession(slot) > Date.now())) return unavailable();
  // A longer session would run into the next open time, which someone else can book.
  if (!sessionFits(slot, service.duration)) return jsonError('This time is too short for that session. Please choose another time.', 409);
  // Older data can hold two copies of one time. Once a copy is booked, the other must not be sold.
  if (await TimeSlot.exists({
    _id: { $ne: slot._id }, interviewer: slot.interviewer, date: slot.date, isBooked: true,
    startTime: { $lt: slot.endTime }, endTime: { $gt: slot.startTime },
  })) return unavailable();
  const held = await holdSlot({ slotId, interviewerId: service.interviewer, studentId: auth.userId });
  if (!held) return unavailable();

  const paise = Math.round(amount * 100);
  const checkout = order => NextResponse.json({
    success: true, order, amount, holdSeconds: HOLD_MS / 1000,
    ...(keys ? { keyId: keys.id } : { keyId: 'rzp_test_mock', isMock: true }),
  });

  try {
    // Reopening checkout continues the same order, so it cannot be paid twice.
    const open = await Booking.findOneAndUpdate(
      {
        student: auth.userId, service: service._id, slot: slotId, amount, status: 'pending_payment',
        createdAt: { $gt: new Date(Date.now() - HOLD_MS) },
      },
      { $set: { studentNotes } },
      { sort: { createdAt: -1 }, returnDocument: 'after' }
    ).lean();
    if (open) return checkout({ id: open.razorpayOrderId, amount: paise, currency: 'INR' });

    const bookingId = new mongoose.Types.ObjectId();
    const order = keys
      ? await createRazorpayOrder({
        keys, rupees: amount, receiptPrefix: 'prepedge',
        notes: { kind: 'booking', bookingId: String(bookingId) },
      })
      : { id: `order_mock_${bookingId}`, amount: paise, currency: 'INR' };

    await Booking.create({
      _id: bookingId,
      student: auth.userId,
      interviewer: service.interviewer,
      service: service._id,
      slot: slotId,
      date: slot.date,
      startTime: slot.startTime,
      amount,
      discount: price - amount,
      status: 'pending_payment',
      razorpayOrderId: order.id,
      studentNotes,
    });
    return checkout({ id: order.id, amount: order.amount, currency: order.currency });
  } catch (err) {
    await releaseHold(slotId, auth.userId).catch(() => {});
    logError('payments.order_create_failed', { message: err.message });
    return jsonError('Could not start checkout. Please try again.', 502);
  }
}
