/** @jest-environment node */
import mongoose from 'mongoose';
import { POST as answer } from '@/app/api/interviews/answer/route';
import { POST as complete } from '@/app/api/interviews/complete/route';
import { GET as sessions } from '@/app/api/interviews/sessions/route';
import { Session, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { evaluateAnswer } from '@/services/langchain';
import { withTemporaryDatabase } from '../test-utils/database';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn() }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock('@/services/langchain', () => ({ evaluateAnswer: jest.fn() }));

withTemporaryDatabase();

let user, session;
const first = 'I made the page faster.';
const second = 'I cut the load time from nine seconds to two.';
const post = (handler, body) => handler(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify(body) }));
const send = (text, more = {}) => post(answer, { sessionId: session._id, questionIndex: 0, answer: text, timeSpent: 30, ...more });
const scored = score => evaluateAnswer.mockResolvedValueOnce({ score, conceptUnderstanding: score, feedback: 'Scored ' + score, modelUsed: 'groq/test' });
const stored = () => Session.findById(session._id).lean();

beforeEach(async () => {
  evaluateAnswer.mockReset();
  user = await User.create({ name: 'Asha', email: `asha${Date.now()}@example.com`, password: 'Any!Pass1' });
  session = await Session.create({ user: user._id, role: 'Frontend Engineer', answers: [{ questionText: 'One' }, { questionText: 'Two' }] });
  requireAuth.mockResolvedValue({ userId: user._id.toString() });
});

test('a second try is kept beside the first answer, which still decides the score', async () => {
  scored(40); await send(first);
  const before = (await stored()).answers;
  scored(90);
  expect((await (await send(second, { retry: true })).json()).evaluation.score).toBe(90);

  const { retry, ...kept } = (await stored()).answers[0];
  expect(kept).toEqual(before[0]);
  expect((await stored()).answers[1]).toEqual(before[1]);
  expect(retry).toMatchObject({ userAnswer: second, evaluation: { score: 90 } });

  const open = await (await sessions(new Request('https://example.invalid/api?status=in_progress'))).json();
  expect(open.sessions[0].questions[0]).toMatchObject({ answer: first, retry: { answer: second, evaluation: { score: 90 } } });

  expect((await (await post(complete, { sessionId: session._id })).json()).summary.avgScore).toBe(40);
  scored(95);
  expect((await send(second, { retry: true })).status).toBe(200); // still possible from the results
  expect(await stored()).toMatchObject({ status: 'completed', summary: { avgScore: 40 }, answers: [{ userAnswer: first, retry: { evaluation: { score: 95 } } }, {}] });
  expect((await User.findById(user._id)).stats).toMatchObject({ totalSessions: 1, bestScore: 40 });
});

test('a second try needs a first answer, enough words and the right owner', async () => {
  expect((await send(second, { retry: true })).status).toBe(409);
  scored(40); await send(first);
  expect((await send('Short', { retry: true })).status).toBe(400);
  expect((await send('(Skipped)', { retry: true })).status).toBe(400);
  requireAuth.mockResolvedValue({ userId: new mongoose.Types.ObjectId().toString() });
  expect((await send(second, { retry: true })).status).toBe(404);
  expect((await stored()).answers[0].retry).toBeUndefined();
  expect(evaluateAnswer).toHaveBeenCalledTimes(1);
});

test('a finished round still refuses a normal answer', async () => {
  scored(40); await send(first);
  await post(complete, { sessionId: session._id });
  expect((await send(second)).status).toBe(400);
  expect((await stored()).answers[0].userAnswer).toBe(first);
});
