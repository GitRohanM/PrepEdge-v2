import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, clampNumber, safeJson } from '@/lib/api';
import { takeAIRequest } from '@/lib/ai/ai-allowance';
import { consumeUsage, releaseUsage } from '@/lib/payments/usage';
import { getEffectivePlan } from '@/lib/payments/plans';
import { questionsForRound } from '@/lib/practice/practice-questions';
import { practiceRole } from '@/lib/practice/practice-roles';
import { upgradeRequired } from '@/lib/payments/upgrade-required';
import { logError, logWarn } from '@/lib/logger';

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  const rateLimitResponse = await applyRouteRateLimit(request, 'interviews:start', {
    subject: auth.userId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
    message: 'Interview start limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;
  await connectDB();

  const user = await User.findById(auth.userId)
    .select('plan planStatus planExpiresAt usage usageDay')
    .lean();
  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  const role = practiceRole(typeof body.role === 'string' && body.role.trim().slice(0, 60) || 'Full Stack Developer');
  const difficulty = ['Easy', 'Medium', 'Hard'].includes(body.difficulty) ? body.difficulty : 'Mixed';
  const count = clampNumber(body.count || 5, 1, 10) || 5;
  const questionType = ['Technical', 'Behavioural'].includes(body.questionType) ? body.questionType : 'Mixed';

  // Plan gate: Free = 5 interviews / month. Pro and Elite = unlimited.
  const usage = await consumeUsage(user, 'interviews');
  if (!usage.allowed) {
    return upgradeRequired({
      feature:      'mock_interviews',
      requiredPlan: 'pro',
      currentPlan:  getEffectivePlan(user),
      usage,
    });
  }

  try {
    const { questions, ready } = await questionsForRound({
      userId: auth.userId, role, difficulty, type: questionType, count,
      mayAskAI: async () => (await takeAIRequest(request, auth.userId)).ok,
    });
    if (questions.length < count) {
      // Another role, level or kind would not be what was asked for. Say what is ready, and give the interview back.
      logWarn('practice.questions_short', { role, difficulty, questionType, asked: count, ready });
      await releaseUsage(auth.userId, 'interviews');
      return NextResponse.json({
        success: false,
        message: (ready >= 3
          ? `Only ${ready} questions like that are ready right now. Choose ${ready} questions, or try again in a few minutes.`
          : `We can’t prepare ${role} questions right now. Try again in a few minutes, or choose Behavioral questions.`)
          + ' This didn’t use up an interview.',
      }, { status: 503 });
    }

    const session = await Session.create({
      user: auth.userId, role, difficulty, questionType,
      answers: questions.map(q => ({
        questionId:   q._id || null,
        questionText: q.text,
        category:     q.category,
        difficulty:   q.difficulty,
        keyConcepts:  q.keyConcepts || [],
        userAnswer:   '',
        skipped:      false,
      })),
    });

    return NextResponse.json({
      success: true,
      sessionId: session._id,
      questions: questions.map(q => ({
        _id: q._id, text: q.text, category: q.category,
        difficulty: q.difficulty, keyConcepts: q.keyConcepts || [],
        isAIGenerated: q.isAIGenerated || false,
      })),
    });
  } catch (err) {
    await releaseUsage(auth.userId, 'interviews').catch(() => {});
    logError('interviews.start_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Could not start the interview. Please try again.' }, { status: 500 });
  }
}
