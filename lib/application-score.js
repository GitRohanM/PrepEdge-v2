import { scoredByAI } from './practice-answers';
import { sessionScore } from './student-progress';
import { finishedRounds } from './student-rounds';

/**
 * The average a company may see, and how many rounds it covers. Only rounds the AI scored
 * completely count, because a company cannot tell an estimate or an unknown score from an AI score.
 * Only the applicant can request it. No interview content is copied.
 */
export async function applicationScore(userId) {
  const scores = (await finishedRounds(userId)).filter(scoredByAI).map(sessionScore).filter(score => score !== null);
  return {
    score: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
    rounds: scores.length,
  };
}
