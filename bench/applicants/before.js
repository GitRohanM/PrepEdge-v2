// GET and its helper from 91e444d. Keep this snapshot fixed for shallow clones.
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobApplication, JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';

const company = { accountType: 'company', requireActive: true };

async function ownedJobs(companyId) {
  const jobs = await JobListing.find({ company: companyId }).select('_id').lean();
  return jobs.map(j => j._id);
}

export async function GET(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  await connectDB();
  const applications = await JobApplication.find({ job: { $in: await ownedJobs(auth.userId) }, withdrawnAt: null })
    .populate('job', 'title')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, applications });
}
