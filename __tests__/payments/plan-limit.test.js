import { leftText, limitReached, usedUp } from '@/lib/payments/plan-limit';
import { planSummaryFor, currentUsagePeriod } from '@/lib/payments/plans';

const refused = (feature, usage) => limitReached({ status: 402 }, { code: 'UPGRADE_REQUIRED', feature, usage, message: 'This feature requires the Pro plan.' });

test('says what is used up and when there is more', () => {
  expect(usedUp('mock_interviews', 5, 'month', new Date('2026-12-24T10:00:00Z'))).toBe('You’ve used your 5 free interviews for December. New ones arrive on 1 January.');
  expect(usedUp('resume_analysis', 3, 'month', new Date('2026-01-31T23:59:00Z'))).toBe('You’ve used your 3 free resume analyses for January. New ones arrive on 1 February.');
  expect(refused('coach_messages', { limit: 10, period: 'day' })).toBe('You’ve used your 10 free messages for today. New ones arrive tomorrow.');
  expect(refused('study_plan', null)).toBe('This feature requires the Pro plan.');
  expect(limitReached({ status: 503 }, { message: 'Busy' })).toBeNull();
});

test('counts what is left this month, and says nothing on a plan without a limit', () => {
  const user = fields => ({ planSummary: planSummaryFor(fields) });
  const usage = { period: currentUsagePeriod(), interviews: 3, resumeAnalyses: 9 };
  expect(leftText(user({ usage }), 'interviews', 'mock_interviews')).toBe('2 of 5 free interviews left this month.');
  expect(leftText(user({ usage }), 'resumeAnalyses', 'resume_analysis')).toMatch(/^You’ve used your 3 free resume analyses/);
  expect(leftText(user({ usage: { ...usage, period: '2020-01' } }), 'interviews', 'mock_interviews')).toMatch(/^5 of 5/);
  expect(leftText(user({ plan: 'pro', planExpiresAt: new Date(Date.now() + 1e6), usage }), 'interviews', 'mock_interviews')).toBeNull();
  expect(leftText(null, 'interviews', 'mock_interviews')).toBeNull();
});
