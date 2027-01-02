import { BOOKING_ZONE, startOfSession } from '../bookings/booking-time.js';
import { hasEstimate, isUnscored, scoredByAI, wasAnswered } from './practice-answers.js';

export const PRACTICE_ZONE = BOOKING_ZONE;
const DAY = 86400000;
const IST_OFFSET = 330 * 60000;
const dayNumber = date => Math.floor((date.getTime() + IST_OFFSET) / DAY);
const weekday = day => (new Date(day * DAY).getUTCDay() + 6) % 7;

export const skills = [
  {
    key: 'communicationClarity', name: 'Communication', color: 'var(--meter-purple)',
    questionType: 'Behavioural', tip: 'Tell a short story. Describe the situation, your task, what you did and the result.',
  },
  {
    key: 'conceptUnderstanding', name: 'Technical ability', color: 'var(--meter-green)',
    questionType: 'Technical', tip: 'Explain each concept in plain language, then give one example of how it works.',
  },
  {
    key: 'problemSolvingApproach', name: 'Problem solving', color: 'var(--meter-amber)',
    questionType: 'Technical', tip: 'State your assumptions, compare two approaches and explain why you chose one.',
  },
  {
    key: 'realWorldApplication', name: 'Practical application', color: 'var(--meter-blue)',
    questionType: 'Behavioural', tip: 'Use a real project to explain a decision you made and the impact it had.',
  },
];

const isScore = value => Number.isFinite(value) && value >= 0 && value <= 100;
const add = values => values.reduce((a, b) => a + b, 0);

export function sessionScore(session) {
  // An all-skipped round has an auto-filled zero in the database.
  const { answeredQuestions, avgScore } = session.summary || {};
  return answeredQuestions !== 0 && isScore(avgScore) ? avgScore : null;
}

export function retakeType(session) {
  const categories = new Set(session.answers?.map(answer => answer.category));
  const type = session.questionType || (categories.size === 1 && [...categories][0]);
  if (type === 'Behavioral') return 'Behavioural';
  return ['Technical', 'Behavioural'].includes(type) ? type : 'Mixed';
}

export function focusSkill(dimensions) {
  const skill = skills.filter(({ key }) => isScore(dimensions?.[key]))
    .sort((a, b) => dimensions[a.key] - dimensions[b.key])[0];
  return skill && { ...skill, score: dimensions[skill.key] };
}

/** Raise this when roundNumbers changes. Rounds with an older version then get their numbers again (lib/practice/student-rounds.js). */
export const NUMBERS_VERSION = 2;

const WEEKS = 12; // in the practice calendar

/**
 * What the averages need to know about one finished round. It is worked out once, when the round ends. A skill is kept
 * as a sum and a count, because every answer weighs the same in an average, however many a round has.
 */
export function roundNumbers(session) {
  // Pending evaluations can have zeroes from the database defaults.
  const scoredAnswers = (session.answers || []).filter(answer => wasAnswered(answer) && !isUnscored(answer.evaluation));
  return {
    version: NUMBERS_VERSION,
    scored: sessionScore(session) !== null,
    scoredByAI: scoredByAI(session),
    estimated: hasEstimate(session),
    skills: Object.fromEntries(skills.map(({ key }) => {
      const values = scoredAnswers.map(answer => answer.evaluation?.[key]).filter(isScore);
      return [key, { sum: add(values), count: values.length }];
    })),
  };
}

/** The weeks of a student begin on Monday in India. `dayOf` counts days the same way inside a MongoDB query. */
export function practiceCalendar(now) {
  const today = dayNumber(now);
  const monday = today - weekday(today);
  const starts = day => new Date(day * DAY - IST_OFFSET);
  return {
    monday: starts(monday), firstWeek: starts(monday - 7 * (WEEKS - 1)),
    dayOf: field => ({ $floor: { $divide: [{ $add: [{ $toLong: field }, IST_OFFSET] }, DAY] } }),
  };
}

