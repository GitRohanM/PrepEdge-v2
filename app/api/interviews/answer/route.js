import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, Question } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { evaluateAnswer } from '@/services/langchain';
import { applyRouteRateLimit, clampNumber, safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';

const MAX_ANSWER_LEN = 5000;

export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  const rateLimitResponse = await applyRouteRateLimit(request, 'interviews:answer', {
    subject: auth.userId,
    limit: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    windowMs: 60 * 60 * 1000,
    message: 'AI answer evaluation limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;

  try {
    await connectDB();

    const body = await safeJson(request);
    if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });

    const { sessionId } = body;
    const questionIndex = clampNumber(body.questionIndex, 0, 99);
    const timeSpent     = clampNumber(body.timeSpent || 0, 0, 60 * 60);
    // Trim and cap answer length
    const answer = body.answer ? String(body.answer).trim().slice(0, MAX_ANSWER_LEN) : '';

    if (!sessionId || questionIndex === null) {
      return NextResponse.json({ success: false, message: 'sessionId and questionIndex are required' }, { status: 400 });
    }

    const session = await Session.findById(sessionId);
    if (!session || session.user.toString() !== auth.userId) {
      return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
    }
    const retry = body.retry === true;
    if (session.status === 'completed' && !retry) {
      return NextResponse.json({ success: false, message: 'This session is already completed' }, { status: 400 });
    }

    const answerDoc = session.answers[questionIndex];
    if (!answerDoc) {
      return NextResponse.json({ success: false, message: 'Invalid question index' }, { status: 400 });
    }
    if (retry) {
      if (!answerDoc.userAnswer || answerDoc.skipped) {
        return NextResponse.json({ success: false, message: 'Answer this question once before you try it again.' }, { status: 409 });
      }
      // Anything shorter is scored as a skip, which would make a meaningless comparison.
      if (answer.length < 10 || answer === '(Skipped)') {
        return NextResponse.json({ success: false, message: 'Write a little more before you submit.' }, { status: 400 });
      }
    }

    // Fetch key concepts for richer evaluation
    let keyConcepts = [];
    if (answerDoc.questionId) {
      const q = await Question.findById(answerDoc.questionId).lean();
      if (q) keyConcepts = q.keyConcepts || [];
    }

    // Evaluate via AI — wrap in try/catch so a Groq timeout doesn't crash the session
    let evaluation;
    try {
      evaluation = await evaluateAnswer(answerDoc.questionText, answer, session.role, keyConcepts);
    } catch (aiErr) {
      logError('interviews.answer_eval_failed', { message: aiErr.message, sessionId, questionIndex });
      return NextResponse.json({
        success: false,
        message: 'AI evaluation is temporarily unavailable. Please try submitting again in a moment.',
      }, { status: 503 });
    }

    if (retry) {
      // Writes only this field, so the first answer cannot change.
      await Session.updateOne(
        { _id: session._id, user: auth.userId, 'answers._id': answerDoc._id },
        { $set: { 'answers.$.retry': { userAnswer: answer, evaluation, timeSpent: timeSpent || 0 } } },
      );
      return NextResponse.json({ success: true, evaluation });
    }

    answerDoc.userAnswer = answer || '(Skipped)';
    answerDoc.skipped    = !answer || answer === '(Skipped)';
    answerDoc.timeSpent  = timeSpent || 0;
    answerDoc.evaluation = evaluation;
    session.markModified('answers');
    await session.save();

    return NextResponse.json({ success: true, evaluation });
  } catch (err) {
    logError('interviews.answer_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to save answer. Please try again.' }, { status: 500 });
  }
}
