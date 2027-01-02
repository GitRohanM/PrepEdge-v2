/** @jest-environment node */
// Runs the real LangChain and Groq client against a temporary database; only the network is replaced.
import mongoose from 'mongoose';
import { POST as analyze } from '@/app/api/resume/analyze/route';
import { DELETE as deleteResume, GET as pastResumes } from '@/app/api/resume/history/route';
import { eraseResumeText, resumesWithText } from '@/lib/site/data-check';
import { GET as conversation, POST as coach } from '@/app/api/users/coach/route';
import { GET as openPlan, POST as makePlan, PUT as tickTask } from '@/app/api/users/study-plan/route';
import { CoachMemory, Resume, Session, User } from '@/lib/models';
import { currentUsageDay, currentUsagePeriod } from '@/lib/payments/plans';
import { applyRateLimit } from '@/lib/rate-limit';
import { clearCoachMemory } from '@/services/langchain';
import { withTemporaryDatabase } from '../../test-utils/database';
import { functions } from '../../vercel.json';

let mockUserId;
let mockLater = []; // work that Next.js runs once the student has the reply
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: work => mockLater.push(work) }));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

// The AI client still plans its next try after a request was given up. That must not keep the test run open.
const later = setTimeout;
global.setTimeout = (...args) => later(...args).unref();

