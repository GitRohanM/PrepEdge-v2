import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { loginStillValid, verifyAccessToken } from './accounts/auth';
import { connectDB } from './db';
import { refuseInDemo } from './demo/rules';
import { User } from './models';
import { getRequestMeta } from './api';
import { logWarn } from './logger';

export async function requireAuth(request, options = {}) {
  const {
    accountType,
    adminOnly = false,
    includeUser = false,
    requireVerified = false,
    requireActive = true,
  } = options;

  const refused = refuseInDemo(request);
  if (refused) return { error: refused };

  const meta = getRequestMeta(request);
  const cookieStore = await cookies();
  const token =
    cookieStore.get('accessToken')?.value ||
    request.headers.get('authorization')?.replace('Bearer ', '');

  if (!token) {
    logWarn('auth.missing_token', meta);
    return {
      error: NextResponse.json(
        { success: false, message: 'Please log in again.', code: 'NO_TOKEN' },
        { status: 401 }
      ),
    };
  }

  const decoded = verifyAccessToken(token);
  if (!decoded) {
    logWarn('auth.invalid_token', meta);
    return {
      error: NextResponse.json(
        { success: false, message: 'Please log in again.', code: 'TOKEN_EXPIRED' },
        { status: 401 }
      ),
    };
  }

  // A suspension or a password reset must also apply to tokens issued before it.
  const needsProfile = accountType || adminOnly || includeUser || requireVerified;

  await connectDB();
  const found = await User.findById(decoded.id)
    .select('loginsValidFrom demoExpiresAt ' + (needsProfile ? 'name email role accountType isAdmin isVerified isActive companyName currentCompany experience' : 'isActive'))
    .lean();

  if (!found) {
    return { error: NextResponse.json({ success: false, message: 'User not found' }, { status: 404 }) };
  }
  if (!loginStillValid(decoded, found)) {
    logWarn('auth.login_ended', meta);
    return {
      error: NextResponse.json(
        { success: false, message: 'Please log in again.', code: 'TOKEN_EXPIRED' },
        { status: 401 }
      ),
    };
  }
  const { loginsValidFrom, demoExpiresAt, ...user } = found;
  if (requireActive && !user.isActive) {
    return {
      error: NextResponse.json(
        { success: false, message: 'Account has been disabled. Contact support.' },
        { status: 403 }
      ),
    };
  }
  if (requireVerified && !user.isVerified) {
    return {
      error: NextResponse.json(
        { success: false, message: 'Please verify your email before continuing.' },
        { status: 403 }
      ),
    };
  }
  if (adminOnly && !user.isAdmin) {
    return { error: NextResponse.json({ success: false, message: 'Admin only' }, { status: 403 }) };
  }
  if (accountType && user.accountType !== accountType) {
    return {
      error: NextResponse.json(
        { success: false, message: `${accountType} account required` },
        { status: 403 }
      ),
    };
  }

  return needsProfile ? { userId: decoded.id, user } : { userId: decoded.id };
}
