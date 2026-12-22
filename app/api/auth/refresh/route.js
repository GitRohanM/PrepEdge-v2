import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { applyRouteRateLimit, jsonError } from '@/lib/api';
import { setAuthCookies, verifyRefreshToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { logError } from '@/lib/logger';

/**
 * Renews a login that ran out while the page was open. The refresh cookie lasts
 * 14 days and is only ever sent to /api/auth. It stops working if the account is
 * suspended, or if the password was reset after this login.
 */
export async function POST(request) {
  const expired = () => jsonError('Please log in again.', 401);
  try {
    const login = verifyRefreshToken((await cookies()).get('refreshToken')?.value);
    if (!login?.id) return expired();
    const limited = await applyRouteRateLimit(request, 'auth:refresh', {
      subject: login.id, limit: 60, windowMs: 60 * 60 * 1000, message: 'Too many attempts. Please log in again.',
    });
    if (limited) return limited;

    await connectDB();
    const user = await User.findById(login.id).select('isActive loginsValidFrom').lean();
    if (!user?.isActive) return expired();
    // Token times are whole seconds.
    if (user.loginsValidFrom && login.iat < Math.floor(user.loginsValidFrom.getTime() / 1000)) return expired();

    const response = NextResponse.json({ success: true });
    setAuthCookies(response, user._id);
    return response;
  } catch (err) {
    logError('auth.refresh_failed', { message: err.message });
    return jsonError('We couldn’t check your login. Please try again.', 500);
  }
}
