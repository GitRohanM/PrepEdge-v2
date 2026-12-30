import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Resource } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, safeJson } from '@/lib/api';
import { searchFilter } from '@/lib/admin/server';
import { resourceTopics, resourceTypes } from '@/lib/learning/resources';
import { logError } from '@/lib/logger';
import { z } from 'zod';

// Older rows can hold topics that are no longer offered.
const topics = [...resourceTopics, 'DSA', 'Database', 'ML/AI', 'Soft Skills', 'Interview Prep', 'Other'];
const types = Object.keys(resourceTypes);

const resourceSchema = z.object({
  title:       z.string('Enter a title.').trim().min(3, 'Use at least 3 characters for the title.').max(120, 'Keep the title under 120 characters.'),
  url:         z.url({ protocol: /^https?$/, error: 'Enter a full link that starts with https://.' }),
  description: z.string().trim().max(500, 'Keep the description under 500 characters.').optional().default(''),
  type:        z.enum(types, 'Choose a type from the list.').optional().default('article'),
  category:    z.enum(topics, 'Choose a topic from the list.'),
  tags:        z.array(z.string().trim().max(30, 'Keep each tag under 30 characters.')).max(5, 'Use up to 5 tags.').optional().default([]),
});

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await connectDB();
    const url      = new URL(request.url);
    const category = url.searchParams.get('category');
    const type     = url.searchParams.get('type');
    const page     = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const limit    = 20;
    const skip     = (page - 1) * limit;

    // Get current user ID to also show their own pending resources without logging warning
    let currentUserId = null;
    try {
      const { cookies } = require('next/headers');
      const token = (await cookies()).get('accessToken')?.value || request.headers.get('authorization');
      if (token) {
        const auth = await requireAuth(request);
        if (auth && !auth.error) currentUserId = auth.userId;
      }
    } catch {
      // ignore
    }

    const filter = {
      $and: [
        currentUserId 
          ? { $or: [{ isApproved: true }, { addedBy: currentUserId }] }
          : { isApproved: true }
      ]
    };
    if (category && category !== 'All' && topics.includes(category)) {
      filter.$and.push({ category });
    }
    if (type     && type !== 'All'     && types.includes(type)) {
      filter.$and.push({ type });
    }
    const search = searchFilter(url.searchParams, ['title', 'description', 'tags']);
    if (search.$or) filter.$and.push(search);

    const [resources, total] = await Promise.all([
      Resource.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Resource.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      resources,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasMore: skip + resources.length < total },
    });
  } catch (err) {
    logError('resources.get_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to load resources' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { requireActive: true });
    if (auth.error) return auth.error;

    await connectDB();

    const body = await safeJson(request);
    if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });

    // Validate
    const parsed = resourceSchema.safeParse(body);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message || 'Validation failed';
      return NextResponse.json({ success: false, message }, { status: 400 });
    }

    const limited = await applyRouteRateLimit(request, 'resources:share', {
      subject: auth.userId, limit: 10, windowMs: 60 * 60 * 1000, message: 'You’ve shared a lot in the last hour. Please try again later.',
    });
    if (limited) return limited;

    const { title, url, description, type, category, tags } = parsed.data;

    const resource = await Resource.create({
      title,
      description,
      url,
      type,
      category,
      tags,
      addedBy:     auth.userId,
      isApproved:  false,  // ← requires admin approval now
    });

    return NextResponse.json({
      success: true,
      resource,
      message: 'Thanks for sharing. Others will see it once an admin approves it.',
    }, { status: 201 });
  } catch (err) {
    logError('resources.create_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to submit resource' }, { status: 500 });
  }
}
