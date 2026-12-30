import { NextResponse } from 'next/server';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { setAuthCookies } from '@/lib/accounts/auth';
import { connectDB } from '@/lib/db';
import { DEMO, DEMO_ROLES } from '@/lib/demo/mode';
import { enterDemo } from '@/lib/demo/server';
import { logError } from '@/lib/logger';

/** Opens the demo in one role, without a password. It exists only on the demo site. */
export async function POST(request) {
  if (!DEMO) return jsonError('Not found', 404);
  try {
    const role = (await safeJson(request))?.role;
    if (!DEMO_ROLES.some(item => item.role === role)) return jsonError('Choose a role to open.');
    const limited = await applyRouteRateLimit(request, 'auth:demo', { limit: 40, windowMs: 60 * 60 * 1000, message: 'The demo was opened many times from this network. Please try again in an hour.' });
    if (limited) return limited;

    await connectDB();
    const user = await enterDemo(role);
    const response = NextResponse.json({ success: true, user: { isAdmin: Boolean(user.isAdmin), accountType: user.accountType } });
    setAuthCookies(response, user);
    return response;
  } catch (err) {
    logError('demo.enter_failed', { message: err.message });
    return jsonError('The demo couldn’t open. Please try again in a moment.', 500);
  }
}
