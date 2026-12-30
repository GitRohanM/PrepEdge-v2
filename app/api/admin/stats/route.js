import { AdminEvent, Booking, User, Session, Resume, Resource, Question, JobListing } from '@/lib/models';
import { adminRoute, ok, shownRows, shownUsers } from '@/lib/admin/server';
import { publishedJobs } from '@/lib/admin/listings';
import { waitingForApproval } from '@/lib/hiring/company-approval';
import { refundsDue } from '@/lib/payments/refunds';
import { chartRange, chartRows, dateGroup, percentage } from '@/lib/admin/metrics';

const scored = {
  status: 'completed', 'summary.answeredQuestions': { $ne: 0 },
  'summary.avgScore': { $gte: 0, $lte: 100 },
};

// A round that nobody touched for two days won't be finished. No stored status says so, because nothing happens then.
const ABANDONED_AFTER = 2 * 86400000;

function byDay(model, field, range, extra = {}) {
  return model.aggregate([
    { $match: { ...extra, [field]: range } },
    { $group: { _id: dateGroup(field), count: { $sum: 1 } } },
  ]);
}

export const GET = adminRoute(async (request, auth, params) => {
  const { start, end, dates } = chartRange(params.get('days') === '30' ? 30 : 7);
  const range = { $gte: start, $lt: end };
  const quietSince = new Date(Date.now() - ABANDONED_AFTER);
  const shown = await shownRows();
  const pending = { ...shownUsers(), ...await waitingForApproval() };
  const [
    roles, pendingCount, pendingResources, queue, totalSessions, totalResumes, totalQuestions, activeJobs,
    scores, joins, completions, engagement, events, refunds,
  ] = await Promise.all([
    User.aggregate([{ $match: shownUsers() }, { $group: { _id: '$accountType', count: { $sum: 1 } } }]),
    User.countDocuments(pending),
    Resource.countDocuments({ isApproved: false }),
    User.find(pending).sort({ createdAt: 1, _id: 1 }).limit(3).select('name accountType expertise companyName createdAt').lean(),
    Session.countDocuments({ ...shown, status: 'completed' }),
    Resume.countDocuments(shown),
    Question.countDocuments({ isActive: true }),
    JobListing.countDocuments(publishedJobs('active')),
    Session.aggregate([
      { $match: { ...shown, ...scored } },
      { $group: { _id: null, average: { $avg: '$summary.avgScore' }, count: { $sum: 1 } } },
    ]),
    byDay(User, 'createdAt', range, shownUsers()),
    byDay(Session, 'completedAt', range, { ...shown, status: 'completed' }),
    // Group by participant first to count each person once, even after multiple sessions.
    Session.aggregate([
      { $match: { ...shown, createdAt: range } },
      { $group: {
        _id: '$user', started: { $sum: 1 },
        finished: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        abandoned: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'in_progress'] }, { $lt: ['$updatedAt', quietSince] }] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'in_progress'] }, { $gte: ['$updatedAt', quietSince] }] }, 1, 0] } },
      } },
      { $group: {
        _id: null, learners: { $sum: 1 }, started: { $sum: '$started' },
        finished: { $sum: '$finished' }, abandoned: { $sum: '$abandoned' }, inProgress: { $sum: '$inProgress' },
      } },
    ]),
    AdminEvent.find().sort({ createdAt: -1, _id: -1 }).limit(4).select('actor action target area createdAt').lean(),
    Booking.countDocuments({ ...refundsDue(), ...(shown.user && { student: shown.user }) }),
  ]);
  const count = role => roles.find(row => row._id === role)?.count ?? 0;
  const { learners = 0, started = 0, finished = 0, inProgress = 0, abandoned = 0 } = engagement[0] || {};
  return ok({
    stats: {
      totalUsers: roles.reduce((sum, row) => sum + row.count, 0),
      students: count('student'), interviewers: count('interviewer'), companies: count('company'),
      totalSessions, totalQuestions, totalResumes, activeJobs, pendingCount, pendingResources, refunds,
      avgScore: scores.length ? Math.round(scores[0].average) : null, scoredSessions: scores[0]?.count ?? 0,
    },
    period: { learners, started, finished, inProgress, abandoned, completion: percentage(finished, started) },
    series: chartRows(dates, joins, completions), queue, events,
  });
});
