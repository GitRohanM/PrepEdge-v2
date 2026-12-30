import mongoose from 'mongoose';
import { Session } from '../models';
import { hasUnscored } from './practice-answers';
import { NUMBERS_VERSION, practiceCalendar, retakeType, roundNumbers, sessionScore, skills, studentProgress } from './student-progress';

/*
 * One student's numbers over all their finished rounds. No total is saved anywhere: MongoDB adds up the few numbers
 * that each round keeps about itself, so deleting a round corrects everything. Only the sums leave the database, and
 * never an answer, so a long history gives as little to load as a short one.
 */
const finished = userId => ({ user: new mongoose.Types.ObjectId(userId), status: 'completed' });
export const countIf = condition => ({ $sum: { $cond: [condition, 1, 0] } });
export const sumIf = (condition, value) => ({ $sum: { $cond: [condition, value, 0] } });

/**
 * An older round keeps its averages exactly as they are. Only one that was interrupted while it was being finished
 * has none yet: it still has the zeros of a new round.
 */
function completeSummary(round) {
  const { summary, answers = [] } = round;
  if (summary && (summary.totalQuestions || summary.answeredQuestions !== 0)) {
    return { ...summary, totalQuestions: summary.totalQuestions || answers.length, ...roundNumbers(round) };
  }
  const session = Session.hydrate(round);
  session.computeSummary();
  return session.toObject().summary;
}

/** Refresh older summaries on first use, a few at a time. */
async function addMissingNumbers(userId) {
  const outdated = { ...finished(userId), 'summary.version': { $ne: NUMBERS_VERSION } };
  for (;;) {
    // Read as they were saved: filled-in defaults would turn a skill that was never scored into a zero.
    const rounds = await Session.find(outdated).limit(50).lean();
    if (!rounds.length) return;
    // A saved answer may have received its score and a fresh summary since the read.
    await Session.bulkWrite(rounds.map(round => ({
      updateOne: { filter: { _id: round._id, ...outdated }, update: { $set: { summary: completeSummary(round) } } },
    })), { timestamps: false });
  }
}

/** Reads the numbers of every finished round once, and returns one row for each group. */
export async function addUp(userId, group) {
  const read = () => Session.aggregate([
    { $match: finished(userId) },
    { $group: { ...group, outdated: countIf({ $ne: ['$summary.version', NUMBERS_VERSION] }) } },
  ]);
  const rows = await read();
  if (!rows.some(row => row.outdated)) return rows;
  await addMissingNumbers(userId);
  return read();
}

/** Everything the dashboard and analytics show. */
export async function studentNumbers(userId, now = new Date()) {
  const { monday, eightWeeksAgo, dayOf } = practiceCalendar(now);
  // A round without a date, or with one in the future, counts in the totals but not in any week.
  const period = { $cond: [
    { $and: ['$completedAt', { $lte: ['$completedAt', now] }] },
    { $cond: [{ $gte: ['$completedAt', monday] }, 'thisWeek', 'before'] }, 'undated',
  ] };
  const totals = await addUp(userId, {
    _id: { period, role: { $ifNull: ['$role', ''] } },
    rounds: { $sum: 1 },
    scored: countIf('$summary.scored'),
    score: sumIf('$summary.scored', '$summary.avgScore'),
    best: { $max: { $cond: ['$summary.scored', '$summary.avgScore', null] } },
    passed: countIf({ $and: ['$summary.scored', '$summary.passed'] }),
    estimated: countIf('$summary.estimated'),
    ...Object.fromEntries(skills.flatMap(({ key }) => [
      [key + 'Sum', { $sum: `$summary.skills.${key}.sum` }], [key + 'Count', { $sum: `$summary.skills.${key}.count` }],
    ])),
  });

  const practiceDays = async since => new Map((await Session.aggregate([
    { $match: { ...finished(userId), completedAt: { $gte: since, $lte: now } } },
    { $group: { _id: dayOf('$completedAt'), rounds: { $sum: 1 } } },
  ])).map(({ _id, rounds }) => [_id, rounds]));
  const latest = (filter, limit) => Session.find({ ...finished(userId), ...filter }).sort({ completedAt: -1 }).limit(limit);
  const [days, trend, recent] = await Promise.all([
    practiceDays(eightWeeksAgo),
    latest({ 'summary.scored': true }, 100).select('role completedAt summary.avgScore -_id').lean(),
    latest({}, 5).select('role difficulty questionType completedAt summary answers.category answers.evaluation.modelUsed').lean(),
  ]);

  const sum = (key, rows = totals) => rows.reduce((total, row) => total + row[key], 0);
  const roles = new Map();
  for (const row of totals.filter(row => row.scored)) {
    const role = row._id.role || 'Unknown';
    roles.set(role, [...roles.get(role) || [], row]);
  }
  const scoreTrend = trend.reverse().map(({ role, completedAt, summary }) => ({ role: role || 'Unknown', score: summary.avgScore, date: completedAt }));

  return {
    stats: {
      totalSessions: sum('rounds'),
      passRate: sum('scored') ? Math.round(sum('passed') / sum('scored') * 100) : null,
      estimatedSessions: sum('estimated'),
    },
    // Hardly anybody practises every day for eight weeks. Only their streak needs the older days as well.
    studentProgress: await studentProgress({ totals, days, olderDays: () => practiceDays(new Date(0)), trend: scoreTrend }, now),
    scoreTrend, // up to 100 scored rounds, oldest first
    rolePerformance: [...roles].map(([role, rows]) => ({
      role, attempts: sum('scored', rows), avgScore: Math.round(sum('score', rows) / sum('scored', rows)), bestScore: Math.max(...rows.map(row => row.best)),
    })).sort((a, b) => b.avgScore - a.avgScore || b.attempts - a.attempts),
    recentSessions: recent.map(session => ({
      _id: session._id,
      role: session.role,
      difficulty: session.difficulty,
      avgScore: sessionScore(session),
      estimated: session.summary.estimated,
      unscored: hasUnscored(session),
      questionType: retakeType(session),
      grade: session.summary.grade,
      totalQuestions: session.summary.totalQuestions,
      completedAt: session.completedAt,
    })),
  };
}
