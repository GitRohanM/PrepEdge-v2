import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { logWarn, logError } from '@/lib/logger';

export function jsonError(message, status = 400, extra = {}) {
  return NextResponse.json({ success: false, message, ...extra }, { status });
}

export function getRequestIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

export function getRequestMeta(request) {
  return {
    ip: getRequestIp(request),
    userAgent: request.headers.get('user-agent') || 'unknown',
    path: new URL(request.url).pathname,
  };
}


// ── Sanitize input — strip MongoDB operator injection ──
// Keys starting with $ are removed in sanitizeObject below.
// String values are left intact (passwords may contain $, etc.).
function sanitizeValue(val) {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return val.map(sanitizeValue);
  if (val && typeof val === 'object') return sanitizeObject(val);
  return val;
}
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    // Remove keys starting with $ (MongoDB operators)
    if (typeof k === 'string' && k.startsWith('$')) continue;
    clean[k] = sanitizeValue(v);
  }
  return clean;
}

export async function safeJson(request) {
  try {
    const body = await request.json();
    return sanitizeObject(body);
  } catch {
    return null;
  }
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function clampNumber(value, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}

/**
 * Limits requests to one route. Pass `subject` (a user ID or email) to give each
 * person their own `limit`. The network limit is then looser, because a college or
 * office shares one IP address. Without a subject, `limit` applies to the network.
 */
export async function applyRouteRateLimit(request, key, options) {
  const { subject, limit, windowMs, message, networkLimit = subject ? limit * 20 : limit } = options;
  const meta = getRequestMeta(request);
  const checks = [applyRateLimit(`${key}:${meta.ip}`, networkLimit, windowMs)];
  if (subject) {
    // Hashed so that emails are not stored in the counter collection.
    const id = createHash('sha256').update(String(subject)).digest('hex').slice(0, 32);
    checks.push(applyRateLimit(`${key}:subject:${id}`, limit, windowMs));
  }
  const result = (await Promise.all(checks)).find(check => !check.ok);
  if (!result) return null;

  logWarn('rate_limit.hit', {
    key,
    ...meta,
    resetAt: new Date(result.resetAt).toISOString(),
  });

  const retryAfterSeconds = Math.max(Math.ceil((result.resetAt - Date.now()) / 1000), 1);
  return NextResponse.json(
    {
      success: false,
      message: message || 'Too many requests. Please try again later.',
      retryAfterSeconds,
    },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    }
  );
}

// ── Send Notification ──
export async function sendNotification(userId, type, title, message, data = {}, actionUrl = '') {
  try {
    const { Notification, User } = await import('@/lib/models');
    if (!await User.exists({ _id: userId })) return; // deleted meanwhile
    await Notification.create({
      user: userId,
      type,
      title,
      message,
      data,
      actionUrl,
    });
  } catch (err) {
    logError('notification.create_failed', { message: err.message, userId, type });
  }
}

/** Tells every admin. Nobody else would notice that a student is owed money. */
export async function notifyAdmins(title, message, data, actionUrl) {
  try {
    const { User } = await import('@/lib/models');
    const admins = await User.find({ isAdmin: true, isActive: true }).distinct('_id');
    await Promise.all(admins.map(id => sendNotification(id, 'system', title, message, data, actionUrl)));
  } catch (err) {
    logError('notification.admins_failed', { message: err.message });
  }
}

export { escapeHtml } from './escape-html';

