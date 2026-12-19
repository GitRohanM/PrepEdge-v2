/**
 * @jest-environment node
 */
import { requireAuth } from '@/lib/middleware';

// Mock dependencies
jest.mock('@/lib/auth', () => ({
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
      require('@/lib/auth').verifyAccessToken.mockReturnValue({ id: 'suspended' });
      require('@/lib/models').User.findById.mockReturnValue({
        select: () => ({ lean: async () => ({ _id: 'suspended', isActive: false }) }),
      });
      const result = await requireAuth(mockRequest);
      expect(result.error.status).toBe(403);
      expect(result.userId).toBeUndefined();
    });

    it('validates token from cookie and loads the user when requested', async () => {
      const mockToken = 'valid-token';
      const mockUser = { _id: 'user123', name: 'Test User', isActive: true };

      mockCookies.get.mockReturnValue({ value: mockToken });
      require('@/lib/auth').verifyAccessToken.mockReturnValue({ id: 'user123' });
      require('@/lib/models').User.findById.mockReturnValue({
        select: () => ({ lean: () => Promise.resolve(mockUser) }),
      });

      const result = await requireAuth(mockRequest, { includeUser: true });

      expect(result.user).toEqual(mockUser);
      expect(result.userId).toBe('user123');
    });
  });
});
