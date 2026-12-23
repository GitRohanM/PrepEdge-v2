import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { searchFilter } from '@/lib/admin/server';
import { logError } from '@/lib/logger';
import { hasEstimate } from '@/lib/practice-answers';
import { retakeType } from '@/lib/student-progress';

// GET — fetch a user's in-progress OR recent completed sessions
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const url    = new URL(request.url);
    const status = url.searchParams.get('status'); // 'in_progress' | 'completed' | 'all'
    const page   = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
    const limit  = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit')) || 10));
    const skip   = (page - 1) * limit;

    const filter = { user: auth.userId, ...searchFilter(url.searchParams, ['role', 'difficulty']) };
    if (status === 'in_progress') {
      filter.status = 'in_progress';
    } else if (status === 'all') {
      // no status filter
    } else {
      // default is completed
      filter.status = 'completed';
    }

    const sessions = await Session.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('_id role difficulty questionType status summary createdAt completedAt answers')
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
      createdAt:     s.createdAt,
      completedAt:   s.completedAt,
      totalQuestions: s.answers?.length || 0,
      answeredCount:  s.answers?.filter(a => a.userAnswer && a.userAnswer !== '').length || 0,
      // Only return question texts for in-progress sessions (so user can resume)
      questions: s.status === 'in_progress'
        ? s.answers?.map((a, i) => ({
            index:        i,
            questionText: a.questionText,
            category:     a.category,
            difficulty:   a.difficulty,
            answered:     Boolean(a.userAnswer && a.userAnswer !== ''),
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

// DELETE — remove/discard a session
export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const url = new URL(request.url);
    const sessionId = url.searchParams.get('sessionId');
    if (!sessionId) {
      return NextResponse.json({ success: false, message: 'Session ID is required' }, { status: 400 });
    }

    const session = await Session.findOneAndDelete({ _id: sessionId, user: auth.userId });
    if (!session) {
      return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Session removed successfully' });
  } catch (err) {
    logError('interviews.sessions_delete_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to delete session' }, { status: 500 });
  }
}
