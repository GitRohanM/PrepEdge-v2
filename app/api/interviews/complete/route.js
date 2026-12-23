import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { jsonError, safeJson } from '@/lib/api';
import { objectId } from '@/lib/admin/server';
import { logError } from '@/lib/logger';

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const { sessionId } = await safeJson(request) || {};
    if (!objectId(sessionId)) return jsonError('sessionId is required');
    const own = { _id: sessionId, user: auth.userId };

    // Closing the round first means no answer can arrive after its summary is worked out.
    const session = await Session.findOneAndUpdate(
      { ...own, status: { $ne: 'completed' } },
      { $set: { status: 'completed', completedAt: new Date() } },
      { returnDocument: 'after' }
    ) || await Session.findOne(own);
    if (!session) return jsonError('Session not found', 404);

    // A repeated request gets the saved summary, or finishes one that was interrupted.
    if (!session.summary.totalQuestions) {
      session.computeSummary();
      // Another tab may have had an answer scored meanwhile, and saved a newer summary with it.
      const { matchedCount } = await Session.updateOne({ ...own, 'summary.totalQuestions': { $in: [0, null] } }, { $set: { summary: session.summary } });
      if (!matchedCount) return NextResponse.json({ success: true, summary: (await Session.findOne(own)).summary });
    }
    return NextResponse.json({ success: true, summary: session.summary });
  } catch (err) {
    logError('interviews.complete_failed', { message: err.message });
    return jsonError('Failed to complete session. Please try again.', 500);
  }
}
