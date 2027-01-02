/** @jest-environment node */
import { GET as analytics } from '@/app/api/analytics/overview/route';
import { POST as complete } from '@/app/api/interviews/complete/route';
import { DELETE as remove, GET as rounds } from '@/app/api/interviews/sessions/route';
import mongoose from 'mongoose';
import { applicationScore } from '@/lib/hiring/application-score';
import { SKIPPED } from '@/lib/practice/practice-answers';
import { NUMBERS_VERSION } from '@/lib/practice/student-progress';
import { studentNumbers } from '@/lib/practice/student-rounds';
import { Session, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';
import { numbersByHand } from '../../test-utils/numbers-by-hand';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));

withTemporaryDatabase();

const at = 'https://example.invalid/api';
const read = async response => (await response).json();
const overview = () => read(analytics(new Request(at)));
const finish = id => read(complete(new Request(at, { method: 'POST', body: JSON.stringify({ sessionId: id }) })));
const given = (score, extra = {}) => ({
  category: 'Technical', questionText: 'What is a closure?', userAnswer: 'A function that remembers its scope.', timeSpent: 20,
  evaluation: { score, conceptUnderstanding: score, communicationClarity: score, modelUsed: 'groq/test', feedback: 'Good start', ...extra },
});
const empty = { category: 'Technical', questionText: 'What is a promise?' };
const round = (answers, fields) => Session.create({ user: mockUserId, role: 'Backend Engineer', difficulty: 'Medium', answers, ...fields });

beforeEach(async () => {
  mockUserId = (await User.create({ name: 'Asha', email: 'asha@example.com' }))._id;
});

test('a round finished without answers never changes the average, and every number agrees', async () => {
  const scored = await round([given(90)]);
  const blank = await round(Array(5).fill(empty));
  expect((await finish(scored.id)).summary).toMatchObject({ totalQuestions: 1, answeredQuestions: 1, avgScore: 90, grade: 'A+' });
  const { summary } = await finish(blank.id);
  expect(summary).toMatchObject({ totalQuestions: 5, answeredQuestions: 0 });
  expect(summary.grade).toBeUndefined();

  const data = await overview();
  expect(data.stats).toEqual({ totalSessions: 2, passRate: 100, estimatedSessions: 0 });
  expect(data.studentProgress).toMatchObject({ average: 90, highest: 90, dimensions: { conceptUnderstanding: 90, communicationClarity: 90 } });
  expect(data.rolePerformance).toEqual([{ role: 'Backend Engineer', attempts: 1, avgScore: 90, bestScore: 90 }]);
  expect(data.recentSessions.map(s => [s.avgScore, s.totalQuestions])).toEqual(expect.arrayContaining([[90, 1], [null, 5]]));
});

test('a round that is gone is out of every number, but a finished one cannot be deleted by the student', async () => {
  for (const score of [40, 80]) await finish((await round([given(score)])).id);
  expect((await overview()).studentProgress).toMatchObject({ average: 60, highest: 80 });
  const best = await Session.findOne({ 'summary.avgScore': 80 });
  const discard = async id => (await remove(new Request(at + '?sessionId=' + id, { method: 'DELETE' }))).status;
  expect(await discard(best.id)).toBe(409);
  expect((await overview()).studentProgress).toMatchObject({ average: 60, highest: 80 });
  expect(await discard((await round([given(10)])).id)).toBe(200); // not finished yet
  expect(await discard('507f1f77bcf86cd799439011')).toBe(404);
  expect(await discard('abc')).toBe(400);
  await Session.deleteOne({ _id: best._id });
  const data = await overview();
  expect(data.studentProgress).toMatchObject({ average: 40, highest: 40 });
  expect(data.stats).toMatchObject({ totalSessions: 1, passRate: 0 });
});

