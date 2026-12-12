import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await connectDB();
    const token = new URL(request.url).searchParams.get('token');
    if (!token)
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 400 });

    const user = await User.findOne({ verificationToken: token }).select('+verificationToken +verificationExpires +isVerified');
    if (!user)
      return NextResponse.redirect(new URL('/login?verified=invalid', request.url));
    if (user.isVerified)
      return NextResponse.redirect(new URL('/login?verified=already', request.url));
    if (user.verificationExpires < new Date())
      return NextResponse.redirect(new URL('/login?verified=expired', request.url));

    user.isVerified          = true;
    user.verificationToken   = undefined;
    user.verificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    return NextResponse.redirect(new URL('/login?verified=true', request.url));
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
