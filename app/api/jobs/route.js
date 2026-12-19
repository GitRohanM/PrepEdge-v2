import { jobTypes, listingWindow } from '@/lib/hiring';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing } from '@/lib/models';
import { logError } from '@/lib/logger';

const PAGE_SIZE = 20;

export const dynamic = 'force-dynamic';

// Public endpoint — students can browse all active jobs
export async function GET(request) {
  try {
    await connectDB();

    const url    = new URL(request.url);
    const page   = Math.max(1, parseInt(url.searchParams.get('page'), 10) || 1);
    const search = url.searchParams.get('q')?.trim().slice(0, 100) || '';
    const type   = url.searchParams.get('type') || '';
    const skip   = (page - 1) * PAGE_SIZE;

    const filter = {
      isActive: true, isDraft: { $ne: true },
      $expr: { $gt: [{ $ifNull: ['$publishedAt', '$createdAt'] }, new Date(Date.now() - listingWindow)] },
    };

    if (search) {
      filter.$or = [
        { title:       { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
        { skills:      { $regex: search, $options: 'i' } },
        { location:    { $regex: search, $options: 'i' } },
      ];
    }

    if (type && jobTypes.includes(type)) filter.type = type;

    const [jobs, total] = await Promise.all([
      JobListing.aggregate([
        { $match: filter },
        { $set: { publishedAt: { $ifNull: ['$publishedAt', '$createdAt'] } } },
        { $sort: { publishedAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: PAGE_SIZE },
      ]),
      JobListing.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      jobs,
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
        hasMore: skip + jobs.length < total,
      },
    });
  } catch (err) {
    logError('jobs.get_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to load jobs' }, { status: 500 });
  }
}
