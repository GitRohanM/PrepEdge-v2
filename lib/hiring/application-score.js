import { addUp, countIf, sumIf } from '../practice/student-rounds';

/**
 * The optional average includes finished rounds where AI scored every submitted first answer.
 * Skipped and unanswered questions do not disqualify a round. Retries never replace first answers.
 * Only the applicant can request it. No interview content is copied.
 */
export async function applicationScore(userId) {
  const counts = { $and: ['$summary.scoredByAI', '$summary.scored'] };
  const [total] = await addUp(userId, { _id: null, rounds: countIf(counts), score: sumIf(counts, '$summary.avgScore') });
  return { score: total?.rounds ? Math.round(total.score / total.rounds) : null, rounds: total?.rounds || 0 };
}
