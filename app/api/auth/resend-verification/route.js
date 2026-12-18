import { mailConfigured, sendVerificationEmail } from '@/lib/email';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import crypto from 'crypto';
import { logError } from '@/lib/logger';

export async function POST(request) {
  if (!mailConfigured()) {
    return NextResponse.json({ success: false, message: 'Email delivery is temporarily unavailable. Please try again later.' }, { status: 503 });
  }
  try {
    const { email } = await request.json();
    if (!email) return NextResponse.json({ success: false, message: 'Email required' }, { status: 400 });

    await connectDB();
    const user = await User.findOne({ email }).select('+isVerified +verificationToken +verificationExpires');
    if (!user) return NextResponse.json({ success: true }); // silent — don't reveal if email exists
    if (user.isVerified) return NextResponse.json({ success: true });

    // Generate new token
    const token = crypto.randomBytes(32).toString('hex');
    user.verificationToken   = token;
    user.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
    await user.save({ validateBeforeSave: false });

    await sendVerificationEmail(user.name, user.email, token);

    return NextResponse.json({ success: true });
  } catch (err) {
    logError('auth.resend_verification_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to resend' }, { status: 500 });
  }
}
