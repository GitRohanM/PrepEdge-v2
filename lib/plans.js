/**
 * Single source of truth for the PrepEdge subscription plans.
 *
 * Pricing model: one-time orders for a fixed period (monthly = 30 days,
 * annual = 365 days). When a user pays, their `plan` is set and
 * `planExpiresAt` is pushed forward. When `planExpiresAt` passes, the
 * effective plan silently falls back to `free` on read — we don't run a
 * cron, we evaluate lazily.
 *
 * Annual prices are taken from the existing pricing page so the displayed
 * "Save 20%" stays truthful: pro annual = ₹399 × 12 = ₹4788, elite annual
 * = ₹799 × 12 = ₹9588.
 */

export const PLAN_IDS = ['free', 'pro', 'elite'];

export const PLANS = {
  free: {
    id:    'free',
    name:  'Free',
    price: { monthly: 0, annual: 0 },
    description: 'Perfect for getting started.',
  },
  pro: {
    id:    'pro',
    name:  'Pro',
    price: { monthly: 499, annual: 4788 },
    description: 'For serious job seekers who want the full experience.',
  },
  elite: {
    id:    'elite',
    name:  'Elite',
    price: { monthly: 999, annual: 9588 },
    description: 'Expert guidance for maximum placement success.',
  },
};

/**
 * What each plan unlocks. Limits are *per calendar month* unless noted.
 *  - Infinity = unlimited
 *  - 0        = blocked
 */
export const PLAN_LIMITS = {
  free: {
    interviewsPerMonth:       5,
    resumeAnalysesPerMonth:   3,
    coachMessagesPerDay:      10,
    coachMemoryEnabled:       false,
    studyPlanEnabled:         false,
    advancedAnalyticsEnabled: false,
    expertSessionDiscountPct: 0,
    prioritySupport:          false,
  },
  pro: {
    interviewsPerMonth:       Infinity,
    resumeAnalysesPerMonth:   Infinity,
    coachMessagesPerDay:      Infinity,
    coachMemoryEnabled:       true,
    studyPlanEnabled:         true,
    advancedAnalyticsEnabled: true,
    expertSessionDiscountPct: 0,
    prioritySupport:          false,
  },
  elite: {
    interviewsPerMonth:       Infinity,
    resumeAnalysesPerMonth:   Infinity,
    coachMessagesPerDay:      Infinity,
    coachMemoryEnabled:       true,
    studyPlanEnabled:         true,
    advancedAnalyticsEnabled: true,
    expertSessionDiscountPct: 20,
    prioritySupport:          true,
  },
};

export const PLAN_FEATURES = {
  free: [
    PLAN_LIMITS.free.interviewsPerMonth + ' mock interviews per month',
    PLAN_LIMITS.free.resumeAnalysesPerMonth + ' resume analyses per month',
    PLAN_LIMITS.free.coachMessagesPerDay + ' AI coach messages per day',
    'Feedback on each answer', 'Job board and community', 'Paid sessions with experts',
  ],
  pro: [
    'Unlimited mock interviews', 'Unlimited resume analyses', 'Unlimited AI coach with memory',
    'Personalized study plans', 'Advanced analytics',
  ],
  elite: [
    PLAN_LIMITS.elite.expertSessionDiscountPct + '% off expert sessions', 'Priority support',
  ],
};

/**
 * What a student pays for an expert session, in whole rupees. Rounding favours the student.
 * The server uses this to create the order. The booking page uses it only to show the price.
 */
export function sessionPrice(price, limits) {
  const percent = limits?.expertSessionDiscountPct || 0;
  return percent ? Math.max(1, Math.floor(price * (100 - percent) / 100)) : price;
}

const TIER_RANK = { free: 0, pro: 1, elite: 2 };

/** Number of days a billing cycle covers. */
export function cycleDurationDays(billingCycle) {
  return billingCycle === 'annual' ? 365 : 30;
}

/** Price (in INR rupees, not paise) for a plan + cycle. */
export function priceFor(planId, billingCycle) {
  const plan = PLANS[planId];
  if (!plan) return null;
  const key = billingCycle === 'annual' ? 'annual' : 'monthly';
  return plan.price[key];
}

/**
 * Returns the plan the user is currently entitled to. Considers expiry —
 * if `planExpiresAt` is in the past, the user falls back to `free`.
 */
export function getEffectivePlan(user) {
  if (!user) return 'free';
  const planId = user.plan || 'free';
  if (planId === 'free') return 'free';
  if (user.planStatus === 'cancelled' && !user.planExpiresAt) return 'free';
  if (user.planExpiresAt && new Date(user.planExpiresAt).getTime() < Date.now()) {
    return 'free';
  }
  return PLAN_IDS.includes(planId) ? planId : 'free';
}

/** Limits object for the user's effective plan. */
export function getPlanLimits(user) {
  return PLAN_LIMITS[getEffectivePlan(user)];
}

/** True if the user's effective tier is at least `minPlan`. */
export function planAtLeast(user, minPlan) {
  return TIER_RANK[getEffectivePlan(user)] >= (TIER_RANK[minPlan] ?? 0);
}

/** Whether a single boolean feature is enabled for this user. */
export function planAllows(user, featureKey) {
  const limits = getPlanLimits(user);
  return Boolean(limits[featureKey]);
}

/**
 * The bucket key used to scope monthly usage counters.
 * Format: 'YYYY-MM' in UTC so it rolls over at the same instant for everyone.
 */
export function currentUsagePeriod(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * The bucket key used to scope *daily* usage counters (e.g. coach messages).
 * Format: 'YYYY-MM-DD' in UTC.
 */
export function currentUsageDay(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Public summary of the user's plan, safe to send to the client.
 * Always reflects the *effective* plan (post-expiry), so the dashboard
 * doesn't show "Pro" for a lapsed account.
 */
export function planSummaryFor(user) {
  const effective = getEffectivePlan(user);
  return {
    plan:            effective,
    rawPlan:         user?.plan || 'free',
    name:            PLANS[effective]?.name || 'Free',
    status:          user?.planStatus || 'active',
    billingCycle:    user?.planBillingCycle || null,
    startedAt:       user?.planStartedAt   || null,
    expiresAt:       user?.planExpiresAt   || null,
    autoRenew:       Boolean(user?.planAutoRenew),
    limits:          PLAN_LIMITS[effective],
    isPaid:          effective !== 'free',
    expired:         (user?.plan && user.plan !== 'free' && effective === 'free'),
  };
}
