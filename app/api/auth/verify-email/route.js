import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { jsonError } from '@/lib/api';
import { hashOfCode } from '@/lib/accounts/email-codes';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await connectDB();
    const token = new URL(request.url).searchParams.get('token');
    if (!token)
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 400 });

    const user = await User.findOne({ verificationToken: hashOfCode(token) }).select('isVerified verificationExpires').lean();
    if (!user)
      return NextResponse.redirect(new URL('/login?verified=invalid', request.url));
    if (user.isVerified)
      return NextResponse.redirect(new URL('/login?verified=already', request.url));
    if (user.verificationExpires < new Date())
      return NextResponse.redirect(new URL('/login?verified=expired', request.url));

    // The link is kept, because people open it twice and mail scanners open it first. It can do nothing but verify.
    await User.updateOne({ _id: user._id }, { $set: { isVerified: true } });

    return NextResponse.redirect(new URL('/login?verified=true', request.url));
  } catch (err) {
    logError('auth.verify_email_failed', { message: err.message });
    return jsonError('We couldn’t verify your email. Please open the link again in a moment.', 500);
  }
}
