import { after, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { clearCoachMemory, coachReply, summariseCoachMemory } from '@/services/langchain';
import { connectDB } from '@/lib/db';
import { User, CoachMemory } from '@/lib/models';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';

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
import { planAllows, getEffectivePlan } from '@/lib/payments/plans';
import { takeAIRequest } from '@/lib/ai/ai-allowance';
import { consumeUsage, releaseUsage } from '@/lib/payments/usage';
import { upgradeRequired } from '@/lib/payments/upgrade-required';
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

  if (typeof message !== 'string' || !message.trim()) {
    return NextResponse.json({ success: false, message: 'Message required' }, { status: 400 });
  }
  if (message.trim().length > 2000) {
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

  const allowance = await takeAIRequest(request, auth.userId);
  if (!allowance.ok) {
    await releaseUsage(auth.userId, 'coachMessages');
    return jsonError(allowance.message + ' This message wasn’t counted.', 429);
  }

  const giveBack = async err => {
    await releaseUsage(auth.userId, 'coachMessages').catch(() => {});
    logError('coach.reply_failed', { message: err.message, userId: auth.userId });
  };

  // Wait for the first words before answering, so that a coach who isn't available still gets a normal error.
  const words = coachReply(message, auth.userId, {
    name:       user?.name,
    role:       user?.role,
    experience: user?.experience,
  }, memoryEnabled);
  let first;
  try {
    first = await words.next();
  } catch (err) {
    await giveBack(err);
    return NextResponse.json({
      success: false,
      message: 'The coach isn’t available right now, so this message wasn’t counted. Please try again in a few minutes.',
    }, { status: 503 });
  }

  // Each line is { text }. The last one is { done } or { error }, so the page knows whether the reply is whole.
  let finished;
  const lines = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      // A student who leaves closes the stream. The reply is still finished and remembered.
      const send = line => { try { controller.enqueue(encoder.encode(JSON.stringify(line) + '\n')); } catch {} };
      finished = (async () => {
        try {
          send({ text: first.value });
          for await (const text of words) send({ text });
          send({ done: true });
          return true;
        } catch (err) {
          await giveBack(err);
          send({ error: err.tooLong ? 'This reply got too long and was cut off, so it wasn’t counted. Try asking about one part at a time.'
            : 'The coach stopped halfway, so this message wasn’t counted. Please try again.' });
          return false;
        } finally {
          try { controller.close(); } catch {}
        }
      })();
    },
  });
  after(async () => {
    if (await finished && memoryEnabled) await summariseCoachMemory(auth.userId);
  });

  return new Response(lines, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no' } });
}
