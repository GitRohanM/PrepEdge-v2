/** @jest-environment node */
// Runs the real LangChain and Groq client against a temporary database; only the network is replaced.
import { POST as answer } from '@/app/api/interviews/answer/route';
import { GET as rounds } from '@/app/api/interviews/sessions/route';
import { POST as start } from '@/app/api/interviews/start/route';
import { builtInBehavioural, builtInTechnical, STORY } from '@/lib/practice/built-in-questions';
import { logWarn } from '@/lib/logger';
import { Question, Session, User } from '@/lib/models';
import { currentUsagePeriod } from '@/lib/payments/plans';
import { SKIPPED } from '@/lib/practice/practice-answers';
import { PRACTICE_ROLES } from '@/lib/practice/practice-roles';
import { generateQuestions } from '@/services/langchain';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

const levels = ['Easy', 'Medium', 'Hard'];
const texts = (role, difficulty) => builtInTechnical(role, difficulty).map(question => question.text).sort();
const stories = difficulty => builtInBehavioural(difficulty).map(question => question.text);

const isDown = () => fetch.mockImplementation(async () => Response.json({ error: { message: 'Invalid API key' } }, { status: 401 }));
const writes = list => fetch.mockImplementationOnce(async () => Response.json({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(list) } }], usage: {} }));
const written = count => Array.from({ length: count }, (_, i) => ({ text: `Written question ${i}?`, kind: 'Technical', category: 'Data', difficulty: 'Medium', keyConcepts: ['join'], followUp: '' }));
const prompt = () => JSON.parse(fetch.mock.calls[0][1].body).messages[0].content;
const post = async (handler, body) => {
  const response = await handler(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...await response.json() };
};
const begin = settings => post(start, { role: 'Data Scientist', difficulty: 'Medium', questionType: 'Technical', count: 3, ...settings });
const used = async () => (await User.findById(mockUserId).lean()).usage.interviews;
const isStory = question => question.category === 'Behavioural';

beforeEach(async () => {
  process.env.GROQ_API_KEY = 'test-only';
  fetch.mockReset();
  logWarn.mockClear();
  mockUserId = (await User.create({ name: 'Asha', email: 'asha@example.com', usage: { period: currentUsagePeriod(), interviews: 1 } }))._id;
});
afterEach(() => { delete process.env.GROQ_API_KEY; });

describe('when the AI is down', () => {
  beforeEach(isDown);

  test('every role has its own built-in questions for every level', () => {
    const all = [];
    for (const role of PRACTICE_ROLES) for (const level of levels) {
      const found = texts(role, level);
      expect([role, level, found.length >= 3]).toEqual([role, level, true]);
      all.push(...found);
    }
    expect(new Set(all).size).toBe(all.length);
    expect(texts('Frontend Developer', 'Easy')).toEqual(texts('Frontend Engineer', 'Easy'));
    expect(texts('Product Manager', 'Easy')).toEqual([]);
  });

  test('built-in ones already in the round are left out, and those from earlier rounds come last', async () => {
    const [first, second, third] = texts('ML Engineer', 'Hard');
    expect((await generateQuestions('ML Engineer', 'Hard', 9, [first, second])).map(question => question.text)).toEqual([third]);
    expect((await generateQuestions('ML Engineer', 'Hard', 3, [], [second, first])).map(question => question.text)).toEqual([third, first, second]);
  });

  test('the round keeps the chosen role and level, and scoring knows what to look for', async () => {
    const { status, sessionId, questions } = await begin({ difficulty: 'Hard' });
    expect(status).toBe(200);
    expect(questions.map(question => question.text).sort()).toEqual(texts('Data Scientist', 'Hard'));
    expect(questions.every(question => question.difficulty === 'Hard' && !question.isAIGenerated)).toBe(true);
    expect(await used()).toBe(2);

    const [word] = questions[0].keyConcepts;
    const { evaluation } = await post(answer, { sessionId, questionIndex: 0, answer: `First I would look at the ${word}, because it matters most here.` });
    expect(evaluation).toMatchObject({ modelUsed: 'unscored', modelAnswerHint: expect.stringContaining(word) });
    expect(evaluation).not.toHaveProperty('score');
  });

  test.each([
    [{ difficulty: 'Hard', count: 5 }, /Only 3 questions like that are ready right now\. Choose 3 questions/],
    [{ role: 'Product Manager' }, /can’t prepare Product Manager questions right now.*Behavioral/],
    [{ role: 'Product Manager', questionType: 'Mixed' }, /can’t prepare Product Manager questions right now.*Behavioral/],
    [{ difficulty: 'Hard', questionType: 'Mixed', count: 10 }, /Only 6 questions like that are ready right now\. Choose 6 questions/],
  ])('too few fitting questions cost nothing and are explained %#', async (settings, message) => {
    const reply = await begin(settings);
    expect(reply).toMatchObject({ status: 503, success: false, message: expect.stringMatching(message) });
    expect(reply.message).toMatch(/didn’t use up an interview/);
    expect(await used()).toBe(1);
    expect(await Session.countDocuments()).toBe(0);
    expect(logWarn).toHaveBeenCalledWith('practice.questions_short', expect.objectContaining({ asked: settings.count || 3 }));
  });

  test('the number it says is ready can really be started', async () => {
    const { status, questions } = await begin({ difficulty: 'Hard', questionType: 'Mixed', count: 6 });
    expect(status).toBe(200);
    expect(questions.filter(isStory)).toHaveLength(3);
    expect(questions.filter(question => !isStory(question)).map(question => question.text).sort()).toEqual(texts('Data Scientist', 'Hard'));
  });
});

