import { NextResponse } from 'next/server';
import { recordChange } from '@/lib/admin/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { applyRouteRateLimit, jsonError, normalizeEmail, safeJson } from '@/lib/api';
import { logError } from '@/lib/logger';
import { makeAdminSchema, parseWithSchema } from '@/lib/validation';
import { refuseInDemo } from '@/lib/demo/rules';

// POST /api/admin/make-admin
// Body: { email, secret }
// Only for the first admin. Once an active admin exists, access is given in the admin panel.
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

    const { email, secret } = parsed.data;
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
    if (await User.exists({ isAdmin: true, isActive: true })) {
      return jsonError('This site already has an admin. Ask them to give you access in the admin panel.', 409);
    }
    const user = await User.findOneAndUpdate(
      { email: normalizeEmail(email), isVerified: true, isActive: true },
      { isAdmin: true },
      { returnDocument: 'after' }
    );
    if (!user) return jsonError('No verified, active account uses this email. Register and verify it first.', 404);

    const history = await recordChange({ user: { name: 'Admin setup' } }, 'users', 'Granted admin access', user._id, user.name);
    return NextResponse.json({ success: true, ...history, message: `✅ ${user.name} (${user.email}) is now an admin. Log in normally to access /admin` });
  } catch (err) {
    logError('admin.setup_failed', { message: err.message });
    return jsonError('Admin setup failed. Please try again.', 500);
  }
}
