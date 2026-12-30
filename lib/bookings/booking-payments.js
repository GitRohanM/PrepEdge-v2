import { Booking, InterviewerService, TimeSlot, User } from '../models';
import { BOOKING_ZONE, formatBooking, startOfSession } from './booking-time';
import { notifyAdmins, sendNotification } from '../api';
import { logError } from '../logger';
import { transaction } from '../transaction';

/** How long a slot stays reserved while the student is in checkout. */
export const HOLD_MS = 10 * 60 * 1000;
export const HOLD = { heldBy: 1, holdUntil: 1, holdBooking: 1 };

// Test the deadline inside the write. A request sent before the start can arrive too late.
export function confirmationOpen(now = '$$NOW') {
  const start = { $dateFromString: {
    dateString: { $concat: ['$date', 'T', '$startTime'] },
    format: '%Y-%m-%dT%H:%M', timezone: BOOKING_ZONE, onError: null, onNull: null,
  } };
  return { $expr: { $gt: [start, now] } };
}

/**
 * Makes one change to an expert's times. Every such change also writes to the expert's own record, so
 * two of them can never run side by side: the later one starts again and sees what the first one saved.
 */
export const withCalendar = (interviewerId, change) => transaction(async session => {
  await User.updateOne({ _id: interviewerId }, { $inc: { calendarRevision: 1 } }, { session, timestamps: false });
  return change(session);
});

/** Matches slots this student can take: not booked, and not held by someone else. */
export function openSlotFilter(studentId, now = new Date()) {
  const free = [{ holdUntil: null }, { holdUntil: { $lte: now } }];
  if (studentId) free.push({ heldBy: studentId });
  return { isBooked: false, $or: free };
}

/**
 * The slot, if this student can have all of its time. Older data can hold times that overlap, so the
 * expert's other times count too: one that is booked or being paid for blocks every minute it covers.
 */
async function freeFor(slotId, studentId, now, session) {
  const slot = await TimeSlot.findOne({ _id: slotId, ...openSlotFilter(studentId, now) }).session(session).lean();
  if (!slot || !(startOfSession(slot) > now.getTime())) return null;
  const taken = await TimeSlot.exists({
    _id: { $ne: slot._id }, interviewer: slot.interviewer, date: slot.date,
    startTime: { $lt: slot.endTime }, endTime: { $gt: slot.startTime },
    $or: [{ isBooked: true }, { holdUntil: { $gt: now } }],
  }).session(session);
  return taken ? null : slot;
}

/**
 * Holds a slot and saves the unpaid booking that fixes its service and price, both or neither.
 * Returns null when someone else has any part of that time.
 */
export const reserveSession = ({ slotId, service, studentId, amount, studentNotes }) => withCalendar(service.interviewer, async session => {
  const now = new Date();
  const slot = await freeFor(slotId, studentId, now, session);
  if (!slot) return null;

  // Opening checkout again continues the same booking, so one session cannot be paid twice.
  const details = { student: studentId, service: service._id, slot: slot._id, amount, status: 'pending_payment' };
  const open = await Booking.findOneAndUpdate(
    { ...details, createdAt: { $gt: new Date(now.getTime() - HOLD_MS) } }, { $set: { studentNotes } },
    { sort: { createdAt: -1 }, returnDocument: 'after', session }
  );
  const [booking] = open ? [open] : await Booking.create([{
    ...details, interviewer: service.interviewer, date: slot.date, startTime: slot.startTime, discount: service.price - amount, studentNotes,
  }], { session });
  await TimeSlot.updateOne(
    { _id: slot._id }, { $set: { heldBy: studentId, holdUntil: new Date(now.getTime() + HOLD_MS), holdBooking: booking._id } }, { session }
  );
  return booking.toObject();
});

/**
 * Saves the payment order of a reservation and returns the one to pay. Two clicks can each ask
 * Razorpay for an order. The first one saved wins, and nobody ever sees the other.
 */
export async function saveOrder(bookingId, orderId) {
  await Booking.updateOne({ _id: bookingId, razorpayOrderId: '' }, { $set: { razorpayOrderId: orderId } });
  const booking = await Booking.findById(bookingId).select('razorpayOrderId').lean();
  if (!booking) throw new Error('The reservation was cancelled');
  return booking.razorpayOrderId;
}

/** Takes back a reservation that never got a payment order. */
export const cancelReservation = ({ _id, interviewer, slot }) => withCalendar(interviewer, async session => {
  const { deletedCount } = await Booking.deleteOne({ _id, status: 'pending_payment', razorpayOrderId: '' }, { session });
  if (deletedCount) await TimeSlot.updateOne({ _id: slot, holdBooking: _id }, { $unset: HOLD }, { session });
});

/** Opens the slot of a booking that had taken it. The oldest slots don't say which booking that was. */
export const releaseBookedSlot = (slotId, bookingId, session) => TimeSlot.updateOne(
  { _id: slotId, bookedBy: { $in: [bookingId, null] } }, { $set: { isBooked: false }, $unset: { bookedBy: 1 } }, { session }
);

function outcomeOf(booking) {
  if (booking.status === 'refund_due') return 'refund_due';
  return ['paid', 'confirmed', 'completed'].includes(booking.status) ? 'paid' : 'closed';
}

/**
 * Settles one verified payment. The browser and the webhook both call this, in
 * any order and any number of times, and always reach the same result:
 *   paid        the slot now belongs to this booking
 *   refund_due  money arrived, but someone else had part of that time, it had already started, or the student's account is gone
 *   closed      the booking was declined or refunded earlier
 *   unknown     no booking was created for this order
 */
export async function settleBookingPayment({ orderId, paymentId, signature }) {
  const found = await Booking.findOne({ razorpayOrderId: orderId }).lean();
  if (!found) return { outcome: 'unknown' };
  if (found.status !== 'pending_payment') return { outcome: outcomeOf(found), booking: found };

  const { booking, first } = await withCalendar(found.interviewer, async session => {
    // The other caller may have finished just before.
    const latest = await Booking.findById(found._id).session(session).lean();
    if (latest.status !== 'pending_payment') return { booking: latest };

    const now = new Date();
    // Somebody who has deleted their account can't come to the session, so their money goes back.
    const student = await User.exists({ _id: latest.student }).session(session);
    const slot = student && await freeFor(latest.slot, latest.student, now, session);
    if (slot) await TimeSlot.updateOne({ _id: slot._id }, { $set: { isBooked: true, bookedBy: latest._id }, $unset: HOLD }, { session });
    const settled = await Booking.findByIdAndUpdate(latest._id, { $set: {
      status: slot ? 'paid' : 'refund_due',
      razorpayPaymentId: paymentId,
      paidAt: now,
      ...(signature ? { razorpaySignature: signature } : {}),
    } }, { returnDocument: 'after', session }).lean();
    return { booking: settled, first: true };
  });

  if (first) {
    if (booking.status === 'refund_due') logError('booking.refund_due', { bookingId: String(booking._id), orderId, paymentId });
    await announce(booking);
  }
  return { outcome: outcomeOf(booking), booking };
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
      await notifyAdmins('Refund to send', student ? `${student.name} paid for ${when}, but that time was already taken.` : `A payment for ${when} arrived after the student deleted their account.`, data, '/admin?tab=refunds');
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
      const { sendNewBookingEmail } = await import('../email/email');
      await sendNewBookingEmail(interviewer.name, interviewer.email, {
        student: student?.name || 'Student', interviewer: interviewer.name, service: type, slot: when,
      });
    }
  } catch (err) {
    logError('booking.announce_failed', { bookingId: String(booking._id), message: err.message });
  }
}
