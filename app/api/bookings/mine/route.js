import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { bookingFields, bookingPeople } from '@/lib/bookings/booking-fields';
import { confirmationOpen, releaseBookedSlot, withCalendar } from '@/lib/bookings/booking-payments';
import { dateKey, formatBooking, startOfSession, timeKey } from '@/lib/bookings/booking-time';
import { meetingUrl } from '@/lib/bookings/interviewer-agenda';
import { logError } from '@/lib/logger';
import { pageFrom } from '@/lib/paging';
import { jsonError, notifyAdmins, safeJson, sendNotification } from '@/lib/api';
import { bookingUpdateSchema, parseWithSchema } from '@/lib/validation';

const OPEN = ['paid', 'confirmed'];
// An unpaid checkout is not a booking yet. Interviewers also never see failed claims.
const CLOSED = { student: ['completed', 'cancelled', 'refunded', 'refund_due'], interviewer: ['completed', 'cancelled', 'refunded'] };

/** What the expert has earned and how they were rated, over all their sessions. */
async function expertTotals(interviewer) {
  const [totals] = await Booking.aggregate([
    { $match: { interviewer, status: { $in: ['confirmed', 'completed'] } } },
    { $set: { rated: { $and: [{ $eq: ['$status', 'completed'] }, { $gt: ['$rating', 0] }] } } },
    { $group: { _id: null, paid: { $sum: '$amount' }, ratings: { $sum: { $cond: ['$rated', 1, 0] } }, stars: { $sum: { $cond: ['$rated', '$rating', 0] } } } },
  ]);
  const { paid = 0, ratings = 0, stars = 0 } = totals || {};
  return { paid, ratings, average: ratings ? stars / ratings : null };
}

// Upcoming bookings run forward from now. Once they run out, continue with
// missed requests and sessions awaiting closure, most recent first.
async function openPage(list, filter, page) {
  const now = Date.now();
  const today = dateKey(now);
  const upcoming = [{ date: { $gt: today } }, { date: today, startTime: { $gt: timeKey(now) } }];
  const future = { ...filter, $or: upcoming };
  const past = { ...filter, $nor: upcoming };
  const [count, total] = await Promise.all([Booking.countDocuments(future), Booking.countDocuments(filter)]);
  const take = Math.max(0, Math.min(page.size, count - page.skip));
  const [next, overdue] = await Promise.all([
    take ? list(future, 1).skip(page.skip).limit(take) : [],
    take < page.size && total > count ? list(past).skip(Math.max(0, page.skip - count)).limit(page.size - take) : [],
  ]);
  const bookings = [...next, ...overdue];
  return { bookings, pagination: page.pagination(bookings, total) };
}

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const user = await User.findById(auth.userId).select('accountType').lean();
  const side = user.accountType === 'interviewer' ? 'interviewer' : 'student';
  const other = side === 'student' ? 'interviewer' : 'student';
  const { searchParams } = new URL(request.url);
  const page = pageFrom(searchParams, 20);
  const view = searchParams.get('view');
  const openOnly = view === 'open';
  const includeOpen = openOnly || (view !== 'closed' && page.page === 1);
  const closed = { [side]: user._id, status: { $in: CLOSED[side] } };
  const list = (filter, direction = -1) => Booking.find(filter).select(bookingFields[side])
    .populate(other, bookingPeople[other]).populate('service', 'type duration price').populate('slot', 'date startTime endTime isBooked')
    .sort({ date: direction, startTime: direction, _id: direction }).lean();

  const [open, over, total, totals] = await Promise.all([
    includeOpen ? openPage(list, { [side]: user._id, status: { $in: OPEN } }, page) : null,
    openOnly ? [] : list(closed).skip(page.skip).limit(page.size),
    openOnly ? 0 : Booking.countDocuments(closed),
    side === 'interviewer' && includeOpen && page.page === 1 ? expertTotals(user._id) : undefined,
  ]);
  if (openOnly) return NextResponse.json({ success: true, ...open, totals });
  // Keep the combined first page for existing clients. Each list has its own next page.
  return NextResponse.json({
    success: true, bookings: [...(open?.bookings || []), ...over],
    pagination: page.pagination(over, total), openPagination: open?.pagination, totals,
  });
}

