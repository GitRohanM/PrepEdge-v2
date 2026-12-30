import { mailConfigured, sendVerificationEmail } from '@/lib/email/email';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { newEmailCode } from '@/lib/accounts/email-codes';
import { applyRouteRateLimit, normalizeEmail, safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';
import { refuseInDemo } from '@/lib/demo/rules';

export async function POST(request) {
  const refused = refuseInDemo(request);
  if (refused) return refused;
  if (!mailConfigured()) {
    return NextResponse.json({ success: false, message: 'Email delivery is temporarily unavailable. Please try again later.' }, { status: 503 });
  }
  try {
    const email = normalizeEmail((await safeJson(request))?.email);
    if (!email) return NextResponse.json({ success: false, message: 'Email required' }, { status: 400 });

    const rateLimitResponse = await applyRouteRateLimit(request, 'auth:resend-verification', {
      subject: email, limit: 3, networkLimit: 30, windowMs: 60 * 60 * 1000,
      message: 'Too many verification emails requested. Try again in an hour.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    await connectDB();
    const user = await User.findOne({ email }).select('+isVerified +verificationToken +verificationExpires');
    if (!user) return NextResponse.json({ success: true }); // silent — don't reveal if email exists
    if (user.isVerified) return NextResponse.json({ success: true });

    // Generate new token
    const { code, hash } = newEmailCode();
    user.verificationToken   = hash;
    user.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
    await user.save({ validateBeforeSave: false });

    await sendVerificationEmail(user.name, user.email, code);

    return NextResponse.json({ success: true });
  } catch (err) {
    logError('auth.resend_verification_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to resend' }, { status: 500 });
  }
}
