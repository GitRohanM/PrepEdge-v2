import { focusSkill, nextBooking, retakeType, sessionScore, todaysTasks } from '@/lib/practice/student-progress';

const monday = new Date('2026-12-13T18:30:00Z'); // Monday at midnight IST
const ago = minutes => new Date(monday.getTime() - minutes * 60000);

test('a round without answers has no score, although a zero is saved for it', () => {
  expect(sessionScore({ summary: { avgScore: 0, answeredQuestions: 0 } })).toBeNull();
  expect(sessionScore({ summary: { avgScore: 0, answeredQuestions: 1 } })).toBe(0);
  expect(sessionScore({ summary: { avgScore: 70 } })).toBe(70); // the oldest rounds don't say how many were answered
  expect(sessionScore({})).toBeNull();
});

test('the weakest scored skill comes first, and a skill without a score is never suggested', () => {
  expect(focusSkill(undefined)).toBeUndefined();
  expect(focusSkill({ communicationClarity: 80, realWorldApplication: 0, conceptUnderstanding: 90, problemSolvingApproach: null })).toMatchObject({ key: 'realWorldApplication', questionType: 'Behavioural' });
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
  expect(todaysTasks(plan, monday)).toMatchObject([{ text: 'Study hooks' }]);
  expect(todaysTasks(plan, ago(1))).toMatchObject([{ text: 'Mock interview' }]);
  expect(todaysTasks(plan, ago(-4 * 1440))).toMatchObject([{ text: 'Build a demo' }]);
  expect(todaysTasks(plan, ago(-3 * 1440))).toEqual([]);
  expect(todaysTasks(null)).toEqual([]);
});

test('an unconfirmed booking leaves the student agenda at the start time', () => {
  const paid = { status: 'paid', date: '2035-05-01', startTime: '10:00' };
  const start = new Date('2035-05-01T10:00:00+05:30');
  expect(nextBooking([paid], new Date(+start - 1))).toMatchObject(paid);
  expect(nextBooking([paid], start)).toBeUndefined();
  expect(nextBooking([{ ...paid, status: 'confirmed' }], start)).toBeDefined();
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
