/** @jest-environment node */
import { POST } from '@/app/api/interviews/transcribe/route';

jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn(async () => ({ userId: 'me' })) }));
jest.mock('@/lib/api', () => ({ applyRouteRateLimit: jest.fn() }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logInfo: jest.fn() }));

const ascii = value => [...value].map(letter => letter.charCodeAt(0));
const starts = {
  webm: [0x1a, 0x45, 0xdf, 0xa3], mp4: [0, 0, 0, 0x1c, ...ascii('ftypiso5')], ogg: ascii('OggS'), flac: ascii('fLaC'),
  wav: [...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WAVE')], mp3: [0xff, 0xfb],
};
const send = (start, type) => {
  const form = new FormData();
  form.append('audio', new File([new Uint8Array(start), new Uint8Array(2048)], 'recording', { type }));
  return POST(new Request('https://example.invalid/api', { method: 'POST', body: form }));
};
const forwarded = () => fetch.mock.calls.at(-1)[1].body.get('file').name;

beforeEach(() => {
  process.env.GROQ_API_KEY = 'test-only';
  fetch.mockReset();
  fetch.mockImplementation(async () => Response.json({ text: ' I used a REST API. ' }));
});
afterEach(() => { delete process.env.GROQ_API_KEY; jest.restoreAllMocks(); });

test.each(Object.keys(starts))('a %s recording is recognised by its contents and sent under the right name', async format => {
  const response = await send(starts[format], 'audio/webm;codecs=opus');
  expect(await response.json()).toMatchObject({ success: true, text: 'I used a REST API.' });
  expect(forwarded()).toBe('recording.' + format);
});

test.each([['audio/aiff', ascii('FORM')], ['audio/webm', ascii('<html>')], ['audio/webm', ascii('%PDF-1.7')]])('something else called %s is refused before it costs anything', async (type, start) => {
  expect((await send(start, type)).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});

test('a service that never replies is given up in time to explain', async () => {
  const stop = new AbortController();
  const timeout = jest.spyOn(AbortSignal, 'timeout').mockReturnValue(stop.signal);
  fetch.mockImplementation((url, { signal }) => new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); stop.abort(new DOMException('Too slow', 'TimeoutError')); }));
  const response = await send(starts.webm, 'audio/webm');
  expect(response.status).toBe(503);
  expect((await response.json()).message).toMatch(/took too long.*type your answer/);
  const { functions } = jest.requireActual('../../vercel.json');
  expect(timeout.mock.calls[0][0]).toBeLessThan(functions['app/api/interviews/transcribe/route.js'].maxDuration * 1000 - 5000);
});
