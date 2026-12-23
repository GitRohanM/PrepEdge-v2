/** @jest-environment node */
// Runs the real LangChain and Groq client against a temporary database; only the network is replaced.
import { POST as analyze } from '@/app/api/resume/analyze/route';
import { GET as conversation, POST as coach } from '@/app/api/users/coach/route';
import { GET as openPlan, POST as makePlan } from '@/app/api/users/study-plan/route';
import { CoachMemory, Resume, Session, User } from '@/lib/models';
import { currentUsageDay, currentUsagePeriod } from '@/lib/plans';
import { applyRateLimit } from '@/lib/rate-limit';
import { withTemporaryDatabase } from '../test-utils/database';
import { functions } from '../vercel.json';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

// The AI client still plans its next try after a request was given up. That must not keep the test run open.
const later = setTimeout;
global.setTimeout = (...args) => later(...args).unref();

const message = content => ({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }], usage: {} });
const says = content => fetch.mockImplementationOnce(async () => Response.json(message(content)));
const isDown = () => fetch.mockImplementation(async () => Response.json({ error: { message: 'Invalid API key' } }, { status: 401 }));
const asked = call => JSON.parse(fetch.mock.calls[call][1].body);
const sent = call => asked(call).messages.map(({ role, content }) => [role, content]);
// The AI accepts the request and then never replies. The real limit would take too long to test.
function hangs() {
  fetch.mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  jest.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
    const stop = new AbortController();
    setTimeout(() => stop.abort(new DOMException('Too slow', 'TimeoutError')), 50);
    return stop.signal;
  });
}

beforeEach(async () => {
  process.env.GROQ_API_KEY = 'test-only';
  fetch.mockReset();
  const user = await User.create({
    name: 'Asha', email: 'asha@example.com', role: 'Data Scientist',
    usage: { period: currentUsagePeriod(), resumeAnalyses: 2 }, usageDay: { period: currentUsageDay(), coachMessages: 4 },
  });
  mockUserId = user._id;
});
afterEach(() => {
  delete process.env.GROQ_API_KEY;
  jest.restoreAllMocks();
});
const account = () => User.findById(mockUserId).lean();
const goPro = () => User.updateOne({ _id: mockUserId }, { plan: 'pro', planExpiresAt: new Date(Date.now() + 1e8) });

describe('resume check', () => {
  const resume = 'Asha built digital dashboards with Python and SQL, and drew charts that explained the results to managers. '.repeat(3);
  async function check() {
    const body = new FormData();
    body.append('resume', new File([resume], 'cv.txt', { type: 'text/plain' }));
    body.append('targetRole', 'Data Scientist');
    const response = await analyze(new Request('https://example.invalid/api', { method: 'POST', body }));
    return { status: response.status, ...await response.json() };
  }

  test.each([['refuses', isDown], ['never replies', hangs]])('costs nothing and saves nothing when the AI %s', async (name, fail) => {
    fail();
    const { status, analysis } = await check();
    expect(status).toBe(200);
    // Whole words only: "digital" and "drew" do not make someone know Git or R.
    expect(analysis).toEqual({ matchedSkills: ['Python', 'SQL'], missingSkills: expect.arrayContaining(['Statistics']), _fallback: true });
    expect((await account()).usage.resumeAnalyses).toBe(2);
    expect(await Resume.countDocuments()).toBe(0);
  });

  test('that really scores zero is counted and saved', async () => {
    says(JSON.stringify({
      extracted: { name: '', email: '', phone: '', skills: [], experience: [], education: [], totalExperienceYears: 0, wordCount: 3, hasBulletPoints: false, hasQuantifiedAchievements: false, actionVerbsUsed: [] },
      scores: { ats: 0, skills: 0, format: 0, content: 0, overall: 0 }, matchedSkills: [], missingSkills: ['Python'], recommendations: ['Start again.'],
      sectionFeedback: { summary: '', experience: '', skills: '', education: '', formatting: '' },
      aiSummary: 'Nothing here fits the role.', hiringRecommendation: 'No', topStrengths: [], criticalGaps: [],
    }));
    const { analysis } = await check();
    expect(analysis).toMatchObject({ scores: { overall: 0 }, hiringRecommendation: 'No' });
    expect(analysis).not.toHaveProperty('_fallback');
    expect(asked(0).reasoning_effort).toBe('low'); // long reasoning leaves no room for the reply
    expect((await account()).usage.resumeAnalyses).toBe(3);
    expect(await Resume.countDocuments()).toBe(1);
  });

  test('gives up before Vercel stops the route', async () => {
    const limit = jest.spyOn(AbortSignal, 'timeout');
    isDown();
    await check();
    expect(limit).toHaveBeenCalledTimes(1); // one limit for all attempts together
    for (const { maxDuration } of Object.values(functions)) expect(limit.mock.calls[0][0]).toBeLessThanOrEqual((maxDuration - 5) * 1000);
  });
});

