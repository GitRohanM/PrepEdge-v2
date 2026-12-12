import { NextResponse } from 'next/server';
import { PLANS } from './plans';

/**
 * Standard 402 response used by every plan-gated route.
 * The frontend looks for `code: 'UPGRADE_REQUIRED'` and shows an upgrade
 * modal / toast pointing at /dashboard/billing.
 */
export function upgradeRequired({ feature, requiredPlan = 'pro', currentPlan = 'free', usage = null }) {
  return NextResponse.json(
    {
      success: false,
      code:    'UPGRADE_REQUIRED',
      message: `This feature requires the ${PLANS[requiredPlan]?.name || requiredPlan} plan.`,
      feature,
      requiredPlan,
      currentPlan,
      usage,           // { used, limit, remaining } when the gate is a quota, otherwise null
      upgradeUrl: '/dashboard/billing',
    },
    { status: 402 }
  );
}
