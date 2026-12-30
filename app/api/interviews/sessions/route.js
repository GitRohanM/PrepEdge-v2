import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { objectId, searchFilter } from '@/lib/admin/server';
import { jsonError } from '@/lib/api';
import { logError } from '@/lib/logger';
import { hasEstimate, hasUnscored, wasAnswered } from '@/lib/practice/practice-answers';
import { retakeType } from '@/lib/practice/student-progress';

// What the list says about a finished round. The answers and their feedback stay in the database until one is opened.
const FINISHED = 'role difficulty questionType status summary createdAt completedAt answers.category answers.skipped answers.evaluation.modelUsed';

// GET — fetch a user's in-progress OR recent completed sessions
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const url    = new URL(request.url);
    const status = url.searchParams.get('status') === 'in_progress' ? 'in_progress' : 'completed';
    const page   = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
    const limit  = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit')) || 10));
    const skip   = (page - 1) * limit;

    const filter = { user: auth.userId, status, ...searchFilter(url.searchParams, ['role', 'difficulty']) };

    const sessions = await Session.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select(status === 'completed' ? FINISHED : 'role difficulty questionType status summary createdAt completedAt answers')
      .lean();

    const total = await Session.countDocuments(filter);

    // For in-progress sessions, include which questions have been answered
    // so the frontend can resume from the right index
    const sessionList = sessions.map(s => ({
      _id:           s._id,
      role:          s.role,
      difficulty:    s.difficulty,
      questionType:  retakeType(s),
      status:        s.status,
      summary:       s.summary,
      estimated:     hasEstimate(s),
      unscored:      hasUnscored(s),
      createdAt:     s.createdAt,
      completedAt:   s.completedAt,
      totalQuestions: s.answers?.length || 0,
      answeredCount:  status === 'completed' ? s.summary?.answeredQuestions : s.answers?.filter(wasAnswered).length || 0,
      // Only return question texts for in-progress sessions (so user can resume)
      questions: s.status === 'in_progress'
        ? s.answers?.map((a, i) => ({
            index:        i,
            questionText: a.questionText,
            category:     a.category,
            difficulty:   a.difficulty,
            // Lets a resumed round show earlier answers beside the right question
            ...(a.userAnswer && { answer: a.userAnswer, evaluation: a.evaluation }),
            ...(a.retry && { retry: { answer: a.retry.userAnswer, evaluation: a.retry.evaluation } }),
          }))
        : undefined,
    }));

    return NextResponse.json({ success: true, sessions: sessionList, total });
  } catch (err) {
    logError('interviews.sessions_get_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load sessions' }, { status: 500 });
  }
}

// DELETE — discard an unfinished round. A finished one stays, or deleting the weak ones would raise the average that companies see.
export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const url = new URL(request.url);
    const sessionId = url.searchParams.get('sessionId');
    if (!objectId(sessionId)) return jsonError('Session ID is required');

    const own = { _id: sessionId, user: auth.userId };
    const session = await Session.findOneAndDelete({ ...own, status: { $ne: 'completed' } });
    if (!session) {
      if (await Session.exists(own)) return jsonError('A finished interview stays in your history.', 409);
      return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Session removed successfully' });
  } catch (err) {
    logError('interviews.sessions_delete_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to delete session' }, { status: 500 });
  }
}
