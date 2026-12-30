/** @jest-environment node */
import { GET as history } from '@/app/api/interviews/sessions/route';
import { Session } from '@/lib/models';

const list = rows => {
  const query = { lean: async () => rows };
  for (const step of ['sort', 'skip', 'limit', 'select']) query[step] = () => query;
  return query;
};
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn(async () => ({ userId: 'me' })) }));
jest.mock('@/lib/models', () => ({ Session: { find: jest.fn(), countDocuments: jest.fn(async () => 1) } }));

const done = (role, avgScore, answeredQuestions = 1) => ({ _id: role + avgScore, role, completedAt: '2026-12-01', summary: { avgScore, answeredQuestions, passed: avgScore >= 60 }, answers: [] });

test('a history search treats special characters as text and stays with the signed-in student', async () => {
  Session.find.mockReturnValue(list([done('C++ Developer', 70)]));
  const data = await (await history(new Request('http://test/api/interviews/sessions?status=completed&search=C%2B%2B'))).json();
  expect(data.sessions[0]).toMatchObject({ role: 'C++ Developer', questionType: 'Mixed' });
  expect(Session.find).toHaveBeenLastCalledWith({
    user: 'me', status: 'completed', $or: [{ role: { $regex: 'C\\+\\+', $options: 'i' } }, { difficulty: { $regex: 'C\\+\\+', $options: 'i' } }],
  });
});
