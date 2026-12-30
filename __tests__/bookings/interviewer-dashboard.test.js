import { fireEvent, render, screen, within } from '@testing-library/react';
import InterviewerDashboard from '@/app/interviewer/page';
import InterviewerProfile from '@/app/interviewer/profile/page';
import SlotsPage from '@/app/interviewer/slots/page';
import ServicesPage from '@/app/interviewer/services/page';
import Bookings from '@/app/interviewer/bookings/page';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { bookingGroups, interviewerAgenda, meetingUrl, sessionCountdown } from '@/lib/bookings/interviewer-agenda';
import { dateKey, formatBooking, formatTime, startOfSession } from '@/lib/bookings/booking-time';

jest.mock('@/components/account/account-settings', () => ({ AccountSettings: () => null })); // tested in account-settings.test.js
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
    if (url.startsWith('/api/bookings/mine')) {
      const bookings = (data.bookings || []).filter(b => ['paid', 'confirmed'].includes(b.status) === url.includes('view=open'));
      return Promise.resolve(response({ success: true, bookings, totals: { paid: 0, ratings: 0, average: null, ...data.totals } }));
    }
    const values = { '/api/services?interviewer=coach': 'services', '/api/slots': 'slots' };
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

test('groups bookings by what the expert must do, with missed requests and unfinished sessions apart', () => {
  const at = (id, status, startTime) => ({ ...booking, _id: id, status, startTime });
  const groups = bookingGroups([at('later', 'paid', '12:00'), at('soon', 'paid', '09:00'), at('missed', 'paid', '08:00'), at('live', 'confirmed', '08:15'), at('over', 'confirmed', '07:00'), at('done', 'completed', '06:00')], now);
  const ids = key => groups[key].map(row => row.booking._id);
  expect(ids('requests')).toEqual(['soon', 'later']);
  expect(ids('upcoming')).toEqual(['live']);
  expect(ids('toFinish')).toEqual(['over', 'missed']);
  expect(ids('earlier')).toEqual(['done']);
});

test.each([Bookings, InterviewerDashboard])('a late confirmation reloads the request and explains the refund in %p', async Page => {
  render(<Page />);
  const accept = await screen.findByRole('button', { name: 'Accept' });
  Date.now.mockReturnValue(startOfSession(booking));
  fetch.mockResolvedValueOnce(response({ success: false, code: 'CONFIRMATION_CLOSED', message: 'Too late to accept. A refund is due.' }));
  fireEvent.click(accept);
  expect(await screen.findByText('Not answered in time')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  expect(screen.getByText(/refund is due/i)).toBeVisible();
  expect(fetch.mock.calls.filter(([url]) => url.startsWith('/api/bookings/mine?view=open'))).toHaveLength(2);
});

test('accepting moves a request into the schedule', async () => {
  render(<InterviewerDashboard />);
  expect(await screen.findByText('You’re set up, and students can book you.')).toBeVisible();
  const requests = within(screen.getByRole('region', { name: 'Requests' }));
  expect(requests.getByText('Fri, 18 Dec, 10:00 AM IST')).toBeVisible();
  expect(requests.getByText(/Student paid ₹900/)).toBeVisible();
  expect(screen.queryByText(/Next session in/)).toBeNull();
  fetch.mockResolvedValueOnce(response({ success: true, booking: { ...booking, status: 'confirmed', meetingLink: 'https://meet.example/test' } }));
  fireEvent.click(requests.getByRole('button', { name: 'Accept' }));
  expect(await screen.findByText('Next session in 1h 30m')).toBeVisible();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ id: 'b', status: 'confirmed' });
  expect(screen.getByRole('link', { name: 'Join session with Test Student' })).toHaveAttribute('href', 'https://meet.example/test');
  expect(screen.getByText('Session with Test Student confirmed.')).toBeVisible();
  expect(screen.getByText('No requests waiting')).toBeVisible();
  expect(screen.getByText('Paid by students').nextSibling).toHaveTextContent('₹900'); // counted along, without asking again
});