// Only the successful paid -> confirmed transition can create an invitation.
async function invite(booking, interviewerId) {
  if (booking.meetingLink || !booking.student || !process.env.GOOGLE_CALENDAR_REFRESH_TOKEN) return;
  try {
    const { createBookingCalendarEvent } = await import('@/lib/bookings/calendar');
    const interviewer = await User.findById(interviewerId).select('name email').lean();
    const event = await createBookingCalendarEvent({
      title: 'PrepEdge Session: ' + booking.student.name + ' with ' + interviewer.name,
      // The student's own notes stay in PrepEdge. A calendar event can be seen in more places.
      description: 'PrepEdge session. Open PrepEdge to see the details.',
      date: booking.date,
      startTime: booking.startTime,
      durationMinutes: booking.service?.duration || 60,
      studentEmail: booking.student.email,
      interviewerEmail: interviewer.email,
      studentName: booking.student.name,
      interviewerName: interviewer.name,
    });
    if (event?.meetLink) {
      const saved = await Booking.updateOne(
        { _id: booking._id, status: 'confirmed', meetingLink: '' },
        { $set: { meetingLink: event.meetLink } }
      );
      if (saved.modifiedCount) booking.meetingLink = event.meetLink;
    }
  } catch (err) {
    // Interviewers can still supply a link manually when Calendar is unavailable.
    logError('booking.calendar_event_failed', { message: err.message, bookingId: booking._id });
  }
}

const transitions = {
  confirmed: { from: 'paid', type: 'booking_confirmed', message: 'is confirmed' },
  cancelled: { from: 'paid', type: 'booking_cancelled', message: 'was declined. We’ll send your money back. Contact support if it hasn’t arrived in ten days' },
  completed: { from: 'confirmed', type: 'session_completed', message: 'was marked as completed' },
};

export async function PUT(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  const parsed = parseWithSchema(bookingUpdateSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message);
  const { id, status, meetingLink, interviewerNotes } = parsed.data;
  const transition = transitions[status];
  const updates = {};
  if (transition) updates.status = status;
  if (meetingLink !== undefined) {
    if (meetingLink && !meetingUrl(meetingLink)) {
      return NextResponse.json({ success: false, message: 'Enter a valid meeting URL.' }, { status: 400 });
    }
    updates.meetingLink = meetingLink;
  }
  if (interviewerNotes !== undefined) updates.interviewerNotes = interviewerNotes;
  if (!Object.keys(updates).length) {
    return NextResponse.json({ success: false, message: 'No booking changes supplied.' }, { status: 400 });
  }

  await connectDB();
  if (status === 'completed') {
    const session = await Booking.findOne({ _id: id, interviewer: auth.userId }).select('date startTime').lean();
    if (session && startOfSession(session) > Date.now()) return jsonError('This session hasn’t started yet, so it can’t be completed.', 409);
  }
  const save = session => Booking.findOneAndUpdate(
    { _id: id, interviewer: auth.userId, status: transition?.from || { $in: ['paid', 'confirmed'] },
      ...(status === 'confirmed' && confirmationOpen()) },
    { $set: updates }, { runValidators: true, session }
  ).select('slot').lean();
  // Declining also opens the time again, in the same step.
  const saved = status !== 'cancelled' ? await save() : await withCalendar(auth.userId, async session => {
    const declined = await save(session);
    if (declined?.slot) await releaseBookedSlot(declined.slot, declined._id, session);
    return declined;
  });

  if (!saved) {
    const current = await Booking.findOne({ _id: id, interviewer: auth.userId }).select('status').lean();
    if (!current) return jsonError('Booking not found', 404);
    if (status === 'confirmed' && current.status === 'paid') {
      return jsonError('The confirmation deadline has passed. A refund is due.', 409, { code: 'CONFIRMATION_CLOSED' });
    }
    return NextResponse.json({ success: false, message: 'Booking unavailable or already updated. Refresh to see the latest status.' }, { status: 409 });
  }

  const booking = await Booking.findById(id).select(bookingFields.interviewer)
    .populate('student', bookingPeople.student)
    .populate('service', 'type duration price')
    .populate('slot', 'date startTime endTime isBooked');
  if (status === 'confirmed') await invite(booking, auth.userId);
  if (transition && booking.student) {
    await sendNotification(
      booking.student._id, transition.type, 'Booking update',
      'Your session on ' + formatBooking(booking) + ' IST ' + transition.message + '.',
      { bookingId: booking._id }, '/dashboard/bookings'
    );
  }
  if (status === 'cancelled') {
    await notifyAdmins('Refund to send', `${booking.student?.name || 'A student'} paid for ${formatBooking(booking)} IST, and the expert declined.`,
      { bookingId: booking._id }, '/admin?tab=refunds');
  }
  return NextResponse.json({ success: true, booking });
}
