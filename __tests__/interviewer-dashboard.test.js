import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import InterviewerDashboard from '@/app/interviewer/page';
import InterviewerProfile from '@/app/interviewer/profile/page';
import SlotsPage from '@/app/interviewer/slots/page';
import ServicesPage from '@/app/interviewer/services/page';
import Bookings from '@/app/interviewer/bookings/page';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { interviewerAgenda, meetingUrl, sessionCountdown } from '@/lib/interviewer-agenda';
import { dateKey, formatBooking, formatTime, startOfSession } from '@/lib/booking-time';

jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: jest.fn() }));
const now = Date.parse('2026-12-18T08:30:00+05:30');
const user = { _id: 'coach', name: 'Test Coach', interviewerBio: 'Mentor', isApprovedInterviewer: true };
const service = { _id: 's', type: 'System design', duration: 45, price: 900 };
const slot = { _id: 't', date: '2026-12-18', startTime: '10:00', endTime: '10:45', isBooked: true };
const booking = { _id: 'b', service, slot, student: { name: 'Test Student' }, status: 'paid', amount: 900 };
const response = data => ({ json: async () => data });

function load(data) {
  fetch.mockImplementation(url => {
    if (url === '/api/users/profile') return Promise.resolve(response({ success: true, user }));
    const values = { '/api/bookings/mine': 'bookings', '/api/services?interviewer=coach': 'services', '/api/slots': 'slots' };
    const key = values[url];
    return Promise.resolve(response({ success: !!key, [key]: data[key] || [] }));
  });
}

beforeEach(() => {
  jest.spyOn(Date, 'now').mockReturnValue(now);
  useWorkspaceUser.mockReturnValue(user);
  fetch.mockReset();
  load({ bookings: [booking], services: [service], slots: [slot] });
});
afterEach(() => jest.restoreAllMocks());

test('uses IST across midnight, handles noon, and falls back to the populated slot', () => {
  expect(dateKey(Date.parse('2026-12-17T18:30Z'))).toBe('2026-12-18');
  expect(formatBooking(booking)).toBe('Fri, 18 Dec · 10:00 AM');
  expect(formatTime('00:15')).toBe('12:15 AM');
  expect(formatTime('12:30')).toBe('12:30 PM');
  expect(startOfSession({ date: '2026-02-31', startTime: '10:30' })).toBeNaN();
  expect(startOfSession({ date: '2026-12-18', startTime: '24:00' })).toBeNaN();
  expect(meetingUrl('javascript:alert(1)')).toBe('');
});

test('highlights live and upcoming confirmed sessions and filters expired, invalid and taken slots', () => {
  const confirmed = { ...booking, status: 'confirmed' };
  const ongoing = { ...confirmed, startTime: '08:15' };
  const later = { ...confirmed, date: '2026-12-25' };
  const open = { ...slot, isBooked: false };
  const sessions = [booking, later, confirmed, ongoing, { ...confirmed, status: 'cancelled' }, { ...confirmed, startTime: '07:00' }];
  const agenda = interviewerAgenda(sessions, [slot, open, {}, { ...open, startTime: '08:10' }], now);
  expect(agenda.open).toEqual([open]);
  expect(agenda.week).toHaveLength(7);
  expect(agenda.week.flatMap(d => d.sessions)).toHaveLength(2);
  expect(sessionCountdown(agenda.next.starts, now)).toBe('Session in progress');
  expect(interviewerAgenda(sessions, [], now + 30 * 60000).next.starts).toBe(startOfSession(slot));
});

test('acceptance moves a paid request into the schedule, with a separate payment badge and join link', async () => {
  render(<InterviewerDashboard />);
  expect(await screen.findByText('Setup complete')).toBeVisible();
  const queue = within(screen.getByRole('region', { name: 'Bookings' }));
  expect(queue.getByText('Paid')).toBeVisible();
  expect(queue.getByText('Fri, 18 Dec · 10:00 AM')).toBeVisible();
  expect(screen.queryByText(/Next session in/)).toBeNull();
  expect(screen.getByText('₹900')).toBeVisible();
  fetch.mockResolvedValueOnce(response({ success: true, booking: { ...booking, status: 'confirmed', meetingLink: 'https://meet.example/test' } }));
  fireEvent.click(queue.getByRole('button', { name: 'Accept' }));
  expect(await screen.findByText('Next session in 1h 30m')).toBeVisible();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ id: 'b', status: 'confirmed' });
  fireEvent.click(queue.getByRole('button', { name: 'Confirmed' }));
  expect(queue.getByRole('link', { name: /Join session/ })).toHaveAttribute('href', 'https://meet.example/test');
  expect(queue.getByText('Paid')).toBeVisible();
});

