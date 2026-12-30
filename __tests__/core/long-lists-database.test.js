/** @jest-environment node */
// Lists with far more rows than anybody has today. The same results as before, but only one page at a time.
import mongoose from 'mongoose';
import { GET as bookings, PUT as decide } from '@/app/api/bookings/mine/route';
import { GET as applicants, PUT as move } from '@/app/api/company/applicants/route';
import { GET as history } from '@/app/api/interviews/sessions/route';
import { GET as applications } from '@/app/api/jobs/apply/route';
import { GET as board } from '@/app/api/jobs/route';
import { applicantFilter, applicantPage } from '@/lib/hiring/applicants';
import { dateKey } from '@/lib/bookings/booking-time';
import { afterMove, applicationStages, milestones } from '@/lib/hiring/hiring';
import { Booking, InterviewerService, JobApplication, JobListing, Session, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId;
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), sendNotification: jest.fn(), notifyAdmins: jest.fn() }));
jest.mock('@/lib/email/email', () => ({ sendApplicationStatusEmail: jest.fn(async () => {}) }));
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: jest.fn() }));

withTemporaryDatabase();

const DAY = 86400000;
const id = () => new mongoose.Types.ObjectId();
const ago = days => new Date(Date.now() - days * DAY);
const get = async (route, query = '') => (await route(new Request('https://example.invalid/api?' + query))).json();
const put = async (route, body) => (await route(new Request('https://example.invalid/api', { method: 'PUT', body: JSON.stringify(body) }))).json();
const many = (count, row) => Array.from({ length: count }, (_, i) => row(i));

/** Follows a list to its end, like somebody who keeps pressing "Show more". */
async function all(route, key, query = '') {
  const rows = [];
  for (let page = 1, more = true; more; page++) {
    const answer = await get(route, `${query}&page=${page}`);
    rows.push(...answer[key]);
    more = answer.pagination.hasMore;
    if (page > 1000) throw new Error('The list never ends');
  }
  return rows;
}

/** How MongoDB answered: how many rows it read, and whether it had to sort them itself. */
async function effort(run) {
  const explained = await run.explain('executionStats');
  const { totalDocsExamined, executionStages } = (explained.stages?.[0].$cursor || explained).executionStats;
  return { read: totalDocsExamined, sorted: /"stage":"SORT"/.test(JSON.stringify(executionStages)) };
}

describe('a company with many applicants', () => {
  const COUNT = 1000;
  let company, jobs, rows;
  beforeEach(async () => {
    company = mockUserId = id();
    jobs = many(3, i => ({ _id: id(), company, companyName: 'Orbit', title: 'Job ' + i, isActive: true, createdAt: ago(i) }));
    await JobListing.collection.insertMany([...jobs, { _id: id(), company: id(), title: 'Not theirs' }]);
    rows = many(COUNT, i => ({
      _id: id(), job: jobs[i % 2]._id, student: id(), name: 'Person ' + i, status: applicationStages[i % 6], createdAt: ago(i / 100),
      stagesReached: i % 7 === 0 ? ['applied', 'shortlisted'] : ['applied'], ...(i % 3 && { mockScore: i % 101 }),
    }));
    await JobApplication.collection.insertMany([...rows, { _id: id(), job: jobs[0]._id, student: id(), status: 'applied', withdrawnAt: new Date() }, { _id: id(), job: id(), student: id(), status: 'applied' }]);
  });

  test('pages add up to every applicant once, for each filter and order', async () => {
    const score = row => row.mockScore ?? null;
    const cases = [
      ['', () => true], ['stage=reviewed', row => row.status === 'reviewed'], ['job=' + jobs[1]._id, row => row.job.equals(jobs[1]._id)],
      ['score=0', row => score(row) !== null], ['score=80&stage=hired', row => score(row) >= 80 && row.status === 'hired'], ['score=missing', row => score(row) === null],
    ];
    for (const [query, wanted] of cases) {
      const found = await all(applicants, 'applications', query);
      expect(found.map(row => row._id)).toEqual(rows.filter(wanted).map(row => String(row._id))); // newest first, as they were made
    }
    const inOrder = async order => (await all(applicants, 'applications', 'order=' + order)).map(score);
    const scores = rows.map(score).filter(value => value !== null).sort((a, b) => a - b);
    const unshared = Array(COUNT - scores.length).fill(null);
    expect(await inOrder('low')).toEqual([...scores, ...unshared]);
    expect(await inOrder('high')).toEqual([...scores].reverse().concat(unshared));
  });

  test('the numbers are about everybody, and come only with the first page', async () => {
    const { applications: page, pagination, summary } = await get(applicants, 'stage=applied&job=' + jobs[0]._id);
    expect(page).toHaveLength(20);
    expect(page[0].job).toMatchObject({ title: 'Job 0' });
    const inJob = rows.filter(row => row.job.equals(jobs[0]._id));
    expect(pagination.total).toBe(inJob.filter(row => row.status === 'applied').length);
    expect(summary).toEqual({
      total: COUNT,
      funnel: milestones.map(stage => rows.filter(row => stage === 'applied' || row.status === stage || row.stagesReached.includes(stage)).length),
      stages: Object.fromEntries(applicationStages.map(stage => [stage, inJob.filter(row => row.status === stage).length])),
      jobs: jobs.slice(0, 2).map(({ _id, title }) => ({ _id: String(_id), title })), // the third has no applicants
    });
    expect((await get(applicants, 'page=2')).summary).toBeUndefined();
    expect((await get(applicants, 'job=' + id())).applications).toEqual([]);
  });

  test('moving people out of a stage never hides the ones behind them', async () => {
    const waiting = rows.filter(row => row.status === 'applied').map(row => String(row._id));
    const first = await get(applicants, 'stage=applied');
    for (const app of first.applications) await put(move, { appId: app._id, status: 'shortlisted', previousStatus: 'applied' });
    const next = await get(applicants, 'stage=applied&page=2&shift=-20');
    expect(next.applications.map(row => row._id)).toEqual(waiting.slice(20, 40));
    expect((await get(applicants, 'stage=applied&page=2')).applications.map(row => row._id)).toEqual(waiting.slice(40, 60)); // without it, 20 are skipped

    // The page counts along by itself, and ends up with the server's numbers.
    const counted = first.applications.reduce((summary, app) => afterMove(summary, app, 'shortlisted'), first.summary);
    expect(counted).toEqual((await get(applicants)).summary);
  });

  test('MongoDB reads one page, not all of them', async () => {
    const { read, sorted } = await effort(applicantPage(applicantFilter(jobs, {}), '', { skip: 0, size: 20 }));
    expect(sorted).toBe(false);
    expect(read).toBeLessThan(30);
  });
});

