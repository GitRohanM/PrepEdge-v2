import { publicInterviewer } from '@/lib/interviewer-visibility';
import { formatBooking } from '@/lib/booking-time';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking, TimeSlot, InterviewerService, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import crypto from 'crypto';
import { safeJson } from '@/lib/api';

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();

  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  const {
    serviceId, slotId, interviewerId, date, startTime,
    razorpayOrderId, razorpayPaymentId, razorpaySignature,
    studentNotes,
  } = body;
  if (!serviceId || !interviewerId || !date || !startTime || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return NextResponse.json({ success: false, message: 'Missing required booking fields' }, { status: 400 });
  }

  // Verify RazorPay signature
  const isMock = process.env.NODE_ENV === 'development' && !process.env.RAZORPAY_KEY_ID &&
    !process.env.RAZORPAY_KEY_SECRET && String(razorpayOrderId).startsWith('order_mock_') && razorpaySignature === 'mock_signature';
  if (!isMock) {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret || !process.env.RAZORPAY_KEY_ID) {
      return NextResponse.json({ success: false, message: 'Payments are unavailable.' }, { status: 503 });
    }
    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    if (expectedSig !== razorpaySignature)
      return NextResponse.json({ success: false, message: 'Payment verification failed' }, { status: 400 });
  }

  // Fetch service for amount
  const service = await InterviewerService.findById(serviceId);
  if (!service?.isActive || !(await User.exists({ ...publicInterviewer, _id: service.interviewer }))) {
    return NextResponse.json({ success: false, message: 'Service not found' }, { status: 404 });
  }
  if (service.interviewer.toString() !== interviewerId) {
    return NextResponse.json({ success: false, message: 'Interviewer mismatch for selected service' }, { status: 400 });
  }

  let slot = null;
  if (slotId) {
    slot = await TimeSlot.findOneAndUpdate(
      {
        _id: slotId,
        interviewer: interviewerId,
        date,
        startTime,
        isBooked: false,
      },
      { isBooked: true },
      { new: true }
    );

    if (!slot) {
      return NextResponse.json({ success: false, message: 'Selected slot is no longer available' }, { status: 409 });
    }
  }

  const duplicateBooking = await Booking.findOne({
    student: auth.userId,
    interviewer: interviewerId,
    service: serviceId,
    date,
    startTime,
    status: { $in: ['paid', 'confirmed', 'completed'] },
  }).lean();

  if (duplicateBooking) {
    if (slotId && slot) {
      await TimeSlot.findByIdAndUpdate(slotId, { isBooked: false });
    }
    return NextResponse.json({ success: false, message: 'You already booked this session' }, { status: 409 });
  }

  const booking = await Booking.create({
    student: auth.userId,
    interviewer: interviewerId,
    service: serviceId,
    slot: slotId || undefined,
    date,
    startTime,
    amount: service.price,
    status: 'paid',
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    studentNotes: String(studentNotes || '').trim(),
  });

  // Send notifications (non-blocking)
  try {
    const [student, interviewer] = await Promise.all([
      User.findById(auth.userId).select('name email').lean(),
      User.findById(interviewerId).select('name email').lean(),
    ]);
    const { sendNewBookingEmail } = await import('@/lib/email');
    const { sendNotification } = await import('@/lib/api');
    const when = formatBooking(booking) + ' IST';
    const details = {
      student: student?.name || 'Student',
      interviewer: interviewer?.name || 'Interviewer',
      service: service.type,
      slot: when,
    };
    // Email to interviewer
    if (interviewer?.email) {
      sendNewBookingEmail(interviewer.name, interviewer.email, details).catch(() => {});
    }
    // Notification to interviewer
    sendNotification(
      interviewerId,
      'system',
      'New booking request',
      `${student?.name || 'A student'} requested your ${service.type} session for ${when}.`,
      { bookingId: booking._id, studentId: auth.userId },
      '/interviewer/bookings'
    );
    // Notification to student
    sendNotification(
      auth.userId,
      'system',
      'Payment received',
      `Your ${service.type} session with ${interviewer?.name || 'interviewer'} for ${when} is awaiting confirmation.`,
      { bookingId: booking._id, interviewerId },
      '/dashboard/bookings'
    );
  } catch { /* non-critical */ }

  return NextResponse.json({ success: true, booking }, { status: 201 });
}
