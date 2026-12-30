import { after, NextResponse } from 'next/server';
import { applyRouteRateLimit, jsonError, normalizeEmail, safeJson } from '@/lib/api';
import { clearAuthCookies, setAuthCookies } from '@/lib/accounts/auth';
import { deletePhoto } from '@/lib/accounts/cloud-photos';
import { connectDB } from '@/lib/db';
import { deleteAccount, deletionBlocked } from '@/lib/accounts/delete-account';
import { sendAccountDeletedEmail, sendPasswordChangedEmail } from '@/lib/email/email';
import { logError, logInfo } from '@/lib/logger';
import { requireAuth } from '@/lib/middleware';
import { hashPassword, User } from '@/lib/models';
import { changePasswordSchema, parseWithSchema } from '@/lib/validation';

const account = userId => User.findById(userId).select('+password provider email isAdmin');
const wrongPassword = () => jsonError('That isn’t your current password.', 403);

// Both changes below ask for the password, so together they allow only a few guesses.
const tooMany = (request, userId) => applyRouteRateLimit(request, 'users:account', {
  subject: userId, limit: 10, windowMs: 60 * 60 * 1000, message: 'Too many tries. Please wait an hour and try again.',
});

/** The change is saved already, so a problem with the email must not look like a failure. */
const tell = send => after(() => send().catch(err => logError('users.account_email_failed', { message: err.message })));

/** How this person logs in, and what stops them from deleting their account right now. */
export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  try {
    await connectDB();
    const user = await account(auth.userId).lean();
    if (!user) return jsonError('User not found', 404);
    return NextResponse.json(
      { success: true, hasPassword: Boolean(user.password), provider: user.provider, blocked: await deletionBlocked(user) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    logError('users.account_failed', { message: err.message, userId: auth.userId });
    return jsonError('We couldn’t load your account settings.', 500);
  }
}

/** Changes the password. Every other device has to log in again. */
export async function PUT(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  try {
    const parsed = parseWithSchema(changePasswordSchema, await safeJson(request));
    if (!parsed.success) return jsonError(parsed.message);
    const { currentPassword, password } = parsed.data;
    const limited = await tooMany(request, auth.userId);
    if (limited) return limited;

    await connectDB();
    const user = await account(auth.userId);
    if (!user?.password) return jsonError('Your account has no password yet. Use “Forgot password” on the login page to choose one.', 409);
    if (!await user.matchPassword(currentPassword)) return wrongPassword();
    if (currentPassword === password) return jsonError('Choose a password that is different from your current one.');

    // The old password is part of the filter, so of two changes at once only the first is saved. An open reset link stops working too.
    const changed = await User.findOneAndUpdate({ _id: user._id, password: user.password }, {
      $set: { password: await hashPassword(password), loginsValidFrom: new Date() },
      $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
    }, { returnDocument: 'after' }).select('name email loginsValidFrom').lean();
    if (!changed) return jsonError('Your password was changed somewhere else a moment ago. Please log in again.', 409);

    tell(() => sendPasswordChangedEmail(changed.name, changed.email));
    logInfo('users.password_changed', { userId: auth.userId });
    const response = NextResponse.json({ success: true });
    setAuthCookies(response, changed); // this device stays logged in
    return response;
  } catch (err) {
    logError('users.password_change_failed', { message: err.message, userId: auth.userId });
    return jsonError('We couldn’t change your password. Please try again.', 500);
  }
}

/** Deletes the account for good. Somebody who logs in with Google or GitHub has no password, and types their email instead. */
export async function DELETE(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  try {
    const { password, email } = await safeJson(request) || {};
    const limited = await tooMany(request, auth.userId);
    if (limited) return limited;

    await connectDB();
    const user = await account(auth.userId);
    if (!user) return jsonError('This account is already deleted.', 404);
    if (user.password) {
      if (typeof password !== 'string' || !await user.matchPassword(password)) return wrongPassword();
    } else if (normalizeEmail(email) !== user.email) return jsonError('That isn’t the email address of this account.', 403);

    const { refused, deleted } = await deleteAccount(user._id);
    if (refused) return jsonError(refused, 409);
    after(() => deletePhoto(deleted.profilePhoto));
    tell(() => sendAccountDeletedEmail(deleted.name, deleted.email));
    logInfo('users.account_deleted', { userId: auth.userId });
    return await clearAuthCookies(NextResponse.json({ success: true }));
  } catch (err) {
    logError('users.account_delete_failed', { message: err.message, userId: auth.userId });
    return jsonError('We couldn’t delete your account. Nothing was changed. Please try again.', 500);
  }
}
