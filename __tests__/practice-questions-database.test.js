/** @jest-environment node */
// Runs the real LangChain and Groq client against a temporary database; only the network is replaced.
import { POST as answer } from '@/app/api/interviews/answer/route';
import { GET as rounds } from '@/app/api/interviews/sessions/route';
import { POST as start } from '@/app/api/interviews/start/route';
import { Question, Session, User } from '@/lib/models';
import { currentUsagePeriod } from '@/lib/plans';
import { SKIPPED } from '@/lib/practice-answers';
import { PRACTICE_ROLES } from '@/lib/practice-roles';
import { generateQuestions } from '@/services/langchain';
import { withTemporaryDatabase } from '../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

const levels = ['Easy', 'Medium', 'Hard'];
// Everything built in for one role and level. Only call it while the AI is down.
const texts = async (role, difficulty, questionType = 'Technical') => (await generateQuestions(role, difficulty, 99, [], questionType)).map(question => question.text).sort();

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

beforeEach(async () => {
  process.env.GROQ_API_KEY = 'test-only';
  fetch.mockReset();
  mockUserId = (await User.create({ name: 'Asha', email: 'asha@example.com', usage: { period: currentUsagePeriod(), interviews: 1 } }))._id;
});
afterEach(() => { delete process.env.GROQ_API_KEY; });

describe('when the AI is down', () => {
  beforeEach(isDown);

  test('every role has its own built-in questions for every level', async () => {
    const all = [];
    for (const role of PRACTICE_ROLES) for (const level of levels) {
      const found = await texts(role, level);
      expect([role, level, found.length >= 3]).toEqual([role, level, true]);
      all.push(...found);
    }
    expect(new Set(all).size).toBe(all.length);
    expect(await texts('Frontend Developer', 'Easy')).toEqual(await texts('Frontend Engineer', 'Easy'));
    expect(await texts('Product Manager', 'Easy')).toEqual([]);
    expect(await texts('Product Manager', 'Easy', 'Mixed')).toEqual([]);
    expect(await texts('Product Manager', 'Easy', 'Behavioural')).toHaveLength(10);
  });

  test('a mixed round has both kinds of question, and never one twice', async () => {
    const round = await generateQuestions('ML Engineer', 'Hard', 10, [], 'Mixed');
    expect(new Set(round.map(question => question.text)).size).toBe(10);
    expect(round.filter(question => question.category !== 'Behavioural')).toHaveLength(3);
    const [first, second] = await texts('ML Engineer', 'Hard');
    expect(await generateQuestions('ML Engineer', 'Hard', 9, [first, second], 'Technical')).toHaveLength(1);
  });

  test('the round keeps the chosen role and level, and scoring knows what to look for', async () => {
    const { status, sessionId, questions } = await begin({ difficulty: 'Hard' });
    expect(status).toBe(200);
    expect(questions.map(question => question.text).sort()).toEqual(await texts('Data Scientist', 'Hard'));
    expect(questions.every(question => question.difficulty === 'Hard' && !question.isAIGenerated)).toBe(true);
    expect(await used()).toBe(2);

    const [word] = questions[0].keyConcepts;
    const { evaluation } = await post(answer, { sessionId, questionIndex: 0, answer: `First I would look at the ${word}, because it matters most here.` });
    expect(evaluation).toMatchObject({ modelUsed: 'rule-based-fallback', keywordsMatched: expect.arrayContaining([word]) });
  });

  test.each([
    [{ difficulty: 'Hard', count: 5 }, /Only 3 questions like that are ready right now\. Choose 3 questions/],
    [{ role: 'Product Manager' }, /can’t prepare Product Manager questions right now.*Behavioral/],
  ])('too few fitting questions cost nothing and are explained %#', async (settings, message) => {
    const reply = await begin(settings);
    expect(reply).toMatchObject({ status: 503, success: false, message: expect.stringMatching(message) });
    expect(reply.message).toMatch(/didn’t use up an interview/);
    expect(await used()).toBe(1);
    expect(await Session.countDocuments()).toBe(0);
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
  isDown();
  const builtIn = await texts('Data Scientist', 'Medium');
  expect(questions.map(question => question.isAIGenerated)).toEqual([true, true, false]);
  expect(builtIn).toContain(questions[2].text);
});

test('a Hard round never takes copies or an easier question from the AI', async () => {
  const easy = { ...written(1)[0], difficulty: 'Easy' };
  writes([easy, easy, { ...easy, text: '  written QUESTION 0 ' }]);
  const { status, questions } = await begin({ difficulty: 'Hard' });
  isDown();
  expect(status).toBe(200);
  expect(questions.map(question => question.text).sort()).toEqual(await texts('Data Scientist', 'Hard'));

  // Other capitals or punctuation don't make it a new question, and one from the bank is never repeated.
  const [hard, other] = written(2).map(question => ({ ...question, difficulty: 'Hard' }));
  writes([hard, { ...hard, text: 'Written, question 0' }, other]);
  const round = await generateQuestions('Data Scientist', 'Hard', 3, ['WRITTEN question 1?'], 'Technical');
  expect(round.filter(question => question.isAIGenerated).map(question => question.text)).toEqual(['Written question 0?']);
  expect(new Set(round.map(question => question.text)).size).toBe(3);
});

test('when nothing the AI sent fits and too few are built in, the interview is given back', async () => {
  writes(written(5));
  expect(await begin({ difficulty: 'Hard', count: 5 })).toMatchObject({ status: 503, message: expect.stringMatching(/Only 3 questions/) });
  expect(await used()).toBe(1);
  expect(await Session.countDocuments()).toBe(0);
});

describe('the type of a question from the AI', () => {
  const [base] = written(1);
  const about = (text, fields) => ({ ...base, text, kind: 'Behavioural', category: 'Teamwork', ...fields });
  const fromAI = async (type, list) => {
    writes(list);
    const round = await generateQuestions('Data Scientist', 'Medium', 3, [], type);
    expect(round).toHaveLength(3); // built-in ones fill the rest
    return round.filter(question => question.isAIGenerated).map(({ text, category }) => [text, category]);
  };

  test('technical questions never pass as behavioural ones, whatever they are called', async () => {
    expect(await fromAI('Behavioural', [
      about('What is TCP?', { kind: 'Technical', category: 'Networking' }),
      about('Define ACID.', { category: 'Databases' }), // the wrong kind, and nothing about the student
      about('How do you index a table?', { category: 'Technical' }), // two labels that disagree
    ])).toEqual([]);
  });

  test('real behavioural questions are kept, and get the name the app uses', async () => {
    expect(await fromAI('Behavioural', [
      about('Tell me about a conflict you solved.', { category: 'STAR method' }), about('Describe your proudest project.', { kind: 'behavioral' }), about('What is a join?'),
    ])).toEqual([['Tell me about a conflict you solved.', 'Behavioural'], ['Describe your proudest project.', 'Behavioural']]);
  });

  test('a technical round leaves out behavioural ones and keeps the topics', async () => {
    expect(await fromAI('Technical', [about('Tell me about a conflict you solved.'), about('What is a join?', { kind: 'Technical', category: 'Databases' }), about('What is a view?', { kind: '' })]))
      .toEqual([['What is a join?', 'Databases']]);
  });

  test('a mixed round takes both', async () => {
    expect(await fromAI('Mixed', [about('Tell me about a conflict you solved.'), about('What is a join?', { kind: 'Technical', category: 'Databases' }), about('What is a view?', { category: 'Technical' })]))
      .toEqual([['Tell me about a conflict you solved.', 'Behavioural'], ['What is a join?', 'Databases']]);
  });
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
