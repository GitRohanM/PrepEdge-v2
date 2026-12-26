import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Dashboard from '@/app/company/page';
import Candidates from '@/app/company/candidates/page';
import Jobs from '@/app/company/jobs/page';
import StudentJobs from '@/app/dashboard/jobs/page';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { afterMove, applicationStages, listingAge, listingState, listingWindow, missingProfileFields } from '@/lib/hiring';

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
/** What the server sends for these people, when nobody has gone further than "applied". */
const answer = (list, more = {}) => ({
  applications: list, pagination: { total: list.length, hasMore: false }, ...more,
  summary: { total: list.length, funnel: [list.length, 0, 0, 0], stages: { ...Object.fromEntries(applicationStages.map(stage => [stage, 0])), applied: list.length }, jobs: [{ _id: job._id, title: job.title }] },
});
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
  respond(answer([]));
  render(<Dashboard />);
  fireEvent.error(await screen.findByAltText('Orbit Studio logo'));
  expect(screen.getByText('OS')).toBeInTheDocument();
  expect(screen.getByText(/to finish your profile/)).toHaveTextContent('Add your company description to finish');
  expect(screen.queryByText(/company name/i)).not.toBeInTheDocument();
  expect(screen.getByText('Edit profile')).toHaveAttribute('href', '/company/profile');
});

test('a company that is not approved yet can only save drafts, and is told why', async () => {
  useWorkspaceUser.mockReturnValue({ ...user, isApprovedCompany: false });
  respond({ jobs: [] }); respond(answer([]));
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
  respond(answer(applications));
  render(<Dashboard />);
  expect(await screen.findByText('92%')).toBeInTheDocument();
  expect(fetch.mock.calls[1][0]).toContain('stage=applied');
  expect(screen.getByText('0%')).toBeInTheDocument();
  expect(screen.getByText('Not shared')).toBeVisible();
  expect(screen.getAllByText(/Shared by the applicant.*partially answered rounds/)).toHaveLength(2);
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

test('a milestone counts once, even after a rejection, and a skipped one is not invented', () => {
  const start = answer(applications).summary;
  const app = { status: 'applied', stagesReached: ['applied'] };
  const hired = afterMove(start, app, 'hired');
  expect(hired).toMatchObject({ funnel: [3, 0, 0, 1], stages: { applied: 2, hired: 1 } });
  const rejected = afterMove(hired, { status: 'hired', stagesReached: ['applied', 'hired'] }, 'rejected');
  expect(rejected).toMatchObject({ funnel: [3, 0, 0, 1], stages: { hired: 0, rejected: 1 } });
  expect(afterMove(rejected, { status: 'rejected', stagesReached: ['applied', 'hired', 'rejected'] }, 'hired').funnel).toEqual([3, 0, 0, 1]);
  expect(start.stages.applied).toBe(3); // the old numbers stay as they were
});

test('a delayed stage change cannot subtract from the newly selected job', async () => {
  const first = answer([applications[0]]);
  first.summary.jobs.push({ _id: 'b', title: 'Designer' });
  const other = answer([{ ...applications[1], status: 'reviewed' }]);
  other.summary.jobs = first.summary.jobs;
  other.summary.stages = { ...other.summary.stages, applied: 0, reviewed: 1 };
  respond(first);
  render(<Candidates />);
  const choose = async job => fireEvent.change(await screen.findByLabelText('Job'), { target: { value: job } });
  respond(first);
  await choose('job');
  let finish;
  fetch.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve({ json: async () => ({ success: true }) }); }));
  fireEvent.click(await screen.findByRole('button', { name: /Shortlist No score/ }));
  respond(other);
  await choose('b');
  await screen.findByLabelText('Stage for Zero score');
  respond(other);
  await act(async () => finish());
  expect(screen.getByRole('option', { name: 'Applied (0)' })).toBeVisible();
  expect(screen.queryByText(/is now marked/)).toBeNull();
  respond({ ...first, applications: [{ ...applications[0], status: 'shortlisted' }],
    summary: afterMove(first.summary, applications[0], 'shortlisted') });
  await choose('job');
  expect(await screen.findByLabelText('Stage for No score')).toHaveValue('shortlisted');
  expect(screen.getByRole('option', { name: 'Shortlisted (1)' })).toBeVisible();
});

