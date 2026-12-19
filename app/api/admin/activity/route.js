import { AdminEvent } from '@/lib/models';
import { adminRoute, ok, pageOf, searchFilter } from '@/lib/admin/server';

export const GET = adminRoute(async (request, auth, params) => {
  const filter = searchFilter(params, ['actor', 'action', 'target']);
  const area = params.get('area');
  if (area) filter.area = area;
  const { rows, pagination } = await pageOf(AdminEvent, params, filter, 'actor action target area createdAt');
  return ok({ events: rows, pagination });
});
