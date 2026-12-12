import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { CommunityPost } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson, stripHtml } from '@/lib/api';
import { logError } from '@/lib/logger';

const MAX_REPLY_LEN = 2000;

// POST — add a reply
export async function POST(request) {
  try {
    const auth = await requireAuth(request, { requireActive: true });
    if (auth.error) return auth.error;

    await connectDB();

    const body = await safeJson(request);
    if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });

    const replyBody = stripHtml(body.body || '').slice(0, MAX_REPLY_LEN);
    const { postId } = body;

    if (!postId)            return NextResponse.json({ success: false, message: 'postId is required' }, { status: 400 });
    if (!replyBody.trim())  return NextResponse.json({ success: false, message: 'Reply cannot be empty' }, { status: 400 });
    if (replyBody.length < 3) return NextResponse.json({ success: false, message: 'Reply is too short' }, { status: 400 });

    const post = await CommunityPost.findByIdAndUpdate(
      postId,
      { $push: { replies: { author: auth.userId, body: replyBody } } },
      { new: true }
    )
      .populate('author', 'name')
      .populate('replies.author', 'name accountType');

    if (!post) return NextResponse.json({ success: false, message: 'Post not found' }, { status: 404 });

    return NextResponse.json({ success: true, post });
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
    if (!postId) return NextResponse.json({ success: false, message: 'postId is required' }, { status: 400 });

    const post = await CommunityPost.findById(postId);
    if (!post) return NextResponse.json({ success: false, message: 'Post not found' }, { status: 404 });

    const alreadyVoted = post.upvotedBy.some(id => id.toString() === auth.userId.toString());
    if (alreadyVoted) {
      post.upvotedBy.pull(auth.userId);
      post.upvotes = Math.max(0, post.upvotes - 1);
    } else {
      post.upvotedBy.push(auth.userId);
      post.upvotes += 1;
    }

    await post.save();
    return NextResponse.json({ success: true, upvotes: post.upvotes, voted: !alreadyVoted });
  } catch (err) {
    logError('community.upvote_failed', { message: err.message });
    return NextResponse.json({ success: false, message: 'Failed to update vote' }, { status: 500 });
  }
}
