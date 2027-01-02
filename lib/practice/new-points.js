const SMALL = new Set('the and for with from into that this your you our their his her its are was were has have had how why what when where which who not but than then before after using use about over under between all any each one two more most can will would should could did does'.split(' '));
// "Measuring", "measured" and "measure" all become "measur".
const root = word => word.length > 4 ? word.replace(/(?:ing|ed|es|s|e)$/, '') : word;
const roots = text => new Set((text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(word => !SMALL.has(word)).map(root));
// A dot inside "5.8" doesn't end a sentence.
const sentences = text => text.match(/.+?(?:[.!?]+(?=\s|$)|$)\s*/gs) || [];

/**
 * Splits `answer` into [{ text, isNew }]. New are the sentences that come closest to `points`, which the AI found in this
 * answer but not in `earlier`. It names them in its own words, so this compares words: a sentence needs a third of
 * those in the point, and words of the earlier answer don't count. A point without such a sentence marks nothing.
 */
export function markNewPoints(answer, earlier, points) {
  const parts = sentences(answer);
  const said = roots(earlier);
  const words = parts.map(roots);
  const marked = new Set();
  // In an answer of one sentence, a mark says nothing.
  if (parts.length > 1) for (const point of points) {
    const wanted = [...roots(point)];
    const found = words.map(sentence => wanted.filter(word => sentence.has(word) && !said.has(word)).length);
    const most = Math.max(...found);
    if (most && most >= wanted.length / 3) marked.add(found.indexOf(most));
  }
  return parts.map((text, i) => ({ text, isNew: marked.has(i) }));
}
