import { NextResponse } from 'next/server';
import { auth } from '@/lib/accounts/auth-options';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { loginStillValid, setAuthCookies } from '@/lib/accounts/auth';
import { logError, logWarn } from '@/lib/logger';
import { refuseInDemo } from '@/lib/demo/rules';

export async function POST(request) {
  const refused = refuseInDemo(request);
  if (refused) return refused;
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ success: false, message: 'No active OAuth session' }, { status: 401 });
    }

    await connectDB();

    let user = null;
    if (session.user.mongoId) {
      user = await User.findById(session.user.mongoId);
    }
    if (!user && session.user.email) {
      user = await User.findOne({ email: session.user.email });
    }

    if (!user) {
      return NextResponse.json({ success: false, message: 'User not found in database' }, { status: 404 });
    }

    // Reject deactivated accounts — do NOT silently re-activate
    if (user.isActive === false) {
      logWarn('auth.oauth_session_blocked_inactive', { email: user.email });
      return NextResponse.json(
        { success: false, message: 'Account has been disabled. Contact support.' },
        { status: 403 }
      );
    }

    // The provider's cookie lasts longer than ours. One from before a password reset must not open the account again.
    if (!loginStillValid({ at: session.user.loggedInAt }, user)) {
      return NextResponse.json({ success: false, message: 'Please log in again.' }, { status: 401 });
    }

    // OAuth providers verify email ownership; mark verified if not already
    if (!user.isVerified) {
      user.isVerified = true;
    }
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const response = NextResponse.json({
      success: true,
      user: {
        id:          user._id,
        name:        user.name,
        email:       user.email,
        role:        user.role,
        accountType: user.accountType,
        isAdmin:     user.isAdmin,
      },
    });

    setAuthCookies(response, user);
    return response;
  } catch (err) {
    logError('auth.oauth_session_error', { message: err.message });
    return NextResponse.json({ success: false, message: 'We couldn’t log you in right now. Please try again in a few minutes.' }, { status: 500 });
  }
}
