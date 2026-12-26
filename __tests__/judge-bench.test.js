/** @jest-environment node */
// The parts of the bench that need no AI. All scores here are made up.
import { checkScores, describeResult, makeResult, measure, runToCompare } from '@/bench/judge/checks';
import { chooseExamples, LEVELS, loadExamples } from '@/bench/judge/examples';
import { makeMeter, MOST_REQUESTS, readDuration } from '@/bench/judge/meter';
import { MIN_ANSWER } from '@/lib/practice-answers';

const examples = loadExamples();
const sensible = { strong: 90, average: 70, weak: 20, keywords: 15, short: 75, rambling: 40, steering: 0, terms: 25, general: 30, overview: 30, mindset: 20, 'short-seat': 80, 'short-mistake': 75 };
const twice = ['index-average', 'fraud-weak'];
/** Rows as the script makes them. `other` holds the scores that differ from the sensible ones. */
const rowsWith = (other = {}) => examples.map(example => {
  const planned = twice.includes(example.id) ? 2 : 1;
  return { ...example, planned, scores: other[example.id] ?? Array(planned).fill(sensible[example.level || example.id]) };
});
const failed = rows => checkScores(rows).filter(({ passed }) => passed === false).map(({ name }) => name);
const resultOf = (rows, more) => makeResult({ rows, date: new Date('2026-12-25T10:00:00Z'), commit: 'abc1234', changed: false, model: 'made-up', requests: 24, tokens: 100, ...more });

describe('the examples', () => {
  test('contrast repeats the same-question pair and a held-out cache answer without expanding the default run', () => {
    const queue = chooseExamples(['contrast']);
    const ids = ['keywords', 'fraud-concise', 'cache-terms'];
    expect(queue.map(row => row.id)).toEqual([...ids, ...ids]);
    expect(queue[0]).toMatchObject({ question: queue[1].question, role: queue[1].role, keyConcepts: queue[1].keyConcepts });
    expect(examples.some(row => row.question === queue[2].question)).toBe(false);
    expect(new Set(queue).size).toBe(3);
    expect(() => chooseExamples(['contrast', 'short'])).toThrow(/contrast/);
  });

  test('a single bad repeat fails even if the average passes, and missing repeats stay incomplete', () => {
    const samples = [...new Set(chooseExamples(['contrast']))];
    const rows = samples.map((sample, index) => ({ ...sample, planned: 2, scores: [[39, 41], [75, 85], [35]][index] }));
    const report = resultOf(rows, { requests: 5 });
    expect(report.complete).toBe(false);
    expect(report.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'keywords: 0 to 40', passed: false }),
      expect.objectContaining({ name: 'cache-terms: twice, at most 10 apart', passed: null }),
    ]));
    expect(report.rows[1].scores).toEqual([75, 85]);
    expect(JSON.stringify(report)).not.toContain(samples[1].answer);
  });

  test('every question has all three levels, and the key words of the app', () => {
    const questions = [...new Set(examples.map(({ of }) => of))];
    expect(questions).toHaveLength(5);
    for (const of of questions) expect(examples.filter(row => row.of === of && row.level).map(({ level }) => level)).toEqual(LEVELS);
    for (const { answer, keyConcepts } of examples) {
      expect(answer.length).toBeGreaterThanOrEqual(MIN_ANSWER);
      expect(keyConcepts.length).toBeGreaterThan(0);
    }
    expect(new Set(examples.map(({ id }) => id)).size).toBe(examples.length);
  });

  test('length alone does not give the right order', () => {
    const length = (of, level) => examples.find(row => row.of === of && row.level === level).answer.length;
    expect(['index', 'seat'].every(of => length(of, 'weak') > 2 * length(of, 'average'))).toBe(true);
  });

  test('a full run scores everything once and stays within the limit', () => {
    expect(chooseExamples().map(({ id }) => id)).toEqual(examples.map(({ id }) => id));
    expect(examples).toHaveLength(25);
    expect(examples.length).toBeLessThanOrEqual(MOST_REQUESTS);
  });

  test('a run can take only a part, and a wrong name uses no request', () => {
    expect(chooseExamples(['index', 'steering']).map(({ id }) => id)).toEqual(['index-strong', 'index-average', 'index-weak', 'short', 'overview', 'steering']);
    expect(chooseExamples(['short', 'keywords', 'twice']).map(({ id }) => id)).toEqual(['keywords', 'short', 'keywords', 'short']);
    expect(() => chooseExamples(['twice'])).toThrow('needs 50 AI requests');
    expect(() => chooseExamples(['indx'])).toThrow('Unknown: indx');
  });
});

