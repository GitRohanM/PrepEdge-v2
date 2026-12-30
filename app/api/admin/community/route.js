import { CommunityPost } from '@/lib/models';
import { jsonError, safeJson } from '@/lib/api';
import { withAuthors } from '@/lib/learning/community';
import { adminRoute, objectId, ok, pageOf, recordChange, searchFilter } from '@/lib/admin/server';

export const dynamic = 'force-dynamic';

export const GET = adminRoute(async (request, auth, params) => {
  const { rows, pagination } = await pageOf(CommunityPost, params, searchFilter(params, ['title', 'body', 'replies.body']),
    'title body category author createdAt replies._id replies.body replies.author replies.createdAt');
  await CommunityPost.populate(rows, withAuthors);
  return ok({ posts: rows, pagination });
});

// Removes a whole post, or only one reply when replyId is given.
export const DELETE = adminRoute(async (request, auth) => {
  const { postId, replyId } = await safeJson(request) || {};
  if (!objectId(postId) || (replyId !== undefined && !objectId(replyId))) return jsonError('Choose a post or reply to remove.');
  const post = replyId
    ? await CommunityPost.findOneAndUpdate({ _id: postId, 'replies._id': replyId }, { $pull: { replies: { _id: replyId } } })
    : await CommunityPost.findOneAndDelete({ _id: postId });
  if (!post) return jsonError('This was already removed. Refresh the list.', 409);
  return ok(await recordChange(auth, 'community', replyId ? 'Removed reply' : 'Removed post', post._id, post.title));
});
