/** @jest-environment node */
// What a company may see of a student's practice, against a temporary database.
import { GET as applications, POST as apply, PUT as share } from '@/app/api/jobs/apply/route';
import { applicationScore } from '@/lib/hiring/application-score';
import { finishedRound } from '@/lib/demo/rounds';
import { JobApplication, JobListing, Session, User } from '@/lib/models';
import { SKIPPED } from '@/lib/practice/practice-answers';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));

withTemporaryDatabase();

const call = async (handler, body) => {
  const response = await handler(new Request('https://example.invalid/api', body && { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const answer = (modelUsed, fields) => ({ questionText: 'Why?', userAnswer: 'Because the index was missing.', evaluation: { score: 50, modelUsed }, ...fields });
const round = (avgScore, ...answers) => Session.create({
  user: mockUserId, role: 'Data Scientist', status: 'completed', completedAt: new Date(), answers, summary: { avgScore, answeredQuestions: answers.length, totalQuestions: answers.length },
});
const jobId = async () => String((await JobListing.create({ company: mockUserId, companyName: 'Orbit', title: 'Developer', isActive: true, publishedAt: new Date() }))._id);

beforeEach(async () => { mockUserId = (await User.create({ name: 'Asha', email: 'asha@example.com' }))._id; });

test('one scored first answer in five questions can contribute 94 even after a retry', async () => {
  const full = new Session({
    user: mockUserId, role: 'Frontend Engineer', status: 'completed', completedAt: new Date(),
    answers: [
      answer('groq/test', { evaluation: { score: 94, modelUsed: 'groq/test' },
        retry: { userAnswer: 'Another attempt.', evaluation: { score: 99, modelUsed: 'groq/test' } } }),
      answer('skipped', { userAnswer: SKIPPED, skipped: true }),
      ...Array.from({ length: 3 }, () => ({ questionText: 'Another question?', userAnswer: '' })),
    ],
  });
  full.computeSummary();
  await full.save();
  expect(full.summary).toMatchObject({ avgScore: 94, answeredQuestions: 1, totalQuestions: 5 });
  expect(await applicationScore(mockUserId)).toEqual({ score: 94, rounds: 1 });
  await round(10, answer('unscored'));
  expect(await applicationScore(mockUserId)).toEqual({ score: 94, rounds: 1 });
});

test('only rounds with AI scores on every submitted answer are averaged', async () => {
  await round(90, answer('groq/openai/gpt-oss-120b'), answer('skipped', { userAnswer: SKIPPED, skipped: true }));
  await round(40, answer('groq/llama-3.3-70b'));
  await round(10, answer('groq/openai/gpt-oss-120b'), answer('rule-based-fallback'));
  await round(20, answer('fallback')); // the first version's name for an estimate
  await round(30, answer(undefined)); // an old score that doesn't say where it came from
  await round(0, answer('skipped', { userAnswer: SKIPPED, skipped: true }));
  expect(await applicationScore(mockUserId)).toEqual({ score: 65, rounds: 2 });
});

test('the company gets the number the student agreed to, or nothing', async () => {
  await round(90, answer('groq/test'));
  expect(await call(applications)).toMatchObject({ mockScore: 90, scoredRounds: 1 });
  await round(40, answer('groq/test')); // finished in another tab, after the student looked

  const job = await jobId();
  const refused = await call(apply, { jobId: job, shareScore: true, shownScore: 90 });
  expect(refused).toMatchObject({ status: 409, code: 'SCORE_CHANGED', mockScore: 65, scoredRounds: 2, message: expect.stringContaining('now 65%') });
  expect(await JobApplication.countDocuments()).toBe(0);
  expect((await JobListing.findById(job)).applicants).toBe(0);
  expect((await call(apply, { jobId: job, shareScore: true, shownScore: 65 })).application.mockScore).toBe(65);
});

test('an application is private unless the student agrees, and a score sent by the browser is ignored', async () => {
  await round(46, answer('groq/test'));
  const plain = await call(apply, { jobId: await jobId(), mockScore: 100 });
  expect(plain).toMatchObject({ status: 200, application: { mockScore: null } });
  const shared = await call(apply, { jobId: await jobId(), shareScore: true, shownScore: 46, mockScore: 100 });
  expect(shared).toMatchObject({ status: 200, application: { mockScore: 46, student: String(mockUserId) } });

  // Nobody else can change it.
  const owner = mockUserId;
  mockUserId = (await User.create({ name: 'Ravi', email: 'ravi@example.com' }))._id;
  for (const shareScore of [true, false]) expect((await call(share, { appId: shared.application._id, shareScore, shownScore: 46 })).status).toBe(404);
  mockUserId = owner;
  expect((await JobApplication.findById(shared.application._id)).mockScore).toBe(46);
});

test('sharing later follows the same rule, and stopping always works', async () => {
  const { application } = await call(apply, { jobId: await jobId() });
  expect(application.mockScore).toBeNull();
  expect(await call(share, { appId: application._id, shareScore: true, shownScore: null })).toMatchObject({ status: 409, message: expect.stringContaining('no interviews scored by AI') });
  await round(70, answer('groq/test'));
  expect((await call(share, { appId: application._id, shareScore: true, shownScore: 90 })).status).toBe(409);
  expect((await JobApplication.findById(application._id)).mockScore).toBeNull();
  expect(await call(share, { appId: application._id, shareScore: true, shownScore: 70 })).toMatchObject({ status: 200, mockScore: 70 });
  expect(await call(share, { appId: application._id, shareScore: false })).toMatchObject({ status: 200, mockScore: null });
});

test('the example rounds in the demo can be shared', async () => {
  const example = new Session(finishedRound({ user: mockUserId, at: new Date(), picks: [['closures', 'strong', 80]] }));
  example.computeSummary();
  await example.save();
  expect((await applicationScore(mockUserId)).score).toBe(80);
});
