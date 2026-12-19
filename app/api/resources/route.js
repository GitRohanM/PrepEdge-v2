import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Resource } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson, stripHtml, escapeHtml } from '@/lib/api';
import { logError } from '@/lib/logger';
import { z } from 'zod';

const VALID_CATEGORIES = [
  'DSA & Algorithms', 'System Design', 'Frontend', 'Backend', 'Data Science', 'DevOps', 'Behavioural', 'Resume & Career', 'Interview Experiences', 'Tools & Cheatsheets',
  'DSA', 'Database', 'ML/AI', 'Soft Skills', 'Interview Prep', 'Other'
];
const VALID_TYPES      = ['article', 'pdf', 'video', 'tool', 'github', 'other', 'course', 'book'];

const resourceSchema = z.object({
  title:       z.string().trim().min(3).max(120),
  url:         z.string().url({ message: 'Please enter a valid URL (must start with https://)' }),
  description: z.string().trim().max(500).optional().default(''),
  type:        z.enum(VALID_TYPES).optional().default('article'),
  category:    z.enum(VALID_CATEGORIES),
  tags:        z.array(z.string().trim().max(30)).max(5).optional().default([]),
});

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await connectDB();
    const url      = new URL(request.url);
    const category = url.searchParams.get('category');
    const type     = url.searchParams.get('type');
    const q        = url.searchParams.get('q')?.trim().slice(0, 100);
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
    if (category && category !== 'All' && VALID_CATEGORIES.includes(category)) {
      filter.$and.push({ category });
    }
    if (type     && type !== 'All'     && VALID_TYPES.includes(type)) {
      filter.$and.push({ type });
    }
    if (q) {
      filter.$and.push({
        $or: [
          { title:       { $regex: q, $options: 'i' } },
          { description: { $regex: q, $options: 'i' } },
          { tags:        { $regex: q, $options: 'i' } },
        ]
      });
    }

    const [resources, total] = await Promise.all([
      Resource.find(filter)
        .sort({ upvotes: -1, createdAt: -1 })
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
      const message = parsed.error.errors[0]?.message || 'Validation failed';
      return NextResponse.json({ success: false, message }, { status: 400 });
    }

    const { title, url, description, type, category, tags } = parsed.data;

    // Block obviously bad URLs
    const urlObj = new URL(url);
    if (!['https:', 'http:'].includes(urlObj.protocol)) {
      return NextResponse.json({ success: false, message: 'Only http/https URLs are allowed' }, { status: 400 });
    }

    const resource = await Resource.create({
      title:       stripHtml(title),
      description: stripHtml(description),
      url,
      type,
      category,
      tags:        tags.map(t => stripHtml(t)),
      addedBy:     auth.userId,
      isApproved:  false,  // ← requires admin approval now
    });

    return NextResponse.json({
      success: true,
      resource,
      message: 'Resource submitted! It will be visible after admin review (usually within 24 hours).',
    }, { status: 201 });
  } catch (err) {
    logError('resources.create_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to submit resource' }, { status: 500 });
  }
}
