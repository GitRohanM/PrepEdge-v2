import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, Question, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { generateQuestions } from '@/services/langchain';
import { applyRouteRateLimit, clampNumber, safeJson } from '@/lib/api';
import { consumeUsage, releaseUsage } from '@/lib/usage';
import { getEffectivePlan } from '@/lib/plans';
import { upgradeRequired } from '@/lib/upgrade-required';
import { logError } from '@/lib/logger';

export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true, requireVerified: true });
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
  const role = body.role || 'Full Stack Developer';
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
    const query = { role, isActive: true };
    if (difficulty !== 'Mixed') query.difficulty = difficulty;
    if (questionType !== 'Mixed') query.category = questionType;

    const dbQs = await Question.find(query).limit(count * 2).lean();

    if (dbQs.length >= count) {
      questions = dbQs.sort(() => Math.random() - 0.5).slice(0, count);
    } else {
      const needed        = count - dbQs.length;
      const existingTopics = dbQs.map(q => q.text.substring(0, 50));
      const aiQs          = await generateQuestions(
        role,
        difficulty === 'Mixed' ? 'Medium' : difficulty,
        needed,
        existingTopics,
        questionType
      );
      questions = [...dbQs, ...aiQs.map(q => ({ ...q, _id: null, isAIGenerated: true }))];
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
