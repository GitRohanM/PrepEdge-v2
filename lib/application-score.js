import { Session } from './models';
import { sessionScore } from './student-progress';

// Only the applicant can request their aggregate. No interview content is copied.
export async function applicationScore(userId) {
  const sessions = await Session.find({ user: userId, status: 'completed' })
    .select('summary.answeredQuestions summary.avgScore -_id').lean();
  const scores = sessions.map(sessionScore).filter(score => score !== null);
  return scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
}
