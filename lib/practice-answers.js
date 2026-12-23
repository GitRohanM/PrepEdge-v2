// The one place that decides what counts as an answer, for the browser and the server.
export const SKIPPED = '(Skipped)';
export const MIN_ANSWER = 10; // Anything shorter cannot be scored.
export const TOO_SHORT = `Write at least ${MIN_ANSWER} characters so your answer can be scored.`;

/** Fixed rules give the score when the AI is unavailable. The first version saved another name for them. */
export const isEstimate = evaluation => ['rule-based-fallback', 'fallback'].includes(evaluation?.modelUsed);

/** Works on a saved answer. Older rounds may hold a very short one that was scored as a skip. */
export const wasAnswered = answer => Boolean(answer.userAnswer?.trim()) && !answer.skipped
  && answer.userAnswer !== SKIPPED && answer.evaluation?.modelUsed !== 'skipped';

export const hasEstimate = session => Boolean(session.answers?.some(answer => isEstimate(answer.evaluation)));

/** Whether the AI scored every answer. Some old scores don't say where they came from, so they don't count. */
export const scoredByAI = session => {
  const answered = (session.answers || []).filter(wasAnswered);
  return answered.length > 0 && answered.every(({ evaluation }) => evaluation?.modelUsed?.startsWith('groq/'));
};
