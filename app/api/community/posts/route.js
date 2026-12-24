import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { CommunityPost } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { communityPostSchema, parseWithSchema } from '@/lib/validation';
import { postFor, postTopics, withAuthors } from '@/lib/community';
import { objectId } from '@/lib/admin/server';
import { logError } from '@/lib/logger';

const PAGE_SIZE = 15;

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  try {
    await connectDB();
    const url      = new URL(request.url);
    const category = url.searchParams.get('category');
    const page     = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
    const skip     = (page - 1) * PAGE_SIZE;

    const filter = category && category !== 'All' && postTopics.includes(category)
      ? { category }
      : {};

    const [posts, total] = await Promise.all([
      CommunityPost.find(filter)
        .populate(withAuthors)
        .sort({ isPinned: -1, createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(PAGE_SIZE)
        .lean(),
      CommunityPost.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      posts: posts.map(post => postFor(post, auth.userId)),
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

    const parsed = parseWithSchema(communityPostSchema, await safeJson(request));
    if (!parsed.success) return jsonError(parsed.message);
    const limited = await applyRouteRateLimit(request, 'community:post', {
      subject: auth.userId, limit: 10, windowMs: 60 * 60 * 1000, message: 'You’ve posted a lot in the last hour. Please try again later.',
    });
    if (limited) return limited;
    await connectDB();

    const { title, body } = parsed.data;
    const category = postTopics.includes(parsed.data.category) ? parsed.data.category : 'General';
    const tags = parsed.data.tags.filter(Boolean);

    const post = await CommunityPost.create({ author: auth.userId, title, body, category, tags });
    await post.populate(withAuthors);

    return NextResponse.json({ success: true, post: postFor(post, auth.userId) }, { status: 201 });
  } catch (err) {
    logError('community.posts_create_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to create post' }, { status: 500 });
  }
}

/** Removes the person's own post, with its replies. */
export async function DELETE(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  try {
    const { postId } = await safeJson(request) || {};
    if (!objectId(postId)) return jsonError('Choose a post first.');
    await connectDB();
    const { deletedCount } = await CommunityPost.deleteOne({ _id: postId, author: auth.userId });
    return deletedCount ? NextResponse.json({ success: true }) : jsonError('This post is already gone. Refresh the page.', 404);
  } catch (err) {
    logError('community.post_delete_failed', { message: err.message });
    return jsonError('We couldn’t delete your post. Please try again.', 500);
  }
}
