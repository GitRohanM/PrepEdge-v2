import {
  studentProgress, focusSkill, nextBooking, retakeType, sessionScore, todaysTasks,
} from '@/lib/student-progress';

const monday = new Date('2026-12-13T18:30:00Z'); // Monday at midnight IST
const ago = minutes => new Date(monday.getTime() - minutes * 60000);
const round = (minutes, score) => ({ completedAt: ago(minutes), summary: { avgScore: score, answeredQuestions: 1 } });

test('new students see a zero count, no invented scores or comparisons and no suggested weakness', () => {
  const result = studentProgress([], monday);
  expect(result).toMatchObject({
    average: null, highest: null, week: { count: 0, streak: 0 }, chart: [],
    change: { completed: null, average: null, highest: null },
  });
  expect(focusSkill(result.dimensions)).toBeUndefined();
  expect(studentProgress([round(0, 80)], monday).change.average).toBeNull();
});

test('a skipped round counts toward activity without contributing the default zero', () => {
  const skipped = { ...round(0, 0), summary: { avgScore: 0, answeredQuestions: 0 } };
  expect(sessionScore(skipped)).toBeNull();
  const result = studentProgress([skipped, round(1, 0)], monday);
  expect(result.average).toBe(0);
  expect(result.chart).toHaveLength(1);
  expect(result.week.count).toBe(1);
});

test('Monday resets the weekly goal while the streak continues and trends reflect lifetime totals', () => {
  const result = studentProgress([round(0, 100), round(1, 60), round(2, 80), round(1441, 60)], monday);
  expect(result.week).toEqual({ count: 1, streak: 3, today: 0, active: [true, false, false, false, false, false, false] });
  expect(result.change).toEqual({ completed: 1, average: 8, highest: 20 });
  expect(result.chart.map(x => x.score)).toEqual([60, 80, 60, 100]);
});

test('a missing completion date does not create a chart point, streak or comparison', () => {
  const undated = { ...round(0, 70), completedAt: null };
  expect(studentProgress([undated], monday).week).toBeNull();
  const result = studentProgress([undated, round(3000, 60)], monday);
  expect(result.week.streak).toBe(0);
  expect(result.week.count).toBe(0);
  expect(result.average).toBe(65);
  expect(result.chart).toHaveLength(1);
  expect(result.change.average).toBeNull();
});

test('week and streak use the full history even when there are more than ten recent interviews', () => {
  const result = studentProgress(Array.from({ length: 15 }, (_, i) => round(1 + i * 1440, 80 - i)), ago(-1440));
  expect(result.week.streak).toBe(0);
  expect(result.chart.map(x => x.score)).toEqual([71, 72, 73, 74, 75, 76, 77, 78, 79, 80]);
  const sameDay = Array.from({ length: 12 }, (_, i) => round(-i, 60));
  expect(studentProgress(sameDay, ago(-12)).week.count).toBe(12);
});

test('skill averages exclude empty answers, skipped answers and missing values but preserve actual zero scores', () => {
  const { dimensions } = studentProgress([{ ...round(0, 72), answers: [
    { userAnswer: '', evaluation: { communicationClarity: 0 } },
    { userAnswer: 'Skipped', skipped: true, evaluation: { communicationClarity: 0 } },
    { userAnswer: 'My answer', evaluation: { communicationClarity: 80, realWorldApplication: 0 } },
    { userAnswer: 'Other', evaluation: { conceptUnderstanding: 90 } },
  ] }], monday);
  expect(dimensions).toEqual({ communicationClarity: 80, realWorldApplication: 0, conceptUnderstanding: 90, problemSolvingApproach: null });
  expect(focusSkill(dimensions)).toMatchObject({ key: 'realWorldApplication', questionType: 'Behavioural' });
  expect(focusSkill({ problemSolvingApproach: 35, communicationClarity: 60 }).questionType).toBe('Technical');
});

test('retakes respect saved types and infer only unambiguous legacy types', () => {
  const answers = [{ category: 'Technical' }, { category: 'Technical' }];
  expect(retakeType({ questionType: 'Behavioural', answers })).toBe('Behavioural');
  expect(retakeType({ answers })).toBe('Technical');
  expect(retakeType({ answers: [...answers, { category: 'HR' }] })).toBe('Mixed');
  expect(retakeType({})).toBe('Mixed');
});

test('numbered day ranges and named days use the weekly plan without filling gaps', () => {
  const plan = { weekPlan: [
    { day: 'Day 1-2', tasks: ['Study hooks'] }, { day: 'Days 5–6', tasks: ['Build a demo'] },
    { day: 'Sunday', tasks: ['Mock interview'] },
  ] };
  expect(todaysTasks(plan, monday)).toEqual(['Study hooks']);
  expect(todaysTasks(plan, ago(1))).toEqual(['Mock interview']);
  expect(todaysTasks(plan, ago(-4 * 1440))).toEqual(['Build a demo']);
  expect(todaysTasks(plan, ago(-3 * 1440))).toEqual([]);
  expect(todaysTasks(null)).toEqual([]);
});

test('the next paid or confirmed expert slot is chosen by IST start time regardless of creation order', () => {
  const booking = { status: 'confirmed', date: '2026-12-14', startTime: '10:30' };
  const bookings = [
    booking, { ...booking, status: 'cancelled', startTime: '08:30' },
    { ...booking, status: 'pending_payment', startTime: '09:15' },
    { ...booking, status: 'paid', startTime: '09:30' },
    { ...booking, date: '2026-12-13', startTime: '23:59' },
  ];
  expect(nextBooking(bookings, monday).startTime).toBe('09:30');
  expect(nextBooking(bookings, ago(-10 * 60)).startTime).toBe('10:30');
  expect(nextBooking(bookings, ago(-11 * 60))).toBeUndefined();
});

test('weekly practice covers the latest eight weeks in order, including quiet ones', () => {
  const day = 1440;
  const { weeks } = studentProgress([round(0, 70), round(1, 60), round(8 * day, 50), round(49 * day, 40), round(80 * day, 90)], monday);
  expect(weeks.map(week => week.count)).toEqual([1, 0, 0, 0, 0, 1, 1, 1]);
  expect(weeks.at(-1).start).toEqual(monday);
});
