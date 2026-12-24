import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { objectId } from '@/lib/admin/server';
import { jsonError } from '@/lib/api';
import { logError } from '@/lib/logger';

/** One of the student's own rounds, with every answer and its feedback. */
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    const sessionId = new URL(request.url).searchParams.get('sessionId');
    if (!objectId(sessionId)) return jsonError('Choose an interview first.');
    await connectDB();
    const session = await Session.findOne({ _id: sessionId, user: auth.userId }).lean();
    return session ? NextResponse.json({ success: true, session }) : jsonError('Session not found', 404);
  } catch (err) {
    logError('report.get_failed', { message: err.message, userId: auth.userId });
    return jsonError('Failed to load report', 500);
  }
}
