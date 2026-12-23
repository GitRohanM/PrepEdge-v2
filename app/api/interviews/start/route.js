import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, Question, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { generateQuestions } from '@/services/langchain';
import { applyRouteRateLimit, clampNumber, safeJson } from '@/lib/api';
import { consumeUsage, releaseUsage } from '@/lib/usage';
import { getEffectivePlan } from '@/lib/plans';
import { practiceRole, roleNames } from '@/lib/practice-roles';
import { upgradeRequired } from '@/lib/upgrade-required';
import { uniqueQuestions } from '@/lib/unique-questions';
import { logError } from '@/lib/logger';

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
  const role = practiceRole(body.role || 'Full Stack Developer');
  const difficulty = body.difficulty || 'Mixed';
  const count = clampNumber(body.count || 5, 1, 10) || 5;
  const questionType = body.questionType || 'Mixed';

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
    let questions = [];
    const query = { role: { $in: roleNames(role) }, isActive: true };
    if (difficulty !== 'Mixed') query.difficulty = difficulty;
    if (questionType !== 'Mixed') query.category = questionType;

    const dbQs = uniqueQuestions(await Question.find(query).limit(count * 2).lean());

    if (dbQs.length >= count) {
      questions = dbQs.sort(() => Math.random() - 0.5).slice(0, count);
    } else {
      const needed = count - dbQs.length;
      questions = [...dbQs, ...await generateQuestions(role, difficulty, needed, dbQs.map(q => q.text), questionType)];
    }

    if (questions.length < count) {
      // Another role or level would not be what was asked for. Say what is ready, and give the interview back.
      const ready = questions.length;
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
      user: auth.userId, role,
      difficulty: difficulty || 'Mixed',
      questionType: questionType || 'Mixed',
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
