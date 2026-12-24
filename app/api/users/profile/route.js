import { after, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User, JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';
import { deletePhoto } from '@/lib/cloud-photos';
import { parseWithSchema, profileUpdateSchema } from '@/lib/validation';
import { logError } from '@/lib/logger';
import { planSummaryFor } from '@/lib/plans';
import { practiceRole } from '@/lib/practice-roles';

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  try {
    await connectDB();
    const user = await User.findById(auth.userId).lean();
    if (!user) return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });

    user.planSummary = planSummaryFor(user);
    user.role = practiceRole(user.role);

    return NextResponse.json(
      { success: true, user },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    logError('users.profile_get_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to load profile' }, { status: 500 });
  }
}

export async function PUT(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  try {
    await connectDB();

    const body = await safeJson(request);
    if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });

    const parsed = parseWithSchema(profileUpdateSchema, body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.message, issues: parsed.issues },
        { status: 400 }
      );
    }

    // strict() schema already drops unknown keys
    const update = {};
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v !== undefined) update[k] = v;
    }

    const removed = update.profilePhoto === '' && await User.findById(auth.userId).select('profilePhoto').lean();
    const user = await User.findByIdAndUpdate(
      auth.userId,
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!user) return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });

    if (removed?.profilePhoto) after(() => deletePhoto(removed.profilePhoto));

    user.planSummary = planSummaryFor(user);
    user.role = practiceRole(user.role);

    // If a company updated their name, sync it to all their job listings
    if (update.companyName) {
      await JobListing.updateMany(
        { company: auth.userId },
        { $set: { companyName: update.companyName } }
      );
    }

    return NextResponse.json({ success: true, user });
  } catch (err) {
    logError('users.profile_update_failed', { message: err.message, userId: auth.userId });
    return NextResponse.json({ success: false, message: 'Failed to update profile' }, { status: 500 });
  }
}
