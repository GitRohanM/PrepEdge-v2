import { addUp, countIf, sumIf } from './student-rounds';

/**
 * The average a company may see, and how many rounds it covers. Only rounds the AI scored
 * completely count, because a company cannot tell an estimate or an unknown score from an AI score.
 * Only the applicant can request it. No interview content is copied.
 */
export async function applicationScore(userId) {
  const counts = { $and: ['$summary.scoredByAI', '$summary.scored'] };
  const [total] = await addUp(userId, { _id: null, rounds: countIf(counts), score: sumIf(counts, '$summary.avgScore') });
  return { score: total?.rounds ? Math.round(total.score / total.rounds) : null, rounds: total?.rounds || 0 };
}
