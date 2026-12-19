import { NextResponse } from 'next/server';
import { recordChange } from '@/lib/admin/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { applyRouteRateLimit, normalizeEmail } from '@/lib/api';
import { makeAdminSchema, parseWithSchema } from '@/lib/validation';

// POST /api/admin/make-admin
// Body: { email, secret }
// Use this once to make your first admin account
export async function POST(request) {
  try {
    const rateLimitResponse = await applyRouteRateLimit(request, 'admin:make-admin', {
      limit: 3,
      windowMs: 60 * 60 * 1000,
      message: 'Admin bootstrap limit reached. Please try again later.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    const body = await request.json();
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
    const user = await User.findOneAndUpdate(
      { email: normalizeEmail(email) },
      { isAdmin: true },
      { new: false }
    );

    if (!user) {
      return NextResponse.json({ success: false, message: 'User not found. Register first, then call this endpoint.' }, { status: 404 });
    }

    const history = user.isAdmin ? {} : await recordChange({ user: { name: 'Admin setup' } }, 'users', 'Granted admin access', user._id, user.name);
    return NextResponse.json({ success: true, ...history, message: `✅ ${user.name} (${user.email}) is now an admin. Log in normally to access /admin` });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
