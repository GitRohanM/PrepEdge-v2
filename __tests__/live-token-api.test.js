/** @jest-environment node */
import { POST } from '@/app/api/interviews/live-token/route';
import { requireAuth } from '@/lib/middleware';

jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn() }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));

const original = process.env;
const call = () => POST(new Request('http://test/api/interviews/live-token', { method: 'POST' }));
beforeEach(() => {
  process.env = { ...original, DEEPGRAM_API_KEY: 'secret-key' };
  requireAuth.mockResolvedValue({ userId: 'me' });
  global.fetch = jest.fn(async () => Response.json({ access_token: 'short-pass', expires_in: 30 }));
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { process.env = original; jest.restoreAllMocks(); });

test('a student gets a short pass, never the real key', async () => {
  const response = await call();
  const body = await response.text();
  expect(JSON.parse(body)).toEqual({ success: true, token: 'short-pass' });
  expect(body).not.toContain('secret-key');
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe('https://api.deepgram.com/v1/auth/grant');
  expect(options.headers.Authorization).toBe('Token secret-key');
  expect(JSON.parse(options.body)).toEqual({ ttl_seconds: 30 });
});

test('someone who is not a logged-in student gets nothing', async () => {
  requireAuth.mockResolvedValue({ error: new Response(null, { status: 401 }) });
  expect((await call()).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

test('a missing key or a refusal is reported without details', async () => {
  fetch.mockResolvedValueOnce(Response.json({ err_msg: 'Insufficient permissions.' }, { status: 403 }));
  const refused = await call();
  expect(refused.status).toBe(502);
  const body = await refused.text();
  expect(JSON.parse(body).code).toBe('KEY_NEEDS_MEMBER_PERMISSION');
  expect(body).not.toMatch(/Insufficient|secret-key/);
  fetch.mockResolvedValueOnce(Response.json({}, { status: 401 })).mockRejectedValueOnce(new Error('timeout'));
  expect((await (await call()).json()).code).toBe('KEY_NOT_RECOGNISED');
  expect((await (await call()).json()).code).toBe('NO_ANSWER');
  expect(JSON.stringify(console.error.mock.calls)).not.toContain('secret-key');
  delete process.env.DEEPGRAM_API_KEY;
  expect((await call()).status).toBe(503);
});