describe('years of sessions', () => {
  const COUNT = 300;
  let expert, student, service;
  const session = (i, fields) => ({ _id: id(), student: student._id, interviewer: expert._id, service: service._id, date: dateKey(Date.now() - (i + 1) * DAY), startTime: '10:00', amount: 100, status: 'completed', ...fields });
  beforeEach(async () => {
    expert = await User.create({ name: 'Meera', email: 'meera@example.com', accountType: 'interviewer' });
    student = await User.create({ name: 'Asha', email: 'asha@example.com' });
    service = await InterviewerService.create({ interviewer: expert._id, type: 'Mock', duration: 45, price: 100 });
    await Booking.collection.insertMany([
      ...many(COUNT, i => session(i, { rating: i % 2 ? 4 : 0, status: i % 10 ? 'completed' : 'refunded' })),
      session(-3, { status: 'paid' }), session(500, { status: 'confirmed' }), session(3, { status: 'pending_payment' }), session(4, { status: 'refund_due' }),
    ]);
  });

  test('201 upcoming bookings and an overdue one page independently of closed history', async () => {
    const next = session(-2, { status: 'confirmed' });
    await Booking.collection.insertMany([next, ...many(199, i => session(-4 - i, { status: 'confirmed' }))]);
    for (const owner of [expert, student]) {
      mockUserId = owner._id;
      const first = await get(bookings, 'view=open');
      expect(first.bookings[0]._id).toBe(String(next._id));
      expect(first.bookings).toHaveLength(20);
      expect(first.pagination).toMatchObject({ total: 202, hasMore: true });
      const open = await all(bookings, 'bookings', 'view=open');
      expect(new Set(open.map(row => row._id)).size).toBe(202);
      expect(open).toHaveLength(202);
      const future = open.slice(0, 201).map(row => row.date);
      expect(future).toEqual([...future].sort());
      expect(open.at(-1).date < dateKey()).toBe(true);
      const closed = await get(bookings, 'view=closed&page=2');
      expect(closed.bookings).toHaveLength(20);
      expect(closed.bookings.every(row => !['paid', 'confirmed'].includes(row.status))).toBe(true);
      if (owner === expert) expect(first.totals).toEqual({ paid: 100 * (270 + 201), ratings: 150, average: 4 });
    }
  });

  test('the first open page precedes history and the money counts all sessions', async () => {
    mockUserId = expert._id;
    const first = await get(bookings);
    expect(first.bookings.map(row => row.status).slice(0, 2)).toEqual(['paid', 'confirmed']); // also one that was never closed
    expect(first.bookings).toHaveLength(22);
    expect(first.bookings[0]).toMatchObject({ student: { name: 'Asha' }, service: { type: 'Mock' } });
    expect(first.totals).toEqual({ paid: 100 * (270 + 1), ratings: 150, average: 4 });
    const every = await all(bookings, 'bookings');
    expect(new Set(every.map(row => row._id)).size).toBe(COUNT + 2);
    expect(every.slice(2).map(row => row.date)).toEqual(every.slice(2).map(row => row.date).sort().reverse());

    const open = await get(bookings, 'view=open');
    expect([open.bookings.length, open.pagination.hasMore, open.totals.ratings]).toEqual([2, false, 150]);
    // Accepting one adds its price. The page does the same sum by itself.
    await put(decide, { id: first.bookings[0]._id, status: 'confirmed' });
    expect((await get(bookings, 'view=open')).totals.paid).toBe(first.totals.paid + 100);

    mockUserId = student._id;
    const own = await all(bookings, 'bookings');
    expect(own).toHaveLength(COUNT + 3); // a student also sees a payment that is owed back
    expect((await get(bookings)).totals).toBeUndefined();
    expect(await effort(Booking.find({ student: student._id, status: { $in: ['completed', 'refunded'] } }).sort({ date: -1, startTime: -1, _id: -1 }).limit(20))).toEqual({ read: expect.any(Number), sorted: false });
  });
});

