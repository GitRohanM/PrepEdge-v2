import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Dashboard from '@/app/company/page';
import Candidates from '@/app/company/candidates/page';
import Jobs from '@/app/company/jobs/page';
import StudentJobs from '@/app/dashboard/jobs/page';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { funnelCounts, listingAge, listingState, listingWindow, missingProfileFields, visibleApplicants } from '@/lib/hiring';

jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: jest.fn() }));

const user = { companyName: 'Orbit Studio', companyDescription: 'Design studio' };
const job = { _id: 'job', title: 'Developer', companyName: user.companyName, createdAt: new Date().toISOString(), isActive: true };
const base = { job, status: 'applied' };
const applications = [
  { ...base, _id: '1', name: 'No score' },
  { ...base, _id: '2', name: 'Zero score', mockScore: 0 },
  { ...base, _id: '3', name: 'High score', mockScore: 92 },
];
const respond = body => fetch.mockResolvedValueOnce({ json: async () => ({ success: true, ...body }) });
beforeEach(() => {
  fetch.mockReset();
  useWorkspaceUser.mockReturnValue(user);
});
afterEach(() => jest.restoreAllMocks());

test('only blank profile fields are requested, and a failed logo falls back to initials', async () => {
  expect(missingProfileFields(user)).toEqual([]);
  expect(missingProfileFields({ ...user, companyName: '  ' })).toEqual(['company name']);
  expect(missingProfileFields({})).toEqual(['company name', 'company description']);
  useWorkspaceUser.mockReturnValue({ ...user, companyDescription: ' ', profilePhoto: '/example.png' });
  respond({ jobs: [] });
  respond({ applications: [] });
  render(<Dashboard />);
  fireEvent.error(await screen.findByAltText('Orbit Studio logo'));
  expect(screen.getByText('OS')).toBeInTheDocument();
  expect(screen.getByText(/Complete your profile/)).toHaveTextContent('adding your company description.');
  expect(screen.queryByText(/company name/i)).not.toBeInTheDocument();
  expect(screen.getByText('Edit profile')).toHaveAttribute('href', '/company/profile?edit=1');
});

test('the dashboard shows shared scores and shortlisting updates the funnel after a successful response', async () => {
  respond({ jobs: [job] });
  respond({ applications });
  render(<Dashboard />);
  expect(await screen.findByText('92%')).toBeInTheDocument();
  expect(screen.getByText('0%')).toBeInTheDocument();
  expect(screen.getByText('Not shared')).toBeVisible();
  expect(screen.queryByText(/Complete your profile/)).toBeNull();
  respond({ status: 'shortlisted' });
  fireEvent.click(screen.getByRole('button', { name: /Shortlist High/ }));
  expect(await screen.findByText('Shortlisted')).toBeVisible();
  expect(within(screen.getByText('shortlisted').parentElement).getByText('1', { selector: '.sr-only' })).toBeInTheDocument();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ appId: '3', status: 'shortlisted', previousStatus: 'applied' });
});

test('funnel counts recorded milestones once, even after rejection, without inferring skipped stages', () => {
  expect(funnelCounts([
    { status: 'hired', stagesReached: ['shortlisted', 'hired'] },
    { status: 'rejected', stagesReached: ['shortlisted', 'interviewed'] },
    { status: 'reviewed' },
  ])).toEqual([3, 2, 1, 1]);
});

test('candidates support high and low sorts, thresholds, stages and reset, with missing scores last', async () => {
  respond({ applications });
  render(<Candidates />);
  const sort = await screen.findByLabelText('Sort by');
  const names = () => screen.getAllByRole('article').map(a => within(a).getByRole('heading').textContent);
  fireEvent.change(sort, { target: { value: 'high' } });
  expect(names()).toEqual(['High score', 'Zero score', 'No score']);
  fireEvent.change(sort, { target: { value: 'low' } });
  expect(names()).toEqual(['Zero score', 'High score', 'No score']);
  fireEvent.change(screen.getByLabelText('Mock interview'), { target: { value: '80' } });
  expect(names()).toEqual(['High score']);
  fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'hired' } });
  expect(screen.getByText('No matching applications')).toBeVisible();
  fireEvent.click(screen.getByText('Reset filters'));
  expect(names()).toHaveLength(3);
  expect(visibleApplicants(applications, { score: '0' })).toHaveLength(2);
});

