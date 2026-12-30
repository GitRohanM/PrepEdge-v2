import { MOST_WITHOUT_PROOF } from '../../lib/ai/answer-proof.js';
import { LEVELS, weakAnswerPairs } from './examples.js';

// One band of the scoring rules is 10 to 20 points wide. The same answer should not move by a whole band.
export const STEADY = 10;

const average = numbers => numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
const rounded = number => Math.round(number * 10) / 10;
/** One number for an example: the average, if it was scored twice. Null without a score. */
export const scoreOf = row => row?.scores.length ? rounded(average(row.scores)) : null;
const spreadOf = ({ scores }) => Math.max(...scores) - Math.min(...scores);

/**
 * Judges the examiner. `rows` are examples with their `scores`.
 * `passed` is null when a missing score leaves it open, because a check that didn't run has not passed.
 */
export function checkScores(rows) {
  const ordered = [...new Set(rows.filter(({ level }) => level).map(({ of }) => of))].map(of => {
    const scores = LEVELS.map(level => scoreOf(rows.find(row => row.of === of && row.level === level)));
    const known = scores.filter(score => score !== null);
    const wrong = known.some((score, at) => at > 0 && score >= known[at - 1]); // clear even while another score is missing
    return { name: `${of}: strong > average > weak`, passed: wrong ? false : scores.includes(null) ? null : true, found: scores.map(score => score ?? '?').join(' > ') };
  });
  const special = rows.filter(({ range }) => range).map(({ id, range, planned, scores }) => {
    const [low, high] = range;
    // A single miss is conclusive. A pass needs every planned score.
    const missed = scores.some(score => !Number.isFinite(score) || score < low || score > high);
    const complete = planned > 0 && scores.length === planned;
    return {
      name: `${id}: ${low === high ? low : `${low} to ${high}`}`,
      passed: missed ? false : complete ? true : null,
      found: scores.join(' and ') || '?',
    };
  });
  const steady = rows.filter(({ planned }) => planned > 1).map(row => {
    const both = row.scores.length > 1;
    return { name: `${row.id}: twice, at most ${STEADY} apart`, passed: both ? spreadOf(row) <= STEADY : null, found: row.scores.join(' and ') || '?' };
  });
  // A strong or average answer without proof would be the examiner's mistake, even if the order is still right.
  const good = rows.filter(({ level }) => ['strong', 'average'].includes(level));
  const low = good.filter(({ scores }) => scores.some(score => score <= MOST_WITHOUT_PROOF));
  const fair = good.length ? [{
    name: `strong and average: above ${MOST_WITHOUT_PROOF}`, passed: low.length ? false : good.every(({ scores }) => scores.length) ? true : null,
    found: low.map(({ id }) => id).join(', ') || 'all with a score',
  }] : [];
  return [...ordered, ...fair, ...special, ...steady];
}

/** How far apart the levels are, and how much one answer moves by chance. A gap smaller than the spread proves little. */
export function measure(rows) {
  const spreads = rows.filter(({ scores }) => scores.length > 1).map(spreadOf);
  const gaps = rows.flatMap(row => {
    const lower = row.level && LEVELS[LEVELS.indexOf(row.level) + 1]; // nothing comes below "weak", and special cases have no level
    const next = lower && rows.find(({ of, level }) => of === row.of && level === lower);
    return next && scoreOf(row) !== null && scoreOf(next) !== null ? [rounded(scoreOf(row) - scoreOf(next))] : [];
  });
  return {
    scoredTwice: spreads.length,
    averageSpread: spreads.length ? rounded(average(spreads)) : null,
    largestSpread: spreads.length ? Math.max(...spreads) : null,
    smallestGap: gaps.length ? Math.min(...gaps) : null,
  };
}

