import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { setAuthCookies } from '@/lib/auth';
import { applyRouteRateLimit, getRequestMeta, isValidEmail, normalizeEmail, safeJson } from '@/lib/api';
import { logInfo, logWarn, logError } from '@/lib/logger';
import { loginSchema, parseWithSchema } from '@/lib/validation';

export async function POST(request) {
  try {
    const rateLimitResponse = await applyRouteRateLimit(request, 'auth:login', {
      limit: 10,
      windowMs: 60 * 60 * 1000,
      message: 'Too many login attempts. Please try again later.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    await connectDB();
    const body = await safeJson(request);
    const parsed = parseWithSchema(loginSchema, body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.message, issues: parsed.issues },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const password = String(parsed.data.password || '');
    if (!email || !password)
      return NextResponse.json({ success: false, message: 'Email and password required' }, { status: 400 });
    if (!isValidEmail(email))
      return NextResponse.json({ success: false, message: 'Enter a valid email address' }, { status: 400 });

    const user = await User.findOne({ email }).select('+password +isVerified');
    if (!user?.password || !(await user.matchPassword(password))) {
      logWarn('auth.login_failed', { ...getRequestMeta(request), email });
      return NextResponse.json({ success: false, message: 'Invalid email or password' }, { status: 401 });
    }

    // Block unverified users
    if (!user.isVerified) {
      return NextResponse.json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email before logging in. Check your inbox for the verification link.',
      }, { status: 403 });
    }

    if (!user.isActive)
      return NextResponse.json({ success: false, message: 'Account has been disabled. Contact support.' }, { status: 403 });

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const response = NextResponse.json({
      success: true,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, stats: user.stats, isAdmin: user.isAdmin, accountType: user.accountType },
    });
    setAuthCookies(response, user._id);
    logInfo('auth.login_success', { ...getRequestMeta(request), userId: user._id.toString(), accountType: user.accountType });
    return response;
  } catch (err) {
    logError('auth.login_error', { ...getRequestMeta(request), message: err.message });
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
