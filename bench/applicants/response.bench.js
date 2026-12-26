/** @jest-environment node */
import { GET as current } from '@/app/api/company/applicants/route';
import { JobApplication, JobListing } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';
import { GET as previous } from './before';
import { company as mockCompany, count, fixture, seed } from './fixture';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockCompany) }) }));

withTemporaryDatabase();

async function measure(route) {
  const response = await route(new Request('https://example.invalid/api/company/applicants'));
  expect(response.status).toBe(200);
  const body = Buffer.from(await response.arrayBuffer());
  return { bytes: body.length, data: JSON.parse(body.toString('utf8')) };
}

test('the smaller first response preserves the newest applications and counts across all jobs', async () => {
  const { jobs, applications } = fixture();
  await JobListing.collection.insertMany(jobs);
  await JobApplication.collection.insertMany(applications);

  const before = await measure(previous);
  const after = await measure(current);
  const all = before.data.applications;
  const { applications: page, pagination, summary } = after.data;

  expect(all).toHaveLength(count);
  expect(page.map(row => row._id)).toEqual(applications.slice(0, 20).map(row => String(row._id)));
  expect(page).toEqual(all.slice(0, 20));
  expect(pagination).toMatchObject({ page: 1, pageSize: 20, total: count, hasMore: true });
  expect(summary.total).toBe(count);
  expect(summary.jobs).toEqual(jobs.map(({ _id, title }) => ({ _id: String(_id), title })));
  const stages = {};
  for (const { status } of all) stages[status] = (stages[status] || 0) + 1;
  expect(stages).toEqual({ applied: 4000, reviewed: 2000, shortlisted: 1500, interviewed: 1000, hired: 500, rejected: 1000 });
  expect(summary.stages).toEqual(stages);
  expect(summary.funnel).toEqual([10000, 3000, 1500, 500]);
  expect(after.bytes).toBeLessThan(before.bytes);

  process.stdout.write(JSON.stringify({
    seed,
    before: { rows: all.length, bytes: before.bytes },
    after: { rows: page.length, bytes: after.bytes },
    reductionPercent: Number(((1 - after.bytes / before.bytes) * 100).toFixed(2)),
    total: summary.total,
    stages: summary.stages,
    funnel: summary.funnel,
  }, null, 2) + '\n');
}, 60000);
