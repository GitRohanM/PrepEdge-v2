/** @jest-environment node */
// Runs the real LangChain and Groq client; only the network is replaced.
jest.mock('@/lib/models', () => ({ CoachMemory: {} }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn() }));

const marks = {
  attemptsQuestion: true,
  score: 82, clarity: 80, depth: 75, relevance: 90, conceptUnderstanding: 85, communicationClarity: 80, realWorldApplication: 70, problemSolvingApproach: 78,
  sentiment: 'Good', feedback: 'Correct and clear.', strengths: ['Accurate'], improvements: ['Add an example.'], keywordsMatched: ['block'], keywordsMissed: [],
  followUpQuestion: 'And flex?', modelAnswerHint: 'Compare all three.', suggestedTopics: ['Layout'],
};
const reply = (content, finish_reason = 'stop') => Response.json({ id: '1', object: 'chat.completion', model: 'x', choices: [{ index: 0, finish_reason, message: { role: 'assistant', content } }], usage: {} });
const answer = '1. Block elements {display: block} start on a new line.\n• <div>, <p> "and" others.';
let evaluateAnswer, fetchMock;

beforeEach(async () => {
  jest.resetModules();
  process.env.GROQ_API_KEY = 'test-only';
  delete process.env.GROQ_MODEL;
  global.fetch = fetchMock = jest.fn();
  ({ evaluateAnswer } = await import('@/services/langchain'));
});
afterEach(() => { delete process.env.GROQ_API_KEY; });
const score = (text = answer) => evaluateAnswer('Block or inline?', text, 'Frontend Engineer', ['block']);

test('the exact reply format is required, and reasoning is kept short', async () => {
  fetchMock.mockResolvedValueOnce(reply(JSON.stringify(marks)));
  expect(await score()).toMatchObject({ score: 82, improvements: ['Add an example'], modelUsed: 'groq/openai/gpt-oss-120b' });
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body).toMatchObject({ reasoning_effort: 'low', response_format: { type: 'json_schema', json_schema: { strict: true } } });
  expect(body.response_format.json_schema.schema.required).toEqual(Object.keys(marks));
  expect(body.response_format.json_schema.schema.additionalProperties).toBe(false);
  expect(body.messages.at(-1).content).toContain(answer);
});

test('a reply that was cut off is asked for once more', async () => {
  fetchMock.mockResolvedValueOnce(reply('{"score": 82, "clar', 'length')).mockResolvedValueOnce(reply(JSON.stringify(marks)));
  expect(await score()).toMatchObject({ score: 82, modelUsed: 'groq/openai/gpt-oss-120b' });
});

test('two bad replies give a labelled estimate', async () => {
  fetchMock.mockImplementation(async () => reply('Sorry', 'stop'));
  expect(await score()).toMatchObject({ modelUsed: 'rule-based-fallback' });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

const nonsense = 'jsdfdsjklfnsdnlkfsdkfnklsdsv sdglkmsk;dks lds;kgms;dlgm s;lkdgjsd;gm';
const zero = { score: 0, clarity: 0, depth: 0, relevance: 0, conceptUnderstanding: 0, communicationClarity: 0, realWorldApplication: 0, problemSolvingApproach: 0, strengths: [] };

test('nonsense gets zero, whatever marks the model gives it', async () => {
  fetchMock.mockResolvedValueOnce(reply(JSON.stringify({ ...marks, attemptsQuestion: false, score: 15 })));
  const result = await score(nonsense);
  expect(result).toMatchObject({ ...zero, modelUsed: 'groq/openai/gpt-oss-120b' });
  expect(result).not.toHaveProperty('attemptsQuestion');
});

test('a wrong but real attempt keeps its low mark', async () => {
  fetchMock.mockResolvedValueOnce(reply(JSON.stringify({ ...marks, score: 15 })));
  expect((await score('Block means the page is blocked.')).score).toBe(15);
});

test('an estimate does not give a short answer a top mark for using the expected words', async () => {
  fetchMock.mockImplementation(async () => reply('Sorry'));
  const thin = 'First I choose a metric and work out the sample size. For example, I show the page to a random half of visitors, because weekends differ.';
  const { score: marks, keywordsMatched } = await evaluateAnswer('Design an A/B test.', thin, 'Data Scientist', ['sample size', 'metric', 'random', 'significance']);
  expect(keywordsMatched).toHaveLength(3);
  expect(marks).toBeLessThan(80);
});

test('an estimate gives nonsense zero too, but not a short real answer', async () => {
  fetchMock.mockImplementation(async () => reply('Sorry'));
  expect(await score(nonsense)).toMatchObject({ ...zero, modelUsed: 'rule-based-fallback' });
  expect((await score('Inline elements sit in a line of text.')).score).toBeGreaterThan(0);
  expect((await score('block, inline, inline-block')).score).toBeGreaterThan(0);
});
