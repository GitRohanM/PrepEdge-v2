import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { coachResponse, clearCoachMemory } from '@/services/langchain';
import { connectDB } from '@/lib/db';
import { User, CoachMemory } from '@/lib/models';
import { applyRouteRateLimit, safeJson } from '@/lib/api';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  await connectDB();
  // A conversation from a paid plan that has ended stays saved, but is only used and shown on a paid plan.
  const user = await User.findById(auth.userId).select('plan planStatus planExpiresAt').lean();
  const existing = planAllows(user, 'coachMemoryEnabled') && await CoachMemory.findOne({ user: auth.userId }).lean();

  return NextResponse.json({
    success: true,
    messages: existing?.messages || []
  });
}
import { planAllows, getEffectivePlan } from '@/lib/plans';
import { consumeUsage, releaseUsage } from '@/lib/usage';
import { upgradeRequired } from '@/lib/upgrade-required';
import { logError } from '@/lib/logger';

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  const rateLimitResponse = await applyRouteRateLimit(request, 'ai:coach', {
    subject: auth.userId,
    limit: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    windowMs: 60 * 60 * 1000,
    message: 'AI coach limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;

  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  const { message, clearMemory } = body;

  if (clearMemory) {
    await clearCoachMemory(auth.userId);
    return NextResponse.json({ success: true, reply: 'Memory cleared! Starting fresh 🧠' });
  }

  if (!message?.trim()) {
    return NextResponse.json({ success: false, message: 'Message required' }, { status: 400 });
  }
  if (String(message).trim().length > 2000) {
    return NextResponse.json({ success: false, message: 'Message is too long' }, { status: 400 });
  }

  await connectDB();
  const user = await User.findById(auth.userId).lean();

  // Plan gate: Free = 10 messages/day, and each message stands alone.
  // Pro/Elite = unlimited messages + persistent memory across sessions.
  const memoryEnabled = planAllows(user || {}, 'coachMemoryEnabled');
  const usage         = await consumeUsage(user, 'coachMessages');
  if (!usage.allowed) {
    return upgradeRequired({
      feature:      'coach_messages',
      requiredPlan: 'pro',
      currentPlan:  getEffectivePlan(user || {}),
      usage,
    });
  }

  let reply;
  try {
    reply = await coachResponse(message, auth.userId, {
      name:       user?.name,
      role:       user?.role,
      experience: user?.experience,
    }, memoryEnabled);
  } catch (err) {
    await releaseUsage(auth.userId, 'coachMessages').catch(() => {});
    logError('coach.reply_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({
      success: false,
      message: 'The coach isn’t available right now, so this message wasn’t counted. Please try again in a few minutes.',
    }, { status: 503 });
  }

  return NextResponse.json({ success: true, reply, memoryEnabled });
}
