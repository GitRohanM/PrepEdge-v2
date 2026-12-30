/** @jest-environment node */
// The invitation for a confirmed session. Google's own client is replaced; what we ask it for is checked.
import { calendar } from '@googleapis/calendar';
import { createBookingCalendarEvent } from '@/lib/bookings/calendar';

const mockInsert = jest.fn();
jest.mock('@googleapis/calendar', () => ({
  auth: { OAuth2: jest.fn(function OAuth2() { this.setCredentials = jest.fn(); }) },
  calendar: jest.fn(() => ({ events: { insert: (...args) => mockInsert(...args) } })),
}));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logInfo: jest.fn() }));

const env = process.env;
beforeEach(() => {
  process.env = { ...env, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', GOOGLE_CALENDAR_REFRESH_TOKEN: 'token', GOOGLE_CALENDAR_ID: '' };
  jest.clearAllMocks();
  mockInsert.mockResolvedValue({ data: { id: 'e1', hangoutLink: 'https://meet.example/room' } });
});
afterEach(() => { process.env = env; });

const session = { title: 'Session', date: '2026-12-31', startTime: '10:00', durationMinutes: 45, studentEmail: 'asha@example.com', studentName: 'Asha', interviewerEmail: 'meera@example.com', interviewerName: 'Meera' };
const asked = () => mockInsert.mock.calls[0][0];

test.each([
  ['2026-12-31', '10:00', 45, '2026-12-31T04:30:00.000Z', '2026-12-31T05:15:00.000Z'],
  ['2027-01-01', '05:00', 60, '2026-12-31T23:30:00.000Z', '2027-01-01T00:30:00.000Z'], // still the old year in UTC
  ['2028-02-29', '23:45', 30, '2028-02-29T18:15:00.000Z', '2028-02-29T18:45:00.000Z'],
])('a session on %s at %s in India is at the right moment everywhere', async (date, startTime, durationMinutes, start, end) => {
  await createBookingCalendarEvent({ ...session, date, startTime, durationMinutes });
  expect(asked().resource).toMatchObject({ start: { dateTime: start, timeZone: 'Asia/Kolkata' }, end: { dateTime: end, timeZone: 'Asia/Kolkata' } });
});

test('both people are invited to a video call, and the link comes back', async () => {
  mockInsert.mockResolvedValue({ data: { id: 'e1', conferenceData: { entryPoints: [{ entryPointType: 'phone', uri: 'tel:1' }, { entryPointType: 'video', uri: 'https://meet.example/video' }] } } });
  expect(await createBookingCalendarEvent(session)).toEqual({ eventId: 'e1', meetLink: 'https://meet.example/video' });
  expect(asked()).toMatchObject({ calendarId: 'primary', conferenceDataVersion: 1, sendUpdates: 'all' });
  expect(asked().resource.attendees.map(person => person.email)).toEqual(['asha@example.com', 'meera@example.com']);
});

test('without Google, or when it fails, the booking simply has no link', async () => {
  mockInsert.mockRejectedValue(new Error('Quota'));
  expect(await createBookingCalendarEvent(session)).toBeNull();
  delete process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;
  calendar.mockClear();
  expect(await createBookingCalendarEvent(session)).toBeNull();
  expect(calendar).not.toHaveBeenCalled();
});
