/** @jest-environment node */
import mongoose from 'mongoose';
import { POST as answer } from '@/app/api/interviews/answer/route';
import { POST as complete } from '@/app/api/interviews/complete/route';
import { GET as sessions } from '@/app/api/interviews/sessions/route';
import { applicationScore } from '@/lib/hiring/application-score';
import { Session, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { focusSkill } from '@/lib/practice/student-progress';
import { studentNumbers } from '@/lib/practice/student-rounds';
import { evaluateAnswer } from '@/services/langchain';
import { withTemporaryDatabase } from '../../test-utils/database';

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
  expect((await studentNumbers(user._id)).studentProgress.dimensions.conceptUnderstanding).toBe(40);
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

describe('the first answer', () => {
  test('stays when the same question is sent again, without scoring it twice', async () => {
    scored(30); await send(first);
    const again = await (await send(second)).json();
    expect(again).toMatchObject({ success: true, answer: first, evaluation: { score: 30 } });
    expect(evaluateAnswer).toHaveBeenCalledTimes(1);
    expect((await stored()).answers[0]).toMatchObject({ userAnswer: first, evaluation: { score: 30 } });
  });

  test('is the same for two tabs that answer together', async () => {
    let release;
    const both = new Promise(resolve => { release = resolve; });
    let waiting = 0;
    evaluateAnswer.mockImplementation(async (question, text) => {
      if (++waiting === 2) release();
      await both;
      return { score: text === first ? 30 : 90, feedback: 'Scored', modelUsed: 'groq/test' };
    });
    const replies = await Promise.all((await Promise.all([send(first), send(second)])).map(reply => reply.json()));
    const { userAnswer, evaluation } = (await stored()).answers[0];
    expect(evaluation.score).toBe(userAnswer === first ? 30 : 90);
    expect(replies.map(reply => reply.evaluation.score)).toEqual([evaluation.score, evaluation.score]);
  });

  test('is refused when the round was finished while it was being scored', async () => {
    evaluateAnswer.mockImplementationOnce(async () => {
      await post(complete, { sessionId: session._id });
      return { score: 90, modelUsed: 'groq/test' };
    });
    expect((await send(first)).status).toBe(400);
    expect((await stored()).answers[0].userAnswer).toBe('');
  });

  test('needs ten characters, while a skip is still saved as a skip', async () => {
    for (const text of ['Yes', 'Nine char']) expect((await send(text)).status).toBe(400);
    expect(evaluateAnswer).not.toHaveBeenCalled();
    scored(0); await send('(Skipped)');
    scored(50); await send('Ten chars.', { questionIndex: 1 });
    expect((await stored()).answers).toMatchObject([{ skipped: true, userAnswer: '(Skipped)' }, { skipped: false, evaluation: { score: 50 } }]);
    expect((await (await post(complete, { sessionId: session._id })).json()).summary).toMatchObject({ answeredQuestions: 1, avgScore: 50 });
  });

  test('scored as a skip by an older release does not count in the summary', async () => {
    await Session.updateOne({ _id: session._id }, { $set: { answers: [
      { questionText: 'One', userAnswer: first, evaluation: { score: 30, communicationClarity: 35, modelUsed: 'rule-based-fallback' } },
      { questionText: 'Two', userAnswer: 'Yes', evaluation: { score: 0, communicationClarity: 0, modelUsed: 'skipped' } },
    ] } });
    expect((await (await post(complete, { sessionId: session._id })).json()).summary).toMatchObject({ answeredQuestions: 1, avgScore: 30, avgCommunicationClarity: 35 });
  });
});

describe('while the AI is unavailable', () => {
  const isDown = () => evaluateAnswer.mockRejectedValueOnce(new Error('Rate limit reached'));
  const read = async response => ({ status: response.status, ...await response.json() });
  const scoreSaved = async (questionIndex = 0, more) => read(await post(answer, { sessionId: session._id, questionIndex, scoreSaved: true, ...more }));
  const finish = async () => (await read(await post(complete, { sessionId: session._id }))).summary;

  test('an answer is kept without a number, and the round has no score instead of a zero', async () => {
    isDown();
    const reply = await read(await send(first));
    expect(reply).toMatchObject({ status: 200, evaluation: { modelUsed: 'unscored' }, problem: expect.stringContaining('couldn’t score') });
    expect(reply.evaluation).not.toHaveProperty('score');
    expect(await finish()).toMatchObject({ answeredQuestions: 1, avgScore: null, passed: false, scored: false, scoredByAI: false });
    expect(await applicationScore(user._id)).toEqual({ score: null, rounds: 0 });
  });

  test('a round is averaged over the scored answers only, and is not shared until all have a score', async () => {
    scored(80); await send(first);
    isDown(); await send(second, { questionIndex: 1 });
    expect(await finish()).toMatchObject({ answeredQuestions: 2, avgScore: 80, avgConceptUnderstanding: 80, scored: true, scoredByAI: false });
    expect(await studentNumbers(user._id)).toMatchObject({
      studentProgress: { average: 80, dimensions: { conceptUnderstanding: 80 } },
      recentSessions: [{ avgScore: 80, unscored: true }],
    });
    expect((await applicationScore(user._id)).rounds).toBe(0);

    scored(40);
    expect(await scoreSaved(1)).toMatchObject({ status: 200, evaluation: { score: 40 }, summary: { avgScore: 60, grade: 'C', passed: true, scoredByAI: true } });
    expect((await scoreSaved(1)).summary.avgScore).toBe(60);
    expect(evaluateAnswer).toHaveBeenCalledTimes(3);
    expect(await studentNumbers(user._id)).toMatchObject({
      studentProgress: { average: 60, dimensions: { conceptUnderstanding: 60 } },
      recentSessions: [{ avgScore: 60, unscored: false }],
    });
    expect((await stored()).summary).toMatchObject({ avgScore: 60, skills: { conceptUnderstanding: { sum: 120, count: 2 } } });
    expect(await applicationScore(user._id)).toEqual({ score: 60, rounds: 1 });
  });

  test('a real zero still counts towards the skill average', async () => {
    scored(80); await send(first);
    scored(0); await send(second, { questionIndex: 1 });
    expect(await finish()).toMatchObject({ avgScore: 40, avgConceptUnderstanding: 40 });
    expect((await studentNumbers(user._id)).studentProgress.dimensions.conceptUnderstanding).toBe(40);
  });

  test('a round awaiting both scores has no weakest skill', async () => {
    isDown(); await send(first);
    isDown(); await send(second, { questionIndex: 1 });
    expect(await finish()).toMatchObject({ answeredQuestions: 2, avgScore: null, avgConceptUnderstanding: null });
    const { studentProgress, recentSessions } = await studentNumbers(user._id);
    expect(studentProgress.average).toBeNull();
    expect(focusSkill(studentProgress.dimensions)).toBeUndefined();
    expect(recentSessions[0]).toMatchObject({ avgScore: null, unscored: true });
  });

  test('updating an older summary cannot overwrite a score saved during the update', async () => {
    scored(80); await send(first);
    isDown(); await send(second, { questionIndex: 1 });
    await finish();
    await Session.updateOne({ _id: session._id }, { $set: { 'summary.version': 1 } });

    const write = Session.bulkWrite.bind(Session);
    const backfill = jest.spyOn(Session, 'bulkWrite').mockImplementationOnce(async (...args) => {
      scored(40);
      expect((await scoreSaved(1)).summary.avgScore).toBe(60);
      return write(...args);
    });
    try {
      expect((await studentNumbers(user._id)).studentProgress).toMatchObject({ average: 60, dimensions: { conceptUnderstanding: 60 } });
    } finally {
      backfill.mockRestore();
    }
    expect(await applicationScore(user._id)).toEqual({ score: 60, rounds: 1 });
  });

  test('only the saved words are scored later, and only once', async () => {
    isDown(); await send(first);
    scored(30);
    expect(await scoreSaved(0, { answer: second })).toMatchObject({ evaluation: { score: 30 } });
    expect(evaluateAnswer.mock.calls.at(-1)[1]).toBe(first);
    expect(await scoreSaved(0)).toMatchObject({ evaluation: { score: 30 } });
    expect(evaluateAnswer).toHaveBeenCalledTimes(2);
    expect((await stored()).answers[0]).toMatchObject({ userAnswer: first, evaluation: { score: 30 } });
  });

  test('two tabs that ask together get the same score, and finishing at that moment keeps it', async () => {
    isDown(); await send(first);
    let release;
    const both = new Promise(resolve => { release = resolve; });
    let waiting = 0;
    evaluateAnswer.mockImplementation(async () => {
      const score = ++waiting * 30;
      if (waiting === 2) release();
      await both;
      return { score, modelUsed: 'groq/test' };
    });
    const [one, two] = await Promise.all([scoreSaved(), scoreSaved(), finish()]);
    const { summary, answers } = await stored();
    expect(one.evaluation.score).toBe(two.evaluation.score);
    expect(answers[0].evaluation.score).toBe(one.evaluation.score);
    expect(summary.avgScore).toBe(one.evaluation.score);
  });

  test('a failed try changes nothing', async () => {
    isDown(); await send(first);
    expect((await send(second, { retry: true })).status).toBe(409); // there is no first score to compare with
    isDown();
    expect((await scoreSaved()).status).toBe(503);
    expect((await stored()).answers[0].evaluation.modelUsed).toBe('unscored');

    scored(30); await scoreSaved();
    scored(70); await send(second, { retry: true });
    isDown();
    expect((await send('A third and longer answer.', { retry: true })).status).toBe(503);
    expect((await stored()).answers[0].retry).toMatchObject({ userAnswer: second, evaluation: { score: 70 } });
  });

  test('nobody else can have it scored, and an unanswered question has nothing to score', async () => {
    isDown(); await send(first);
    expect((await scoreSaved(1)).status).toBe(409);
    requireAuth.mockResolvedValue({ userId: new mongoose.Types.ObjectId().toString() });
    expect((await scoreSaved()).status).toBe(404);
  });
});
