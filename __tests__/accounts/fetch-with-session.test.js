import { fetchWithSession } from '@/lib/fetch-with-session';

const reply = status => ({ status, ok: status < 400 });
const urls = () => fetch.mock.calls.map(([url]) => url);
beforeEach(() => fetch.mockReset());

test('requests that fail together share one renewal, then each is sent once more', async () => {
  let valid = false;
  fetch.mockImplementation(async url => {
    if (url === '/api/auth/refresh') { valid = true; return reply(200); }
    return reply(valid ? 200 : 401);
  });
  const responses = await Promise.all([fetchWithSession('/a'), fetchWithSession('/b', { method: 'POST' })]);
  expect(responses.map(response => response.status)).toEqual([200, 200]);
  expect(urls().filter(url => url === '/api/auth/refresh')).toHaveLength(1);
  expect(fetch).toHaveBeenLastCalledWith('/b', { method: 'POST' });
});

test('a login that cannot be renewed returns the refusal without looping', async () => {
  fetch.mockImplementation(async () => reply(401));
  expect((await fetchWithSession('/a')).status).toBe(401);
  expect(urls()).toEqual(['/a', '/api/auth/refresh']);
});

test.each([['has a problem', async () => reply(503)], ['cannot be reached', async () => { throw new Error('offline'); }]])(
  'when the server %s during the renewal, that is a failed request and not an ended login', async (name, refresh) => {
    fetch.mockImplementation(async url => url === '/api/auth/refresh' ? refresh() : reply(401));
    await expect(fetchWithSession('/a')).rejects.toThrow();
    fetch.mockImplementation(async () => reply(200)); // the next request starts again
    expect((await fetchWithSession('/a')).status).toBe(200);
  });

test('other failures are never repeated', async () => {
  fetch.mockResolvedValue(reply(500));
  await fetchWithSession('/pay', { method: 'POST' });
  expect(urls()).toEqual(['/pay']);
});
