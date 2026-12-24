import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { companyApproved } from '@/lib/company-approval';
import { planSummaryFor } from '@/lib/plans';
import { practiceRole } from '@/lib/practice-roles';

export async function GET(request) {
  const auth = await requireAuth(request, { requireActive: true, includeUser: true });
  if (auth.error) return auth.error;
  await connectDB();
  const user = await User.findById(auth.userId)
    .select('-password -refreshToken -verificationToken -verificationExpires -__v')
    .lean();
  if (!user) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

  // Attach the *effective* plan summary so the UI can show badges, lock
  // states, and expiry without doing the math itself.
  user.planSummary = planSummaryFor(user);
  user.role = practiceRole(user.role);
  if (user.accountType === 'company') user.isApprovedCompany = await companyApproved(user);

  return NextResponse.json({ success: true, user }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