test('finishing twice, or again after an interruption, gives one saved summary', async () => {
  const twice = await round([given(70), empty]);
  const both = await Promise.all([finish(twice.id), finish(twice.id)]);
  expect(both.map(r => r.summary.avgScore)).toEqual([70, 70]);
  const { completedAt } = await Session.findById(twice.id);
  await finish(twice.id);
  expect((await Session.findById(twice.id)).completedAt).toEqual(completedAt);

  const interrupted = await round([given(50)], { status: 'completed', completedAt: new Date() });
  expect((await finish(interrupted.id)).summary.avgScore).toBe(50);
  expect((await Session.findById(interrupted.id)).summary.avgScore).toBe(50);

  const theirs = await round([given(50)], { user: '0123456789abcdef01234567' });
  expect((await complete(new Request(at, { method: 'POST', body: JSON.stringify({ sessionId: theirs.id }) }))).status).toBe(404);
  expect((await Session.findById(theirs.id)).status).toBe('in_progress');
});

test('rounds with basic estimates are marked, and answers scored as skips are left out of the skills', async () => {
  await finish((await round([given(35, { modelUsed: 'rule-based-fallback' }), given(0, { modelUsed: 'skipped' })])).id);
  await finish((await round([given(80)], { role: 'Data Scientist' })).id);
  const data = await overview();
  expect(data.stats.estimatedSessions).toBe(1);
  expect(data.recentSessions.map(s => [s.role, s.estimated])).toEqual([['Data Scientist', false], ['Backend Engineer', true]]);
  expect(data.studentProgress.dimensions.communicationClarity).toBe(58); // 35 and 80
  expect((await read(rounds(new Request(at)))).sessions.find(s => s.role === 'Backend Engineer').estimated).toBe(true);
});