test('the AI is asked for the role and level, and extra questions are dropped', async () => {
  writes(written(4));
  const { questions } = await begin({ difficulty: 'Mixed' });
  expect(prompt()).toMatch(/for Data Scientist\.\s+Difficulty: a mix of Easy, Medium and Hard/);
  expect(questions).toHaveLength(3);
  expect(questions.every(question => question.isAIGenerated)).toBe(true);
  expect((await Session.findOne().lean()).answers[0].keyConcepts).toEqual(['join']);
});

test('too few from the AI are filled up with built-in ones for the same role', async () => {
  writes(written(2));
  const { questions } = await begin();
  expect(questions.filter(question => question.isAIGenerated)).toHaveLength(2);
  expect(texts('Data Scientist', 'Medium')).toContain(questions.find(question => !question.isAIGenerated).text);
});

test('a Hard round never takes copies or an easier question from the AI', async () => {
  const easy = { ...written(1)[0], difficulty: 'Easy' };
  writes([easy, easy, { ...easy, text: '  written QUESTION 0 ' }]);
  const { status, questions } = await begin({ difficulty: 'Hard' });
  expect(status).toBe(200);
  expect(questions.map(question => question.text).sort()).toEqual(texts('Data Scientist', 'Hard'));

  // Other capitals or punctuation don't make it a new question, and one from the bank is never repeated.
  const [hard, other] = written(2).map(question => ({ ...question, difficulty: 'Hard' }));
  writes([hard, { ...hard, text: 'Written, question 0' }, other]);
  const round = await generateQuestions('Data Scientist', 'Hard', 3, ['WRITTEN question 1?']);
  expect(round.filter(question => question.isAIGenerated).map(question => question.text)).toEqual(['Written question 0?']);
  expect(new Set(round.map(question => question.text)).size).toBe(3);
});

test('when nothing the AI sent fits and too few are built in, the interview is given back', async () => {
  writes(written(5));
  expect(await begin({ difficulty: 'Hard', count: 5 })).toMatchObject({ status: 503, message: expect.stringMatching(/Only 3 questions/) });
  expect(await used()).toBe(1);
  expect(await Session.countDocuments()).toBe(0);
});

describe('behavioural questions', () => {
  // What the AI has really been seen to do: technical questions, some with "you" in them, that it calls behavioural.
  const mislabelled = ['What is TCP?', 'Define ACID.', 'How do you index a table?', 'Can you define TCP?', 'How would you implement a hash table?', 'Can you explain indexes in SQL?']
    .map(text => ({ ...written(1)[0], text, kind: 'Behavioural', category: 'Teamwork' }));

  test('never come from the AI, whatever it would send', async () => {
    fetch.mockImplementation(async () => Response.json({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(mislabelled) } }], usage: {} }));
    for (const difficulty of [...levels, 'Mixed']) {
      const { status, questions } = await begin({ questionType: 'Behavioural', difficulty, count: 10 });
      expect(status).toBe(200);
      expect(questions).toHaveLength(10);
      for (const question of questions) {
        expect(stories(difficulty)).toContain(question.text);
        expect(question).toMatchObject({ category: 'Behavioural', isAIGenerated: false, keyConcepts: STORY });
        if (difficulty !== 'Mixed') expect(question.difficulty).toBe(difficulty);
      }
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(await used()).toBe(5);
  });

  test('are enough for the longest round at every level, and each asks what the student did', () => {
    for (const level of levels) expect([level, stories(level).length > 10]).toEqual([level, true]);
    const all = stories('Mixed');
    expect(new Set(all).size).toBe(all.length);
    for (const text of all) {
      expect(text).toMatch(/^(Tell me about|Describe|Give an example of|Walk me through|How did you) /);
      expect(text).toMatch(/\byour?\b/);
    }
  });

  test('from the admin go first, also one that never says “you”', async () => {
    const row = (text, fields) => ({ text, role: 'Data Scientist', category: 'Behavioural', difficulty: 'Medium', keyConcepts: [], ...fields });
    await Question.create([row('Describe a disagreement and its outcome.'), row('Describe a deadline that slipped.', { keyConcepts: ['plan'] }), row('Removed.', { isActive: false }), row('Too easy.', { difficulty: 'Easy' }), row('Another job.', { role: 'ML Engineer' })]);
    const { questions } = await begin({ questionType: 'Behavioural', count: 5 });
    const own = questions.filter(question => question._id);
    expect(own.map(({ text, keyConcepts, category }) => [text, keyConcepts, category]).sort()).toEqual([
      ['Describe a deadline that slipped.', ['plan'], 'Behavioural'], ['Describe a disagreement and its outcome.', STORY, 'Behavioural'],
    ]);
    expect(questions.filter(question => !question._id).every(question => stories('Medium').includes(question.text))).toBe(true);
  });

  test('are new ones while there are any, and then the ones from longest ago', async () => {
    const ask = async count => (await begin({ questionType: 'Behavioural', count })).questions.map(question => question.text);
    const all = stories('Medium');
    const first = await ask(5);
    const second = await ask(5);
    expect(first.filter(text => second.includes(text))).toEqual([]);
    expect(logWarn).not.toHaveBeenCalled();

    const third = await ask(10); // only four are left, so six from the first two rounds come back
    expect(all.filter(text => ![...first, ...second].includes(text)).every(text => third.includes(text))).toBe(true);
    expect(first.every(text => third.includes(text))).toBe(true);
    expect(logWarn).toHaveBeenCalledWith('practice.behavioural_bank_short', expect.objectContaining({ asked: 10, repeated: 6 }));
  });
});

