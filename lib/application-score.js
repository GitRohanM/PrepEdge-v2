import { Session } from './models';
import { hasEstimate } from './practice-answers';
import { sessionScore } from './student-progress';

/**
 * The average a company may see, and how many rounds it covers. A round with any basic
 * estimate is left out, because a company cannot tell an estimate from an AI score.
 * Only the applicant can request it. No interview content is copied.
 */
export async function applicationScore(userId) {
  const sessions = await Session.find({ user: userId, status: 'completed' })
    .select('summary.answeredQuestions summary.avgScore answers.evaluation.modelUsed -_id').lean();
  const scores = sessions.filter(session => !hasEstimate(session)).map(sessionScore).filter(score => score !== null);
  return {
    score: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
    rounds: scores.length,
  };
}
