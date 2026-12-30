import { createHash } from 'crypto';
import { getRequestIp } from '../api';
import { connectDB } from '../db';
import { DEMO } from '../demo/mode';
import { RateLimitCounter } from '../models';

/*
 * The AI's free plan has one small allowance a day for everybody. Without limits of our own, the first eager visitor
 * uses it up and the next one gets no scores. The live site and the demo share the plan but not a database, so each
 * site counts its own half. On a bigger plan, raise the two settings.
 */
const DAY = 86400000;
const FIRST_FEW = 3;     // enough for a first answer, a second try and one more
const FOR_NEWCOMERS = 0.3; // the part of the day's allowance that only somebody's first few requests may use

const setting = (name, usual) => {
  const value = Number(process.env[name]?.trim() || NaN);
  return Number.isInteger(value) && value >= 0 ? value : usual;
};
const daily = () => ({ everyone: setting('AI_DAILY_LIMIT', 50), person: setting('AI_DAILY_LIMIT_PER_PERSON', DEMO ? 8 : 20) });

/** Adds one and returns the new count, or null when `limit` is reached. A refused request changes nothing. */
async function take(key, limit) {
  if (limit < 1) return null;
  const bucket = Math.floor(Date.now() / DAY);
  const add = upsert => RateLimitCounter.findOneAndUpdate(
    { key, bucket, count: { $lt: limit } },
    { $inc: { count: 1 }, $setOnInsert: { resetAt: new Date((bucket + 1) * DAY) } },
    { returnDocument: 'after', upsert },
  ).lean();
  try {
    return (await add(true)).count;
  } catch (err) {
    if (err.code !== 11000) throw err;
    // The day's row exists: it is full, or another request made it a moment ago.
    return (await add(false))?.count ?? null;
  }
}

/** How many of today's requests are gone. */
export async function aiRequestsToday() {
  const row = await RateLimitCounter.findOne({ key: 'ai:everyone', bucket: Math.floor(Date.now() / DAY) }).select('count').lean();
  return { used: row?.count || 0, limit: daily().everyone };
}

/**
 * Ask this before every request to the language model. Returns { ok, left } or { ok: false, left: 0, message }.
 * In the demo a person is a network, because every click on "Student" makes a new account there.
 */
export async function takeAIRequest(request, userId) {
  // Like the other limits, it is off while developing.
  if (!['production', 'test'].includes(process.env.NODE_ENV)) return { ok: true, left: null };
  await connectDB();
  const { everyone, person } = daily();
  // Hashed, so that no address is stored in the counters.
  const own = 'ai:person:' + createHash('sha256').update(DEMO ? getRequestIp(request) : String(userId)).digest('hex').slice(0, 32);

  const mine = await take(own, person);
  if (mine === null) {
    return { ok: false, left: 0, message: DEMO
      ? 'You’ve used today’s AI requests for this demo. It’s small and shared, so everybody gets a part. History has example answers with feedback.'
      : 'You’ve used today’s AI requests. You get new ones tomorrow.' };
  }
  const limit = mine > FIRST_FEW ? Math.floor(everyone * (1 - FOR_NEWCOMERS)) : everyone;
  const all = await take('ai:everyone', limit);
  if (all === null) {
    await RateLimitCounter.updateOne({ key: own, bucket: Math.floor(Date.now() / DAY) }, { $inc: { count: -1 } });
    return { ok: false, left: 0, message: 'The AI has reached its limit for today. ' + (DEMO ? 'History has example answers with feedback.' : 'It starts again tomorrow.') };
  }
  return { ok: true, left: Math.min(person - mine, limit - all) };
}
