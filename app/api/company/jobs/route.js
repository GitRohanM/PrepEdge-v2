import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';

// GET — fetch all jobs for this company
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'company', requireActive: true, includeUser: true });
  if (auth.error) return auth.error;
  await connectDB();
  const jobs = await JobListing.find({ company: auth.userId }).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ success: true, jobs });
}

// POST — create a new job
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'company', requireActive: true, includeUser: true });
  if (auth.error) return auth.error;
  await connectDB();
  const user = auth.user || await User.findById(auth.userId).lean();
  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  if (!body.title?.trim()) return NextResponse.json({ success: false, message: 'Job title is required' }, { status: 400 });
  const job = await JobListing.create({
    company:     auth.userId,
    companyName: user?.companyName || user?.name || 'Company',
    title:       body.title,
    location:    body.location || 'Remote',
    type:        body.type || 'Full-time',
    skills:      body.skills || '',
    description: body.description || '',
    salary:      body.salary || '',
  });
  return NextResponse.json({ success: true, job });
}

// DELETE — remove a job
export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'company', requireActive: true });
  if (auth.error) return auth.error;
  const body = await safeJson(request);
  const id = body?.id;
  await connectDB();
  await JobListing.findOneAndDelete({ _id: id, company: auth.userId });
  return NextResponse.json({ success: true });
}