test('a cancelled rejection sends nothing and a failed change preserves the application stage', async () => {
  respond({ applications: [applications[0]] });
  render(<Candidates />);
  const reject = await screen.findByRole('button', { name: /Reject No score/ });
  jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  fireEvent.click(reject);
  expect(fetch).toHaveBeenCalledTimes(1);
  respond({ success: false, message: 'Stage changed' });
  fireEvent.click(reject);
  expect(await screen.findByRole('alert')).toHaveTextContent('Stage changed');
  const select = screen.getByLabelText('Application status for No score');
  expect(select).toHaveValue('applied');
  respond({ status: 'interviewed' });
  fireEvent.change(select, { target: { value: 'interviewed' } });
  await waitFor(() => expect(select).toHaveValue('interviewed'));
});

test('listing age and visibility use publication time, falling back to legacy creation dates', () => {
  const now = Date.parse('2026-12-18T12:00:00Z');
  const old = { ...job, createdAt: new Date(now - listingWindow) };
  expect(listingState(old, now)).toBe('Closed');
  expect(listingState({ ...old, publishedAt: new Date(now) }, now)).toBe('Active');
  expect(listingState({ ...old, isDraft: true }, now)).toBe('Draft');
  expect(listingAge({ ...old, isDraft: true, updatedAt: new Date(now) }, now)).toBe('Saved today');
  expect(listingAge({ ...old, publishedAt: new Date(now - 86400000) }, now)).toBe('Posted 1 day ago');
  expect(listingAge(old, now)).toBe('Posted 15 days ago');
  expect(listingAge({}, now)).toBe('');
});

test('a draft can be edited and published without creating a second listing', async () => {
  jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  respond({ jobs: [{ ...job, isDraft: true, isActive: false }] });
  render(<Jobs />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit draft' }));
  expect(screen.getByLabelText(/Job Title/)).toHaveValue(job.title);
  respond({ job });
  fireEvent.click(screen.getByRole('button', { name: 'Publish job' }));
  expect(await screen.findByText('Job published.')).toBeInTheDocument();
  expect(fetch.mock.calls[1][1].method).toBe('PUT');
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({ id: job._id, isDraft: false });
  expect(screen.getByText('Active')).toBeInTheDocument();
});

test('Escape closes the application form, restores focus and clears unsubmitted consent', async () => {
  respond({ jobs: [job] });
  respond({ applications: [], mockScore: 76 });
  render(<StudentJobs />);
  const apply = await screen.findByRole('button', { name: 'Apply' });
  fireEvent.click(apply);
  const dialog = screen.getByRole('dialog', { name: /Apply for this Job/ });
  fireEvent.click(within(dialog).getByRole('checkbox'));
  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(apply).toHaveFocus());
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(apply);
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('students can opt in per application and then revoke the shared score', async () => {
  respond({ jobs: [job] });
  respond({ applications: [], mockScore: 92 });
  render(<StudentJobs />);
  fireEvent.click(await screen.findByRole('button', { name: 'Apply' }));
  const share = screen.getByLabelText(/Share my mock interview average/);
  expect(share).not.toBeChecked();
  fireEvent.click(share);
  respond({ application: applications[2] });
  fireEvent.click(screen.getByText('Submit Application'));
  await screen.findByText('Application submitted!');
  expect(JSON.parse(fetch.mock.calls[2][1].body).shareScore).toBe(true);
  fireEvent.click(screen.getByText('Applications (1)'));
  respond({ mockScore: null });
  fireEvent.click(await screen.findByText('Stop sharing'));
  await screen.findByText('Mock interview average not shared');
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ appId: '3', shareScore: false });
});
