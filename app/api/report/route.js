import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { objectId } from '@/lib/admin/server';
import { jsonError } from '@/lib/api';
import { logError } from '@/lib/logger';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const url       = new URL(request.url);
    const sessionId = url.searchParams.get('sessionId');

    if (sessionId !== null) {
      if (!objectId(sessionId)) return jsonError('Choose an interview first.');
      const session = await Session.findById(sessionId).lean();

      // Always verify the session belongs to the requesting user
      if (!session || session.user.toString() !== auth.userId) {
        return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
      }

      return NextResponse.json({ success: true, session });
    }

    // No sessionId — return the user's session history (only their own)
    const [sessions, user] = await Promise.all([
      Session.find({ user: auth.userId, status: 'completed' })
        .sort({ completedAt: -1 })
        .limit(20)
        .select('-answers.userAnswer') // trim payload — full answers only fetched per-session
        .lean(),
      User.findById(auth.userId)
        .select('name email plan')
        .lean(),
    ]);

    return NextResponse.json({ success: true, user, sessions });
  } catch (err) {
    logError('report.get_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load report' }, { status: 500 });
  }
}