test('declining requires confirmation and only removes the request after a successful update', async () => {
  render(<InterviewerDashboard />);
  const decline = await screen.findByRole('button', { name: 'Decline' });
  jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  fireEvent.click(decline);
  expect(fetch).toHaveBeenCalledTimes(3);
  fetch.mockResolvedValueOnce(response({ success: false, message: 'Refresh required' }));
  fireEvent.click(decline);
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh required');
  fetch.mockResolvedValueOnce(response({ success: true, booking: { ...booking, status: 'cancelled', slot: { ...slot, isBooked: false } } }));
  fireEvent.click(decline);
  expect(await screen.findByText('No pending bookings')).toBeVisible();
  expect(screen.getByText('10:00 AM – 10:45 AM')).toBeVisible();
});

test('an incomplete profile keeps the checklist and does not invent a session', async () => {
  useWorkspaceUser.mockReturnValue({ ...user, isApprovedInterviewer: false });
  load({});
  render(<InterviewerDashboard />);
  expect(await screen.findByText('1/4')).toBeVisible();
  expect(screen.queryByText('Next 7 days')).toBeNull();
  expect(screen.getByText('No open slots')).toBeVisible();
  expect(screen.getByText('No services yet')).toBeVisible();
  expect(screen.queryByText(/Next session in/)).toBeNull();
});

test('booking management saves links and student notes and retains completion', async () => {
  const confirmed = { ...booking, status: 'confirmed' };
  load({ bookings: [confirmed] });
  render(<Bookings />);
  fireEvent.change(await screen.findByLabelText('Meeting link'), { target: { value: 'https://meet.example/new' } });
  fireEvent.change(screen.getByLabelText('Note for student'), { target: { value: 'Bring a CV' } });
  const saved = { ...confirmed, meetingLink: 'https://meet.example/new', interviewerNotes: 'Bring a CV' };
  fetch.mockResolvedValueOnce(response({ success: true, booking: saved }));
  fireEvent.click(screen.getByText('Save changes'));
  expect(await screen.findByRole('link', { name: /Join session/ })).toBeVisible();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ id: 'b', meetingLink: saved.meetingLink, interviewerNotes: 'Bring a CV' });
  fetch.mockResolvedValueOnce(response({ success: true, booking: { ...saved, status: 'completed' } }));
  fireEvent.click(screen.getByText('Mark as completed'));
  expect(await screen.findByText('Completed')).toBeVisible();
  expect(screen.queryByRole('link', { name: /Join session/ })).toBeNull();
});

test('availability defaults to tomorrow in IST and keeps a valid end time after a late start', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-18T23:30:00Z'));
  render(<SlotsPage />);
  expect(await screen.findByLabelText('Select Date')).toHaveValue('2026-12-20');
  await waitFor(() => expect(screen.getByText('Fri, 18 Dec')).toBeVisible());
  fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '20:30' } });
  expect(screen.getByLabelText('End Time')).toHaveValue('21:00');
  expect(screen.getByText('9:00 PM')).toBeInTheDocument();
});

test('service management scopes its list to the signed-in interviewer', async () => {
  render(<ServicesPage />);
  expect(await screen.findByText('System design')).toBeInTheDocument();
  expect(fetch.mock.calls[0][0]).toBe('/api/services?interviewer=coach');
});

test('profile displays numeric totals and only averages rated completed sessions', async () => {
  load({ bookings: [{ ...booking, status: 'completed', rating: 4 }, { ...booking, rating: 5 }] });
  render(<InterviewerProfile />);
  expect(await screen.findByText('4.0 ★', { selector: '.sr-only' })).toBeInTheDocument();
  expect(screen.getByText('Total Bookings').parentElement).toHaveTextContent('2');
  expect(screen.queryByText('[object Object]')).toBeNull();
  await waitFor(() => expect(screen.getByText('1 session')).toBeVisible());
});
