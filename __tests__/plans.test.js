/** @jest-environment node */
const {
  PLANS,
  PLAN_LIMITS,
  getEffectivePlan,
  getPlanLimits,
  planAllows,
  planAtLeast,
  priceFor,
  sessionPrice,
  cycleDurationDays,
  currentUsagePeriod,
  currentUsageDay,
  planSummaryFor,
} = require('../lib/plans');
const { getUsage, checkUsage } = require('../lib/usage');

describe('lib/plans pricing', () => {
  test('only Elite gets money off expert sessions, in whole rupees and never free', () => {
    expect(sessionPrice(500, PLAN_LIMITS.elite)).toBe(400);
    expect(sessionPrice(999, PLAN_LIMITS.elite)).toBe(799);
    expect(sessionPrice(1, PLAN_LIMITS.elite)).toBe(1);
    for (const limits of [PLAN_LIMITS.free, PLAN_LIMITS.pro, undefined]) expect(sessionPrice(999, limits)).toBe(999);
  });

  test('Pro and Elite have the documented prices', () => {
    expect(PLANS.pro.price.monthly).toBe(499);
    expect(PLANS.pro.price.annual).toBe(4788);
    expect(PLANS.elite.price.monthly).toBe(999);
    expect(PLANS.elite.price.annual).toBe(9588);
  });

  test('priceFor() picks the right column or returns null for invalid plans', () => {
    expect(priceFor('pro', 'monthly')).toBe(499);
    expect(priceFor('pro', 'annual')).toBe(4788);
    expect(priceFor('elite', 'monthly')).toBe(999);
    expect(priceFor('elite', 'annual')).toBe(9588);
    expect(priceFor('free', 'monthly')).toBe(0);
    expect(priceFor('bogus', 'monthly')).toBeNull();
  });

  test('cycleDurationDays() returns 30 for monthly and 365 for annual', () => {
    expect(cycleDurationDays('monthly')).toBe(30);
    expect(cycleDurationDays('annual')).toBe(365);
    expect(cycleDurationDays('something-weird')).toBe(30);  // safe default
  });

  test('annual price is 20% cheaper than 12 × monthly', () => {
    const proMonthlyTotal   = PLANS.pro.price.monthly   * 12;
    const eliteMonthlyTotal = PLANS.elite.price.monthly * 12;
    expect(PLANS.pro.price.annual).toBeLessThan(proMonthlyTotal);
    expect(PLANS.elite.price.annual).toBeLessThan(eliteMonthlyTotal);
    // Roughly 20% off (allow rounding wiggle)
    expect(PLANS.pro.price.annual / proMonthlyTotal).toBeLessThanOrEqual(0.85);
    expect(PLANS.pro.price.annual / proMonthlyTotal).toBeGreaterThan(0.75);
  });
});

describe('getEffectivePlan() — expiry handling', () => {
  test('returns "free" when user is null/undefined', () => {
    expect(getEffectivePlan(null)).toBe('free');
    expect(getEffectivePlan(undefined)).toBe('free');
    expect(getEffectivePlan({})).toBe('free');
  });

  test('returns "free" when plan field is "free"', () => {
    expect(getEffectivePlan({ plan: 'free' })).toBe('free');
  });

  test('returns the active plan when expiry is in the future', () => {
    const future = new Date(Date.now() + 1000 * 60 * 60 * 24);
    expect(getEffectivePlan({ plan: 'pro',   planExpiresAt: future })).toBe('pro');
    expect(getEffectivePlan({ plan: 'elite', planExpiresAt: future })).toBe('elite');
  });

  test('falls back to "free" when expiry is in the past (lapsed user)', () => {
    const past = new Date(Date.now() - 1000 * 60);
    expect(getEffectivePlan({ plan: 'pro',   planExpiresAt: past })).toBe('free');
    expect(getEffectivePlan({ plan: 'elite', planExpiresAt: past })).toBe('free');
  });

  test('rejects unknown plan ids and falls back to "free"', () => {
    const future = new Date(Date.now() + 1000 * 60 * 60 * 24);
    expect(getEffectivePlan({ plan: 'platinum', planExpiresAt: future })).toBe('free');
  });
});

describe('planAllows() and planAtLeast()', () => {
  const future = new Date(Date.now() + 1000 * 60 * 60 * 24);
  const past   = new Date(Date.now() - 1000 * 60 * 60);

  test('Free users cannot use study plans or coach memory', () => {
    expect(planAllows({ plan: 'free' }, 'studyPlanEnabled')).toBe(false);
    expect(planAllows({ plan: 'free' }, 'coachMemoryEnabled')).toBe(false);
  });

  test('Pro users unlock memory and study plans', () => {
    const u = { plan: 'pro', planExpiresAt: future };
    expect(planAllows(u, 'studyPlanEnabled')).toBe(true);
    expect(planAllows(u, 'coachMemoryEnabled')).toBe(true);
    expect(planAllows(u, 'expertSessionDiscountPct')).toBe(false);
  });

  test('Elite users unlock expert sessions and priority support', () => {
    const u = { plan: 'elite', planExpiresAt: future };
    expect(planAllows(u, 'expertSessionDiscountPct')).toBe(true);
    expect(planAllows(u, 'prioritySupport')).toBe(true);
  });

  test('Lapsed Pro user is treated as Free', () => {
    const u = { plan: 'pro', planExpiresAt: past };
    expect(planAllows(u, 'studyPlanEnabled')).toBe(false);
    expect(planAtLeast(u, 'pro')).toBe(false);
  });

  test('planAtLeast() respects tier ordering', () => {
    const free  = { plan: 'free' };
    const pro   = { plan: 'pro',   planExpiresAt: future };
    const elite = { plan: 'elite', planExpiresAt: future };
    expect(planAtLeast(free,  'free')).toBe(true);
    expect(planAtLeast(free,  'pro')).toBe(false);
    expect(planAtLeast(pro,   'pro')).toBe(true);
    expect(planAtLeast(pro,   'elite')).toBe(false);
    expect(planAtLeast(elite, 'pro')).toBe(true);
    expect(planAtLeast(elite, 'elite')).toBe(true);
  });
});

