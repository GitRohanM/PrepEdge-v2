import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/middleware';
import { Resume, Session } from '@/lib/models';
import { studentNumbers } from '@/lib/practice/student-rounds';
import { logError } from '@/lib/logger';

/** What a new student has tried already. After three interviews nobody needs the checklist, so nothing is looked up. */
async function firstSteps(user, { totalSessions }) {
  if (totalSessions >= 3) return null;
  const [resume, secondTry] = await Promise.all([Resume.exists({ user }), Session.exists({ user, 'answers.retry': { $exists: true } })]);
  return { interview: totalSessions > 0, secondTry: Boolean(secondTry), resume: Boolean(resume) };
}

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const numbers = await studentNumbers(auth.userId);
    return NextResponse.json({ success: true, ...numbers, firstSteps: await firstSteps(auth.userId, numbers.stats) });
  } catch (err) {
    logError('analytics.overview_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load analytics' }, { status: 500 });
  }
}
