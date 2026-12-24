import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Accounts } from '@/components/admin/accounts';
import { Community, Resources } from '@/components/admin/community';
import { Jobs, Questions } from '@/components/admin/content';
import { Refunds } from '@/components/admin/refunds';
import { Overview } from '@/components/admin/overview';
import { Activity, Settings } from '@/components/admin/platform';

jest.mock('@/components/account/account-settings', () => ({ AccountSettings: () => null })); // tested in account-settings.test.js
jest.mock('@/components/layout/DashboardShell', () => ({
  useWorkspaceUser: () => ({ _id: 'admin', name: 'Administrator', email: 'admin@example.invalid' }),
}));

const user = { _id: 'one', name: 'Alex', accountType: 'interviewer', isActive: true, isVerified: true, email: 'a@example.invalid', expertise: 'React' };
const question = { _id: 'q1', text: 'Use a queue?', category: 'Technical', role: 'Developer', difficulty: 'Medium', keyConcepts: ['FIFO'], isActive: true };
const answer = body => fetch.mockResolvedValueOnce({ json: async () => ({ success: true, ...body }) });
const results = (key, rows, page = 1, total = rows.length) => answer({
  [key]: rows, pagination: { page, limit: 10, pages: Math.ceil(total / 10), total },
});
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const sent = n => JSON.parse(fetch.mock.calls[n][1].body);
beforeEach(() => fetch.mockReset());

test('the overview displays actual history, role totals and selectable daily counts', async () => {
  const snapshot = {
    stats: { totalUsers: 2, students: 1, companies: 0, interviewers: 1, pendingCount: 0, pendingResources: 4, refunds: 2 },
    series: [{ date: '2026-01-01', users: 2, interviews: 1 }], queue: [],
    events: [{ _id: 'e1', actor: 'Test Admin', action: 'Closed job', target: 'Designer', area: 'jobs' }],
  };
  answer(snapshot);
  render(<Overview />);
  expect(await screen.findByText('Closed job')).toBeVisible();
  expect(screen.getByText('All caught up')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Shared resources' }).parentElement).toHaveTextContent('4');
  expect(screen.getByRole('link', { name: 'Refunds to send' }).parentElement).toHaveTextContent('2');
  const bar = screen.getByRole('button', { name: /1 Jan, New users 2, Completed interviews 1/ });
  fireEvent.focus(bar);
  expect(bar).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByLabelText('Chart metric'), { target: { value: 'users' } });
  expect(screen.getByRole('button', { name: 'Thu 1 Jan, New users 2' })).toBeVisible();
  answer({ ...snapshot, series: [{ date: '2026-01-02', users: 0, interviews: 0 }] });
  fireEvent.change(screen.getByLabelText('Activity period'), { target: { value: '30' } });
  expect(await screen.findByText('No activity in this period')).toBeVisible();
  expect(fetch.mock.calls[1][0]).toContain('days=30');
});

test('daily analytics supports arrow keys, shows unfinished sessions and includes the all-time score', async () => {
  answer({
    stats: { totalUsers: 3, students: 3, interviewers: 0, companies: 0, scoredSessions: 12, avgScore: 82, totalResumes: 10 },
    series: [{ date: '2026-01-01', users: 2, interviews: 1 }, { date: '2026-01-02', users: 1, interviews: 2 }],
    period: { learners: 3, started: 8, finished: 3, inProgress: 4, abandoned: 1, completion: 38 },
  });
  render(<Overview analytics />);
  const first = await screen.findByRole('button', { name: /1 Jan, New users/ });
  const last = screen.getByRole('button', { name: /2 Jan, New users/ });
  fireEvent.keyDown(first, { key: 'ArrowRight' });
  expect(last).toHaveFocus();
  fireEvent.keyDown(last, { key: 'Home' });
  expect(first).toHaveFocus();
  expect(screen.getByText('In progress').parentElement).toHaveTextContent('4');
  expect(screen.getByText('Abandoned').parentElement).toHaveTextContent('1');
  expect(screen.getByText('82%')).toBeVisible();
});

test('user pagination and search reset the page and support results past the first hundred', async () => {
  results('users', [user], 1, 110);
  render(<Accounts />);
  await screen.findByText('Alex');
  results('users', [{ ...user, name: 'Second' }], 2, 110);
  click('Next page');
  await screen.findByText('Second');
  expect(fetch.mock.calls[1][0]).toContain('page=2');
  results('users', [user]);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Alex' } });
  await screen.findByText('Alex');
  expect(fetch.mock.calls[2][0]).toContain('page=1');
  expect(fetch.mock.calls[2][0]).toContain('search=Alex');
});

