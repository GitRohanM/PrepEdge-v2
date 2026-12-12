import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';

export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const { bookingId, rating } = await request.json();

    if (!bookingId) {
      return NextResponse.json({ success: false, message: 'Booking ID is required' }, { status: 400 });
    }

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

    let newAvg = 4.9; // Default fallback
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
    return NextResponse.json({ success: false, message: err.message || 'Failed to submit rating' }, { status: 500 });
  }
}