test.each([[3, 1], [4, 2], [5, 2], [10, 5]])('a mixed round of %i has %i behavioural questions, and asks the AI only for the others', async (count, behavioural) => {
  // One is behavioural, so it may not take a technical place. The AI's own labels decide only that.
  writes([{ ...written(1)[0], text: 'Tell me about a conflict you solved.', kind: 'Behavioural' }, ...written(6).map(question => ({ ...question, category: 'Databases' }))]);
  const { questions } = await begin({ questionType: 'Mixed', count });
  expect(questions).toHaveLength(count);
  expect(questions.filter(isStory)).toHaveLength(behavioural);
  expect(questions.filter(isStory).every(question => stories('Medium').includes(question.text))).toBe(true);
  expect(questions.filter(question => question.isAIGenerated).every(question => question.category === 'Databases')).toBe(true);
  expect(prompt()).toContain(`Generate ${count - behavioural} UNIQUE technical`);
});

test('technical questions from earlier rounds make way for new ones, and the AI hears about them', async () => {
  const row = i => ({ text: `Bank question ${i}?`, role: 'Data Scientist', category: 'Statistics', difficulty: 'Medium' });
  await Question.create([1, 2, 3].map(row));
  expect((await begin()).questions.every(question => question._id)).toBe(true); // a topic as its label also means technical
  expect(fetch).not.toHaveBeenCalled();

  writes([{ ...written(1)[0], text: 'Bank question 1?' }, ...written(3)]);
  const { questions } = await begin();
  expect(questions.map(question => question.text).sort()).toEqual(['Written question 0?', 'Written question 1?', 'Written question 2?']);
  expect(prompt()).toMatch(/Avoid: .*Bank question 2\?/);
});

test('the bank repeats a question only when nothing else has one', async () => {
  await Question.create([1, 2, 3].map(i => ({ text: `Bank question ${i}?`, role: 'Product Manager', category: 'Technical', difficulty: 'Medium' })));
  isDown(); // and nothing is built in for this job
  const first = await begin({ role: 'Product Manager' });
  const again = await begin({ role: 'Product Manager' });
  expect([first.status, again.status]).toEqual([200, 200]);
  expect(again.questions.map(question => question.text).sort()).toEqual(first.questions.map(question => question.text).sort());
});

test('an older question labelled “Mixed” is only used in a mixed round', async () => {
  await Question.create({ text: 'What kind am I?', role: 'Data Scientist', category: 'Mixed', difficulty: 'Medium' });
  isDown();
  for (const questionType of ['Technical', 'Behavioural']) {
    expect((await begin({ questionType })).questions.map(question => question.text)).not.toContain('What kind am I?');
  }
  expect((await begin({ questionType: 'Mixed' })).questions.map(question => question.text)).toContain('What kind am I?');
});

test('a skipped question is not counted as answered when the round is opened again', async () => {
  const { sessionId } = await begin();
  await post(answer, { sessionId, questionIndex: 0, answer: SKIPPED });
  const { sessions: [open] } = await (await rounds(new Request('https://example.invalid/api?status=in_progress'))).json();
  expect(open).toMatchObject({ answeredCount: 0, totalQuestions: 3 });
  expect(open.questions[0].evaluation.modelUsed).toBe('skipped'); // so the round goes on with the next question
});

test('the question bank is used under either name for a job, and only fills up what is missing', async () => {
  const row = (role, i) => ({ text: `Bank question ${i} for ${role}?`, role, category: 'Technical', difficulty: 'Medium', keyConcepts: ['layout'] });
  await Question.create([row('Frontend Developer', 1), row('Frontend Engineer', 2), row('Data Scientist', 3)]);
  writes(written(1));
  const { questions } = await begin({ role: 'Frontend Developer' });
  expect(questions.map(question => question.text).sort()).toEqual(['Bank question 1 for Frontend Developer?', 'Bank question 2 for Frontend Engineer?', 'Written question 0?']);
  expect(prompt()).toContain('Bank question 1 for Frontend Developer?');
  // One name in new rounds, so averages by role stay together.
  expect((await Session.findOne().lean()).role).toBe('Frontend Engineer');
});
