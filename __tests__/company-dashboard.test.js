import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Dashboard from '@/app/company/page';
import Candidates from '@/app/company/candidates/page';
import Jobs from '@/app/company/jobs/page';
import StudentJobs from '@/app/dashboard/jobs/page';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { funnelCounts, listingAge, listingState, listingWindow, missingProfileFields, visibleApplicants } from '@/lib/hiring';

jest.mock('@/components/account/account-settings', () => ({ AccountSettings: () => null })); // tested in account-settings.test.js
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
  expect(screen.getByText(/to finish your profile/)).toHaveTextContent('Add your company description to finish');
  expect(screen.queryByText(/company name/i)).not.toBeInTheDocument();
  expect(screen.getByText('Edit profile')).toHaveAttribute('href', '/company/profile');
});

test('a company that is not approved yet can only save drafts, and is told why', async () => {
  useWorkspaceUser.mockReturnValue({ ...user, isApprovedCompany: false });
  respond({ jobs: [] }); respond({ applications: [] });
  const { unmount } = render(<Dashboard />);
  expect(await screen.findByText(/An admin needs to approve your company/)).toBeVisible();
  unmount();
  respond({ jobs: [] });
  render(<Jobs />);
  await screen.findByText('No jobs yet');
  fireEvent.click(screen.getByRole('button', { name: 'Post a job' }));
  expect(await screen.findByText(/publish them afterwards/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Publish job' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Engineer' } });
  respond({ job: { ...job, title: 'Engineer', isDraft: true, isActive: false } });
  fireEvent.submit(screen.getByLabelText('Job title').closest('form')); // the Enter key
  expect(await screen.findByText('Draft saved. Only you can see it.')).toBeVisible();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toMatchObject({ title: 'Engineer', isDraft: true });
});

test('the dashboard shows shared scores and shortlisting updates the funnel after a successful response', async () => {
  respond({ jobs: [job] });
  respond({ applications });
  render(<Dashboard />);
  expect(await screen.findByText('92%')).toBeInTheDocument();
  expect(screen.getByText('0%')).toBeInTheDocument();
  expect(screen.getByText('Not shared')).toBeVisible();
  expect(screen.queryByText(/to finish your profile/)).toBeNull();
  const reached = stage => within(screen.getByRole('region', { name: 'How far applicants got' })).getByText(stage).parentElement;
  expect(reached('Shortlisted')).toHaveTextContent('0');
  respond({ status: 'shortlisted' });
  fireEvent.click(screen.getByRole('button', { name: /Shortlist High/ }));
  expect(await screen.findByText('High score is now marked shortlisted.')).toBeVisible();
  expect(reached('Shortlisted')).toHaveTextContent('1');
  expect(screen.queryByRole('article', { name: /High score/ })).toBeNull(); // no longer waiting for review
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
  fireEvent.change(screen.getByLabelText('Practice average'), { target: { value: '80' } });
  expect(names()).toEqual(['High score']);
  fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'hired' } });
  expect(screen.getByText('No matching applications')).toBeVisible();
  fireEvent.click(screen.getByText('Clear filters'));
  expect(names()).toHaveLength(3);
  expect(visibleApplicants(applications, { score: '0' })).toHaveLength(2);
});

