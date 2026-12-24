import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { objectId } from '@/lib/admin/server';
import { jsonError, safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const { bookingId, rating } = await safeJson(request) || {};
    if (!objectId(bookingId)) return jsonError('Choose a session to rate.');

    const ratingVal = parseInt(rating, 10);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return NextResponse.json({ success: false, message: 'Rating must be an integer between 1 and 5' }, { status: 400 });
    }

    // Find the booking: must belong to the student and be completed
    const booking = await Booking.findOne({ _id: bookingId, student: auth.userId });
    if (!booking) {
      return NextResponse.json({ success: false, message: 'Booking not found or not associated with your account' }, { status: 404 });
    }

    if (booking.status !== 'completed') {
      return NextResponse.json({ success: false, message: 'Only completed bookings can be rated' }, { status: 400 });
    }

    // Update rating
    booking.rating = ratingVal;
    await booking.save();

    // Recalculate average rating for the interviewer
    const interviewerId = booking.interviewer;
    const ratedBookings = await Booking.find({
      interviewer: interviewerId,
      status: 'completed',
      rating: { $gt: 0 }
    });

    let newAvg = ratingVal;
    if (ratedBookings.length > 0) {
      const sum = ratedBookings.reduce((acc, curr) => acc + curr.rating, 0);
      newAvg = Number((sum / ratedBookings.length).toFixed(2));
    }

    await User.findByIdAndUpdate(interviewerId, { $set: { rating: newAvg } });

    return NextResponse.json({
      success: true,
      message: 'Rating submitted successfully!',
      rating: ratingVal,
      newAverageRating: newAvg
    });
  } catch (err) {
    logError('bookings.rate_failed', { message: err.message });
    return jsonError('We couldn’t save your rating. Please try again.', 500);
  }
}
