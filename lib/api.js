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

export async function applyRouteRateLimit(request, key, { limit, windowMs, message }) {
  const meta = getRequestMeta(request);
  const result = await applyRateLimit(`${key}:${meta.ip}`, limit, windowMs);
  if (result.ok) return null;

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
    const { Notification } = await import('@/lib/models');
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

/** Escape user-supplied strings before embedding in HTML emails or templates */
export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Strip all HTML tags — use before storing user content in plain-text fields */
export function stripHtml(str) {
  return String(str || '').replace(/<[^>]*>/g, '').trim();
}
