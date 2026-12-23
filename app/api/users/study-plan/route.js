import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { generateStudyPlan } from '@/services/langchain';
import { connectDB } from '@/lib/db';
import { Session, User } from '@/lib/models';
import { applyRouteRateLimit } from '@/lib/api';
import { planAllows, getEffectivePlan } from '@/lib/plans';
import { upgradeRequired } from '@/lib/upgrade-required';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  const rateLimitResponse = await applyRouteRateLimit(request, 'ai:study-plan', {
    subject: auth.userId,
    limit: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    windowMs: 60 * 60 * 1000,
    message: 'Study plan generation limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;
  await connectDB();

  const user = await User.findById(auth.userId).lean();

  // Plan gate: study plans are a Pro+ feature.
  if (!planAllows(user || {}, 'studyPlanEnabled')) {
    return upgradeRequired({
      feature:      'study_plan',
      requiredPlan: 'pro',
      currentPlan:  getEffectivePlan(user || {}),
    });
  }

  const { searchParams } = new URL(request.url);
  const checkOnly = searchParams.get('checkOnly') === 'true';
  const forceRegenerate = searchParams.get('regenerate') === 'true';
  const requestedRole = searchParams.get('role');

  const sessions = await Session.find({ user: auth.userId, status: 'completed' })
    .sort({ completedAt: -1 }).limit(5).lean();

  if (checkOnly) {
    return NextResponse.json({
      success: true,
      hasSessions: sessions.length > 0,
      currentRole: user?.role || 'Software Developer',
      hasPlan: !!user?.studyPlan,
      plan: user?.studyPlan || null,
    });
  }

  // If a plan already exists and we are not forcing regeneration or changing role, return it!
  if (user?.studyPlan && !forceRegenerate && !requestedRole) {
    return NextResponse.json({ success: true, plan: user.studyPlan });
  }

  let roleToUse = requestedRole || user?.role || 'Software Developer';

  // If there are no completed sessions, we cannot generate a plan
  if (sessions.length === 0) {
    return NextResponse.json({
      success: false,
      message: 'Complete at least 1 interview session to generate your study plan.',
    });
  }

  // Otherwise update database role if customized and generate new plan
  if (requestedRole) {
    await User.findByIdAndUpdate(auth.userId, { role: requestedRole });
  }

  const plan = await generateStudyPlan(sessions, roleToUse);

  // Cache the generated plan on the User profile
  await User.findByIdAndUpdate(auth.userId, { studyPlan: plan });

  return NextResponse.json({ success: true, plan });
}
