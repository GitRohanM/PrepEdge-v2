import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { hashPassword, User } from '@/lib/models';
import { jsonError, safeJson } from '@/lib/api';
import { hashOfCode } from '@/lib/accounts/email-codes';
import { logError } from '@/lib/logger';
import { parseWithSchema, resetPasswordSchema } from '@/lib/validation';
import { refuseInDemo } from '@/lib/demo/rules';

export async function POST(request) {
  const refused = refuseInDemo(request);
  if (refused) return refused;
  try {
    const parsed = parseWithSchema(resetPasswordSchema, await safeJson(request) || {});
    if (!parsed.success) return jsonError(parsed.message);
    const { token, password } = parsed.data;

    await connectDB();
    const unusedLink = { resetPasswordToken: hashOfCode(token), resetPasswordExpires: { $gt: new Date() } };
    const expired = () => jsonError('Reset link is invalid or has expired', 400, { code: 'EXPIRED' });
    if (!await User.exists(unusedLink)) return expired(); // hashing is slow, so check first

    // The link is used up in the same step that sets the password, so it can only work once.
    const updated = await User.updateOne(unusedLink, {
      // Other devices must log in again. The link came by email, so it also proves that the address is theirs.
      $set: { password: await hashPassword(password), loginsValidFrom: new Date(), isVerified: true },
      $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
    });
    if (!updated.modifiedCount) return expired();

    return NextResponse.json({ success: true, message: 'Password reset successfully! You can now log in.' });
  } catch (err) {
    logError('auth.reset_password_failed', { message: err.message });
    return jsonError('Something went wrong', 500);
  }
}
