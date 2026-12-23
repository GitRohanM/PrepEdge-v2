import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobApplication, JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { jsonError, safeJson } from '@/lib/api';
import { jobTypes } from '@/lib/hiring';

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
  const job = await JobListing.findOneAndUpdate(filter, { $set: fields }, { new: true, runValidators: true });
  if (!job) return jsonError('Listing unavailable or already changed. Refresh and try again.', 409);
  return NextResponse.json({ success: true, job });
}

export async function DELETE(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  const body = await safeJson(request);
  if (!validId(body?.id)) return jsonError('Invalid listing');
  await connectDB();
  // Closing it first stops new applications. If a later step fails, the closed job can be deleted again.
  const job = await JobListing.findOneAndUpdate({ _id: body.id, company: auth.userId }, { $set: { isActive: false } }).select('title companyName').lean();
  if (!job) return jsonError('Listing not found', 404);
  const eraseDetails = () => JobApplication.updateMany({ job: job._id }, {
    $set: { mockScore: null, removedJob: { title: job.title, companyName: job.companyName } },
    $unset: { name: 1, email: 1, message: 1, resumeUrl: 1 },
  });
  await eraseDetails();
  await JobListing.deleteOne({ _id: job._id });
  await eraseDetails(); // an application may have arrived in between
  return NextResponse.json({ success: true });
}
