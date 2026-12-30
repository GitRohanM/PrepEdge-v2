const things = { mock_interviews: 'interview', resume_analysis: 'resume analysis', coach_messages: 'message' };
const plural = (thing, count) => count === 1 ? thing : thing.endsWith('sis') ? thing.slice(0, -2) + 'es' : thing + 's';

/** Says that nothing is left on the Free plan, and when there is more. The counters start again in UTC. */
export function usedUp(feature, limit, period = 'month', now = new Date()) {
  const what = `You’ve used your ${limit} free ${plural(things[feature] || 'use', limit)} for `;
  if (period === 'day') return what + 'today. New ones arrive tomorrow.';
  const name = (month, options) => new Date(Date.UTC(now.getUTCFullYear(), month, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC', ...options });
  return `${what}${name(now.getUTCMonth())}. New ones arrive on ${name(now.getUTCMonth() + 1, { day: 'numeric' })}.`;
}

/** What to tell somebody whose plan doesn't allow this, or null when the server answered something else. */
export function limitReached(response, data) {
  if (response?.status !== 402 || data?.code !== 'UPGRADE_REQUIRED') return null;
  return data.usage?.limit ? usedUp(data.feature, data.usage.limit, data.usage.period) : data.message;
}

/** The number left this month, such as "2 of 5 free interviews left this month", or null when the plan has no limit. */
export function leftText(user, key, feature) {
  const left = user?.planSummary?.left?.[key];
  if (left == null) return null;
  const limit = user.planSummary.limits[key + 'PerMonth'];
  return left ? `${left} of ${limit} free ${plural(things[feature], limit)} left this month.` : usedUp(feature, limit);
}
