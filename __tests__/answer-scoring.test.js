/** @jest-environment node */
// Runs the real LangChain and Groq client; only the network is replaced.
jest.mock('@/lib/models', () => ({ CoachMemory: {} }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn() }));

const marks = {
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
const score = () => evaluateAnswer('Block or inline?', answer, 'Frontend Engineer', ['block']);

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
