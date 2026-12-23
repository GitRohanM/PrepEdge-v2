import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const body = await safeJson(request);
    const { sessionId } = body || {};
    if (!sessionId) return NextResponse.json({ success: false, message: 'sessionId is required' }, { status: 400 });

    const session = await Session.findById(sessionId);
    if (!session || session.user.toString() !== auth.userId) {
      return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
    }

    // Idempotent — return existing summary if already completed
    if (session.status === 'completed') {
      return NextResponse.json({ success: true, summary: session.summary });
    }

    session.computeSummary();
    session.status      = 'completed';
    session.completedAt = new Date();
    await session.save();

    // Update user lifetime stats — non-fatal if this fails
    if (session.summary?.avgScore !== undefined) {
      try {
        const user = await User.findById(auth.userId);
        if (user) {
          await user.updateStats(
            session.summary.avgScore,
            session.summary.answeredQuestions || session.answers.length
          );
        }
      } catch (statsErr) {
        // Don't fail the whole request if stat update fails
        logError('interviews.complete_stats_update_failed', { message: statsErr.message, sessionId });
      }
    }

    return NextResponse.json({ success: true, summary: session.summary });
  } catch (err) {
    logError('interviews.complete_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to complete session. Please try again.' }, { status: 500 });
  }
}
