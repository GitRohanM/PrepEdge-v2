/** @jest-environment node */
import { GET as analytics } from '@/app/api/analytics/overview/route';
import { POST as complete } from '@/app/api/interviews/complete/route';
import { DELETE as remove, GET as history } from '@/app/api/interviews/sessions/route';
import { hasEstimate, SKIPPED, wasAnswered } from '@/lib/practice-answers';
import { finishedRounds } from '@/lib/student-rounds';
import { Session, User } from '@/lib/models';
import { withTemporaryDatabase } from '../test-utils/database';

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

test('deleting a round takes it out of every number', async () => {
  for (const score of [40, 80]) await finish((await round([given(score)])).id);
  expect((await overview()).studentProgress).toMatchObject({ average: 60, highest: 80 });
  const best = await Session.findOne({ 'summary.avgScore': 80 });
  await remove(new Request(at + '?sessionId=' + best.id, { method: 'DELETE' }));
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
  expect((await read(history(new Request(at)))).sessions.find(s => s.role === 'Backend Engineer').estimated).toBe(true);
});

test('the trend holds more than ten rounds, oldest first', async () => {
  for (let day = 1; day <= 13; day++) {
    await round([given(day)], { status: 'completed', completedAt: new Date(2026, 0, day), summary: { avgScore: day, answeredQuestions: 1, totalQuestions: 1 } });
  }
  expect((await overview()).scoreTrend.map(s => s.score)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
});

test('the shortened rounds count answers exactly like the full ones, and carry no long text', async () => {
  const long = 'My project notes. '.repeat(300);
  const answers = [
    empty, { ...given(60), userAnswer: '   ' }, { ...given(60), userAnswer: SKIPPED }, { ...given(60), userAnswer: SKIPPED + ' on purpose' },
    { ...given(60), skipped: true }, { ...given(60), userAnswer: 'Short' }, { ...given(60), userAnswer: '  ' + long }, { ...given(60), userAnswer: 'Ünïcödé 🎉🎉🎉 answer' },
    given(0, { modelUsed: 'skipped' }), given(20, { modelUsed: 'rule-based-fallback', feedback: long }),
  ];
  const full = (await round(answers, { status: 'completed', completedAt: new Date() })).toObject();
  await round([given(99)], { status: 'in_progress' });
  const rounds = await finishedRounds(String(mockUserId));
  expect(rounds).toHaveLength(1);
  expect(rounds[0].answers.map(wasAnswered)).toEqual(full.answers.map(wasAnswered));
  expect(full.answers.map(wasAnswered)).toEqual([false, false, false, true, false, true, true, true, false, true]);
  expect(hasEstimate(rounds[0])).toBe(true);
  expect(JSON.stringify(rounds)).not.toMatch(/project notes|closure|Good start/);
});
