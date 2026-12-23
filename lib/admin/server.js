import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { requireAuth } from '@/lib/middleware';
import { AdminEvent, User } from '@/lib/models';
import { jsonError } from '@/lib/api';
import { logError } from '@/lib/logger';
import { DEMO } from '@/lib/demo/mode';

export const objectId = id => typeof id === 'string' && /^[\da-f]{24}$/i.test(id);
export const ok = data => NextResponse.json({ success: true, ...data }, {
  headers: { 'Cache-Control': 'private, no-store' },
});

export function adminRoute(handler) {
  return async function handle(request) {
    try {
      const auth = await requireAuth(request, { adminOnly: true, requireActive: true, includeUser: true });
      if (auth.error) return auth.error;
      await connectDB();
      return await handler(request, auth, new URL(request.url).searchParams);
    } catch (error) {
      logError('admin.request_failed', { method: request.method, type: error.name });
      return jsonError('The admin request could not be completed. Please try again.', 500);
    }
  };
}

/** The accounts an admin sees. Anyone can be admin in the demo, so it never shows its visitors there. */
export const shownUsers = () => DEMO ? { provider: 'demo' } : {};
/** What belongs to those accounts, so that every total on a page is about the same people. */
export const shownRows = async () => DEMO ? { user: { $in: await User.distinct('_id', shownUsers()) } } : {};

export function searchFilter(params, fields) {
  const query = params.get('search')?.trim().slice(0, 100);
  if (!query) return {};
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { $or: fields.map(field => ({ [field]: { $regex: literal, $options: 'i' } })) };
}

export async function pageOf(model, params, filter, fields, sort = { createdAt: -1, _id: -1 }) {
  const limit = Math.min(100, Math.max(1, parseInt(params.get('limit'), 10) || 100));
  const total = await model.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(pages, Math.max(1, parseInt(params.get('page'), 10) || 1));
  const rows = await model.find(filter).select(fields).sort(sort).skip((page - 1) * limit).limit(limit).lean();
  return { rows, pagination: { page, pages, limit, total } };
}

// Only call after the requested change has succeeded. A failed history write
// must not prompt an admin to retry a change that already took effect.
export async function recordChange(auth, area, action, id, label) {
  try {
    await AdminEvent.create({
      actorId: auth.userId, actor: auth.user.name || 'Administrator', area, action,
      targetId: id, target: String(label || id).slice(0, 120),
    });
    return {};
  } catch {
    logError('admin.history_write_failed', { actorId: auth.userId, area, action, targetId: id });
    return { warning: 'Change saved, but the activity log could not be updated.' };
  }
}