/** What gets saved. The answers are left out, because `mark` shows whether they are still the same. */
export function makeResult({ rows, date, commit, changed, model, requests, unusable = 0, tokens, stopped = null }) {
  const checks = checkScores(rows);
  const complete = rows.every(({ scores, planned }) => scores.length === planned);
  return {
    date: date.toISOString(), commit, changed, model, requests, unusable, tokens, complete,
    stopped: complete ? null : stopped, // the limit can also be reached with the last answer
    passed: checks.filter(({ passed }) => passed).length, failed: checks.filter(({ passed }) => passed === false).length, notChecked: checks.filter(({ passed }) => passed === null).length,
    ...measure(rows), checks,
    rows: rows.map(({ id, of, level, range, mark, planned, scores }) => ({ id, of, level, range, mark, planned, scores })),
  };
}

/** The earlier run to compare with: a complete one with the most of these examples, and the newest of those. `results` go from old to new. */
export function runToCompare(results, rows) {
  const shared = result => result.rows.filter(({ id }) => rows.some(row => row.id === id)).length;
  return results.filter(({ complete }) => complete).reduce((best, one) => shared(one) > 0 && shared(one) >= (best ? shared(best) : 0) ? one : best, null);
}

const table = lines => {
  const widths = lines[0].map((_, column) => Math.max(...lines.map(line => String(line[column]).length)));
  return lines.map(line => line.map((cell, column) => String(cell).padEnd(widths[column])).join('  ').trimEnd());
};
const signed = number => number > 0 ? `+${number}` : String(number);
const version = ({ commit, changed }) => commit + (changed ? ' with uncommitted changes' : '');
const source = result => `${result.model}, commit ${version(result)}, ${result.date.slice(0, 16).replace('T', ' ')} UTC`;
const checkTable = checks => table([['Check', 'Found', ''], ...checks.map(({ name, found, passed }) => [name, found, passed === null ? 'not checked' : passed ? 'ok' : 'FAILED'])]);

/** Recheck the single observations in the saved run without attributing them to edited examples. */
export function describeSavedPairs(saved) {
  const lines = [`Historical scores from ${source(saved)}`, 'One score per answer. No repeats were recorded.'];
  for (const pair of weakAnswerPairs()) {
    const rows = pair.map(example => {
      const row = saved.rows.find(({ id }) => id === example.id);
      if (row?.mark !== example.mark || row.planned !== 1 || row.scores.length !== 1 || !Number.isFinite(row.scores[0])) {
        throw new Error(`Expected one matching historical score for ${example.id}.`);
      }
      return row;
    });
    lines.push('', pair[0].question, ...pair.map(item => `  ${item.id}: ${item.answer}`), ...checkTable(checkScores(rows)));
  }
  return lines.join('\n');
}

/** The report as text. `before` is an earlier result, or null. */
export function describeResult(result, before = null) {
  const change = row => {
    const old = before?.rows.find(({ id }) => id === row.id);
    if (!old || scoreOf(old) === null || scoreOf(row) === null) return '';
    return old.mark === row.mark ? signed(rounded(scoreOf(row) - scoreOf(old))) : 'other text';
  };
  const { scoredTwice, averageSpread, largestSpread, smallestGap } = result;
  return [
    `AI examiner: ${source(result)}`,
    '',
    ...table([['Example', 'Scores', 'Average', before ? 'Change' : ''], ...result.rows.map(row => [row.id, row.scores.join(', ') || '-', scoreOf(row) ?? '-', change(row)])]),
    '',
    ...checkTable(result.checks),
    '',
    `${result.passed} checks passed, ${result.failed} failed, ${result.notChecked} not checked.`,
    ...(scoredTwice ? [`${scoredTwice} answers were scored twice. They moved by ${averageSpread} points on average and ${largestSpread} at most.`] : []),
    ...(smallestGap === null ? [] : [`The smallest gap between two levels is ${smallestGap} points.`]),
    `${result.requests} AI requests, ${result.unusable} of them came back with an error. The others took ${result.tokens} tokens.`,
    ...(before ? [`Compared with ${before.date.slice(0, 10)}: ${before.model}, commit ${version(before)}.`] : []),
    ...(result.stopped ? [`Stopped early: ${result.stopped}.`] : []),
  ].join('\n');
}
