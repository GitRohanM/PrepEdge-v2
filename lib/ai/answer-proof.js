/*
 * An answer full of the right terms sounds good, and the AI gives it points even when it's told not to. So the AI first
 * copies the best sentence of the answer and says what that sentence does. Without one that shows something, the code
 * limits the marks. Whether a sentence shows something is still the AI's judgment.
 */
export const MOST_WITHOUT_PROOF = 39;

/** What the best sentence can do. Those with a text are no proof, and the text tells the student why. */
const KINDS = {
  explains: null,
  event: null,
  terms: 'You named the right terms, but not how they work or how you would use them.',
  general: 'This could be said by anybody about almost anything. Say what you would do, or what you did.',
  wrong: 'The main point of this answer is not correct.',
};
export const SENTENCE_KINDS = Object.keys(KINDS);
export const isProof = kind => KINDS[kind] === null;

const wordsOf = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

/** Whether the sentence comes from the answer. The AI corrects a typo now and then, so one word in five may differ. */
export function isQuoted(sentence, answer) {
  const words = wordsOf(sentence), said = new Set(wordsOf(answer));
  return words.length > 0 && words.filter(word => said.has(word)).length >= words.length * 0.8;
}

/** The changes to an evaluation whose best sentence shows nothing. Empty when there is proof, or no mark is too high. */
export function limitWithoutProof(kind, evaluation, marks) {
  if (isProof(kind) || marks.every(mark => evaluation[mark] <= MOST_WITHOUT_PROOF)) return {};
  return {
    ...Object.fromEntries(marks.map(mark => [mark, Math.min(evaluation[mark], MOST_WITHOUT_PROOF)])),
    // Praise that came with a higher score would not fit any more.
    ...(evaluation.score > MOST_WITHOUT_PROOF && { sentiment: 'Needs Work', feedback: `${KINDS[kind]} ${evaluation.feedback}` }),
  };
}
