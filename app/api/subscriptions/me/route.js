import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { connectDB } from '@/lib/db';
import { User, Subscription } from '@/lib/models';
import { planSummaryFor } from '@/lib/plans';
import { checkUsage } from '@/lib/usage';

/**
 * GET /api/subscriptions/me
 * Returns the caller's current plan + recent payment history.
 */
export async function GET(request) {
  const auth = await requireAuth(request, { requireActive: true });
  if (auth.error) return auth.error;

  await connectDB();
  const user = await User.findById(auth.userId)
    .select('plan planStatus planBillingCycle planStartedAt planExpiresAt planAutoRenew usage usageDay')
    .lean();

  const history = await Subscription.find({ user: auth.userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .select('plan billingCycle amount currency status startedAt expiresAt paidAt razorpayOrderId razorpayPaymentId refunds.amount createdAt')
    .lean();

  const summary = planSummaryFor(user || {});

  return NextResponse.json({
    success: true,
    plan:    summary,
    usage: {
      interviews:     checkUsage(user || {}, 'interviews'),
      resumeAnalyses: checkUsage(user || {}, 'resumeAnalyses'),
      coachMessages:  checkUsage(user || {}, 'coachMessages'),
    },
    history: history.map(({ refunds = [], ...row }) => ({
      ...row, refundedAmount: refunds.reduce((sum, refund) => sum + refund.amount, 0) / 100,
    })),
  });
}