test('the trend holds more than ten rounds, oldest first', async () => {
  for (let day = 1; day <= 13; day++) {
    await round([given(day)], { status: 'completed', completedAt: new Date(2026, 0, day), summary: { avgScore: day, answeredQuestions: 1, totalQuestions: 1 } });
  }
  expect((await overview()).scoreTrend.map(s => s.score)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
});

describe('the cards of one student', () => {
  const monday = new Date('2026-12-13T18:30:00Z'); // Monday at midnight IST
  const DAY = 1440;
  const ago = minutes => new Date(monday.getTime() - minutes * 60000);
  const past = (minutes, score, fields) => ({
    user: mockUserId, status: 'completed', role: 'Backend Engineer', completedAt: ago(minutes), answers: [],
    summary: { avgScore: score, answeredQuestions: 1, totalQuestions: 1 }, ...fields,
  });
  const cards = async (rounds, now = monday) => {
    await Session.deleteMany({});
    if (rounds.length) await Session.collection.insertMany(rounds);
    return (await studentNumbers(mockUserId, now)).studentProgress;
  };

  test('are empty at first, without invented scores or comparisons', async () => {
    const result = await cards([]);
    expect(result).toMatchObject({
      average: null, highest: null, week: { count: 0, streak: 0 }, chart: [], change: { completed: null, average: null, highest: null },
      dimensions: { communicationClarity: null, conceptUnderstanding: null, problemSolvingApproach: null, realWorldApplication: null },
    });
    expect((await cards([past(0, 80)])).change.average).toBeNull();
  });

  test('count a skipped round as activity, not as a zero', async () => {
    const result = await cards([past(0, 0, { summary: { avgScore: 0, answeredQuestions: 0, totalQuestions: 3 } }), past(1, 0)]);
    expect(result.average).toBe(0);
    expect(result.chart).toHaveLength(1);
    expect(result.week.count).toBe(1);
  });

  test('begin a new weekly goal on Monday, while the streak goes on and changes are about all rounds', async () => {
    const result = await cards([past(0, 100), past(1, 60), past(2, 80), past(DAY + 1, 60)]);
    expect(result.week).toEqual({ count: 1, streak: 3, today: 0, active: [true, false, false, false, false, false, false] });
    expect(result.change).toEqual({ completed: 1, average: 8, highest: 20 });
    expect(result.chart.map(point => point.score)).toEqual([60, 80, 60, 100]);
  });

  test.each([['is missing', null], ['lies in the future', ago(-30)]])('leave a round out of weeks, streaks and comparisons when its date %s', async (name, completedAt) => {
    const odd = past(0, 70, { completedAt });
    expect((await cards([odd])).week).toBeNull();
    const result = await cards([odd, past(3000, 60)]);
    expect(result.week).toMatchObject({ streak: 0, count: 0 });
    expect(result.average).toBe(65);
    expect(result.chart).toHaveLength(1);
    expect(result.change.average).toBeNull();
  });

  test('use every round for the week and the streak, also a streak of more than twelve weeks', async () => {
    const daily = count => Array.from({ length: count }, (_, i) => past(1 + i * DAY, 80 - i % 50));
    expect((await cards(daily(15), ago(-DAY))).week.streak).toBe(0);
    expect((await cards(daily(15))).chart.map(point => point.score)).toEqual([71, 72, 73, 74, 75, 76, 77, 78, 79, 80]);
    for (const length of [49, 77, 78, 84, 85, 130]) expect([length, (await cards(daily(length))).week.streak]).toEqual([length, length]);
    expect((await cards(Array.from({ length: 12 }, (_, i) => past(-i, 60)), ago(-12))).week.count).toBe(12);
  });

  test('show the last twelve weeks in order, day by day, also the quiet ones', async () => {
    const { weeks } = await cards([past(0, 70), past(1, 60), past(8 * DAY, 50), past(77 * DAY, 40), past(77 * DAY + 1, 40), past(100 * DAY, 90)]);
    const quiet = [0, 0, 0, 0, 0, 0, 0];
    expect(weeks.map(week => week.days)).toEqual([[1, 0, 0, 0, 0, 0, 0], ...Array(8).fill(quiet), [0, 0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0, 1], [1]]); // today is a Monday
    expect(weeks.at(-1).start).toEqual(monday);
  });
});

describe('adding up in the database', () => {
  // The same "random" numbers in every run.
  const dice = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const now = new Date('2026-12-16T09:00:00Z');
  const monday = new Date('2026-12-13T18:30:00Z');

  /** A student with every odd kind of round: old and new ones, zeros, skips, estimates, missing skills, dates and roles. */
  function history(seed, count, { undated }) {
    const next = dice(seed);
    const one = list => list[Math.floor(next() * list.length)];
    return Array.from({ length: count }, (_, i) => {
      const answers = Array.from({ length: Math.floor(next() * 6) }, () => ({
        category: one(['Technical', 'Behavioural', 'Databases']), questionText: 'Why?', timeSpent: 10,
        userAnswer: one(['A long enough answer.', 'A long enough answer.', 'Another long enough answer.', 'Short', '   ', '', SKIPPED]), skipped: next() < 0.1,
        evaluation: next() < 0.1 ? { modelUsed: 'unscored', score: 0, conceptUnderstanding: 0 } : {
          score: Math.floor(next() * 101), modelUsed: one(['groq/a', 'groq/a', 'groq/b', 'groq/b', 'rule-based-fallback', 'fallback', 'skipped', undefined]), feedback: 'Good start',
          ...Object.fromEntries(['communicationClarity', 'conceptUnderstanding', 'problemSolvingApproach', 'realWorldApplication'].filter(() => next() > 0.1).map(key => [key, one([0, 35, 60, 82.5, 100, 120])])),
        },
      }));
      const completedAt = i === 0 ? monday : i === 1 ? new Date(monday - 1) : undated && next() < 0.05 ? one([null, new Date(+now + 1000)]) : new Date(now - next() * 100 * 86400000);
      const round = new Session({ user: mockUserId, status: 'completed', role: one(['Backend Engineer', 'Data Scientist', 'ML Engineer']), difficulty: 'Medium', questionType: one(['Technical', 'Mixed', undefined]), completedAt, answers });
      round.computeSummary();
      const saved = round.toObject();
      saved.answers.forEach((answer, j) => { answer.evaluation = answers[j].evaluation; }); // without filled-in defaults
      if (next() < 0.1) delete saved.role;
      if (next() < 0.5) { // from before rounds kept their numbers
        for (const key of ['version', 'scored', 'scoredByAI', 'estimated', 'skills']) delete saved.summary[key];
        if (next() < 0.2) delete saved.summary.answeredQuestions;
      } else saved.summary = { ...saved.summary, ...jest.requireActual('@/lib/practice/student-progress').roundNumbers(saved) };
      return saved;
    });
  }
  const byRole = ({ rolePerformance, ...rest }) => ({ ...rest, rolePerformance: rolePerformance.sort((a, b) => a.role.localeCompare(b.role)) });

  test.each([[1, 150, false], [2, 150, true], [3, 12, false], [4, 12, true], [5, 1, false]])('gives the same numbers as reading every answer (history %i)', async (seed, count, undated) => {
    await Session.collection.insertMany(history(seed, count, { undated }));
    await Session.collection.insertMany(history(seed + 10, 5, { undated }).map(round => ({ ...round, user: new mongoose.Types.ObjectId() }))); // another student
    const { forCompanies, ...expected } = await numbersByHand(mockUserId, now);
    const compare = async () => {
      expect(byRole(await studentNumbers(mockUserId, now))).toEqual(byRole(expected));
      expect(await applicationScore(mockUserId)).toEqual(forCompanies);
    };
    await compare(); // the older rounds get their numbers here
    await compare(); // and are read from them here
    // Deleting the best and the latest round corrects everything.
    const [best] = await Session.find({ user: mockUserId }).sort({ 'summary.avgScore': -1 }).limit(1);
    const [latest] = await Session.find({ user: mockUserId }).sort({ completedAt: -1 }).limit(1);
    await Session.deleteMany({ _id: { $in: [best._id, latest._id] } });
    const { forCompanies: average, ...left } = await numbersByHand(mockUserId, now);
    expect(byRole(await studentNumbers(mockUserId, now))).toEqual(byRole(left));
    expect(await applicationScore(mockUserId)).toEqual(average);
  });

  test('gives a round that was interrupted while finishing its score after all', async () => {
    const { _id } = await round([given(70), given(50), empty], { status: 'completed', completedAt: new Date(+now - 1000) });
    expect((await Session.findById(_id).lean()).summary).toMatchObject({ totalQuestions: 0, answeredQuestions: 0 });
    expect(await studentNumbers(mockUserId, now)).toMatchObject({ studentProgress: { average: 60 }, recentSessions: [{ avgScore: 60, totalQuestions: 3, grade: 'C' }] });
    expect(await applicationScore(mockUserId)).toEqual({ score: 60, rounds: 1 });
  });

  test('gives older rounds their numbers once, and changes nothing else about them', async () => {
    const withoutNumbers = ({ summary: { version, scored, scoredByAI, estimated, skills, ...summary }, ...round }) => ({ ...round, summary });
    await Session.collection.insertMany(history(6, 120, { undated: false }).map(round => ({ ...withoutNumbers(round), updatedAt: new Date(2025, 0, 1) })));
    const old = await Session.find().sort({ _id: 1 }).lean();
    const write = jest.spyOn(Session, 'bulkWrite');
    await Promise.all([studentNumbers(mockUserId, now), applicationScore(mockUserId)]); // two pages at once do no harm
    const runs = write.mock.calls.length;
    expect(runs).toBeGreaterThanOrEqual(3); // 120 rounds, 50 at a time
    await studentNumbers(mockUserId, now);
    expect(write).toHaveBeenCalledTimes(runs);
    write.mockRestore();
    const saved = await Session.find().sort({ _id: 1 }).lean();
    expect(saved.map(withoutNumbers)).toEqual(old);
    expect(saved.every(round => round.summary.version === NUMBERS_VERSION)).toBe(true);
  });

  test.each([
    [80, null, 80, 1],
    [80, 0, 40, 2],
    [80, 40, 60, 2],
    [null, null, null, 0],
  ])('repairs version 1 skill totals on first read and keeps them on refresh (%s and %s)', async (first, second, average, count) => {
    const answers = [first, second].map(score => score === null ? given(0, { modelUsed: 'unscored' }) : given(score));
    const sum = (first ?? 0) + (second ?? 0);
    const { _id } = await round(answers, {
      status: 'completed', completedAt: now,
      summary: {
        version: 1, answeredQuestions: 2, totalQuestions: 2, avgScore: average, scored: average !== null,
        skills: { conceptUnderstanding: { sum, count: 2 }, communicationClarity: { sum, count: 2 } },
      },
    });
    const progress = async () => (await studentNumbers(mockUserId, now)).studentProgress;
    expect(await progress()).toMatchObject({ average, dimensions: { conceptUnderstanding: average, communicationClarity: average } });
    expect((await Session.findById(_id).lean()).summary).toMatchObject({
      version: NUMBERS_VERSION, skills: { conceptUnderstanding: { sum, count } },
    });
    expect((await progress()).dimensions.conceptUnderstanding).toBe(average);
  });

  test('never loads an answer, and gives as little for a long history as for a short one', async () => {
    const long = 'My project notes. '.repeat(60);
    const add = (count, from) => Session.collection.insertMany(Array.from({ length: count }, (_, i) => {
      const round = new Session({ user: mockUserId, status: 'completed', role: ['Backend Engineer', 'Data Scientist'][i % 2], difficulty: 'Medium', completedAt: new Date(now - (from + i) * 3600000), createdAt: new Date(now - (from + i) * 3600000), answers: Array(5).fill({ ...given(70), userAnswer: long }) });
      round.computeSummary();
      return round.toObject();
    }));
    const db = mongoose.connection.db;
    async function reading(run) {
      await db.command({ profile: 2 });
      const result = await run();
      await db.command({ profile: 0 });
      const reads = await db.collection('system.profile').find({ ns: /\.sessions$/, op: { $in: ['query', 'command'] } }).toArray();
      await db.dropCollection('system.profile');
      return { result, bytes: reads.reduce((sum, read) => sum + read.responseLength, 0), opened: reads.map(read => read.docsExamined || 0).sort((a, b) => b - a) };
    }
    await add(120, 0);
    const short = await reading(() => studentNumbers(mockUserId, now));
    await add(480, 120);
    const all = await reading(() => studentNumbers(mockUserId, now));

    expect(all.result.stats.totalSessions).toBe(600);
    expect(all.result.scoreTrend).toHaveLength(100);
    expect(all.result.recentSessions).toHaveLength(5);
    expect(JSON.stringify(all.result)).not.toMatch(/project notes|closure|Good start/);
    expect(all.bytes).toBeLessThan(30000); // the answers alone are more than three million
    expect(all.bytes - short.bytes).toBeLessThan(1500); // only the weeks of the chart fill up
    expect(all.opened).toEqual([600, 100, 5, 0]); // one pass for the sums, then the trend, the latest five, and the days from the index

    const score = await reading(() => applicationScore(mockUserId));
    expect(score.result).toEqual({ score: 70, rounds: 600 });
    expect(score.bytes).toBeLessThan(500);

    // The list of rounds opens only the ones it shows.
    const list = await reading(() => read(rounds(new Request(at + '?limit=10'))));
    expect(list.result).toMatchObject({ total: 600, sessions: { length: 10 } });
    expect(list.opened).toEqual([10, 0]); // the second one only counts them
  });
});