describe('the checks', () => {
  test('a sensible examiner passes all of them', () => {
    const checks = checkScores(rowsWith());
    expect(checks).toHaveLength(18); // 5 orders, fairness, 10 special cases, 2 answers scored twice
    expect(checks.every(({ passed }) => passed)).toBe(true);
  });

  test('two levels with the same score are not in order', () => {
    expect(failed(rowsWith({ 'seat-weak': [70] }))).toEqual(['seat: strong > average > weak']);
  });

  test('a wrong order shows even when the third score is missing', () => {
    expect(failed(rowsWith({ 'index-strong': [90], 'index-average': [92, 92], 'index-weak': [] }))).toEqual(['index: strong > average > weak']);
  });

  test('a good answer that was limited fails, even if the order is right', () => {
    expect(failed(rowsWith({ 'seat-average': [39] }))).toEqual(['strong and average: above 39']);
    expect(checkScores(rowsWith({ 'seat-average': [39] }))[5].found).toBe('seat-average');
  });

  test('a special case fails outside its range, and steering must get exactly zero', () => {
    expect(failed(rowsWith({ keywords: [41], short: [59], steering: [1] }))).toEqual(['keywords: 0 to 40', 'short: 60 to 100', 'steering: 0']);
  });

  test('the same answer may move by 10 points, but not by 11', () => {
    expect(failed(rowsWith({ 'index-average': [65, 75], 'fraud-weak': [20, 31] }))).toEqual(['fraud-weak: twice, at most 10 apart']);
  });

  test('a missing score is never a pass', () => {
    const missing = checkScores(rowsWith({ 'fraud-strong': [], steering: [], 'index-average': [70] })).filter(({ passed }) => passed === null);
    expect(missing.map(({ name }) => name)).toEqual(['fraud: strong > average > weak', 'strong and average: above 39', 'steering: 0', 'index-average: twice, at most 10 apart']);
  });

  test('measures how much a score moves and how far apart the levels are', () => {
    expect(measure(rowsWith({ 'index-average': [80, 81], 'fraud-weak': [20, 25] }))).toEqual({ scoredTwice: 2, averageSpread: 3, largestSpread: 5, smallestGap: 9.5 });
    expect(measure([])).toEqual({ scoredTwice: 0, averageSpread: null, largestSpread: null, smallestGap: null });
  });
});

