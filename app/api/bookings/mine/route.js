import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { User } from '@/lib/models';
import { sendNotification } from '@/lib/api';

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const user = await User.findById(auth.userId);
  let bookings;

  if (user.accountType === 'interviewer') {
    bookings = await Booking.find({ interviewer: auth.userId })
      .populate('student', 'name email phone')
      .populate('service', 'type duration price')
      .populate('slot', 'date startTime endTime isBooked')
      .sort({ createdAt: -1 });
  } else {
    bookings = await Booking.find({ student: auth.userId })
      .populate('interviewer', 'name currentCompany expertise')
      .populate('service', 'type duration price')
      .populate('slot', 'date startTime endTime isBooked')
      .sort({ createdAt: -1 });
  }

  return NextResponse.json({ success: true, bookings });
}

// Interviewer updates booking status or adds meeting link
export async function PUT(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();
  const { id, status, meetingLink, interviewerNotes } = await request.json();
  const updates = {};

  if (typeof status === 'string' && status) updates.status = status;
  if (typeof meetingLink === 'string') updates.meetingLink = meetingLink.trim();
  if (typeof interviewerNotes === 'string') updates.interviewerNotes = interviewerNotes.trim();

  const booking = await Booking.findOneAndUpdate(
    { _id: id, interviewer: auth.userId },
    updates,
    { new: true }
  )
    .populate('student', 'name email phone')
    .populate('service', 'type duration price')
    .populate('slot', 'date startTime endTime isBooked');

  if (!booking) return NextResponse.json({ success: false, message: 'Booking not found' }, { status: 404 });

  // Send notification to student if status changed
  if (status && booking.student) {
    const statusMessages = {
      confirmed: 'Your session has been confirmed!',
      completed: 'Your session has been marked as completed.',
      cancelled: 'Your session has been cancelled.',
    };
    if (statusMessages[status]) {
      sendNotification(
        booking.student._id || booking.student,
        'booking_confirmed',
        'Booking Update',
        statusMessages[status],
        { bookingId: booking._id },
        '/dashboard/bookings'
      );
    }
  }

  return NextResponse.json({ success: true, booking });
}