describe('a student', () => {
  beforeEach(() => { mockUserId = id(); });

  test('sees every application, and the board knows the recent ones', async () => {
    const jobs = many(45, i => ({ _id: id(), company: id(), companyName: 'Orbit', title: 'Job ' + i, isActive: true, publishedAt: ago(i), createdAt: ago(i) }));
    await JobListing.collection.insertMany(jobs);
    await JobApplication.collection.insertMany(jobs.map((job, i) => ({ _id: id(), job: job._id, student: mockUserId, status: 'applied', createdAt: ago(i), ...(i === 1 && { withdrawnAt: new Date() }) })));
    const every = await all(applications, 'applications');
    expect(every.map(row => row.job.title)).toEqual(jobs.map(job => job.title));
    const { applied } = await get(applications);
    const open = await all(board, 'jobs');
    expect(open).toHaveLength(15);
    expect(open.map(job => applied[job._id])).toEqual(['Applied', 'Withdrawn', ...Array(13).fill('Applied')]);
    expect(Object.keys(applied)).toHaveLength(15);
    expect((await get(applications, 'page=2')).applied).toBeUndefined();
  });

  test('gets a history without the text of any answer', async () => {
    const answer = { questionText: 'What is TCP?', userAnswer: 'A long secret answer', category: 'Networking', evaluation: { score: 80, feedback: 'Long feedback', modelUsed: 'groq/x' } };
    await Session.collection.insertMany([
      { user: mockUserId, status: 'completed', role: 'Backend', createdAt: ago(1), summary: { totalQuestions: 3, answeredQuestions: 2 }, answers: [answer, { ...answer, evaluation: { modelUsed: 'unscored' } }, { skipped: true }] },
      { user: mockUserId, status: 'completed', role: 'Backend', createdAt: ago(2), summary: { totalQuestions: 1, answeredQuestions: 1 }, answers: [{ ...answer, evaluation: { modelUsed: 'fallback' } }] },
    ]);
    const find = jest.spyOn(Session, 'find');
    const { sessions } = await get(history);
    expect(sessions).toMatchObject([{ totalQuestions: 3, answeredCount: 2, unscored: true, estimated: false }, { totalQuestions: 1, answeredCount: 1, unscored: false, estimated: true }]);
    const loaded = JSON.stringify(await find.mock.results[0].value.clone());
    expect(loaded).not.toMatch(/secret|feedback|What is TCP/);
    find.mockRestore();
  });
});

test('the job board finds its page through an index, also among many closed jobs', async () => {
  const job = (i, fields) => ({ _id: id(), company: id(), companyName: 'Orbit', title: 'Job ' + i, type: 'Full-time', isActive: true, createdAt: ago(60), publishedAt: ago(i / 10), ...fields });
  await JobListing.collection.insertMany([...many(60, i => job(i)), ...many(1000, i => job(i, { publishedAt: ago(20 + i) })), ...many(500, i => job(i, { isActive: false })), job(0, { publishedAt: null }), job(0, { isDraft: true })]);
  const open = await all(board, 'jobs');
  expect(open.map(row => row.title)).toEqual(many(60, i => 'Job ' + i));
  const find = jest.spyOn(JobListing, 'find');
  await get(board);
  const { read, sorted } = await effort(find.mock.results[0].value.clone());
  expect(sorted).toBe(false);
  expect(read).toBeLessThan(30);
  find.mockRestore();
});
