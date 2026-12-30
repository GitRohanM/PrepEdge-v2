import { jobTypes, listingWindow } from '@/lib/hiring/hiring';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing } from '@/lib/models';
import { searchFilter } from '@/lib/admin/server';
import { logError } from '@/lib/logger';
import { pageFrom } from '@/lib/paging';

export const dynamic = 'force-dynamic';

// Public endpoint — students can browse all active jobs
export async function GET(request) {
  try {
    await connectDB();

    const url    = new URL(request.url);
    const type   = url.searchParams.get('type') || '';
    const page   = pageFrom(url.searchParams, 20);

    // Publishing always saves `publishedAt`. The few old jobs without one closed long ago.
    const filter = {
      isActive: true, isDraft: { $ne: true }, publishedAt: { $gt: new Date(Date.now() - listingWindow) },
      ...searchFilter(url.searchParams, ['title', 'companyName', 'skills', 'location']),
    };
    if (type && jobTypes.includes(type)) filter.type = type;

    const [jobs, total] = await Promise.all([
      JobListing.find(filter).sort({ publishedAt: -1, _id: -1 }).skip(page.skip).limit(page.size).lean(),
      JobListing.countDocuments(filter),
    ]);
    return NextResponse.json({ success: true, jobs, pagination: page.pagination(jobs, total) });
  } catch (err) {
    logError('jobs.get_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to load jobs' }, { status: 500 });
  }
}
