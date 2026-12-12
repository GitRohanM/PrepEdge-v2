import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { coachResponse, clearCoachMemory } from '@/services/langchain';
import { connectDB } from '@/lib/db';
import { User, CoachMemory } from '@/lib/models';
import { applyRouteRateLimit, safeJson } from '@/lib/api';

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  await connectDB();
  const existing = await CoachMemory.findOne({ user: auth.userId }).lean();

  return NextResponse.json({
    success: true,
    messages: existing?.messages || []
  });
}
import { planAllows, getEffectivePlan } from '@/lib/plans';
import { checkUsage, incrementUsage } from '@/lib/usage';
import { upgradeRequired } from '@/lib/upgrade-required';

export async function POST(request) {
  const rateLimitResponse = await applyRouteRateLimit(request, 'ai:coach', {
    limit: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    windowMs: 60 * 60 * 1000,
    message: 'AI coach limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;

  const auth = await requireAuth(request, { requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;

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

  // Plan gate: Free = 10 messages/day, no persistent memory.
  // Pro/Elite = unlimited messages + persistent memory across sessions.
  const memoryEnabled = planAllows(user || {}, 'coachMemoryEnabled');
  const usage         = checkUsage(user || {}, 'coachMessages');
  if (!usage.allowed) {
    return upgradeRequired({
      feature:      'coach_messages',
      requiredPlan: 'pro',
      currentPlan:  getEffectivePlan(user || {}),
      usage,
    });
  }

  // For Free users, route through coach memory but immediately clear it
  // afterwards so we don't persist across days.
  const reply = await coachResponse(message, auth.userId, {
    name:       user?.name,
    role:       user?.role,
    experience: user?.experience,
  });

  if (!memoryEnabled) {
    // Free tier: each message stands alone.
    try { await clearCoachMemory(auth.userId); } catch { /* best-effort */ }
  }

  await incrementUsage(auth.userId, 'coachMessages');

  return NextResponse.json({ success: true, reply, memoryEnabled });
}
