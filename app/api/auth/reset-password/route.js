import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';

export async function POST(request) {
  try {
    const { token, password } = await safeJson(request) || {};
    if (!token || !password) return NextResponse.json({ success: false, message: 'Token and password required' }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ success: false, message: 'Password must be at least 8 characters' }, { status: 400 });
    if (!/[A-Z]/.test(password)) return NextResponse.json({ success: false, message: 'Password must contain at least one uppercase letter' }, { status: 400 });
    if (!/[a-z]/.test(password)) return NextResponse.json({ success: false, message: 'Password must contain at least one lowercase letter' }, { status: 400 });
    if (!/[0-9]/.test(password)) return NextResponse.json({ success: false, message: 'Password must contain at least one number' }, { status: 400 });
    if (!/[^A-Za-z0-9]/.test(password)) return NextResponse.json({ success: false, message: 'Password must contain at least one special character (!@#$%^&* etc.)' }, { status: 400 });

    await connectDB();
    const user = await User.findOne({
      resetPasswordToken:   token,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires +password');

    if (!user) return NextResponse.json({ success: false, message: 'Reset link is invalid or has expired', code: 'EXPIRED' }, { status: 400 });

    user.password             = password;
    user.resetPasswordToken   = undefined;
    user.resetPasswordExpires = undefined;
    user.loginsValidFrom      = new Date(); // other devices must log in with the new password
    await user.save();

    return NextResponse.json({ success: true, message: 'Password reset successfully! You can now log in.' });
  } catch (err) {
    logError('auth.reset_password_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Something went wrong' }, { status: 500 });
  }
}
