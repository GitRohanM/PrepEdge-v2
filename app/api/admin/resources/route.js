import { Resource } from '@/lib/models';
import { jsonError, safeJson, sendNotification } from '@/lib/api';
import { adminRoute, objectId, ok, pageOf, recordChange, searchFilter } from '@/lib/admin/server';

export const dynamic = 'force-dynamic';

export const GET = adminRoute(async (request, auth, params) => {
  const approved = params.get('status') === 'approved';
  const filter = { isApproved: approved, ...searchFilter(params, ['title', 'description', 'url', 'category']) };
  const { rows, pagination } = await pageOf(Resource, params, filter, 'title description url type category tags addedBy isApproved createdAt',
    approved ? undefined : { createdAt: 1, _id: 1 });
  await Resource.populate(rows, { path: 'addedBy', select: 'name email' });
  return ok({ resources: rows, pagination });
});

// The expected state is part of each change, so a stale tab cannot delete a link that was just approved.
const actions = {
  approve: { from: false, label: 'Approved resource' },
  reject: { from: false, label: 'Rejected resource' },
  remove: { from: true, label: 'Removed resource' },
};

export const PUT = adminRoute(async (request, auth) => {
  const { resourceId, action } = await safeJson(request) || {};
  if (!objectId(resourceId) || typeof action !== 'string' || !Object.hasOwn(actions, action)) return jsonError('Choose a resource and an action.');
  const { from, label } = actions[action];
  const filter = { _id: resourceId, isApproved: from };
  const item = action === 'approve'
    ? await Resource.findOneAndUpdate(filter, { $set: { isApproved: true } })
    : await Resource.findOneAndDelete(filter);
  if (!item) return jsonError('This resource has already changed. Refresh the list.', 409);
  if (action === 'approve' && item.addedBy) {
    await sendNotification(item.addedBy, 'system', 'Your link is live', `“${item.title}” is approved, and everyone can see it now.`, {}, '/dashboard/resources');
  }
  return ok(await recordChange(auth, 'resources', label, item._id, item.title));
});
