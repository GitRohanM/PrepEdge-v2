/** A question without its capitals, spaces and punctuation, to notice the same one again. */
const words = text => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Leaves out questions that repeat an earlier one, even with other capitals, spaces or punctuation. */
export function uniqueQuestions(questions, taken = []) {
  const seen = new Set(taken.map(words));
  return questions.filter(({ text }) => {
    const key = words(text);
    return key && !seen.has(key) && seen.add(key);
  });
}

export const shuffled = list => list.map(item => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);

/**
 * Puts questions the student hasn't had first, then the others, starting with the one from longest ago.
 * Questions that are equally fresh keep their order. `seen` starts with the latest.
 */
export function freshFirst(questions, seen) {
  const place = new Map();
  seen.forEach((text, index) => { if (!place.has(words(text))) place.set(words(text), index); });
  const age = ({ text }) => place.get(words(text)) ?? seen.length;
  return [...questions].sort((a, b) => age(b) - age(a));
}
