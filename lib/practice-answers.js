// The one place that decides what counts as an answer, for the browser and the server.
export const SKIPPED = '(Skipped)';
export const MIN_ANSWER = 10; // Anything shorter cannot be scored.
export const TOO_SHORT = `Write at least ${MIN_ANSWER} characters so your answer can be scored.`;

/** Fixed rules give the score when the AI is unavailable. */
export const isEstimate = evaluation => evaluation?.modelUsed === 'rule-based-fallback';

/** Works on a saved answer. Older rounds may hold a very short one that was scored as a skip. */
export const wasAnswered = answer => Boolean(answer.userAnswer?.trim()) && !answer.skipped
  && answer.userAnswer !== SKIPPED && answer.evaluation?.modelUsed !== 'skipped';

export const hasEstimate = session => Boolean(session.answers?.some(answer => isEstimate(answer.evaluation)));
