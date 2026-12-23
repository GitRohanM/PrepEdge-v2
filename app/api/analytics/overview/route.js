import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, Resume, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { hasEstimate, wasAnswered } from '@/lib/practice-answers';
import { retakeType, sessionScore, studentProgress } from '@/lib/student-progress';
import { logError } from '@/lib/logger';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const [sessions, resumes, user] = await Promise.all([
      Session.find({ user: auth.userId, status: 'completed' })
        .sort({ completedAt: -1 })
        .lean(),
      Resume.find({ user: auth.userId })
        .sort({ analyzedAt: -1 })
        .limit(5)
        .lean(),
      User.findById(auth.userId).lean(),
    ]);

    // An all-skipped round has no score. Counting it as zero would drag every average down.
    const scored = sessions.map(s => ({ role: s.role || 'Unknown', score: sessionScore(s), date: s.completedAt, passed: s.summary?.passed }))
      .filter(s => s.score !== null);

    // Score trend — up to 100 scored rounds, oldest first
    const scoreTrend = scored.slice(0, 100).reverse().map(({ role, score, date }) => ({ role, score, date }));

    const rolePerformance = [...new Set(scored.map(s => s.role))].map(role => {
      const scores = scored.filter(s => s.role === role).map(s => s.score);
      return { role, attempts: scores.length, avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), bestScore: Math.max(...scores) };
    }).sort((a, b) => b.avgScore - a.avgScore);

    // Dimension averages across all answered questions
    const answered = sessions.flatMap(s => s.answers?.filter(wasAnswered) || []);
    const dimAvg = key =>
      answered.length
        ? Math.round(answered.reduce((a, b) => a + (b.evaluation?.[key] || 0), 0) / answered.length)
        : 0;

    return NextResponse.json({
      success: true,
      stats: {
        totalSessions:   sessions.length,
        totalQuestions:  user?.stats?.totalQuestions || 0,
        avgScore:        user?.stats?.avgScore || 0,
        bestScore:       user?.stats?.bestScore || 0,
        passRate:        scored.length ? Math.round(scored.filter(s => s.passed).length / scored.length * 100) : null,
        totalResumes:    resumes.length,
        estimatedSessions: sessions.filter(hasEstimate).length,
      },
      studentProgress: studentProgress(sessions),
      scoreTrend,
      rolePerformance,
      dimensions: {
        conceptUnderstanding:   dimAvg('conceptUnderstanding'),
        communicationClarity:   dimAvg('communicationClarity'),
        realWorldApplication:   dimAvg('realWorldApplication'),
        problemSolvingApproach: dimAvg('problemSolvingApproach'),
        clarity:                dimAvg('clarity'),
        depth:                  dimAvg('depth'),
      },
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
      latestResume: resumes[0] || null,
    });
  } catch (err) {
    logError('analytics.overview_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load analytics' }, { status: 500 });
  }
}
