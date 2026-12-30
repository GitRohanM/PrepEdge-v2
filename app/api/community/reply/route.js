import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { CommunityPost } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { communityReplySchema, parseWithSchema } from '@/lib/validation';
import { objectId } from '@/lib/admin/server';
import { postFor, withAuthors } from '@/lib/learning/community';
import { logError } from '@/lib/logger';

// POST — add a reply
export async function POST(request) {
  try {
    const auth = await requireAuth(request, { requireActive: true });
    if (auth.error) return auth.error;

    const parsed = parseWithSchema(communityReplySchema, await safeJson(request));
    if (!parsed.success) return jsonError(parsed.message);
    const { postId, body } = parsed.data;
    const limited = await applyRouteRateLimit(request, 'community:reply', {
      subject: auth.userId, limit: 30, windowMs: 60 * 60 * 1000, message: 'You’ve replied a lot in the last hour. Please try again later.',
    });
    if (limited) return limited;
    await connectDB();

    const post = await CommunityPost.findByIdAndUpdate(
      postId,
      { $push: { replies: { author: auth.userId, body } } },
      { returnDocument: 'after' }
    )
      .populate(withAuthors);

    if (!post) return NextResponse.json({ success: false, message: 'Post not found' }, { status: 404 });

    return NextResponse.json({ success: true, post: postFor(post, auth.userId) });
  } catch (err) {
    logError('community.reply_create_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to post reply' }, { status: 500 });
  }
}

// PUT — toggle upvote on a post
export async function PUT(request) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    await connectDB();

    const body = await safeJson(request);
    const { postId } = body || {};
    if (!objectId(postId)) return NextResponse.json({ success: false, message: 'Choose a post first' }, { status: 400 });

    // Each change checks and updates in one step, so quick clicks can't count a vote twice.
    const user = auth.userId;
    const added = await CommunityPost.findOneAndUpdate(
      { _id: postId, upvotedBy: { $ne: user } }, { $push: { upvotedBy: user }, $inc: { upvotes: 1 } }, { returnDocument: 'after' }
    );
    const post = added || await CommunityPost.findOneAndUpdate(
      { _id: postId, upvotedBy: user }, { $pull: { upvotedBy: user }, $inc: { upvotes: -1 } }, { returnDocument: 'after' }
    );
    if (!post) return NextResponse.json({ success: false, message: 'Post not found' }, { status: 404 });

    return NextResponse.json({ success: true, upvotes: Math.max(0, post.upvotes), voted: !!added });
  } catch (err) {
    logError('community.upvote_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to update vote' }, { status: 500 });
  }
}

/** Removes the person's own reply. */
export async function DELETE(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  try {
    const { postId, replyId } = await safeJson(request) || {};
    if (!objectId(postId) || !objectId(replyId)) return jsonError('Choose a reply first.');
    await connectDB();
    const own = { _id: replyId, author: auth.userId };
    const post = await CommunityPost.findOneAndUpdate({ _id: postId, replies: { $elemMatch: own } }, { $pull: { replies: own } }, { returnDocument: 'after' })
      .populate(withAuthors);
    return post ? NextResponse.json({ success: true, post: postFor(post, auth.userId) }) : jsonError('This reply is already gone. Refresh the page.', 404);
  } catch (err) {
    logError('community.reply_delete_failed', { message: err.message });
    return jsonError('We couldn’t delete your reply. Please try again.', 500);
  }
}
