import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/middleware';
import { hasEstimate } from '@/lib/practice-answers';
import { finishedRounds } from '@/lib/student-rounds';
import { retakeType, sessionScore, studentProgress } from '@/lib/student-progress';
import { logError } from '@/lib/logger';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const sessions = await finishedRounds(auth.userId);

    // An all-skipped round has no score. Counting it as zero would drag every average down.
    const scored = sessions.map(s => ({ role: s.role || 'Unknown', score: sessionScore(s), date: s.completedAt, passed: s.summary?.passed }))
      .filter(s => s.score !== null);

    // Score trend — up to 100 scored rounds, oldest first
    const scoreTrend = scored.slice(0, 100).reverse().map(({ role, score, date }) => ({ role, score, date }));

    const rolePerformance = [...new Set(scored.map(s => s.role))].map(role => {
      const scores = scored.filter(s => s.role === role).map(s => s.score);
      return { role, attempts: scores.length, avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), bestScore: Math.max(...scores) };
    }).sort((a, b) => b.avgScore - a.avgScore);

    return NextResponse.json({
      success: true,
      stats: {
        totalSessions:   sessions.length,
        passRate:        scored.length ? Math.round(scored.filter(s => s.passed).length / scored.length * 100) : null,
        estimatedSessions: sessions.filter(hasEstimate).length,
      },
      studentProgress: studentProgress(sessions),
      scoreTrend,
      rolePerformance,
      recentSessions: sessions.slice(0, 5).map(s => ({
        _id:            s._id,
        role:           s.role,
        difficulty:     s.difficulty,
        avgScore:       sessionScore(s),
        estimated:      hasEstimate(s),
        questionType:   retakeType(s),
        grade:          s.summary?.grade,
        totalQuestions: s.summary?.totalQuestions || s.answers?.length,
        completedAt:    s.completedAt,
      })),
    });
  } catch (err) {
    logError('analytics.overview_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load analytics' }, { status: 500 });
  }
}