/**
 * The cards and charts of one student.
 * `totals` has one row per period ("before" this week, "thisWeek", "undated") and role. `days` maps the days of the
 * last weeks (from `firstWeek` on) to how many rounds ended then. `trend` has the latest scored rounds, oldest first.
 */
export async function studentProgress({ totals, days, olderDays, trend }, now = new Date()) {
  const today = dayNumber(now);
  const monday = today - weekday(today);
  const rowsOf = period => totals.filter(row => row._id.period === period);
  const sum = (key, rows = totals) => add(rows.map(row => row[key]));
  const mean = (key, count, rows) => sum(count, rows) ? Math.round(sum(key, rows) / sum(count, rows)) : null;
  const best = (rows = totals) => sum('scored', rows) ? Math.max(...rows.filter(row => row.scored).map(row => row.best)) : null;

  const latest = days.has(today) ? today : today - 1;
  const streakIn = known => { let length = 0; while (known.has(latest - length)) length++; return length; };
  let streak = streakIn(days);
  if (latest - streak < monday - 7 * (WEEKS - 1)) streak = streakIn(await olderDays());

  // Compare the same lifetime cards now and at the start of Monday.
  const before = rowsOf('before');
  const undated = rowsOf('undated').length > 0;
  const count = sum('rounds', rowsOf('thisWeek'));
  const average = mean('score', 'scored');
  const highest = best();
  const canCompare = !undated && sum('scored', before) > 0;
  return {
    average, highest,
    change: {
      completed: !undated && sum('rounds') > count ? count : null,
      average: canCompare ? average - mean('score', 'scored', before) : null,
      highest: canCompare ? highest - best(before) : null,
    },
    dimensions: Object.fromEntries(skills.map(({ key }) => [key, mean(key + 'Sum', key + 'Count')])),
    chart: trend.filter(({ date }) => date && date <= now).slice(-10),
    // The last weeks, oldest first, with a number for each day. A quiet day is a zero, and this week ends today.
    weeks: Array.from({ length: WEEKS }, (_, index) => monday - 7 * (WEEKS - 1 - index)).map(start => ({
      start: new Date(start * DAY - IST_OFFSET),
      days: Array.from({ length: Math.min(7, today - start + 1) }, (_, index) => days.get(start + index) || 0),
    })),
    week: undated && !before.length && !count ? null : {
      count, streak, today: weekday(today),
      active: Array.from({ length: 7 }, (_, index) => days.has(monday + index)),
    },
  };
}

// Saved plans have weekday names or numbered ranges and no start date.
export function coversToday(day, now = new Date()) {
  const index = weekday(dayNumber(now));
  const label = String(day ?? '').trim().toLowerCase();
  const range = label.match(/^(?:days?\s*)?([1-7])(?:\s*(?:[-–—]|to)\s*(?:day\s*)?([1-7]))?\b/);
  return range ? index + 1 >= Number(range[1]) && index + 1 <= Number(range[2] || range[1])
    : label.startsWith(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][index]);
}

/** How a ticked task is saved in `studyPlan.done`: its places in the plan, both counted from 0. */
export const taskId = (day, task) => day + '-' + task;

/** The tasks for today as { day, task, text }, where `day` and `task` are their places in the plan. */
export function todaysTasks(plan, now = new Date()) {
  if (!Array.isArray(plan?.weekPlan)) return [];
  return plan.weekPlan.flatMap((entry, day) => coversToday(entry?.day, now) && Array.isArray(entry.tasks)
    ? entry.tasks.map((text, task) => ({ day, task, text })).filter(({ text }) => typeof text === 'string' && text.trim()) : []);
}

export function nextBooking(bookings, now = new Date()) {
  return bookings.filter(b => ['paid', 'confirmed'].includes(b.status))
    .map(b => ({
      ...b, starts: new Date(startOfSession(b)),
    }))
      .filter(b => b.status === 'paid' ? b.starts > now : b.starts >= now)
    .sort((a, b) => a.starts - b.starts)[0];
}
