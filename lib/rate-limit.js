import { connectDB } from '@/lib/db';
import { RateLimitCounter } from '@/lib/models';

function getBucket(windowMs) {
  return Math.floor(Date.now() / windowMs);
}

export async function applyRateLimit(key, limit, windowMs) {
  if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
    return { ok: true, remaining: limit, resetAt: Date.now() + windowMs };
  }
  await connectDB();

  const bucket = getBucket(windowMs);
  const resetAt = new Date((bucket + 1) * windowMs);

  const entry = await RateLimitCounter.findOneAndUpdate(
    { key, bucket },
    {
      $inc: { count: 1 },
      $setOnInsert: { resetAt },
    },
    {
      returnDocument: 'after',
      upsert: true,
      setDefaultsOnInsert: true,
    }
  ).lean();

  const count = entry?.count || 0;
  if (count > limit) {
    return { ok: false, remaining: 0, resetAt: entry.resetAt.getTime() };
  }

  return {
    ok: true,
    remaining: Math.max(limit - count, 0),
    resetAt: entry.resetAt.getTime(),
  };
}
