import { Booking, InterviewerService, TimeSlot, User } from './models';
import { formatBooking, startOfSession } from './booking-time';
import { sendNotification } from './api';
import { logError } from './logger';

/** How long a slot stays reserved while the student is in checkout. */
export const HOLD_MS = 10 * 60 * 1000;

/** Matches slots this student can take: not booked, and not held by someone else. */
export function openSlotFilter(studentId, now = new Date()) {
  const free = [{ holdUntil: null }, { holdUntil: { $lte: now } }];
  if (studentId) free.push({ heldBy: studentId });
  return { isBooked: false, $or: free };
}

/** Reserves the slot in one database operation, so only one student can win it. */
export async function holdSlot({ slotId, interviewerId, studentId }) {
  const now = new Date();
  return TimeSlot.findOneAndUpdate(
    { _id: slotId, interviewer: interviewerId, ...openSlotFilter(studentId, now) },
    { $set: { heldBy: studentId, holdUntil: new Date(now.getTime() + HOLD_MS) } },
    { returnDocument: 'after' }
  ).lean();
}

export async function releaseHold(slotId, studentId) {
  await TimeSlot.updateOne(
    { _id: slotId, isBooked: false, heldBy: studentId },
    { $unset: { heldBy: 1, holdUntil: 1 } }
  );
}

/** Opens a slot again, but only if this booking is the one that took it. */
export async function releaseBookedSlot(slotId, bookingId) {
  await TimeSlot.updateOne(
    { _id: slotId, bookedBy: bookingId },
    { $set: { isBooked: false }, $unset: { bookedBy: 1 } }
  );
}

function outcomeOf(booking) {
  if (booking.status === 'refund_due') return 'refund_due';
  return ['paid', 'confirmed', 'completed'].includes(booking.status) ? 'paid' : 'closed';
}

/**
 * Settles one verified payment. The browser and the webhook both call this, in
 * any order and any number of times, and always reach the same result:
 *   paid        the slot now belongs to this booking
 *   refund_due  money arrived, but the slot was gone or had already started
 *   closed      the booking was declined or refunded earlier
 *   unknown     no booking was created for this order
 */
export async function settleBookingPayment({ orderId, paymentId, signature }) {
  const booking = await Booking.findOne({ razorpayOrderId: orderId }).lean();
  if (!booking) return { outcome: 'unknown' };
  if (booking.status !== 'pending_payment') return { outcome: outcomeOf(booking), booking };

  const now = new Date();
  // `bookedBy` lets an interrupted attempt finish: the slot is already ours.
  const slot = startOfSession(booking) > now.getTime() && await TimeSlot.findOneAndUpdate(
    { _id: booking.slot, $or: [{ bookedBy: booking._id }, openSlotFilter(booking.student, now)] },
    { $set: { isBooked: true, bookedBy: booking._id }, $unset: { heldBy: 1, holdUntil: 1 } },
    { returnDocument: 'after' }
  ).lean();

  const settled = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending_payment' },
    { $set: {
      status: slot ? 'paid' : 'refund_due',
      razorpayPaymentId: paymentId,
      paidAt: now,
      ...(signature ? { razorpaySignature: signature } : {}),
    } },
    { returnDocument: 'after' }
  ).lean();

  // The other caller finished first and has already sent the messages.
  if (!settled) {
    const latest = await Booking.findById(booking._id).lean();
    const outcome = outcomeOf(latest);
    // It was refunded or declined just as the slot was claimed above.
    if (outcome === 'closed') await releaseBookedSlot(booking.slot, booking._id);
    return { outcome, booking: latest };
  }

  if (!slot) logError('booking.refund_due', { bookingId: String(settled._id), orderId, paymentId });
  await announce(settled);
  return { outcome: outcomeOf(settled), booking: settled };
}

// Messages are best-effort. They must never undo or repeat a settled payment.
async function announce(booking) {
  try {
    const [student, interviewer, service] = await Promise.all([
      User.findById(booking.student).select('name').lean(),
      User.findById(booking.interviewer).select('name email').lean(),
      InterviewerService.findById(booking.service).select('type').lean(),
    ]);
    const when = formatBooking(booking) + ' IST';
    const type = service?.type || 'interview';
    const data = { bookingId: booking._id, interviewerId: booking.interviewer };

    if (booking.status === 'refund_due') {
      await sendNotification(
        booking.student, 'system', 'Payment received, slot unavailable',
        `We received your payment for ${when}, but that slot is no longer available. A refund is due. Contact support if it has not arrived.`,
        data, '/dashboard/bookings'
      );
      return;
    }

    await Promise.all([
      sendNotification(
        booking.interviewer, 'system', 'New booking request',
        `${student?.name || 'A student'} requested your ${type} session for ${when}.`,
        { bookingId: booking._id, studentId: booking.student }, '/interviewer/bookings'
      ),
      sendNotification(
        booking.student, 'system', 'Payment received',
        `Your ${type} session with ${interviewer?.name || 'your interviewer'} for ${when} is awaiting confirmation.`,
        data, '/dashboard/bookings'
      ),
    ]);
    if (interviewer?.email) {
      const { sendNewBookingEmail } = await import('./email');
      await sendNewBookingEmail(interviewer.name, interviewer.email, {
        student: student?.name || 'Student', interviewer: interviewer.name, service: type, slot: when,
      });
    }
  } catch (err) {
    logError('booking.announce_failed', { bookingId: String(booking._id), message: err.message });
  }
}
