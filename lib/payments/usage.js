/**
 * Per-user usage counters used to enforce plan quotas.
 *
 * Two buckets live on the User document:
 *   usage     — monthly:  { period: 'YYYY-MM',     interviews, resumeAnalyses }
 *   usageDay  — daily:    { period: 'YYYY-MM-DD',  coachMessages }
 *
 * If the stored period is stale (month or day rolled over), counters are
 * reset in the same atomic update.
 */

import { connectDB } from '../db';
import { User } from '../models';
import { currentUsagePeriod, currentUsageDay, getPlanLimits } from './plans';

// Which counter lives in which bucket.
const DAILY_KEYS   = new Set(['coachMessages']);
const MONTHLY_KEYS = new Set(['interviews', 'resumeAnalyses']);

function bucketFor(key) {
  if (DAILY_KEYS.has(key))   return { field: 'usageDay', period: currentUsageDay() };
  if (MONTHLY_KEYS.has(key)) return { field: 'usage',    period: currentUsagePeriod() };
  throw new Error(`Unknown usage key: ${key}`);
}

/**
 * Checks the plan limit and spends one unit in a single database operation, so
 * parallel requests cannot go over the limit. Call it just before the paid work,
 * and call releaseUsage() if that work fails.
 *
 * @param {object} user  lean user with plan fields and `_id`
 * @param {'interviews'|'resumeAnalyses'|'coachMessages'} key
 * @returns the same shape as checkUsage()
 */
export async function consumeUsage(user, key) {
  await connectDB();
  const { field, period } = bucketFor(key);
  const keys = field === 'usageDay' ? DAILY_KEYS : MONTHLY_KEYS;

  // Start a new day or month at zero. Only the first request in the period matches.
  await User.updateOne(
    { _id: user._id, [`${field}.period`]: { $ne: period } },
    { $set: {
      [`${field}.period`]: period,
      ...Object.fromEntries([...keys].map(name => [`${field}.${name}`, 0])),
    } }
  );

  const { limit } = checkUsage(user, key);
  const updated = await User.findOneAndUpdate(
    { _id: user._id, ...(limit === null ? {} : { [`${field}.${key}`]: { $not: { $gte: limit } } }) },
    { $inc: { [`${field}.${key}`]: 1 } },
    { returnDocument: 'after', projection: { usage: 1, usageDay: 1 } }
  ).lean();

  const used = updated ? updated[field][key] : limit;
  return {
    allowed: Boolean(updated),
    used,
    limit,
    remaining: limit === null ? null : Math.max(0, limit - used),
    period: field === 'usageDay' ? 'day' : 'month',
  };
}

/** Gives back one unit after failed work. Does nothing if the period has rolled over. */
export async function releaseUsage(userId, key) {
  const { field, period } = bucketFor(key);
  await User.updateOne(
    { _id: userId, [`${field}.period`]: period, [`${field}.${key}`]: { $gt: 0 } },
    { $inc: { [`${field}.${key}`]: -1 } }
  );
}

/**
 * Reads the current-period counter without incrementing.
 * Stale period → returns 0 (counters are conceptually reset).
 */
export function getUsage(user, key) {
  if (!user) return 0;
  if (DAILY_KEYS.has(key)) {
    if (!user.usageDay) return 0;
    if (user.usageDay.period !== currentUsageDay()) return 0;
    return Number(user.usageDay[key] || 0);
  }
  if (!user.usage) return 0;
  if (user.usage.period !== currentUsagePeriod()) return 0;
  return Number(user.usage[key] || 0);
}

/**
 * Returns `{ allowed, used, limit, remaining, period }` for the user's plan
 * and the named usage key. `Infinity` limit means unlimited.
 */
export function checkUsage(user, key) {
  const limits = getPlanLimits(user);
  const limitMap = {
    interviews:     limits.interviewsPerMonth,
    resumeAnalyses: limits.resumeAnalysesPerMonth,
    coachMessages:  limits.coachMessagesPerDay,
  };
  const limit = limitMap[key] ?? Infinity;
  const used  = getUsage(user, key);
  const period = DAILY_KEYS.has(key) ? 'day' : 'month';
  return {
    allowed:   used < limit,
    used,
    limit:     limit === Infinity ? null : limit,
    remaining: limit === Infinity ? null : Math.max(0, limit - used),
    period,
  };
}
