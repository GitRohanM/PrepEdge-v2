import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { CommunityPost } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson, stripHtml } from '@/lib/api';
import { logError } from '@/lib/logger';

const VALID_CATEGORIES = [
  'General', 'Interview Experiences', 'Tips & Tricks', 'Questions',
  'Job Opportunities', 'Success Stories', 'Resources', 'Off Topic',
  'Behavioural', 'Frontend', 'Backend', 'System Design',
];

const MAX_TITLE_LEN = 200;
const MAX_BODY_LEN  = 5000;
const PAGE_SIZE     = 15;

export async function GET(request) {
  try {
    await connectDB();
    const url      = new URL(request.url);
    const category = url.searchParams.get('category');
    const page     = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const skip     = (page - 1) * PAGE_SIZE;

    const filter = category && category !== 'All' && VALID_CATEGORIES.includes(category)
      ? { category }
      : {};

    const [posts, total] = await Promise.all([
      CommunityPost.find(filter)
        .populate('author', 'name accountType role currentCompany')
        .sort({ isPinned: -1, createdAt: -1 })
        .skip(skip)
        .limit(PAGE_SIZE)
        .lean(),
      CommunityPost.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      posts,
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
        hasMore: skip + posts.length < total,
      },
    });
  } catch (err) {
    logError('community.posts_get_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to load posts' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { requireActive: true });
    if (auth.error) return auth.error;

    await connectDB();

    const body = await safeJson(request);
    if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });

    const title    = stripHtml(body.title || '').slice(0, MAX_TITLE_LEN);
    const postBody = stripHtml(body.body  || '').slice(0, MAX_BODY_LEN);
    const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'General';
    const tags     = Array.isArray(body.tags)
      ? body.tags.slice(0, 5).map(t => stripHtml(String(t)).slice(0, 30))
      : [];

    if (!title.trim())        return NextResponse.json({ success: false, message: 'Title is required' }, { status: 400 });
    if (!postBody.trim())     return NextResponse.json({ success: false, message: 'Post body is required' }, { status: 400 });
    if (title.length < 5)     return NextResponse.json({ success: false, message: 'Title must be at least 5 characters' }, { status: 400 });
    if (postBody.length < 10) return NextResponse.json({ success: false, message: 'Post body is too short' }, { status: 400 });

    const post = await CommunityPost.create({ author: auth.userId, title, body: postBody, category, tags });
    await post.populate('author', 'name accountType role currentCompany');

    return NextResponse.json({ success: true, post }, { status: 201 });
  } catch (err) {
    logError('community.posts_create_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to create post' }, { status: 500 });
  }
}
