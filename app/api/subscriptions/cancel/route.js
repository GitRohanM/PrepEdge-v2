import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { logInfo } from '@/lib/logger';

/**
 * POST /api/subscriptions/cancel
 *
 * Marks the user's plan as `cancelled`. Importantly, this does *not* refund
 * or revoke access immediately — the user keeps the paid features until
 * `planExpiresAt`. After that, getEffectivePlan() naturally falls back to
 * 'free' on read.
 */
export async function POST(request) {
  const auth = await requireAuth(request, { requireActive: true });
  if (auth.error) return auth.error;

  await connectDB();
  const user = await User.findById(auth.userId)
    .select('plan planStatus planExpiresAt')
    .lean();

  if (!user || user.plan === 'free') {
    return NextResponse.json(
      { success: false, message: 'You are not on a paid plan.' },
      { status: 400 }
    );
  }
  if (user.planStatus === 'cancelled') {
    return NextResponse.json({ success: true, alreadyCancelled: true, expiresAt: user.planExpiresAt });
  }

  await User.updateOne(
    { _id: auth.userId },
    { $set: { planStatus: 'cancelled', planAutoRenew: false } }
  );

  logInfo('subscriptions.cancelled', { userId: String(auth.userId), plan: user.plan });

  return NextResponse.json({
    success:   true,
    message:   `Your plan has been cancelled. You'll keep access until ${new Date(user.planExpiresAt).toDateString()}.`,
    expiresAt: user.planExpiresAt,
  });
}
