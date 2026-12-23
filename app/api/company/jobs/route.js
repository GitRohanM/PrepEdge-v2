import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { jsonError, safeJson } from '@/lib/api';
import { jobTypes } from '@/lib/hiring';
import { eraseApplications } from '@/lib/job-applications';
import { transaction } from '@/lib/transaction';

const company = { accountType: 'company', requireActive: true };
const validId = id => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
const clean = value => typeof value === 'string' ? value.trim() : '';

function listingFields(body) {
  return {
    title: clean(body.title),
    location: clean(body.location) || 'Remote',
    type: body.type || 'Full-time',
    skills: clean(body.skills),
    description: clean(body.description),
    salary: clean(body.salary),
    isDraft: body.isDraft === true,
    isActive: body.isDraft !== true,
    publishedAt: body.isDraft === true ? null : new Date(),
  };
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
  const body = await safeJson(request);
  if (!clean(body?.title)) return jsonError('Job title is required');
  if (body.isDraft !== undefined && typeof body.isDraft !== 'boolean') return jsonError('Invalid draft state');
  const fields = listingFields(body);
  if (!jobTypes.includes(fields.type)) return jsonError('Invalid job type');
  await connectDB();
  const job = await JobListing.create({
    ...fields, company: auth.userId,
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
    if (typeof body.isDraft !== 'boolean' || !clean(body.title)) return jsonError('Supply a title and draft state');
    filter.isDraft = true;
    fields = listingFields(body);
    if (!jobTypes.includes(fields.type)) return jsonError('Invalid job type');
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