test('the server gets the chosen filters, and they can be cleared', async () => {
  respond(answer(applications));
  render(<Candidates />);
  const asked = () => Object.fromEntries(new URL(fetch.mock.calls.at(-1)[0], 'http://test').searchParams);
  const sort = await screen.findByLabelText('Sort by');
  expect(asked()).toEqual({ page: '1' });
  expect(screen.getByRole('option', { name: 'Applied (3)' })).toBeInTheDocument();
  respond(answer([applications[2]]));
  fireEvent.change(sort, { target: { value: 'high' } });
  expect(await screen.findByRole('heading', { name: '1 application' })).toBeVisible();
  expect(asked()).toEqual({ order: 'high', page: '1' });
  respond({ ...answer([]), summary: answer(applications).summary });
  fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'hired' } });
  expect(await screen.findByText('No matching applications')).toBeVisible();
  expect(asked()).toEqual({ order: 'high', stage: 'hired', page: '1' });
  respond(answer(applications));
  fireEvent.click(screen.getByText('Clear filters'));
  expect(await screen.findByRole('heading', { name: '3 applications' })).toBeVisible();
  expect(asked()).toEqual({ page: '1' });
});

test('the next page counts those who left the list, and comes by itself when it runs dry', async () => {
  const people = Array.from({ length: 6 }, (_, i) => ({ ...base, _id: 'p' + i, name: 'Person ' + i }));
  const next = { ...base, _id: 'next', name: 'Next person' };
  respond(answer(people, { pagination: { total: 7, hasMore: true } }));
  render(<Candidates />);
  await screen.findByRole('heading', { name: '7 applications' });
  respond(answer(people, { pagination: { total: 7, hasMore: true } }));
  fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'applied' } });
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  await screen.findByRole('article', { name: /Person 0/ });

  respond({ status: 'shortlisted' });
  fireEvent.click(screen.getByRole('button', { name: /Shortlist Person 0/ }));
  expect(await screen.findByRole('heading', { name: '6 applications' })).toBeVisible();
  expect(screen.queryByRole('article', { name: /Person 0/ })).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(3); // five are left, enough for now

  respond({ status: 'shortlisted' });
  respond({ applications: [next], pagination: { total: 5, hasMore: false } });
  fireEvent.click(screen.getByRole('button', { name: /Shortlist Person 1/ }));
  expect(await screen.findByRole('article', { name: /Next person/ })).toBeVisible();
  expect(fetch.mock.calls.at(-1)[0]).toContain('page=2&shift=-2');
  expect(screen.getByRole('heading', { name: '5 applications' })).toBeVisible();
  expect(screen.getByRole('option', { name: 'Shortlisted (2)' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Show more applicants' })).toBeNull();
});

test.each([['rejected', 'Reject applicant'], ['hired', 'Mark as hired']])('marking someone as %s asks first, and a failure keeps the stage', async (stage, action) => {
  respond(answer([applications[0]]));
  render(<Candidates />);
  const select = await screen.findByLabelText('Stage for No score');
  const decide = name => {
    fireEvent.change(select, { target: { value: stage } });
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name }));
  };
  decide('Cancel');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(select).toHaveValue('applied');
  respond({ success: false, message: 'Stage changed' });
  decide(action);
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
  expect(share).toHaveAccessibleName(/partial.*rounds/i);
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
  expect(screen.getByText(/practice average is hidden/)).toHaveTextContent(/partially answered rounds/);
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ appId: '3', shareScore: false });
});
