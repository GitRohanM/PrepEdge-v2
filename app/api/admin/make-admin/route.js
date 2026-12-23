import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { AdminEvent, AdminSetup, User } from '@/lib/models';
import { applyRouteRateLimit, jsonError, normalizeEmail, safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';
import { makeAdminSchema, parseWithSchema } from '@/lib/validation';
import { refuseInDemo } from '@/lib/demo/rules';
import { transaction } from '@/lib/transaction';

/**
 * Gives one account admin access and records it, both or neither. Every successful call writes to the
 * same setup row, so of two calls at the same moment the second starts again and finds the first admin.
 */
const grantFirstAdmin = (email, recover) => transaction(async session => {
  const admins = await User.find({ isAdmin: true }).select('isActive').session(session).lean();
  if (admins.some(admin => admin.isActive)) {
    return { refused: ['This site already has an admin. Ask them to give you access in the admin panel.', 409] };
  }
  const setUpBefore = admins.length > 0 || await AdminSetup.exists({ _id: 'first-admin' }).session(session);
  if (setUpBefore && !recover) {
    return { refused: ['This site has had an admin, but none is active now. To give this account access, send the request again with "recover": true.', 409] };
  }
  const user = await User.findOneAndUpdate(
    { email, isVerified: true, isActive: true }, { $set: { isAdmin: true } }, { returnDocument: 'after', session }
  ).select('name email').lean();
  if (!user) return { refused: ['No verified, active account uses this email. Register and verify it first.', 404] };

  await AdminSetup.updateOne({ _id: 'first-admin' }, { $inc: { grants: 1 } }, { upsert: true, session });
  // Unlike other history, this must be saved. Without it, nobody is made admin.
  await AdminEvent.create([{
    actor: 'Admin setup', area: 'users', action: setUpBefore ? 'Restored admin access' : 'Granted admin access',
    targetId: user._id, target: user.name.slice(0, 120),
  }], { session });
  return { user };
});

// POST /api/admin/make-admin
// Body: { email, secret, recover? }
// Only while the site has no active admin. After that, access is given in the admin panel.
export async function POST(request) {
  const refused = refuseInDemo(request);
  if (refused) return refused;
  try {
    const rateLimitResponse = await applyRouteRateLimit(request, 'admin:make-admin', {
      limit: 3,
      windowMs: 60 * 60 * 1000,
      message: 'Admin bootstrap limit reached. Please try again later.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    const body = await safeJson(request) || {};
    const parsed = parseWithSchema(makeAdminSchema, body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.message, issues: parsed.issues },
        { status: 400 }
      );
    }

    const { email, secret, recover } = parsed.data;
    const ADMIN_SECRET = process.env.ADMIN_SECRET;

    if (!ADMIN_SECRET) {
      return NextResponse.json(
        { success: false, message: 'ADMIN_SECRET is not configured on the server.' },
        { status: 503 }
      );
    }

    if (secret !== ADMIN_SECRET) {
      return NextResponse.json({ success: false, message: 'Invalid secret key' }, { status: 403 });
    }

    await connectDB();
    const { user, refused: reason } = await grantFirstAdmin(normalizeEmail(email), recover);
    if (reason) return jsonError(...reason);
    return NextResponse.json({ success: true, message: `✅ ${user.name} (${user.email}) is now an admin. Log in normally to access /admin` });
  } catch (err) {
    logError('admin.setup_failed', { message: err.message });
    return jsonError('Admin setup failed. Please try again.', 500);
  }
}
