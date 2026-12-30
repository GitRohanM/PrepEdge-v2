/** @jest-environment node */
// How the day's AI requests are shared, against a temporary database.
import { takeAIRequest } from '@/lib/ai/ai-allowance';
import * as mode from '@/lib/demo/mode';
import { RateLimitCounter } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/demo/mode', () => ({ __esModule: true, DEMO: false }));

withTemporaryDatabase();

const from = ip => new Request('https://example.invalid/api', { headers: { 'x-forwarded-for': ip } });
const limits = (everyone, person) => Object.assign(process.env, { AI_DAILY_LIMIT: String(everyone), AI_DAILY_LIMIT_PER_PERSON: String(person) });
const ask = (person, ip = '10.0.0.1') => takeAIRequest(from(ip), person);
const many = async (times, ...who) => { const all = []; for (let i = 0; i < times; i++) all.push(await ask(...who)); return all; };
const given = all => all.filter(({ ok }) => ok).length;
const total = async () => (await RateLimitCounter.findOne({ key: 'ai:everyone' }).lean())?.count;

afterEach(() => { mode.DEMO = false; delete process.env.AI_DAILY_LIMIT; delete process.env.AI_DAILY_LIMIT_PER_PERSON; });

test('one person gets their part and no more, and is told how much is left', async () => {
  limits(50, 4);
  const all = await many(6, 'asha');
  expect(all.map(({ left }) => left)).toEqual([3, 2, 1, 0, 0, 0]);
  expect(given(all)).toBe(4);
  expect(all.at(-1).message).toMatch(/used today’s AI requests/);
  expect(await total()).toBe(4); // refused requests don't use anything up
  expect((await ask('ravi')).ok).toBe(true);
});

test('the last part of the day is kept for people who are new today', async () => {
  limits(10, 10);
  expect(given(await many(10, 'asha'))).toBe(7);
  const ravi = await many(4, 'ravi');
  expect(given(ravi)).toBe(3);
  expect(ravi.at(-1).message).toMatch(/limit for today/);
  expect((await ask('zoya')).ok).toBe(false); // now it is really empty
  expect(await total()).toBe(10);
});

test('requests that arrive together never go over the limit', async () => {
  limits(5, 3);
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => ask('student' + i % 6)));
  expect(given(all)).toBe(5);
  expect(await total()).toBe(5);
});

test('in the demo, a new account on the same network does not get a new part', async () => {
  mode.DEMO = true;
  expect(given(await many(8, 'one'))).toBe(8);
  expect(await ask('two')).toMatchObject({ ok: false, message: expect.stringContaining('demo') });
  expect((await ask('three', '10.0.0.2')).ok).toBe(true);
  expect(JSON.stringify(await RateLimitCounter.find().lean())).not.toContain('10.0.0');
});

test('yesterday does not count, and a wrong setting falls back to the usual one', async () => {
  limits('many', 2);
  await many(2, 'asha');
  expect((await ask('asha')).ok).toBe(false);
  await RateLimitCounter.updateMany({}, { $inc: { bucket: -1 } });
  expect((await ask('asha')).ok).toBe(true);
});
