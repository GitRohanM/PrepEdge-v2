/** @jest-environment node */
import { GET as analytics } from '@/app/api/analytics/overview/route';
import { GET as history } from '@/app/api/interviews/sessions/route';
import { Session } from '@/lib/models';

const list = rows => {
  const query = { lean: async () => rows };
  for (const step of ['sort', 'skip', 'limit', 'select']) query[step] = () => query;
  return query;
};
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn(async () => ({ userId: 'me' })) }));
jest.mock('@/lib/models', () => ({ Session: { find: jest.fn(), countDocuments: jest.fn(async () => 1) }, Resume: { find: jest.fn() }, User: { findById: jest.fn() } }));

const done = (role, avgScore, answeredQuestions = 1) => ({ _id: role + avgScore, role, completedAt: '2026-12-01', summary: { avgScore, answeredQuestions, passed: avgScore >= 60 }, answers: [] });

test('skipped rounds never lower analytics averages, and the trend holds more than ten rounds', async () => {
  const models = jest.requireMock('@/lib/models');
  const rounds = [done('Backend', 0, 0), done('Backend', 80), ...Array.from({ length: 12 }, () => done('Frontend', 50))];
  Session.find.mockReturnValue(list(rounds));
  models.Resume.find.mockReturnValue(list([]));
  models.User.findById.mockReturnValue({ lean: async () => ({}) });
  const data = await (await analytics(new Request('http://test/api/analytics/overview'))).json();
  expect(data.scoreTrend).toHaveLength(13);
  expect(data.scoreTrend.at(-1)).toMatchObject({ role: 'Backend', score: 80 });
  expect(data.rolePerformance).toEqual([{ role: 'Backend', attempts: 1, avgScore: 80, bestScore: 80 }, { role: 'Frontend', attempts: 12, avgScore: 50, bestScore: 50 }]);
  expect(data.stats).toMatchObject({ totalSessions: 14, passRate: 8 });
});

test('rounds with basic estimates are marked, and answers scored as skips are left out of the skills', async () => {
  const models = jest.requireMock('@/lib/models');
  const answer = (modelUsed, communicationClarity) => ({ userAnswer: 'Yes', evaluation: { modelUsed, communicationClarity } });
  const round = { ...done('Backend', 35), answers: [answer('rule-based-fallback', 35), answer('skipped', 0)] };
  Session.find.mockReturnValue(list([round, done('Frontend', 80)]));
  models.Resume.find.mockReturnValue(list([]));
  models.User.findById.mockReturnValue({ lean: async () => ({}) });
  const data = await (await analytics(new Request('http://test/api/analytics/overview'))).json();
  expect(data.stats.estimatedSessions).toBe(1);
  expect(data.recentSessions.map(session => session.estimated)).toEqual([true, false]);
  expect([data.dimensions.communicationClarity, data.studentProgress.dimensions.communicationClarity]).toEqual([35, 35]);
  expect((await (await history(new Request('http://test/api/interviews/sessions'))).json()).sessions[0].estimated).toBe(true);
});

test('a history search treats special characters as text and stays with the signed-in student', async () => {
  Session.find.mockReturnValue(list([done('C++ Developer', 70)]));
  const data = await (await history(new Request('http://test/api/interviews/sessions?status=completed&search=C%2B%2B'))).json();
  expect(data.sessions[0]).toMatchObject({ role: 'C++ Developer', questionType: 'Mixed' });
  expect(Session.find).toHaveBeenLastCalledWith({
    user: 'me', status: 'completed', $or: [{ role: { $regex: 'C\\+\\+', $options: 'i' } }, { difficulty: { $regex: 'C\\+\\+', $options: 'i' } }],
  });
});
