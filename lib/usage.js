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

import { connectDB } from './db';
import { User } from './models';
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
 * Atomically increments a usage counter for the *current* period.
 * If the stored period is stale, that bucket is reset first.
 *
 * @param {string} userId
 * @param {'interviews'|'resumeAnalyses'|'coachMessages'} key
 * @returns {Promise<{ period: string, value: number }>}
 */
export async function incrementUsage(userId, key) {
  await connectDB();
  const { field, period } = bucketFor(key);

  if (field === 'usageDay') {
    // Daily bucket: reset all daily counters when the day changes.
    await User.updateOne(
      { _id: userId, 'usageDay.period': { $ne: period } },
      {
        $set: {
          'usageDay.period':        period,
          'usageDay.coachMessages': 0,
        },
      }
    );
  } else {
    // Monthly bucket.
    await User.updateOne(
      { _id: userId, 'usage.period': { $ne: period } },
      {
        $set: {
          'usage.period':         period,
          'usage.interviews':     0,
          'usage.resumeAnalyses': 0,
        },
      }
    );
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId },
    { $inc: { [`${field}.${key}`]: 1 } },
    { new: true, projection: { usage: 1, usageDay: 1 } }
  ).lean();

  return {
    period,
    value: updated?.[field]?.[key] || 1,
  };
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