test('declining asks first, keeps the request after an error and opens the time again', async () => {
  render(<InterviewerDashboard />);
  const decline = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    return within(screen.getByRole('alertdialog'));
  };
  await screen.findByRole('button', { name: 'Decline' });
  fireEvent.click(decline().getByRole('button', { name: 'Cancel' }));
  expect(fetch).toHaveBeenCalledTimes(3);
  fetch.mockResolvedValueOnce(response({ success: false, message: 'Refresh required' }));
  fireEvent.click(decline().getByRole('button', { name: 'Decline session' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh required');
  expect(screen.getByText('Open times').nextSibling).toHaveTextContent('0');
  fetch.mockResolvedValueOnce(response({ success: true, booking: { ...booking, status: 'cancelled', slot: { ...slot, isBooked: false } } }));
  fireEvent.click(decline().getByRole('button', { name: 'Decline session' }));
  expect(await screen.findByText('No requests waiting')).toBeVisible();
  expect(screen.getByText('Open times').nextSibling).toHaveTextContent('1');
});

test('an incomplete profile keeps the checklist and does not invent a session or rating', async () => {
  useWorkspaceUser.mockReturnValue({ ...user, isApprovedInterviewer: false });
  load({});
  render(<InterviewerDashboard />);
  expect(await screen.findByText('1 of 4 steps done')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Set up services and pricing' })).toHaveAttribute('href', '/interviewer/services');
  expect(screen.getByText('No reviews yet')).toBeVisible();
  expect(screen.queryByText(/Next session in/)).toBeNull();
});

test('the numbers come from the server, and the dashboard loads only what is still open', async () => {
  load({ bookings: [booking], services: [service], slots: [slot], totals: { paid: 125000, ratings: 31, average: 4.26 } });
  render(<InterviewerDashboard />);
  expect(await screen.findByText('4.3 from 31')).toBeVisible();
  expect(screen.getByText('₹1,25,000')).toBeVisible();
  expect(fetch.mock.calls.map(([url]) => url)).toContain('/api/bookings/mine?view=open&page=1');
});

test('booking management saves the link and note, and completion waits until the session starts', async () => {
  const confirmed = { ...booking, status: 'confirmed' };
  load({ bookings: [confirmed] });
  const { unmount } = render(<Bookings />);
  const link = await screen.findByLabelText('Meeting link');
  expect(screen.queryByRole('button', { name: 'Mark as completed' })).toBeNull();
  fireEvent.change(link, { target: { value: 'meet.example' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save link and note' }));
  expect(screen.getByRole('alert')).toHaveTextContent('https://');
  expect(fetch.mock.calls.map(([url]) => url).sort()).toEqual(['/api/bookings/mine?view=closed&page=1', '/api/bookings/mine?view=open&page=1']);
  fireEvent.change(link, { target: { value: 'https://meet.example/new' } });
  fireEvent.change(screen.getByLabelText('Note for the student'), { target: { value: 'Bring a CV' } });
  const saved = { ...confirmed, meetingLink: 'https://meet.example/new', interviewerNotes: 'Bring a CV' };
  fetch.mockResolvedValueOnce(response({ success: true, booking: saved }));
  fireEvent.click(screen.getByRole('button', { name: 'Save link and note' }));
  expect(await screen.findByRole('link', { name: /Join session/ })).toBeVisible();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ id: 'b', meetingLink: saved.meetingLink, interviewerNotes: 'Bring a CV' });
  unmount();

  Date.now.mockReturnValue(now + 3 * 3600000);
  load({ bookings: [saved] });
  render(<Bookings />);
  expect(await screen.findByRole('heading', { name: 'Needs closing' })).toBeVisible();
  fetch.mockResolvedValueOnce(response({ success: true, booking: { ...saved, status: 'completed' } }));
  fireEvent.click(screen.getByRole('button', { name: 'Mark as completed' }));
  expect(await screen.findByText('Completed')).toBeVisible();
  expect(screen.queryByRole('link', { name: /Join session/ })).toBeNull();
});

test('a request that was never answered can only be declined', async () => {
  load({ bookings: [{ ...booking, startTime: '08:00' }] });
  render(<Bookings />);
  expect(await screen.findByText('Not answered in time')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Decline' })).toBeVisible();
});

test('availability starts tomorrow in IST, keeps a valid end time and shows why a time was refused', async () => {
  Date.now.mockReturnValue(Date.parse('2026-12-18T23:30:00Z'));
  load({ slots: [slot], services: [{ ...service, duration: 60 }] });
  render(<SlotsPage />);
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-20');
  expect(await screen.findByText('Booked')).toBeVisible();
  expect(screen.queryByText(/Too short for/)).toBeNull();
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '20:30' } });
  expect(screen.getByLabelText('To')).toHaveValue('21:00');
  expect(screen.getByText('Too short for System design (60 minutes).')).toBeVisible();
  fetch.mockResolvedValueOnce(response({ success: false, message: 'This overlaps your 8:00 PM to 9:00 PM time.' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add time' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('overlaps');
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ slots: [{ date: '2026-12-20', startTime: '20:30', endTime: '21:00' }] });
});

test('services belong to the signed-in expert, and a failed removal keeps the service', async () => {
  render(<ServicesPage />);
  expect(await screen.findByText('System design')).toBeInTheDocument();
  expect(fetch.mock.calls[0][0]).toBe('/api/services?interviewer=coach');
  const remove = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Remove System design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove service' }));
  };
  fetch.mockResolvedValueOnce(response({ success: false, message: 'Service not found' }));
  remove();
  expect(await screen.findByRole('alert')).toHaveTextContent('Service not found');
  expect(screen.getByText('System design')).toBeInTheDocument();
  fetch.mockResolvedValueOnce(response({ success: true }));
  remove();
  expect(await screen.findByText('No services yet')).toBeVisible();
});

test('the profile sends only expert fields and keeps an older saved choice', async () => {
  useWorkspaceUser.mockReturnValue({ ...user, yearsOfExperience: '9' });
  render(<InterviewerProfile />);
  expect(screen.getByLabelText('Experience')).toHaveValue('9');
  expect(screen.getByLabelText('Area')).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Company'), { target: { value: 'Acme' } });
  fetch.mockResolvedValueOnce(response({ success: true, user: { ...user, currentCompany: 'Acme' } }));
  fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
  expect(await screen.findByText('Profile saved.')).toBeVisible();
  expect(Object.keys(JSON.parse(fetch.mock.calls.at(-1)[1].body)).sort()).toEqual(['city', 'currentCompany', 'expertise', 'interviewerBio', 'linkedin', 'name', 'phone', 'yearsOfExperience']);
});