const message = content => ({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }], usage: {} });
const sse = pieces => pieces.map(piece => `data: ${typeof piece === 'string' ? piece : JSON.stringify(piece)}\n\n`).join('');
const words = (content, finish_reason = null) => ({ choices: [{ index: 0, finish_reason, delta: { role: 'assistant', content } }] });
// The coach asks for its reply bit by bit. Everything else asks for all of it at once.
const says = content => fetch.mockImplementationOnce(async (url, { body }) => !JSON.parse(body).stream ? Response.json(message(content))
  : new Response(sse([words(''), ...content.split(/(?<= )/).map(word => words(word)), words('', 'stop'), '[DONE]']), { headers: { 'content-type': 'text/event-stream' } }));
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
    const { analysis, remaining } = await check();
    expect(remaining).toBe(0);
    expect(analysis).toMatchObject({ scores: { overall: 0 }, hiringRecommendation: 'No' });
    expect(analysis).not.toHaveProperty('_fallback');
    expect(asked(0).reasoning_effort).toBe('low'); // long reasoning leaves no room for the reply
    expect((await account()).usage.resumeAnalyses).toBe(3);
    expect(await Resume.countDocuments()).toBe(1);
  });

  test('looks the same when it is opened again later', async () => {
    says(JSON.stringify({
      extracted: { name: '', email: '', phone: '', skills: ['Python'], experience: [], education: [], totalExperienceYears: 1, wordCount: 50, hasBulletPoints: true, hasQuantifiedAchievements: false, actionVerbsUsed: [] },
      scores: { ats: 80, skills: 80, format: 80, content: 80, overall: 80 }, matchedSkills: ['Python'], missingSkills: ['Statistics'], recommendations: ['Add numbers.'],
      sectionFeedback: { summary: 'Short.', experience: 'Good.', skills: 'Fine.', education: 'Fine.', formatting: 'Clear.' },
      aiSummary: 'Fits the role.', hiringRecommendation: 'Yes', topStrengths: ['Python dashboards'], criticalGaps: ['No statistics'],
    }));
    const { analysis: { extracted, analyzedAt, _id, ...shown } } = await check();
    const [saved] = (await (await pastResumes(new Request('https://example.invalid/api'))).json()).resumes;
    expect(shown).toMatchObject({ topStrengths: ['Python dashboards'], criticalGaps: ['No statistics'], hiringRecommendation: expect.any(String) });
    expect(saved).toMatchObject(shown);

    // The text of the resume and the contact details in it are not kept.
    const stored = JSON.stringify(await Resume.collection.findOne());
    expect(stored).not.toContain('digital dashboards');
    expect(stored).not.toContain('extracted');
  });

  test('can be deleted, but only by its owner', async () => {
    const mine = await Resume.create({ user: mockUserId, targetRole: 'Data Scientist' });
    const other = await Resume.create({ user: new mongoose.Types.ObjectId(), targetRole: 'Data Scientist' });
    const remove = async id => (await deleteResume(new Request('https://example.invalid/api', { method: 'DELETE', body: JSON.stringify({ id }) }))).status;
    expect(await remove('abc')).toBe(400);
    expect(await remove(other.id)).toBe(404);
    expect(await remove(mine.id)).toBe(200);
    expect(await remove(mine.id)).toBe(404);
    expect(await Resume.distinct('_id')).toEqual([other._id]);
  });

  test('from before loses the text on request, and nothing else', async () => {
    const old = { user: mockUserId, targetRole: 'Data Scientist', aiSummary: 'Good.', scores: { overall: 70 } };
    await Resume.collection.insertMany([{ ...old, rawText: 'Asha, 98765', extracted: { phone: '98765' } }, { ...old, rawText: '' }, { ...old }]);
    expect(await resumesWithText()).toBe(2);
    const [shown] = (await (await pastResumes(new Request('https://example.invalid/api'))).json()).resumes;
    expect(shown).not.toHaveProperty('rawText');
    expect(await eraseResumeText()).toBe(2);
    expect(await resumesWithText()).toBe(0);
    expect(JSON.stringify(await Resume.collection.find().toArray())).not.toContain('98765');
    expect(await Resume.countDocuments({ aiSummary: 'Good.', 'scores.overall': 70 })).toBe(3);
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
  const send = text => coach(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify({ message: text }) }));
  const read = async response => (await response.text()).trim().split('\n').map(line => JSON.parse(line));
  const later = async () => { for (const work of mockLater.splice(0)) await work(); };
  async function ask(text) {
    const response = await send(text);
    if (response.status !== 200) return { status: response.status, ...await response.json() };
    const lines = await read(response);
    await later();
    return { status: 200, reply: lines.map(line => line.text || '').join(''), end: lines.at(-1) };
  }
  const shown = async () => (await (await conversation(new Request('https://example.invalid/api'))).json()).messages.map(item => item.content);
  const memory = () => CoachMemory.findOne({ user: mockUserId }).lean();
  const nothingSaved = async () => expect(await CoachMemory.countDocuments({ 'messages.0': { $exists: true } })).toBe(0);
  beforeEach(() => { mockLater = []; });

  test.each([['refuses', isDown], ['never replies', hangs], ['sends nothing back', () => says('')]])('a message is not counted when the AI %s', async (name, fail) => {
    await goPro();
    fail();
    const { status, success, message: text } = await ask('Explain SQL joins');
    expect({ status, success }).toEqual({ status: 503, success: false });
    expect(text).toMatch(/wasn’t counted/);
    expect((await account()).usageDay.coachMessages).toBe(4);
    await nothingSaved();
  });

  // The AI library treats the first two as a normal ending, so half a reply must not pass as a whole one.
  const half = 'A join combines ';
  const stopsHalfway = {
    'the connection drops': () => fetch.mockImplementationOnce(async () => new Response(sse([words(half)]))),
    'time runs out': () => {
      const stop = new AbortController();
      jest.spyOn(AbortSignal, 'timeout').mockReturnValue(stop.signal);
      fetch.mockImplementationOnce(async () => new Response(new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode(sse([words(half)])));
        stop.signal.addEventListener('abort', () => controller.error(stop.signal.reason));
        setTimeout(() => stop.abort(new DOMException('Too slow', 'TimeoutError')), 50);
      } })));
    },
    'the AI reports an error': () => fetch.mockImplementationOnce(async () => new Response(sse([words(half), { error: { message: 'Overloaded' } }]))),
    'it reaches the length limit': () => fetch.mockImplementationOnce(async () => new Response(sse([words(half), words('', 'length'), '[DONE]']))),
    'the AI holds it back': () => fetch.mockImplementationOnce(async () => new Response(sse([words(half), words('', 'content_filter'), '[DONE]']))),
  };
  test.each(Object.entries(stopsHalfway))('a reply that stops halfway because %s is not counted or remembered', async (name, fail) => {
    await goPro();
    fail();
    const { reply, end } = await ask('Explain SQL joins');
    expect(reply).toBe(half);
    expect(end).toEqual({ error: expect.stringContaining('wasn’t counted') });
    expect((await account()).usageDay.coachMessages).toBe(4);
    await nothingSaved();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('on Free each message is sent once, on its own, and nothing is saved', async () => {
    says('A join combines rows.');
    const response = await send('Explain SQL joins');
    expect(response.headers.get('content-type')).toContain('ndjson');
    expect(await read(response)).toEqual([{ text: 'A ' }, { text: 'join ' }, { text: 'combines ' }, { text: 'rows.' }, { done: true }]);
    await later();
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

  test('a reply is finished and remembered even if the student leaves the page', async () => {
    await goPro();
    says('A join combines rows.');
    const reader = (await send('Explain SQL joins')).body.getReader();
    await reader.read();
    await reader.cancel();
    await later();
    expect(await shown()).toEqual(['Explain SQL joins', 'A join combines rows.']);
    expect((await account()).usageDay.coachMessages).toBe(5);
  });

  describe('clearing the conversation', () => {
    const clear = async () => (await coach(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify({ clearMemory: true }) }))).status;
    // The AI has started its reply. The rest only comes after `meanwhile`.
    const writes = (first, rest, meanwhile) => fetch.mockImplementationOnce(async () => {
      let sentFirst = false;
      return new Response(new ReadableStream({ async pull(controller) {
        const encode = pieces => new TextEncoder().encode(sse(pieces));
        if (!sentFirst) { sentFirst = true; return controller.enqueue(encode([words(first)])); }
        await meanwhile();
        controller.enqueue(encode([words(rest), words('', 'stop'), '[DONE]']));
        controller.close();
      } }, { highWaterMark: 0 }));
    });
    beforeEach(goPro);

    test('is final, even while a reply is still being written', async () => {
      says('A join combines rows.'); await ask('Explain SQL joins');
      writes('A left join ', 'keeps every row.', async () => { expect(await clear()).toBe(200); });
      expect(await ask('And a left join?')).toMatchObject({ reply: 'A left join keeps every row.', end: { done: true } });
      expect(await shown()).toEqual([]);
      expect(await memory()).toMatchObject({ messages: [], summary: '' });

      says('Hello.'); await ask('Hi');
      expect(sent(2)).toHaveLength(2); // nothing from before goes to the AI either
      expect(await shown()).toEqual(['Hi', 'Hello.']);
    });

    test('is final even when everything happens in the same millisecond', async () => {
      jest.useFakeTimers({ now: Date.now(), doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
      try {
        says('A join combines rows.'); await ask('Explain SQL joins');
        writes('A left join ', 'keeps every row.', async () => { expect(await clear()).toBe(200); });
        await ask('And a left join?');
        expect(await shown()).toEqual([]);
        expect(await memory()).toMatchObject({ messages: [], summary: '' });
        says('Hello.'); await ask('Hi');
        expect(await shown()).toEqual(['Hi', 'Hello.']);
      } finally {
        jest.useRealTimers();
      }
    });

    test('works for a conversation from before this was counted', async () => {
      await CoachMemory.collection.insertOne({ user: mockUserId, summary: '', messages: [{ role: 'user', content: 'Old' }], lastUsedAt: new Date() });
      says('Hello.'); await ask('Hi');
      expect(await shown()).toEqual(['Old', 'Hi', 'Hello.']);
      writes('A join ', 'combines rows.', async () => { await clear(); });
      await ask('Explain SQL joins');
      expect(await shown()).toEqual([]);
      expect(await CoachMemory.countDocuments()).toBe(1);
    });

    test('of an account that is gone brings nothing back', async () => {
      writes('A join ', 'combines rows.', () => CoachMemory.deleteMany({}));
      await ask('Explain SQL joins');
      expect(await CoachMemory.countDocuments()).toBe(0);
    });

    test('also holds for the very first question', async () => {
      writes('A join ', 'combines rows.', async () => { await clear(); says('Hello.'); await read(await send('Hi')); await clear(); });
      await ask('Explain SQL joins');
      expect(await shown()).toEqual([]);
    });

    test('two replies written at the same time are both remembered', async () => {
      writes('A join ', 'combines rows.', async () => { says('Hello.'); await read(await send('Hi')); });
      await ask('Explain SQL joins');
      expect(await shown()).toEqual(['Hi', 'Hello.', 'Explain SQL joins', 'A join combines rows.']);
      expect(await CoachMemory.countDocuments()).toBe(1);
    });

    test('two first questions sent at the same moment share one conversation', async () => {
      says('Hello.'); says('Hello.');
      await Promise.all(['One', 'Two'].map(async text => read(await send(text))));
      expect((await shown()).filter(text => text !== 'Hello.').sort()).toEqual(['One', 'Two']);
      expect(await CoachMemory.countDocuments()).toBe(1);
    });
  });

  describe('a long conversation', () => {
    const talk = count => Array.from({ length: count }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `Part ${i}: const a = { b: ${i} };` }));
    beforeEach(goPro);

    test('is summarised after the reply, so nobody waits for it, and stays readable', async () => {
      await CoachMemory.create({ user: mockUserId, messages: talk(6) });
      says('First reply.');
      await read(await send('Next one'));
      expect(fetch).toHaveBeenCalledTimes(1); // the student already has the whole reply
      expect(sent(0)).toHaveLength(8);

      says('They talked about objects.'); await later();
      expect(sent(1)[1][1]).toContain('user: Part 0: const a = { b: 0 };');
      expect(sent(1)[1][1]).not.toContain('Part 4');
      expect(asked(1).max_completion_tokens).toBe(600);
      expect((await memory()).summary).toBe('They talked about objects.');
      expect(await shown()).toHaveLength(8);

      says('Second reply.'); await ask('One more');
      expect(fetch).toHaveBeenCalledTimes(3); // not after every message
      expect(sent(2).slice(1).map(([, text]) => text)).toEqual([expect.stringContaining('They talked about objects.'),
        'Part 4: const a = { b: 4 };', 'Part 5: const a = { b: 5 };', 'Next one', 'First reply.', 'One more']);
      expect(await shown()).toHaveLength(10);
    });

    test('keeps its messages when the summary fails, and tries again next time', async () => {
      await CoachMemory.create({ user: mockUserId, messages: talk(6) });
      says('First reply.');
      fetch.mockImplementationOnce(async () => Response.json({ error: { message: 'Bad request' } }, { status: 400 }));
      expect((await ask('Next one')).end).toEqual({ done: true });
      expect(await memory()).toMatchObject({ summary: '', messages: talk(6).concat([{ content: 'Next one' }, { content: 'First reply.' }]) });
      says('Second reply.'); says('They talked about objects.'); await ask('One more');
      expect((await memory()).summary).toBe('They talked about objects.');
    });

    test('a summary that was cut off is not used', async () => {
      await CoachMemory.create({ user: mockUserId, messages: talk(6) });
      says('First reply.');
      fetch.mockImplementationOnce(async () => Response.json({ choices: [{ index: 0, finish_reason: 'length', message: { role: 'assistant', content: 'They talked ab' } }], usage: {} }));
      await ask('Next one');
      const { summary, messages } = await memory();
      expect(summary).toBe('');
      expect(messages.some(item => item.summarised)).toBe(false);
    });

    test('a slow summary never replaces a newer message, or brings back a cleared conversation', async () => {
      const slowly = meanwhile => fetch.mockImplementationOnce(async () => { await meanwhile(); return Response.json(message('Out of date.')); });
      await CoachMemory.create({ user: mockUserId, messages: talk(6) });
      says('First reply.');
      slowly(async () => { says('Newer reply.'); await read(await send('Newer')); mockLater = []; }); // a second question while the summary of the first is written
      await ask('Next one');
      expect(await memory()).toMatchObject({ summary: '' });
      expect((await shown()).slice(-4)).toEqual(['Next one', 'First reply.', 'Newer', 'Newer reply.']);

      says('Second reply.');
      slowly(() => clearCoachMemory(mockUserId));
      await ask('One more');
      expect(await memory()).toMatchObject({ messages: [], summary: '' });
    });

    test('sends a bounded part of it to the AI, however long it gets', async () => {
      await CoachMemory.create({ user: mockUserId, messages: talk(20) });
      says('Reply.'); says('Summary.'); await ask('Next one');
      expect(sent(0)).toHaveLength(10); // the instructions, eight earlier messages and the new one
      expect(await shown()).toHaveLength(20);
    });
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

  test('ticks belong to one plan: an old tab can’t tick a task of a newer one', async () => {
    const tick = async body => read(await tickTask(new Request('https://example.invalid/api', { method: 'PUT', body: JSON.stringify({ day: 0, task: 0, text: 'Read', done: true, ...body }) })));
    const ticked = async () => (await account()).studyPlan.done;
    await Promise.all([tick(), tick()]);
    expect(await ticked()).toEqual(['0-0']);
    expect((await open()).plan.done).toEqual(['0-0']);
    expect(await tick({ done: false })).toMatchObject({ status: 200 });
    expect(await ticked()).toEqual([]);
    for (const wrong of [{ text: 'Practise' }, { task: 1 }, { day: 5 }]) expect(await tick(wrong)).toMatchObject({ status: 409, success: false });
    for (const wrong of [{ day: -1 }, { day: '0.tasks' }, { task: 1.5 }, { done: 'yes' }, { text: { $ne: '' } }]) expect(await tick(wrong)).toMatchObject({ status: 400, success: false });
    expect(await ticked()).toEqual([]);

    await tick();
    await practise(3);
    says(JSON.stringify(fresh));
    await make('Frontend Engineer');
    expect(await ticked()).toBeUndefined();
    expect((await tick()).status).toBe(409);
    await User.updateOne({ _id: mockUserId }, { plan: 'free' });
    expect((await tick({ text: 'Practise' })).status).toBe(402);
  });

  test('a new one is saved together with its role, and is built from the student’s own weakest skills', async () => {
    await practise(3, { avgConceptUnderstanding: 80, avgCommunicationClarity: 30, avgRealWorldApplication: 45, avgProblemSolvingApproach: 70 });
    says(JSON.stringify(fresh));
    expect(await make('  Frontend Engineer ')).toMatchObject({ status: 200, plan: fresh });
    expect(await account()).toMatchObject({ role: 'Frontend Engineer', studyPlan: fresh });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sent(0)[0][1]).toContain('lowest scores overall are: Communication Clarity, Real-World Application, Problem-Solving.');
    expect(sent(0)[1][1]).toContain('Session 1: Data Scientist | Score: 50% | Weak: Communication Clarity, Real-World Application');
  });

  test('a round finished without answers is not enough to plan from', async () => {
    await practise(0);
    expect((await open()).hasSessions).toBe(false);
    expect((await make('Frontend Engineer')).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});
