import { JobListing } from '@/lib/models';
import { jsonError, safeJson } from '@/lib/api';
import { adminRoute, objectId, ok, pageOf, recordChange, searchFilter } from '@/lib/admin/server';
import { publishedJobs } from '@/lib/admin/listings';

export const GET = adminRoute(async (request, auth, params) => {
  const filter = {
    ...publishedJobs(params.get('status')),
    ...searchFilter(params, ['companyName', 'title', 'location']),
  };
  const { rows, pagination } = await pageOf(JobListing, params, filter,
    'title companyName location type salary skills description applicants createdAt publishedAt isActive');
  return ok({ jobs: rows, pagination });
});

export const PATCH = adminRoute(async (request, auth) => {
  const body = await safeJson(request);
  if (body?.action !== 'close' || !objectId(body.id)) return jsonError('Choose a valid listing to close.');
  const job = await JobListing.findOneAndUpdate(
    { _id: body.id, ...publishedJobs('active') }, { $set: { isActive: false } }, { returnDocument: 'after' }
  );
  if (!job) return jsonError('This listing is no longer active. Refresh the list.', 409);
  return ok(await recordChange(auth, 'jobs', 'Closed job', job._id, job.title + ' · ' + job.companyName));
});