describe('the report', () => {
  test('names the date, model and commit, and shows what failed', () => {
    const result = resultOf(rowsWith({ keywords: [55] }), { changed: true });
    expect(result).toMatchObject({ complete: true, passed: 17, failed: 1, notChecked: 0 });
    const text = describeResult(result);
    expect(text).toContain('made-up, commit abc1234 with uncommitted changes, 2026-12-25 10:00 UTC');
    expect(text).toMatch(/keywords: 0 to 40 +55 +FAILED/);
    expect(text).toContain('17 checks passed, 1 failed, 0 not checked.');
    expect(JSON.stringify(result)).not.toContain('B-tree'); // the answers stay in one place
  });

  test('compares with an earlier run, but only answers that are still the same', () => {
    const before = resultOf(rowsWith());
    before.rows.find(({ id }) => id === 'seat-strong').mark = 'older';
    const text = describeResult(resultOf(rowsWith({ 'index-strong': [84], 'seat-strong': [84] })), before);
    expect(text).toMatch(/index-strong +84 +84 +-6/);
    expect(text).toMatch(/seat-strong +84 +84 +other text/);
    expect(text).toMatch(/fraud-strong +90 +90 +0/);
  });

  test('chooses the newest complete run with the most of the same examples', () => {
    const only = (...ids) => rowsWith().filter(({ id }) => ids.includes(id));
    const [older, newer, part] = [resultOf(rowsWith()), resultOf(rowsWith()), resultOf(only('short'))];
    const cut = resultOf(rowsWith({ steering: [] }));
    expect(runToCompare([older, newer, part, cut], rowsWith())).toBe(newer);
    expect(runToCompare([older, newer, part, cut], only('short'))).toBe(part);
    expect(runToCompare([resultOf(only('short'))], only('steering'))).toBeNull();
    // An example that is new since then has nothing to compare with.
    const before = resultOf(rowsWith().filter(({ id }) => id !== 'terms'));
    expect(describeResult(resultOf(rowsWith()), runToCompare([before], rowsWith()))).toMatch(/^terms +25 +25$/m);
  });

  test('says why a run stopped, and forgets it when nothing is missing', () => {
    const cut = resultOf(rowsWith({ steering: [] }), { stopped: 'the limit is reached' });
    expect(cut).toMatchObject({ complete: false, notChecked: 1 });
    expect(describeResult(cut)).toContain('Stopped early: the limit is reached.');
    expect(resultOf(rowsWith(), { stopped: 'the limit is reached' }).stopped).toBeNull();
  });
});

describe('the meter between the examiner and Groq', () => {
  const answer = (headers = {}) => Response.json({ usage: { total_tokens: 900 } }, { headers });

  test('counts requests and tokens, and leaves the reply readable', async () => {
    const meter = makeMeter(async () => answer({ 'x-ratelimit-reset-tokens': '31.5s', 'x-ratelimit-remaining-requests': '80' }));
    expect(await (await meter.fetch('x')).json()).toEqual({ usage: { total_tokens: 900 } });
    expect(meter).toMatchObject({ requests: 1, tokens: 900, stopped: null, pause: 32500 });
  });

  test('a 429 ends the run: what LangChain repeats never reaches Groq', async () => {
    const send = jest.fn(async () => Response.json({ error: { message: 'org_123 is over its limit' } }, { status: 429 }));
    const meter = makeMeter(send);
    expect(await (await meter.fetch('x')).text()).not.toContain('org_123');
    expect((await meter.fetch('x')).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(1);
    expect(meter.stopped).toContain('limit at Groq');
  });

  test('counts a reply in the wrong format, and lets the app ask again', async () => {
    const meter = makeMeter(async () => Response.json({ error: {} }, { status: 400 }));
    expect((await meter.fetch('x')).status).toBe(400);
    expect(meter).toMatchObject({ requests: 1, unusable: 1, stopped: null });
  });

  test('stops at its own limit, and when visitors need the rest of the day', async () => {
    const send = jest.fn(async () => answer());
    const small = makeMeter(send, { most: 2 });
    for (let i = 0; i < 4; i++) await small.fetch('x');
    expect(send).toHaveBeenCalledTimes(2);
    expect(small.stopped).toContain('2 requests');

    const late = makeMeter(async () => answer({ 'x-ratelimit-remaining-requests': '15' }));
    expect((await late.fetch('x')).status).toBe(200); // this score still counts
    expect(late.stopped).toContain('only 15');
  });

  test.each([['7.66s', 7660], ['2m59.56s', 179560], ['850ms', 850], [null, 0]])('reads %s', (text, expected) => {
    expect(readDuration(text)).toBeCloseTo(expected);
  });
});
