import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { sendVerificationEmail } from '@/lib/email';
import crypto from 'crypto';
import { logError } from '@/lib/logger';

export async function POST(request) {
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

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
    await sendVerificationEmail(user.email, user.name, `${baseUrl}/api/auth/verify-email?token=${token}`);

    return NextResponse.json({ success: true });
  } catch (err) {
    logError('auth.resend_verification_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to resend' }, { status: 500 });
  }
}