test('approval requires confirmation, preserves the profile on failure and reloads after success', async () => {
  results('users', [user]);
  render(<Accounts approvals />);
  fireEvent.click(await screen.findByRole('button', { name: 'Review Alex' }));
  expect(fetch.mock.calls[0][0]).toContain('status=pending');
  expect(within(screen.getByRole('dialog')).getByText('React')).toBeVisible();
  expect(screen.queryByText('Grant admin access')).toBeNull();
  expect(screen.queryByText('Suspend account')).toBeNull();
  expect(screen.getByText('Review later')).toBeVisible();
  click('Approve interviewer');
  expect(fetch).toHaveBeenCalledTimes(1);
  answer({ success: false, message: 'Account unavailable' });
  click('Approve interviewer');
  expect(await screen.findByRole('alert')).toHaveTextContent('Account unavailable');
  expect(sent(1)).toEqual({ userId: 'one', isApprovedInterviewer: true });
  answer({});
  results('users', []);
  click('Approve interviewer');
  expect(await screen.findByText('Nobody is waiting for approval')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a company is approved in the same place, after a look at what it says about itself', async () => {
  results('users', [{ _id: 'c', name: 'Omar', accountType: 'company', companyName: 'Cedar Robotics', companyDescription: 'Warehouse robots', isActive: true, isVerified: true, isApprovedCompany: false }]);
  render(<Accounts approvals />);
  fireEvent.click(await screen.findByRole('button', { name: 'Review Omar' }));
  expect(within(screen.getByRole('dialog')).getByText('Warehouse robots')).toBeVisible();
  expect(screen.queryByText('Approve interviewer')).toBeNull();
  click('Approve company');
  answer({}); results('users', []);
  click('Approve company');
  expect(await screen.findByText('Nobody is waiting for approval')).toBeVisible();
  expect(sent(1)).toEqual({ userId: 'c', isApprovedCompany: true });
});

test('refunds to send show who, why, how much is left and the payment to look for', async () => {
  const row = { _id: 'b', student: { name: 'Asha', email: 'asha@example.com' }, interviewer: { name: 'Meera' }, date: '2026-05-01', startTime: '10:00', amount: 799, returned: 300, status: 'cancelled', razorpayPaymentId: 'pay_123', paidAt: '2026-04-28T10:00:00Z' };
  results('refunds', [row, { ...row, _id: 'c', status: 'paid', returned: 0, student: null, interviewer: null, razorpayPaymentId: 'pay_456' }]);
  const writeText = jest.fn(async () => {});
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  render(<Refunds />);
  expect(await screen.findByText('The expert declined')).toBeVisible();
  expect(screen.getByText('₹499')).toBeVisible();
  expect(screen.getByText('₹300 of ₹799 is back')).toBeVisible();
  expect(screen.getByText('The expert didn’t answer in time')).toBeVisible();
  expect(screen.getByText('Deleted account')).toBeVisible();
  click('Copy payment ID pay_123');
  expect(await screen.findByText('Copied')).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith('pay_123');
});

test('suspension can be cancelled and admins cannot change their own account', async () => {
  results('users', [user, { ...user, _id: 'admin', name: 'Me' }]);
  render(<Accounts />);
  fireEvent.click(await screen.findByRole('button', { name: 'Manage Alex' }));
  click('Suspend account');
  click('Cancel');
  click('Close dialog');
  click('Manage Me');
  expect(screen.getByText('Another administrator must change your access.')).toBeVisible();
  expect(screen.queryByText('Suspend account')).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('edits an existing question without inadvertently adding another one', async () => {
  results('questions', [question]);
  render(<Questions />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Use a queue?' }));
  fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'Explain queues.' } });
  answer({}); results('questions', [{ ...question, text: 'Explain queues.' }]);
  click('Save changes');
  expect(await screen.findByText('Explain queues.')).toBeVisible();
  expect(fetch.mock.calls[1][1].method).toBe('PUT');
  expect(sent(1)).toMatchObject({ questionId: 'q1', text: 'Explain queues.', keyConcepts: ['FIFO'] });
});

test('creates a question and confirms its removal', async () => {
  results('questions', []);
  render(<Questions />);
  await screen.findByText('No matching questions');
  click('Add question');
  fireEvent.change(screen.getByLabelText('Question'), { target: { value: question.text } });
  answer({}); results('questions', [question]);
  click('Create question');
  await screen.findByText(question.text);
  expect(fetch.mock.calls[1][1].method).toBe('POST');
  click('Remove Use a queue?');
  answer({}); results('questions', []);
  click('Remove question');
  await screen.findByText('Question removed.');
  expect(sent(3)).toEqual({ questionId: question._id });
  expect(fetch.mock.calls[3][1].method).toBe('DELETE');
});

test('job moderation uses only the admin route and keeps the closed record', async () => {
  const job = { _id: 'j', title: 'Designer', applicants: 3, createdAt: new Date().toISOString(), isActive: true };
  results('jobs', [job]);
  render(<Jobs />);
  fireEvent.click(await screen.findByRole('button', { name: 'Review Designer' }));
  answer({}); results('jobs', [{ ...job, isActive: false }]);
  click('Close listing');
  await screen.findByText('Listing closed.');
  expect(fetch.mock.calls[1][0]).toBe('/api/admin/jobs');
  expect(fetch.mock.calls[1][1].method).toBe('PATCH');
  expect(sent(1)).toEqual({ id: 'j', action: 'close' });
  expect(await screen.findByText('Designer')).toBeVisible();
  expect(screen.queryByText('Active', { selector: '.adm-tag' })).toBeNull();
});

test('shared links wait for approval, and a refused change keeps the review open', async () => {
  const item = { _id: 'r', title: 'Sorting guide', url: 'https://example.com/sort', type: 'article', category: 'Frontend', isApproved: false, addedBy: { name: 'Asha' } };
  results('resources', [item]);
  render(<Resources />);
  fireEvent.click(await screen.findByRole('button', { name: 'Review Sorting guide' }));
  expect(fetch.mock.calls[0][0]).toContain('status=pending');
  expect(screen.getByRole('link', { name: /example.com/ })).toHaveAttribute('href', item.url);
  answer({ success: false, message: 'This resource has already changed.' });
  click('Approve');
  expect(await screen.findByRole('alert')).toHaveTextContent('already changed');
  answer({}); results('resources', []);
  click('Approve');
  expect(await screen.findByText('Resource approved. Students can see it now.')).toBeVisible();
  expect(sent(2)).toEqual({ resourceId: 'r', action: 'approve' });
});

test('a reply or a whole post can be removed, after a confirmation', async () => {
  const post = { _id: 'p', title: 'Question', body: 'Hello', category: 'General', author: { name: 'Asha' }, replies: [{ _id: 'x', body: 'Spam', author: null }] };
  results('posts', [post]);
  render(<Community />);
  fireEvent.click(await screen.findByRole('button', { name: 'Review Question' }));
  click('Remove reply by Former member');
  click('Cancel');
  expect(fetch).toHaveBeenCalledTimes(1);
  click('Remove reply by Former member');
  answer({}); results('posts', [{ ...post, replies: [] }]);
  click('Remove reply');
  expect(await screen.findByText('Reply removed.')).toBeVisible();
  expect(sent(1)).toEqual({ postId: 'p', replyId: 'x' });
  fireEvent.click(await screen.findByRole('button', { name: 'Review Question' }));
  click('Remove post');
  answer({}); results('posts', []);
  click('Remove post');
  expect(await screen.findByText('Post removed.')).toBeVisible();
  expect(sent(3)).toEqual({ postId: 'p' });
});

test('the activity log retries a failed response without rendering false empty data', async () => {
  answer({ success: false });
  render(<Activity />);
  await screen.findByRole('alert');
  expect(screen.queryByText('No recorded actions found')).toBeNull();
  results('events', [{ _id: 'e', action: 'Granted admin access', target: 'Sam', actor: 'Administrator', area: 'users' }]);
  click('Try again');
  expect(await screen.findByText('Granted admin access')).toBeVisible();
});

test('settings shows configuration state and provides a link to the administrator filter', async () => {
  answer({ integrations: [{ name: 'Image uploads', state: 'Missing configuration' }], health: [
    { id: 'ai', name: 'The AI', problem: 'The AI doesn’t work: Groq refused the API key.', okAt: null, failedAt: null }, { id: 'pages', name: 'Pages', problem: null, okAt: null, failedAt: null },
  ] });
  render(<Settings />);
  await waitFor(() => expect(screen.getByText('Missing configuration')).toBeVisible());
  expect(screen.getByText('The AI').closest('li')).toHaveTextContent(/refused the API key\.Problem/);
  expect(screen.getByText('Pages').closest('li')).toHaveTextContent(/No crash so farOK/);
  expect(screen.getByRole('link', { name: 'View admins' })).toHaveAttribute('href', '/admin?tab=users&role=admin');
  expect(screen.queryByText(/secret|copy key/i)).toBeNull();
});
