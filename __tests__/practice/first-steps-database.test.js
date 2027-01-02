/** @jest-environment node */
import { GET as analytics } from '@/app/api/analytics/overview/route';
import { Resume, Session, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
withTemporaryDatabase();

const steps = async () => (await (await analytics(new Request('https://example.invalid/api'))).json()).firstSteps;
const evaluation = { score: 70, modelUsed: 'groq/test' };
const round = (user, answer, status = 'completed') => Session.create({
  user, status, role: 'Backend Engineer', completedAt: new Date(), answers: [{ questionText: 'What is a closure?', userAnswer: 'A function with its scope.', evaluation, ...answer }],
});

test('the first steps follow what this student did, and end after three interviews', async () => {
  const other = (await User.create({ name: 'Ravi', email: 'ravi@example.com' }))._id;
  mockUserId = (await User.create({ name: 'Asha', email: 'asha@example.com' }))._id;
  await Resume.create({ user: other, targetRole: 'Backend Engineer' });
  await round(other, { retry: { userAnswer: 'Better', evaluation } });
  expect(await steps()).toEqual({ interview: false, secondTry: false, resume: false });

  const open = await round(mockUserId, {}, 'in_progress');
  expect(await steps()).toEqual({ interview: false, secondTry: false, resume: false });
  await Session.updateOne({ _id: open._id }, { 'answers.0.retry': { userAnswer: 'Better', evaluation } });
  await Resume.create({ user: mockUserId, targetRole: 'Backend Engineer' });
  await round(mockUserId);
  expect(await steps()).toEqual({ interview: true, secondTry: true, resume: true });

  for (let i = 0; i < 2; i++) await round(mockUserId);
  expect(await steps()).toBeNull();
});
