import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { objectId } from '@/lib/admin/server';
import { jsonError, safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';

/** Rates a finished session. An expert's average is never stored: /api/interviewers works it out from these ratings. */
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    const body = await safeJson(request) || {};
    const rating = Number(body.rating);
    if (!objectId(body.bookingId)) return jsonError('Choose a session to rate.');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return jsonError('Choose a rating from 1 to 5.');

    await connectDB();
    const own = { _id: body.bookingId, student: auth.userId };
    const { matchedCount } = await Booking.updateOne({ ...own, status: 'completed' }, { $set: { rating } });
    if (matchedCount) return NextResponse.json({ success: true, rating });
    return await Booking.exists(own) ? jsonError('You can rate a session once it is completed.') : jsonError('Session not found', 404);
  } catch (err) {
    logError('bookings.rate_failed', { message: err.message });
    return jsonError('We couldn’t save your rating. Please try again.', 500);
  }
}
