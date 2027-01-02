import { Session } from '@/lib/models';
import { hasEstimate, hasUnscored, isUnscored, scoredByAI, wasAnswered } from '@/lib/practice/practice-answers';
import { retakeType, sessionScore, skills } from '@/lib/practice/student-progress';

/*
 * A student's numbers worked out the slow and simple way: load every round and look at each answer. The app lets the
 * database add them up instead (lib/practice/student-rounds.js). The tests use this to check that both always agree.
 */
const DAY = 86400000;
const IST = 330 * 60000;
const dayNumber = date => Math.floor((+date + IST) / DAY);
const weekday = day => (new Date(day * DAY).getUTCDay() + 6) % 7;
const isScore = value => Number.isFinite(value) && value >= 0 && value <= 100;
const mean = values => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const best = values => values.length ? Math.max(...values) : null;

export async function numbersByHand(userId, now = new Date()) {
  const rounds = await Session.find({ user: userId, status: 'completed' }).sort({ completedAt: -1 }).lean();
  const scored = rounds.map(round => ({ role: round.role || 'Unknown', score: sessionScore(round), date: round.completedAt, passed: round.summary?.passed })).filter(({ score }) => score !== null);
  const isDated = date => Boolean(date) && date <= now;
  const today = dayNumber(now), monday = today - weekday(today);
  const days = rounds.filter(round => isDated(round.completedAt)).map(round => dayNumber(round.completedAt));
  const undated = days.length < rounds.length;
  const inWeek = start => days.filter(day => day >= start && day < start + 7).length;
  const before = scored.filter(({ date }) => isDated(date) && dayNumber(date) < monday).map(({ score }) => score);
  const scores = scored.map(({ score }) => score);
  let streak = 0;
  const latest = days.includes(today) ? today : today - 1;
  while (days.includes(latest - streak)) streak++;
  const canCompare = !undated && before.length > 0;
  const answers = rounds.flatMap(round => round.answers || []).filter(wasAnswered).filter(answer => !isUnscored(answer.evaluation));

  return {
    stats: {
      totalSessions: rounds.length, estimatedSessions: rounds.filter(hasEstimate).length,
      passRate: scored.length ? Math.round(scored.filter(({ passed }) => passed).length / scored.length * 100) : null,
    },
    studentProgress: {
      average: mean(scores), highest: best(scores),
      change: {
        completed: !undated && rounds.length > inWeek(monday) ? inWeek(monday) : null,
        average: canCompare ? mean(scores) - mean(before) : null,
        highest: canCompare ? best(scores) - best(before) : null,
      },
      dimensions: Object.fromEntries(skills.map(({ key }) => [key, mean(answers.map(answer => answer.evaluation?.[key]).filter(isScore))])),
      chart: scored.filter(({ date }) => isDated(date)).slice(0, 10).reverse().map(({ role, score, date }) => ({ role, score, date })),
      weeks: Array.from({ length: 12 }, (_, i) => monday - 7 * (11 - i)).map(start => ({
        start: new Date(start * DAY - IST), days: [0, 1, 2, 3, 4, 5, 6].filter(i => start + i <= today).map(i => days.filter(day => day === start + i).length),
      })),
      week: undated && !days.length ? null : { count: inWeek(monday), streak, today: weekday(today), active: Array.from({ length: 7 }, (_, i) => days.includes(monday + i)) },
    },
    scoreTrend: scored.slice(0, 100).reverse().map(({ role, score, date }) => ({ role, score, date })),
    rolePerformance: [...new Set(scored.map(({ role }) => role))].map(role => {
      const own = scored.filter(row => row.role === role).map(({ score }) => score);
      return { role, attempts: own.length, avgScore: mean(own), bestScore: best(own) };
    }).sort((a, b) => b.avgScore - a.avgScore),
    recentSessions: rounds.slice(0, 5).map(round => ({
      _id: round._id, role: round.role, difficulty: round.difficulty, avgScore: sessionScore(round), estimated: hasEstimate(round), unscored: hasUnscored(round),
      questionType: retakeType(round), grade: round.summary?.grade, totalQuestions: round.summary?.totalQuestions || round.answers?.length || 0, completedAt: round.completedAt,
    })),
    forCompanies: (scores => ({ score: mean(scores), rounds: scores.length }))(rounds.filter(scoredByAI).map(sessionScore).filter(score => score !== null)),
  };
}
