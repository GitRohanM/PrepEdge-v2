import { mailConfigured, sendPasswordResetEmail } from '@/lib/email/email';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { newEmailCode } from '@/lib/accounts/email-codes';
import { applyRouteRateLimit, safeJson, normalizeEmail } from '@/lib/api';
import { logError } from '@/lib/logger';
import { refuseInDemo } from '@/lib/demo/rules';

export async function POST(request) {
  const refused = refuseInDemo(request);
  if (refused) return refused;
  if (!mailConfigured()) {
    return NextResponse.json({ success: false, message: 'Email delivery is temporarily unavailable. Please try again later.' }, { status: 503 });
  }
  try {
    const body  = await safeJson(request);
    const email = normalizeEmail(body?.email);
    if (!email) return NextResponse.json({ success: false, message: 'Email is required' }, { status: 400 });

    const rateLimitResponse = await applyRouteRateLimit(request, 'auth:forgot-password', {
      subject: email, limit: 3, networkLimit: 30, windowMs: 60 * 60 * 1000,
      message: 'Too many reset requests. Try again in an hour.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    await connectDB();
    const user = await User.findOne({ email });

    // Always return success — don't reveal if email exists
    if (!user) return NextResponse.json({ success: true });

    const { code, hash } = newEmailCode();
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    user.resetPasswordToken   = hash;
    user.resetPasswordExpires = expires;
    await user.save({ validateBeforeSave: false });

    // Keep the same response for registered and unknown addresses.
    await sendPasswordResetEmail(user.name, user.email, code).catch(() => {
      logError('auth.reset_email_failed', {});
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    logError('auth.forgot_password_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Something went wrong' }, { status: 500 });
  }
}
