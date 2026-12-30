/**
 * @jest-environment node
 */
import { requireAuth } from '@/lib/middleware';

// Mock dependencies
jest.mock('@/lib/accounts/auth', () => ({
  ...jest.requireActual('@/lib/accounts/auth'),
  verifyAccessToken: jest.fn()
}));

jest.mock('@/lib/db', () => ({
  connectDB: jest.fn()
}));

jest.mock('@/lib/models', () => ({
  User: {
    findById: jest.fn()
  }
}));

jest.mock('@/lib/logger', () => ({
  logWarn: jest.fn()
}));

// requireAuth reads cookies via next/headers — mock the request scope.
const mockNextCookieStore = { get: jest.fn() };
jest.mock('next/headers', () => ({
  cookies: async () => mockNextCookieStore,
}));

describe('Auth Middleware', () => {
  let mockRequest;
  let mockCookies;

  beforeEach(() => {
    jest.clearAllMocks();
    mockNextCookieStore.get.mockReset();
    mockCookies = mockNextCookieStore;
    mockRequest = {
      url: 'http://localhost/api/test',
      headers: {
        get: jest.fn()
      },
      cookies: mockCookies
    };
  });

  describe('requireAuth', () => {
    it('returns error when no token provided', async () => {
      mockCookies.get.mockReturnValue(undefined);
      mockRequest.headers.get.mockReturnValue(undefined);

      const result = await requireAuth(mockRequest);

      expect(result.error).toBeDefined();
      expect(result.error.status).toBe(401);
    });

    it('blocks a suspended account even with an existing session and no route options', async () => {
      mockCookies.get.mockReturnValue({ value: 'issued-before-suspension' });
      require('@/lib/accounts/auth').verifyAccessToken.mockReturnValue({ id: 'suspended' });
      require('@/lib/models').User.findById.mockReturnValue({
        select: () => ({ lean: async () => ({ _id: 'suspended', isActive: false }) }),
      });
      const result = await requireAuth(mockRequest);
      expect(result.error.status).toBe(403);
      expect(result.userId).toBeUndefined();
    });

    it('refuses a login from before a password reset, but accepts one made after it', async () => {
      const loginsValidFrom = new Date('2026-12-01T10:00:00.500Z');
      const reset = loginsValidFrom.getTime();
      mockCookies.get.mockReturnValue({ value: 'token' });
      require('@/lib/models').User.findById.mockReturnValue({
        select: () => ({ lean: async () => ({ _id: 'user123', isActive: true, loginsValidFrom }) }),
      });
      const check = token => {
        require('@/lib/accounts/auth').verifyAccessToken.mockReturnValue({ id: 'user123', ...token });
        return requireAuth(mockRequest, { includeUser: true });
      };
      const seconds = Math.floor(reset / 1000);
      // The second token was made in the same second as the reset. The last is from an older release.
      for (const old of [{ iat: seconds - 60, at: reset - 60000 }, { iat: seconds, at: reset - 1 }, { iat: seconds - 60 }]) {
        expect((await check(old)).error.status).toBe(401);
      }
      expect((await check({ iat: seconds, at: reset + 1 })).user).toEqual({ _id: 'user123', isActive: true });
      expect((await check({ iat: seconds + 60 })).userId).toBe('user123');
    });

    it('validates token from cookie and loads the user when requested', async () => {
      const mockToken = 'valid-token';
      const mockUser = { _id: 'user123', name: 'Test User', isActive: true };

      mockCookies.get.mockReturnValue({ value: mockToken });
      require('@/lib/accounts/auth').verifyAccessToken.mockReturnValue({ id: 'user123' });
      require('@/lib/models').User.findById.mockReturnValue({
        select: () => ({ lean: () => Promise.resolve(mockUser) }),
      });

      const result = await requireAuth(mockRequest, { includeUser: true });

      expect(result.user).toEqual(mockUser);
      expect(result.userId).toBe('user123');
    });
  });
});
