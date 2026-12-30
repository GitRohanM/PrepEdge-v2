import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Session, Question } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { evaluateAnswer } from '@/services/langchain';
import { applyRouteRateLimit, clampNumber, jsonError, safeJson } from '@/lib/api';
import { objectId } from '@/lib/admin/server';
import { takeAIRequest } from '@/lib/ai/ai-allowance';
import { transaction } from '@/lib/transaction';
import { logError } from '@/lib/logger';
import { isUnscored, MIN_ANSWER, notScored, SKIPPED, TOO_SHORT } from '@/lib/practice/practice-answers';

const MAX_ANSWER_LEN = 5000;

// The first answer decides the score, so sending the question again returns what is already saved.
const savedAnswer = ({ userAnswer, evaluation }) => NextResponse.json({ success: true, evaluation, answer: userAnswer });

/**
 * Gives a saved answer its first score. The round may be finished by now, so its averages are worked out again in the
 * same step. If another tab was faster, its score stays.
 */
const saveScore = (own, answerId, evaluation) => transaction(async session => {
  const round = await Session.findOne(own).session(session);
  const saved = round.answers.id(answerId);
  if (isUnscored(saved.evaluation)) {
    saved.evaluation = evaluation;
    if (round.status === 'completed') round.computeSummary();
    await round.save({ session });
  }
  return { evaluation: saved.evaluation, ...(round.status === 'completed' && { summary: round.summary }) };
});
const alreadyCompleted = () => NextResponse.json({ success: false, message: 'This session is already completed' }, { status: 400 });

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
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
    let answer = body.answer ? String(body.answer).trim().slice(0, MAX_ANSWER_LEN) : '';

    if (!objectId(sessionId) || questionIndex === null) {
      return NextResponse.json({ success: false, message: 'sessionId and questionIndex are required' }, { status: 400 });
    }

    const session = await Session.findById(sessionId);
    if (!session || session.user.toString() !== auth.userId) {
      return NextResponse.json({ success: false, message: 'Session not found' }, { status: 404 });
    }
    const retry = body.retry === true;
    // Sends an answer that was saved without a score to the AI again. The words stay as they were.
    const scoreSaved = !retry && body.scoreSaved === true;
    if (session.status === 'completed' && !retry && !scoreSaved) {
      return alreadyCompleted();
    }

    const answerDoc = session.answers[questionIndex];
    if (!answerDoc) {
      return NextResponse.json({ success: false, message: 'Invalid question index' }, { status: 400 });
    }
    if (retry) {
      if (!answerDoc.userAnswer || answerDoc.skipped) {
        return NextResponse.json({ success: false, message: 'Answer this question once before you try it again.' }, { status: 409 });
      }
      if (isUnscored(answerDoc.evaluation)) return jsonError('Your first answer needs its score before you try again.', 409);
    } else if (scoreSaved) {
      if (!answerDoc.userAnswer) return jsonError('There is no saved answer to score.', 409);
      if (!isUnscored(answerDoc.evaluation)) return NextResponse.json({ success: true, evaluation: answerDoc.evaluation, ...(session.status === 'completed' && { summary: session.summary }) });
      answer = answerDoc.userAnswer;
    } else if (answerDoc.userAnswer) {
      return savedAnswer(answerDoc);
    }
    const skipping = !retry && (!answer || answer === SKIPPED);
    if (!skipping && answer.length < MIN_ANSWER) {
      return NextResponse.json({ success: false, message: TOO_SHORT }, { status: 400 });
    }

    // Fetch key concepts for richer evaluation. Older rounds only have them on the bank's question.
    let keyConcepts = answerDoc.keyConcepts || [];
    if (!keyConcepts.length && answerDoc.questionId) {
      const q = await Question.findById(answerDoc.questionId).lean();
      if (q) keyConcepts = q.keyConcepts || [];
    }

    // A skipped question needs no AI.
    const allowance = skipping ? { ok: true } : await takeAIRequest(request, auth.userId);
    let evaluation, problem = allowance.message;
    if (allowance.ok) {
      try {
        evaluation = await evaluateAnswer(answerDoc.questionText, answer, session.role, keyConcepts);
      } catch (aiErr) {
        logError('interviews.answer_eval_failed', { message: aiErr.message, sessionId, questionIndex });
        problem = 'The AI couldn’t score this just now.';
      }
    }
    const aiLeft = allowance.left ?? null;
    if (!evaluation && (retry || scoreSaved)) return jsonError(problem, 503, { aiLeft });
    if (scoreSaved) {
      return NextResponse.json({ success: true, aiLeft, ...await saveScore({ _id: session._id, user: auth.userId }, answerDoc._id, evaluation) });
    }
    // A first answer is kept without a score, so the round can go on.
    evaluation ??= notScored(keyConcepts);

    if (retry) {
      // Writes only this field, so the first answer cannot change.
      await Session.updateOne(
        { _id: session._id, user: auth.userId, 'answers._id': answerDoc._id },
        { $set: { 'answers.$.retry': { userAnswer: answer, evaluation, timeSpent: timeSpent || 0 } } },
      );
      return NextResponse.json({ success: true, evaluation, aiLeft });
    }

    // Scoring takes seconds, so another tab may have answered or finished meanwhile. Only an empty answer is filled in.
    const { modifiedCount } = await Session.updateOne(
      { _id: session._id, user: auth.userId, status: { $ne: 'completed' }, answers: { $elemMatch: { _id: answerDoc._id, userAnswer: { $in: ['', null] } } } },
      { $set: {
        'answers.$.userAnswer': answer || SKIPPED,
        'answers.$.skipped': skipping,
        'answers.$.timeSpent': timeSpent || 0,
        'answers.$.evaluation': evaluation,
      } },
    );
    if (!modifiedCount) {
      const saved = (await Session.findById(session._id))?.answers.id(answerDoc._id);
      return saved?.userAnswer ? savedAnswer(saved) : alreadyCompleted();
    }

    return NextResponse.json({ success: true, evaluation, aiLeft, ...(problem && { problem }) });
  } catch (err) {
    logError('interviews.answer_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to save answer. Please try again.' }, { status: 500 });
  }
}