test.each([['rejected', 'Reject applicant'], ['hired', 'Mark as hired']])('marking someone as %s asks first, and a failure keeps the stage', async (stage, action) => {
  respond({ applications: [applications[0]] });
  render(<Candidates />);
  const select = await screen.findByLabelText('Stage for No score');
  const answer = name => {
    fireEvent.change(select, { target: { value: stage } });
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name }));
  };
  answer('Cancel');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(select).toHaveValue('applied');
  respond({ success: false, message: 'Stage changed' });
  answer(action);
  expect(await screen.findByRole('alert')).toHaveTextContent('Stage changed');
  expect(select).toHaveValue('applied');
  respond({ status: 'interviewed' });
  fireEvent.change(select, { target: { value: 'interviewed' } }); // other stages move straight away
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
  respond({ jobs: [{ ...job, isDraft: true, isActive: false }] });
  render(<Jobs />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit draft Developer' }));
  expect(screen.getByLabelText('Job title')).toHaveValue(job.title);
  respond({ success: false, message: 'Try later.' });
  fireEvent.click(screen.getByRole('button', { name: 'Publish job' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Try later.');
  expect(screen.getByLabelText('Job title')).toHaveValue(job.title);
  respond({ job });
  fireEvent.click(screen.getByRole('button', { name: 'Publish job' }));
  expect(await screen.findByText('Developer is published for 15 days.')).toBeInTheDocument();
  expect(fetch.mock.calls.at(-1)[1].method).toBe('PUT');
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toMatchObject({ id: job._id, isDraft: false });
  expect(screen.getAllByRole('heading', { name: 'Developer' })).toHaveLength(1);
  expect(screen.getByText('Active')).toBeInTheDocument();
});

test('an ended job can be posted again as a new listing, or saved as a draft', async () => {
  const ended = { ...job, isActive: false, salary: '₹10 LPA', applicants: 3 };
  respond({ jobs: [ended] });
  render(<Jobs />);
  fireEvent.click(await screen.findByRole('button', { name: 'Post again Developer' }));
  expect(screen.getByLabelText(/Salary/)).toHaveValue('₹10 LPA');
  respond({ job: { ...job, _id: 'new', isDraft: true, isActive: false } });
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(await screen.findByText('Draft saved. Only you can see it.')).toBeVisible();
  const [, { method, body }] = fetch.mock.calls.at(-1);
  expect(method).toBe('POST');
  expect(JSON.parse(body)).toEqual({ title: 'Developer', location: '', type: 'Full-time', skills: '', description: '', salary: '₹10 LPA', isDraft: true });
  expect(screen.getByRole('link', { name: '3 applicants' })).toHaveAttribute('href', '/company/candidates?job=job');
});

test('closing and deleting ask first, and leaving a changed form warns', async () => {
  respond({ jobs: [job] });
  render(<Jobs />);
  const dialog = () => within(screen.getByRole('alertdialog'));
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Developer' }));
  fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }));
  expect(fetch).toHaveBeenCalledTimes(1);
  respond({ job: { ...job, isActive: false } });
  fireEvent.click(screen.getByRole('button', { name: 'Close job Developer' }));
  fireEvent.click(dialog().getByRole('button', { name: 'Close job' }));
  expect(await screen.findByText('Closed')).toBeVisible();
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ id: 'job', close: true });
  fireEvent.click(screen.getByRole('button', { name: 'Post a job' }));
  fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Tester' } });
  fireEvent.click(screen.getByRole('button', { name: 'All jobs' }));
  fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }));
  expect(screen.getByLabelText('Job title')).toHaveValue('Tester');
});

test('Escape closes the application form, restores focus and clears unsubmitted consent', async () => {
  respond({ jobs: [job] });
  respond({ applications: [], mockScore: 76 });
  render(<StudentJobs />);
  const apply = await screen.findByRole('button', { name: /^Apply for/ });
  fireEvent.click(apply);
  const dialog = screen.getByRole('dialog', { name: job.title });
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
  fireEvent.click(await screen.findByRole('button', { name: /^Apply for/ }));
  const share = screen.getByLabelText(/Share my practice average/);
  expect(share).not.toBeChecked();
  fireEvent.click(share);
  respond({ application: applications[2] });
  fireEvent.click(screen.getByText('Send application'));
  await screen.findByText('Applied');
  expect(JSON.parse(fetch.mock.calls[2][1].body).shareScore).toBe(true);
  fireEvent.click(screen.getByText('Your applications (1)'));
  respond({ mockScore: null });
  fireEvent.click(await screen.findByText('Stop sharing'));
  await screen.findByText(/practice average is hidden/);
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ appId: '3', shareScore: false });
});
