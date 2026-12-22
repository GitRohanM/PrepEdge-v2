import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAccessToken } from './auth';
import { connectDB } from './db';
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

  // A suspension must also apply to tokens issued before the admin action.
  const needsProfile = accountType || adminOnly || includeUser || requireVerified;
  if (!needsProfile && !requireActive) {
    return { userId: decoded.id };
  }

  await connectDB();
  const user = await User.findById(decoded.id)
    .select(needsProfile ? 'name email role accountType isAdmin isVerified isActive companyName currentCompany experience stats' : 'isActive')
    .lean();

  if (!user) {
    return { error: NextResponse.json({ success: false, message: 'User not found' }, { status: 404 }) };
  }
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