describe('coach', () => {
  async function ask(text) {
    const response = await coach(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify({ message: text }) }));
    return { status: response.status, ...await response.json() };
  }
  const shown = async () => (await (await conversation(new Request('https://example.invalid/api'))).json()).messages.map(item => item.content);

  test.each([['refuses', isDown], ['never replies', hangs], ['sends nothing back', () => says('')]])('a message is not counted when the AI %s', async (name, fail) => {
    await goPro();
    fail();
    const { status, success, message: text } = await ask('Explain SQL joins');
    expect({ status, success }).toEqual({ status: 503, success: false });
    expect(text).toMatch(/wasn’t counted/);
    expect((await account()).usageDay.coachMessages).toBe(4);
    expect(await CoachMemory.countDocuments()).toBe(0);
  });

  test('on Free each message is sent once, on its own, and nothing is saved', async () => {
    says('A join combines rows.');
    expect(await ask('Explain SQL joins')).toMatchObject({ success: true, reply: 'A join combines rows.' });
    expect(sent(0)).toEqual([['system', expect.stringContaining('Data Scientist')], ['user', 'Explain SQL joins']]);
    expect(asked(0).reasoning_effort).toBe('low');
    expect((await account()).usageDay.coachMessages).toBe(5);
    expect(await CoachMemory.countDocuments()).toBe(0);
  });

  test('on Pro the conversation carries on, and waits when the plan ends', async () => {
    await goPro();
    says('A join combines rows.'); await ask('Explain SQL joins');
    says('A left join keeps every row on the left.'); await ask('And a left join?');
    expect(sent(1).slice(1)).toEqual([['user', 'Explain SQL joins'], ['assistant', 'A join combines rows.'], ['user', 'And a left join?']]);
    expect(await shown()).toHaveLength(4);

    await User.updateOne({ _id: mockUserId }, { planExpiresAt: new Date(Date.now() - 1000) });
    expect(await shown()).toEqual([]);
    says('Hello.'); await ask('Hi');
    expect(sent(2)).toHaveLength(2);
    await goPro();
    expect(await shown()).toHaveLength(4);
  });

  test('older messages are summarised, even with code in them, and kept if that fails', async () => {
    await goPro();
    const messages = Array.from({ length: 8 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `Part ${i}: const a = { b: ${i} };` }));
    const { _id } = await CoachMemory.create({ user: mockUserId, messages });
    const stored = () => CoachMemory.findById(_id).lean();

    fetch.mockImplementationOnce(async () => Response.json({ error: { message: 'Bad request' } }, { status: 400 }));
    says('First reply.'); await ask('Next one');
    expect((await stored()).messages).toHaveLength(10);

    says('They talked about objects.'); says('Second reply.'); await ask('One more');
    expect(sent(2)[1][1]).toContain('user: Part 0: const a = { b: 0 };');
    expect(sent(3)[1]).toEqual(['system', expect.stringContaining('They talked about objects.')]);
    expect(await stored()).toMatchObject({ summary: 'They talked about objects.' });
    expect((await stored()).messages.map(item => item.content).slice(-3)).toEqual(['First reply.', 'One more', 'Second reply.']);
    expect((await stored()).messages).toHaveLength(7);
  });
});

describe('study plan', () => {
  const saved = { weekPlan: [{ day: 'Day 1', focus: 'Statistics', tasks: ['Read'], resources: [] }], priorityTopics: ['Statistics'], estimatedReadyDate: '2 weeks' };
  const fresh = { ...saved, weekPlan: [{ day: 'Day 1', focus: 'React hooks', tasks: ['Practise'], resources: ['React docs'] }] };
  const read = async response => ({ status: response.status, ...await response.json() });
  const open = async () => read(await openPlan(new Request('https://example.invalid/api')));
  const make = async role => read(await makePlan(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify({ role }) })));
  const practise = (answeredQuestions, summary) => Session.create({ user: mockUserId, role: 'Data Scientist', status: 'completed', completedAt: new Date(), summary: { answeredQuestions, avgScore: 50, ...summary } });
  beforeEach(async () => {
    applyRateLimit.mockClear();
    await goPro();
    await User.updateOne({ _id: mockUserId }, { studyPlan: saved });
  });

  test('opening the page only reads: no AI, no hourly limit, no change', async () => {
    await practise(3);
    expect(await open()).toMatchObject({ status: 200, plan: saved, hasSessions: true, currentRole: 'Data Scientist' });
    expect(fetch).not.toHaveBeenCalled();
    expect(applyRateLimit).not.toHaveBeenCalled();
    await User.updateOne({ _id: mockUserId }, { plan: 'free' });
    expect((await open()).status).toBe(402);
    expect((await make('Frontend Engineer')).status).toBe(402);
  });

  test.each([['refuses', isDown], ['never replies', hangs]])('a new one that fails keeps the old plan and role when the AI %s', async (name, fail) => {
    await practise(3);
    fail();
    expect(await make('Frontend Engineer')).toMatchObject({ status: 503, success: false, message: expect.stringContaining('haven’t changed') });
    expect(await account()).toMatchObject({ role: 'Data Scientist', studyPlan: saved });
  });

  test('a new one is saved together with its role, and is built from the student’s own weakest skills', async () => {
    await practise(3, { avgConceptUnderstanding: 80, avgCommunicationClarity: 30, avgRealWorldApplication: 45, avgProblemSolvingApproach: 70 });
    says('not json'); // the first step fails
    says(JSON.stringify(fresh));
    expect(await make('  Frontend Engineer ')).toMatchObject({ status: 200, plan: fresh });
    expect(await account()).toMatchObject({ role: 'Frontend Engineer', studyPlan: fresh });
    expect(JSON.stringify(sent(1))).toContain('Weak areas: Communication Clarity, Real-World Application, Problem-Solving');
  });

  test('a round finished without answers is not enough to plan from', async () => {
    await practise(0);
    expect((await open()).hasSessions).toBe(false);
    expect((await make('Frontend Engineer')).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});
