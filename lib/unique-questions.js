const words = text => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Leaves out questions that repeat an earlier one, even with other capitals, spaces or punctuation. */
export function uniqueQuestions(questions, taken = []) {
  const seen = new Set(taken.map(words));
  return questions.filter(({ text }) => {
    const key = words(text);
    return key && !seen.has(key) && seen.add(key);
  });
}
