/**
 * Tests focus on the *coach memory persistence* boundary — i.e. the bug that
 * was fixed: getCoachMemory must always read from MongoDB (no in-memory cache)
 * and clearCoachMemory must empty the MongoDB record.
 *
 * The actual LangChain chains are not exercised here because they require a
 * live Groq API key — they are tested via integration when GROQ_API_KEY is set.
 */

const findOneMock      = jest.fn();
const findOneAndUpdate = jest.fn();
const updateOneMock    = jest.fn();

jest.mock('@/lib/models', () => ({
  CoachMemory: {
    findOne:           (...args) => ({ lean: () => findOneMock(...args) }),
    findOneAndUpdate:  (...args) => findOneAndUpdate(...args),
    updateOne:         (...args) => updateOneMock(...args),
  },
}));

jest.mock('@/lib/site/service-health', () => ({ CHAT_MODEL: 'test-model', watchedFetch: jest.fn() }));
jest.mock('@/lib/logger', () => ({
  logError: jest.fn(),
}));

// Mock the constructor so we can assert that memory operations never initialize Groq.
jest.mock('@langchain/groq', () => ({
  ChatGroq: jest.fn().mockImplementation(() => ({})),
}));
jest.mock('@langchain/core/prompts', () => ({
  ChatPromptTemplate: { fromMessages: jest.fn(), fromTemplate: jest.fn() },
}));
jest.mock('@langchain/core/output_parsers', () => ({
  StructuredOutputParser: { fromZodSchema: jest.fn(() => ({ getFormatInstructions: () => '' })) },
}));
jest.mock('@langchain/core/runnables', () => ({
  RunnableSequence: { from: jest.fn() },
  RunnablePassthrough: { assign: jest.fn() },
}));
jest.mock('@langchain/core/messages', () => ({
  HumanMessage:  jest.fn(),
  SystemMessage: jest.fn(),
}));

const { ChatGroq } = require('@langchain/groq');
const { getCoachMemory, clearCoachMemory } = require('@/services/langchain');

test('importing API dependencies does not initialize Groq during a build', () => {
  expect(ChatGroq).not.toHaveBeenCalled();
});

describe('coach memory persistence', () => {
  beforeEach(() => {
    findOneMock.mockReset();
    findOneAndUpdate.mockReset();
    updateOneMock.mockReset();
  });

  it('returns a memory hydrated from the DB', async () => {
    findOneMock.mockResolvedValue({
      summary:  'previous summary',
      messages: [{ role: 'user', content: 'hi' }],
    });

    const mem = await getCoachMemory('user-1');
    expect(mem.summary).toBe('previous summary');
    expect(mem.messages).toHaveLength(1);
  });

  it('returns an empty memory when the DB has nothing for this user', async () => {
    findOneMock.mockResolvedValue(null);
    const mem = await getCoachMemory('user-2');
    expect(mem.summary).toBe('');
    expect(mem.messages).toEqual([]);
  });

  it('does NOT cache memory in process — every call hits the DB', async () => {
    findOneMock.mockResolvedValue(null);
    await getCoachMemory('cache-test');
    await getCoachMemory('cache-test');
    await getCoachMemory('cache-test');
    // The previous (buggy) implementation cached in a Map and would only call
    // findOne once per process. The fix must call it every time.
    expect(findOneMock).toHaveBeenCalledTimes(3);
  });

  it('clearCoachMemory empties the persisted record', async () => {
    updateOneMock.mockResolvedValue({ matchedCount: 1 });
    await clearCoachMemory('user-1');
    // It only ever changes the student's own row, and a new generation ends every reply still being written.
    expect(updateOneMock).toHaveBeenCalledWith({ user: 'user-1' }, { $set: expect.objectContaining({ messages: [], summary: '' }), $inc: { generation: 1, revision: 1 } });
    expect(ChatGroq).not.toHaveBeenCalled();
  });
});


test('built-in technical questions are used when generation is offline', async () => {
  const { generateQuestions } = require('@/services/langchain');
  const questions = await generateQuestions('Frontend Engineer', 'Medium', 3);
  expect(new Set(questions.map(q => q.text)).size).toBe(3);
  for (const question of questions) expect(question).toMatchObject({ difficulty: 'Medium', isAIGenerated: false });
});
