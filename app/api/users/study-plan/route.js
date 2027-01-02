import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { generateStudyPlan } from '@/services/langchain';
import { connectDB } from '@/lib/db';
import { Session, User } from '@/lib/models';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { takeAIRequest } from '@/lib/ai/ai-allowance';
import { aiProblem } from '@/lib/ai/ai-reply';
import { logError } from '@/lib/logger';
import { practiceRole } from '@/lib/practice/practice-roles';
import { taskId } from '@/lib/practice/student-progress';
import { parseWithSchema, studyTaskSchema } from '@/lib/validation';
import { planAllows, getEffectivePlan } from '@/lib/payments/plans';
import { upgradeRequired } from '@/lib/payments/upgrade-required';

const DEFAULT_ROLE = 'Software Developer';
// A round without answers, or whose answers have no score yet, says nothing about what to study.
const scoredRounds = userId => ({ user: userId, status: 'completed', 'summary.answeredQuestions': { $gt: 0 }, 'summary.avgScore': { $ne: null } });

// Study plans are a Pro+ feature.
async function studentWithPlan(userId) {
  const user = await User.findById(userId).select('role studyPlan plan planStatus planExpiresAt').lean() || {};
  const locked = !planAllows(user, 'studyPlanEnabled') && upgradeRequired({ feature: 'study_plan', requiredPlan: 'pro', currentPlan: getEffectivePlan(user) });
  return { user, locked };
}

/** Shows the saved plan. It never makes one, so opening the page costs nothing. */
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();

  const { user, locked } = await studentWithPlan(auth.userId);
  if (locked) return locked;
  return NextResponse.json({
    success: true,
    hasSessions: Boolean(await Session.exists(scoredRounds(auth.userId))),
    currentRole: practiceRole(user.role) || DEFAULT_ROLE,
    plan: user.studyPlan || null,
  });
}

/** Ticks one task off, or takes the tick away. The ticks are part of the plan, so a new plan starts without any. */
export async function PUT(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  const parsed = parseWithSchema(studyTaskSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message);
  const { day, task, text, done } = parsed.data;
  await connectDB();

  const { locked } = await studentWithPlan(auth.userId);
  if (locked) return locked;
  // The same words must still be there. Otherwise an old tab would tick a task of a newer plan.
  const { matchedCount } = await User.updateOne(
    { _id: auth.userId, [`studyPlan.weekPlan.${day}.tasks.${task}`]: text },
    { [done ? '$addToSet' : '$pull']: { 'studyPlan.done': taskId(day, task) } },
  );
  if (!matchedCount) return jsonError('Your plan has changed. Reload the page to see the new one.', 409);
  return NextResponse.json({ success: true });
}

/** Makes a new plan. Only this uses the AI and counts toward the hourly limit. */
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();

  const { user, locked } = await studentWithPlan(auth.userId);
  if (locked) return locked;

  const wanted = (await safeJson(request))?.role;
  const role = typeof wanted === 'string' && wanted.trim() ? practiceRole(wanted.trim().slice(0, 80)) : practiceRole(user.role) || DEFAULT_ROLE;
  const sessions = await Session.find(scoredRounds(auth.userId)).select('role summary').sort({ completedAt: -1 }).limit(5).lean();
  if (!sessions.length) return jsonError('Complete at least 1 interview session to generate your study plan.');

  const limited = await applyRouteRateLimit(request, 'ai:study-plan', {
    subject: auth.userId,
    limit: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    windowMs: 60 * 60 * 1000,
    message: 'Study plan generation limit reached for this hour.',
  });
  if (limited) return limited;

  const allowance = await takeAIRequest(request, auth.userId);
  if (!allowance.ok) return jsonError(allowance.message + ' Your plan and role haven’t changed.', 429);

  let plan;
  try {
    plan = await generateStudyPlan(sessions, role);
  } catch (err) {
    logError('study_plan.create_failed', { message: aiProblem(err), userId: auth.userId });
    return jsonError('The AI isn’t available right now, so your plan and role haven’t changed. Please try again in a few minutes.', 503);
  }

  // The role and its plan are saved together, so they always match.
  await User.updateOne({ _id: auth.userId }, { $set: { role, studyPlan: plan } });
  return NextResponse.json({ success: true, plan });
}
