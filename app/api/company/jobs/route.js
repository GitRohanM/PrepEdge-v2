import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing, User } from '@/lib/models';
import { companyApproved } from '@/lib/hiring/company-approval';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { jobListingSchema, parseWithSchema } from '@/lib/validation';
import { eraseApplications } from '@/lib/hiring/job-applications';
import { transaction } from '@/lib/transaction';

const company = { accountType: 'company', requireActive: true };
const validId = id => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);

const listingFields = ({ location, isDraft, ...fields }) => ({
  ...fields, location: location || 'Remote', isDraft, isActive: !isDraft, publishedAt: isDraft ? null : new Date(),
});
const tooMany = (request, userId) => applyRouteRateLimit(request, 'company:jobs', {
  subject: userId, limit: 30, windowMs: 60 * 60 * 1000, message: 'You’ve saved many jobs in the last hour. Please try again later.',
});

/** The refusal for a company that no admin has looked at yet. Drafts are always fine. */
async function notApproved(userId, { isDraft }) {
  if (isDraft || await companyApproved(await User.findById(userId).select('isApprovedCompany').lean())) return null;
  return jsonError('An admin needs to approve your company before your jobs go public. Save this one as a draft for now.', 403, { code: 'NOT_APPROVED' });
}

export async function GET(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  await connectDB();
  const jobs = await JobListing.find({ company: auth.userId }).sort({ updatedAt: -1 }).lean();
  return NextResponse.json({ success: true, jobs });
}

// Omitting isDraft keeps the original publish-on-create behavior.
export async function POST(request) {
  const auth = await requireAuth(request, { ...company, includeUser: true });
  if (auth.error) return auth.error;
  const parsed = parseWithSchema(jobListingSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message);
  const limited = await tooMany(request, auth.userId);
  if (limited) return limited;
  await connectDB();
  const refused = await notApproved(auth.userId, parsed.data);
  if (refused) return refused;
  const job = await JobListing.create({
    ...listingFields(parsed.data), company: auth.userId,
    companyName: auth.user.companyName?.trim() || auth.user.name || 'Company',
  });
  return NextResponse.json({ success: true, job });
}

export async function PUT(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  const body = await safeJson(request);
  if (!validId(body?.id)) return jsonError('Invalid listing');
  const filter = { _id: body.id, company: auth.userId };
  let fields;
  if (body.close === true) {
    filter.isActive = true;
    filter.isDraft = { $ne: true };
    fields = { isActive: false };
  } else {
    const parsed = parseWithSchema(jobListingSchema, body);
    if (!parsed.success) return jsonError(parsed.message);
    if (typeof body.isDraft !== 'boolean') return jsonError('Say whether this is a draft.');
    const limited = await tooMany(request, auth.userId);
    if (limited) return limited;
    await connectDB();
    const refused = await notApproved(auth.userId, parsed.data);
    if (refused) return refused;
    filter.isDraft = true;
    fields = listingFields(parsed.data);
  }
  await connectDB();
  const job = await JobListing.findOneAndUpdate(filter, { $set: fields }, { returnDocument: 'after', runValidators: true });
  if (!job) return jsonError('Listing unavailable or already changed. Refresh and try again.', 409);
  return NextResponse.json({ success: true, job });
}

export async function DELETE(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  const body = await safeJson(request);
  if (!validId(body?.id)) return jsonError('Invalid listing');
  await connectDB();
  // The job and what its applicants sent go together. A student who applies in the same moment
  // changes the job as well, so that application is either erased here or refused there.
  const job = await transaction(async session => {
    const removed = await JobListing.findOneAndDelete({ _id: body.id, company: auth.userId }, { session }).lean();
    if (removed) await eraseApplications({ job: removed._id }, removed, session);
    return removed;
  });
  if (!job) return jsonError('Listing not found', 404);
  return NextResponse.json({ success: true });
}
