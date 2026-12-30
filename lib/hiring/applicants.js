import { applicationStages, milestones } from './hiring';
import { JobApplication } from '../models';

/** Which applications the company asked for. `jobs` are its own, so another company's job finds nothing. */
export function applicantFilter(jobs, { job, stage, score }) {
  const filter = { job: { $in: jobs.filter(({ _id }) => !job || String(_id) === job).map(({ _id }) => _id) }, withdrawnAt: null };
  if (applicationStages.includes(stage)) filter.status = stage;
  if (score === 'missing') filter.mockScore = null;
  else if (/^\d{1,3}$/.test(score || '')) filter.mockScore = { $gte: Number(score) };
  return filter;
}

const newest = { createdAt: -1, _id: -1 };
const unshared = { $eq: [{ $ifNull: ['$mockScore', null] }, null] };

/** One page of them. Without a shared score, an application comes last in both orders by score. */
export const applicantPage = (filter, order, { skip, size }) => JobApplication.aggregate([
  { $match: filter },
  ...(order === 'low' ? [{ $set: { unshared } }, { $sort: { unshared: 1, mockScore: 1, ...newest } }, { $unset: 'unshared' }]
    : [{ $sort: order === 'high' ? { mockScore: -1, ...newest } : newest }]),
  { $skip: skip }, { $limit: size },
]);

/**
 * The numbers beside the list, added up by MongoDB: how many applications there are, how many reached each milestone,
 * which jobs have some, and how many are in each stage. The stages are about `job` alone, if there is one.
 */
export async function applicantSummary(jobs, job) {
  const reached = stage => ({ $sum: { $cond: [{ $or: [{ $eq: ['$status', stage] }, { $in: [stage, { $ifNull: ['$stagesReached', []] }] }] }, 1, 0] } });
  const [, ...later] = milestones; // everybody has applied
  const rows = await JobApplication.aggregate([
    { $match: applicantFilter(jobs, {}) },
    { $group: { _id: { job: '$job', status: '$status' }, count: { $sum: 1 }, ...Object.fromEntries(later.map(stage => [stage, reached(stage)])) } },
  ]);
  const add = (key, list = rows) => list.reduce((sum, row) => sum + row[key], 0);
  const withSome = new Set(rows.map(row => String(row._id.job)));
  return {
    total: add('count'),
    funnel: [add('count'), ...later.map(stage => add(stage))],
    stages: Object.fromEntries(applicationStages.map(stage => [stage, add('count', rows.filter(({ _id }) => _id.status === stage && (!job || String(_id.job) === job)))])),
    jobs: jobs.filter(({ _id }) => withSome.has(String(_id))).map(({ _id, title }) => ({ _id, title })),
  };
}
