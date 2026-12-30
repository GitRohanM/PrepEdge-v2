/** @jest-environment node */
// Runs the real AI client against a temporary database; only the network is replaced.
import { GET as health } from '@/app/api/health/route';
import { POST as reportCrash } from '@/app/api/errors/route';
import { connectDB } from '@/lib/db';
import { logError } from '@/lib/logger';
import { RateLimitCounter, ServiceState } from '@/lib/models';
import { noteUse, serviceHealth, watchedFetch } from '@/lib/site/service-health';
import { evaluateAnswer } from '@/services/langchain';
import { withTemporaryDatabase } from '../../test-utils/database';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

withTemporaryDatabase();

// The AI client still plans its next try after a request was given up. That must not keep the test run open.
const later = setTimeout;
global.setTimeout = (...args) => later(...args).unref();

const HOUR = 3600000;
const offered = ids => Response.json({ data: ids.map(id => ({ id })) });
let models, chat;
const listed = () => fetch.mock.calls.filter(([url]) => String(url).endsWith('/models')).length;
beforeEach(() => {
  process.env.GROQ_API_KEY = 'test-only';
  models = async () => offered(['openai/gpt-oss-120b', 'whisper-large-v3']);
  chat = async () => Response.json({ error: { message: 'Limit reached for organization org_secret' } }, { status: 429, headers: { 'retry-after': '0' } });
  fetch.mockReset();
  fetch.mockImplementation((url, options) => String(url).endsWith('/models') ? models(url, options) : chat(url, options));
  connectDB.mockReset();
});
afterEach(() => { delete process.env.GROQ_API_KEY; });

const problems = async now => (await serviceHealth(now)).map(({ problem }) => problem).filter(Boolean);
const open = async () => { const response = await health(); return { code: response.status, ...await response.json() }; };

test('everything is fine on a new site, and Groq is asked once an hour at most', async () => {
  expect(await open()).toMatchObject({ code: 200, status: 'ok', problems: [], demo: false, services: { database: { status: 'ok' }, ai: { status: 'ok', lastSuccess: null }, speech: { status: 'ok' }, pages: { status: 'ok' } } });
  await Promise.all([open(), open(), open()]);
  expect(listed()).toBe(1);
  await serviceHealth(new Date(Date.now() + 61 * 60000));
  expect(listed()).toBe(2);
});

test.each([
  ['a refused key', () => Response.json({}, { status: 401 }), /refused the API key/],
  ['a model that is gone', () => offered(['whisper-large-v3']), /doesn’t offer the model/],
  ['an outage', () => new Response('', { status: 503 }), /has a problem/],
  ['no connection', () => { throw new Error('offline'); }, /didn’t answer/],
])('%s shows before anybody uses the AI, and so does the repair', async (name, answer, message) => {
  const good = models;
  models = async () => answer();
  const broken = await open();
  expect(broken).toMatchObject({ code: 200, status: 'degraded', services: { ai: { status: 'error' }, speech: { status: 'error' } } });
  expect(broken.problems).toEqual([expect.stringMatching(message), expect.stringMatching(message)]);
  models = good;
  expect(await problems()).toHaveLength(2); // not asked again within the minute
  expect(await problems(new Date(Date.now() + 2 * 60000))).toEqual([]);
});

test('a missing key is a problem, and nothing is sent', async () => {
  delete process.env.GROQ_API_KEY;
  expect((await open()).problems[0]).toMatch('GROQ_API_KEY is missing');
  expect(fetch).not.toHaveBeenCalled();
});

test('failed scoring is noticed, forgotten after some hours, and never names our account', async () => {
  await expect(evaluateAnswer('What is TCP?', 'It is a reliable protocol for data.', 'Backend Developer')).rejects.toThrow();
  for (let more = 0; more < 3; more++) await watchedFetch('ai')('https://api.groq.com/openai/v1/chat/completions').catch(() => {});
  const state = await open();
  expect(state.problems).toEqual(['The AI doesn’t work: the limit at Groq is reached.']);
  expect(state.services.ai.lastFailure).toEqual(expect.any(String));
  expect(JSON.stringify([state, await ServiceState.find().lean()])).not.toMatch('org_secret');
  expect(await problems(new Date(Date.now() + 7 * HOUR))).toEqual([]);
});

test('one failure is chance, a success ends the problem, and a request that was our mistake says nothing', async () => {
  const use = watchedFetch('speech');
  const url = 'https://api.groq.com/openai/v1/audio/transcriptions';
  chat = async () => new Response('', { status: 500 });
  await use(url); await use(url);
  expect(await problems()).toEqual([]);
  await use(url);
  expect(await problems()).toEqual(['Turning voice into text doesn’t work: Groq has a problem.']);
  chat = async () => new Response('', { status: 400 });
  await use(url);
  expect(await ServiceState.findById('speech').lean()).toMatchObject({ failures: 3 });
  chat = async () => Response.json({ text: 'Hi' });
  expect(await (await use(url)).json()).toEqual({ text: 'Hi' });
  expect(await problems()).toEqual([]);
  chat = async () => { throw new TypeError('fetch failed'); };
  await expect(use(url)).rejects.toThrow('fetch failed');
});

test('used up requests are a problem until the next day', async () => {
  const DAY = 24 * HOUR;
  await RateLimitCounter.create({ key: 'ai:everyone', bucket: Math.floor(Date.now() / DAY), count: 50, resetAt: new Date(Date.now() + DAY) });
  expect(await problems()).toEqual([expect.stringMatching(/All 50 AI requests/)]);
  await RateLimitCounter.updateOne({ key: 'ai:everyone' }, { $inc: { bucket: -1 } });
  expect(await problems()).toEqual([]);
});

test('a crash in the browser is logged and shown for a few hours', async () => {
  const send = body => reportCrash(new Request('https://example.invalid/api/errors', { method: 'POST', body: JSON.stringify(body) })).then(({ status }) => status);
  expect([await send({}), await send({ page: 'https://evil.example' }), await send({ page: '/a?token=1' }), await send({ page: '/x', message: { $gt: 1 } })]).toEqual([400, 400, 400, 400]);
  expect(await problems()).toEqual([]);
  expect(await send({ page: '/dashboard/history', message: 'x'.repeat(5000), more: 'ignored' })).toBe(204);
  expect(logError).toHaveBeenCalledWith('browser.page_crashed', { page: '/dashboard/history', message: 'x'.repeat(300) });
  expect(await problems()).toEqual([expect.stringMatching(/A page crashed/)]);
  expect(await problems(new Date(Date.now() + 5 * HOUR))).toEqual([]);
});

test('watching never breaks anything, and only a missing database answers with an error', async () => {
  jest.spyOn(ServiceState, 'updateOne').mockRejectedValue(new Error('full'));
  await noteUse('ai');
  expect(await open()).toMatchObject({ code: 200, status: 'degraded', problems: [expect.stringMatching(/can’t be read/)] });
  jest.restoreAllMocks();
  connectDB.mockRejectedValue(new Error('No route'));
  expect(await open()).toMatchObject({ code: 503, status: 'degraded', problems: ['The database can’t be reached.'], services: { database: { status: 'error' } } });
});
