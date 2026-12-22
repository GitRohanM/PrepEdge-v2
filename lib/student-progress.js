import { BOOKING_ZONE, startOfSession } from './booking-time';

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
const mean = values => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const best = values => values.length ? values.reduce((a, b) => Math.max(a, b)) : null;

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

// The overview query supplies completed sessions in reverse chronological order.
export function studentProgress(sessions, now = new Date()) {
  const today = dayNumber(now);
  const monday = today - weekday(today);
  const days = new Set();
  const scores = [];
  const priorScores = [];
  const chart = [];
  const weekCounts = Array(8).fill(0);
  const measurements = Object.fromEntries(skills.map(({ key }) => [key, []]));
  let count = 0;
  let undated = false;

  for (const session of sessions) {
    const date = new Date(session.completedAt);
    const dated = session.completedAt && Number.isFinite(date.getTime()) && date <= now;
    const day = dated ? dayNumber(date) : null;
    if (dated) {
      days.add(day);
      if (day >= monday) count++;
      const weeksAgo = Math.ceil(Math.max(0, monday - day) / 7);
      if (weeksAgo < 8) weekCounts[7 - weeksAgo]++;
    } else {
      undated = true;
    }

    const score = sessionScore(session);
    if (score !== null) {
      scores.push(score);
      if (dated && day < monday) priorScores.push(score);
      if (dated && chart.length < 10) chart.push({ date, score, role: session.role });
    }

    for (const answer of session.answers || []) {
      if (answer.skipped || !answer.userAnswer?.trim() || answer.userAnswer === '(Skipped)') continue;
      for (const { key } of skills) {
        const value = answer.evaluation?.[key];
        if (isScore(value)) measurements[key].push(value);
      }
    }
  }

  let streak = 0;
  const latest = days.has(today) ? today : today - 1;
  while (days.has(latest - streak)) streak++;

  // Compare the same lifetime cards now and at the start of Monday.
  const average = mean(scores);
  const highest = best(scores);
  const canCompare = !undated && priorScores.length > 0;
  return {
    average, highest,
    change: {
      completed: !undated && sessions.length > count ? count : null,
      average: canCompare ? average - mean(priorScores) : null,
      highest: canCompare ? highest - best(priorScores) : null,
    },
    dimensions: Object.fromEntries(skills.map(({ key }) => [key, mean(measurements[key])])),
    chart: chart.reverse(),
    // The last eight weeks, oldest first. A quiet week stays in the list as zero.
    weeks: weekCounts.map((total, index) => ({ start: new Date((monday - 7 * (7 - index)) * DAY - IST_OFFSET), count: total })),
    week: undated && !days.size ? null : {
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

export function todaysTasks(plan, now = new Date()) {
  if (!Array.isArray(plan?.weekPlan)) return [];
  return plan.weekPlan.flatMap(entry =>
    coversToday(entry?.day, now) && Array.isArray(entry.tasks) ? entry.tasks.filter(t => typeof t === 'string' && t.trim()) : []);
}

export function nextBooking(bookings, now = new Date()) {
  return bookings.filter(b => ['paid', 'confirmed'].includes(b.status))
    .map(b => ({
      ...b, starts: new Date(startOfSession(b)),
    }))
    .filter(b => b.starts >= now)
    .sort((a, b) => a.starts - b.starts)[0];
}
