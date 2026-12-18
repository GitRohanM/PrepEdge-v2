import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, Resume, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { retakeType, sessionScore, studentProgress } from '@/lib/student-progress';
import { logError } from '@/lib/logger';

export async function GET(request) {
  const auth = await requireAuth(request);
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

    // Score trend — last 10 sessions, oldest first
    const scoreTrend = sessions.slice(0, 10).reverse().map((s, i) => ({
      session: i + 1,
      score:   s.summary?.avgScore || 0,
      role:    s.role,
      date:    s.completedAt,
      grade:   s.summary?.grade,
    }));

    // Performance grouped by role
    const roleMap = {};
    sessions.forEach(s => {
      const r = s.role || 'Unknown';
      if (!roleMap[r]) roleMap[r] = { scores: [], count: 0 };
      roleMap[r].scores.push(s.summary?.avgScore || 0);
      roleMap[r].count++;
    });
    const rolePerformance = Object.entries(roleMap)
      .map(([role, d]) => ({
        role,
        attempts:  d.count,
        avgScore:  Math.round(d.scores.reduce((a, b) => a + b, 0) / d.scores.length),
        bestScore: Math.max(...d.scores),
      }))
      .sort((a, b) => b.avgScore - a.avgScore);

    // Dimension averages across all answered questions
    const answered = sessions.flatMap(s => s.answers?.filter(a => !a.skipped) || []);
    const dimAvg = key =>
      answered.length
        ? Math.round(answered.reduce((a, b) => a + (b.evaluation?.[key] || 0), 0) / answered.length)
        : 0;

    // Weekly progress (last 8 weeks)
    const weekMap = {};
    sessions.forEach(s => {
      const d = new Date(s.completedAt);
      if (!s.completedAt || !Number.isFinite(d.getTime())) return;
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - d.getDay());
      const key = d.toISOString().slice(0, 10);
      if (!weekMap[key]) weekMap[key] = { attempts: 0, totalScore: 0 };
      weekMap[key].attempts++;
      weekMap[key].totalScore += s.summary?.avgScore || 0;
    });
    const progressTracking = Object.entries(weekMap)
      .slice(-8)
      .map(([week, d]) => ({
        week,
        attempts: d.attempts,
        avgScore: Math.round(d.totalScore / d.attempts),
      }));

    return NextResponse.json({
      success: true,
      stats: {
        totalSessions:   sessions.length,
        totalQuestions:  user?.stats?.totalQuestions || 0,
        avgScore:        user?.stats?.avgScore || 0,
        bestScore:       user?.stats?.bestScore || 0,
        passRate:        sessions.length
          ? Math.round(sessions.filter(s => s.summary?.passed).length / sessions.length * 100)
          : 0,
        totalResumes:    resumes.length,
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
      progressTracking,
      recentSessions: sessions.slice(0, 5).map(s => ({
        _id:            s._id,
        role:           s.role,
        difficulty:     s.difficulty,
        avgScore:       sessionScore(s),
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
