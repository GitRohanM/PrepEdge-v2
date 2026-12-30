import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/middleware';
import { studentNumbers } from '@/lib/practice/student-rounds';
import { logError } from '@/lib/logger';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    return NextResponse.json({ success: true, ...await studentNumbers(auth.userId) });
  } catch (err) {
    logError('analytics.overview_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load analytics' }, { status: 500 });
  }
}