describe('getPlanLimits() and quota numbers', () => {
  test('Free quotas match the pricing page promise', () => {
    expect(PLAN_LIMITS.free.interviewsPerMonth).toBe(5);
    expect(PLAN_LIMITS.free.resumeAnalysesPerMonth).toBe(3);
    expect(PLAN_LIMITS.free.coachMessagesPerDay).toBe(10);
  });

  test('Pro and Elite have unlimited interviews / resumes / coach messages', () => {
    for (const p of ['pro', 'elite']) {
      expect(PLAN_LIMITS[p].interviewsPerMonth).toBe(Infinity);
      expect(PLAN_LIMITS[p].resumeAnalysesPerMonth).toBe(Infinity);
      expect(PLAN_LIMITS[p].coachMessagesPerDay).toBe(Infinity);
    }
  });

  test('getPlanLimits() returns the limits for the EFFECTIVE plan, not the raw plan', () => {
    const past = new Date(Date.now() - 1000);
    expect(getPlanLimits({ plan: 'pro', planExpiresAt: past }).interviewsPerMonth).toBe(5);
  });
});

describe('currentUsagePeriod() and currentUsageDay()', () => {
  test('currentUsagePeriod returns YYYY-MM in UTC', () => {
    expect(currentUsagePeriod(new Date('2026-04-15T12:00:00Z'))).toBe('2026-04');
  });

  test('currentUsagePeriod rolls over at the UTC month boundary', () => {
    expect(currentUsagePeriod(new Date('2026-04-30T23:59:59Z'))).toBe('2026-04');
    expect(currentUsagePeriod(new Date('2026-05-01T00:00:00Z'))).toBe('2026-05');
  });

  test('currentUsageDay returns YYYY-MM-DD in UTC', () => {
    expect(currentUsageDay(new Date('2026-04-15T12:00:00Z'))).toBe('2026-04-15');
  });

  test('currentUsageDay rolls over at the UTC midnight boundary', () => {
    expect(currentUsageDay(new Date('2026-04-30T23:59:59Z'))).toBe('2026-04-30');
    expect(currentUsageDay(new Date('2026-05-01T00:00:00Z'))).toBe('2026-05-01');
  });
});

describe('checkUsage() — daily vs monthly buckets', () => {
  test('coachMessages reads from the DAILY bucket (today only)', () => {
    const today = currentUsageDay();
    const user = {
      plan: 'free',
      usage:    { period: currentUsagePeriod(), interviews: 0, resumeAnalyses: 0 },
      usageDay: { period: today, coachMessages: 4 },
    };
    expect(getUsage(user, 'coachMessages')).toBe(4);
    const c = checkUsage(user, 'coachMessages');
    expect(c.used).toBe(4);
    expect(c.limit).toBe(10);
    expect(c.remaining).toBe(6);
    expect(c.allowed).toBe(true);
    expect(c.period).toBe('day');
  });

  test('coachMessages from a previous day is treated as 0 (rolled over)', () => {
    const user = {
      plan: 'free',
      usageDay: { period: '1999-01-01', coachMessages: 99 },
    };
    expect(getUsage(user, 'coachMessages')).toBe(0);
    expect(checkUsage(user, 'coachMessages').allowed).toBe(true);
  });

  test('interviews and resumeAnalyses still read from the MONTHLY bucket', () => {
    const user = {
      plan: 'free',
      usage: { period: currentUsagePeriod(), interviews: 5, resumeAnalyses: 3 },
    };
    expect(checkUsage(user, 'interviews').allowed).toBe(false);     // 5/5
    expect(checkUsage(user, 'resumeAnalyses').allowed).toBe(false); // 3/3
    expect(checkUsage(user, 'interviews').period).toBe('month');
  });

  test('Pro user is unlimited on every counter', () => {
    const future = new Date(Date.now() + 1000 * 60 * 60 * 24);
    const user = { plan: 'pro', planExpiresAt: future };
    expect(checkUsage(user, 'interviews').allowed).toBe(true);
    expect(checkUsage(user, 'coachMessages').allowed).toBe(true);
    expect(checkUsage(user, 'coachMessages').limit).toBeNull();
  });
});

describe('planSummaryFor()', () => {
  const future = new Date(Date.now() + 1000 * 60 * 60 * 24);
  const past   = new Date(Date.now() - 1000);

  test('reports the effective plan, not the raw plan', () => {
    const expired = planSummaryFor({ plan: 'pro', planExpiresAt: past });
    expect(expired.plan).toBe('free');
    expect(expired.rawPlan).toBe('pro');
    expect(expired.expired).toBe(true);
    expect(expired.isPaid).toBe(false);
  });

  test('active Pro user is reported as paid', () => {
    const active = planSummaryFor({ plan: 'pro', planExpiresAt: future, planBillingCycle: 'monthly' });
    expect(active.plan).toBe('pro');
    expect(active.name).toBe('Pro');
    expect(active.isPaid).toBe(true);
    expect(active.expired).toBe(false);
    expect(active.billingCycle).toBe('monthly');
  });
});
