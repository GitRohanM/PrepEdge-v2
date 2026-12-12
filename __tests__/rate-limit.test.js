import { applyRateLimit } from '@/lib/rate-limit';

jest.mock('@/lib/db', () => ({
  connectDB: jest.fn().mockResolvedValue(undefined),
}));

const mockFindOneAndUpdate = jest.fn();

jest.mock('@/lib/models', () => ({
  RateLimitCounter: {
    findOneAndUpdate: (...args) => mockFindOneAndUpdate(...args),
  },
}));

describe('applyRateLimit', () => {
  beforeEach(() => {
    mockFindOneAndUpdate.mockReset();
  });

  function mockEntry(count, resetAt = new Date(Date.now() + 60_000)) {
    // findOneAndUpdate(..., ...).lean() — return a chainable
    return {
      lean: jest.fn().mockResolvedValue({ count, resetAt }),
    };
  }

  it('allows the call when under the limit', async () => {
    mockFindOneAndUpdate.mockReturnValue(mockEntry(1));
    const result = await applyRateLimit('test-key', 5, 60_000);
    expect(result.ok).toBe(true);
    expect(result.remaining).toBe(4);
    expect(typeof result.resetAt).toBe('number');
  });

  it('reports remaining quota correctly at the limit', async () => {
    mockFindOneAndUpdate.mockReturnValue(mockEntry(5));
    const result = await applyRateLimit('test-key', 5, 60_000);
    expect(result.ok).toBe(true);
    expect(result.remaining).toBe(0);
  });

  it('blocks the call when over the limit', async () => {
    mockFindOneAndUpdate.mockReturnValue(mockEntry(6));
    const result = await applyRateLimit('test-key', 5, 60_000);
    expect(result.ok).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('uses the same bucket for calls inside the same window', async () => {
    mockFindOneAndUpdate.mockReturnValue(mockEntry(1));
    await applyRateLimit('shared-key', 10, 1_000);
    await applyRateLimit('shared-key', 10, 1_000);

    const firstBucket  = mockFindOneAndUpdate.mock.calls[0][0].bucket;
    const secondBucket = mockFindOneAndUpdate.mock.calls[1][0].bucket;
    // Both calls should land in the same time bucket within the window
    expect(firstBucket).toBe(secondBucket);
  });

  it('namespaces buckets by key', async () => {
    mockFindOneAndUpdate.mockReturnValue(mockEntry(1));
    await applyRateLimit('a', 5, 60_000);
    await applyRateLimit('b', 5, 60_000);

    const keyA = mockFindOneAndUpdate.mock.calls[0][0].key;
    const keyB = mockFindOneAndUpdate.mock.calls[1][0].key;
    expect(keyA).toBe('a');
    expect(keyB).toBe('b');
  });
});
