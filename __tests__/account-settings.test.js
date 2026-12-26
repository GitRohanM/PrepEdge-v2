import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AccountSettings } from '@/components/account/account-settings';
import CommunityPage from '@/app/dashboard/community/page';
import JobBoardPage from '@/app/dashboard/jobs/page';
import { DRAFT_KEY, readDraft, saveDraft } from '@/components/practice/round';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };
let mockUser;
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: () => mockUser }));

const sent = method => fetch.mock.calls.filter(([, options]) => options?.method === method).map(([url, options]) => [url, JSON.parse(options.body)]);
function serve(handler) {
  fetch.mockReset();
  fetch.mockImplementation(async (url, options = {}) => ({ json: async () => handler(new URL(url, 'http://test'), options.method || 'GET') }));
}
const click = async name => fireEvent.click(await screen.findByRole('button', { name }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
beforeEach(() => { mockReplace.mockClear(); mockUser = { accountType: 'student', email: 'asha@example.com' }; });

test('changes the password, and says why when it can’t', async () => {
  let answer = { success: false, message: 'That isn’t your current password.' };
  serve((url, method) => method === 'GET' ? { success: true, hasPassword: true, provider: 'local', blocked: null } : answer);
  render(<AccountSettings />);
  await click('Change password');
  type('Current password', 'First!Pass1');
  type('New password', 'Second!Pass2');
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('button', { name: 'Change password' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('isn’t your current password');
  expect(screen.getByLabelText('New password')).toHaveValue('Second!Pass2');
  answer = { success: true };
  fireEvent.click(dialog.getByRole('button', { name: 'Change password' }));
  expect(await screen.findByText('Password changed. Your other devices were logged out.')).toBeVisible();
  expect(sent('PUT')[1]).toEqual(['/api/users/account', { currentPassword: 'First!Pass1', password: 'Second!Pass2' }]);
});

test('deletes the account after the password, and forgets the unfinished answer', async () => {
  mockUser._id = 'deleting';
  saveDraft('deleting', 's1', 0, 'Private draft');
  saveDraft('other', 's2', 1, 'Unrelated draft');
  localStorage.setItem(DRAFT_KEY, 'draft');
  serve((url, method) => method === 'GET' ? { success: true, hasPassword: true, provider: 'local', blocked: null } : { success: true });
  render(<AccountSettings />);
  await click('Delete account');
  expect(screen.getByRole('dialog')).toHaveTextContent(/your interviews and scores.*Nobody can bring it back/);
  type('Your password', 'First!Pass1');
  fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login?deleted=1'));
  expect(sent('DELETE')).toEqual([['/api/users/account', { password: 'First!Pass1' }]]);
  expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  expect(readDraft('deleting', 's1', 0)).toBe('');
  expect(readDraft('other', 's2', 1)).toBe('Unrelated draft');
  localStorage.clear();
});

test('somebody who logs in with Google types their email', async () => {
  serve((url, method) => method === 'GET' ? { success: true, hasPassword: false, provider: 'google', blocked: null } : { success: true });
  render(<AccountSettings />);
  expect(await screen.findByText(/You log in with Google/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Change password' })).toBeNull();
  await click('Delete account');
  type('Type asha@example.com to confirm', 'asha@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));
  await waitFor(() => expect(sent('DELETE')).toEqual([['/api/users/account', { email: 'asha@example.com' }]]));
});

test('says what stands in the way instead of offering a button, and can load again', async () => {
  let fail = true;
  serve(() => fail ? { success: false } : { success: true, hasPassword: true, provider: 'local', blocked: 'We still owe you a refund.' });
  render(<AccountSettings />);
  await screen.findByRole('alert');
  fail = false;
  await click('Try again');
  expect(await screen.findByText('We still owe you a refund.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Delete account' })).toBeNull();
});

test('people can delete only what they wrote, after a question that starts on Cancel', async () => {
  const post = (id, mine, replies = []) => ({ _id: id, title: 'Post ' + id, body: 'Text', category: 'General', createdAt: new Date().toISOString(), author: { name: 'Asha' }, mine, replies });
  const mine = post('1', true, [{ _id: 'r1', body: 'First reply', mine: true }, { _id: 'r2', body: 'Second reply', mine: false }]);
  serve((url, method) => method === 'GET' ? { success: true, posts: [mine, post('2', false)], pagination: { total: 2, hasMore: false } }
    : url.pathname.endsWith('reply') ? { success: true, post: { ...mine, replies: mine.replies.slice(1) } } : { success: true });
  render(<CommunityPage />);
  await click(/see 2 replies/);
  await click('Delete your reply');
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByText('First reply')).toBeNull());
  expect(screen.getByText('Second reply')).toBeInTheDocument();

  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Delete your post' })).toHaveLength(1));
  await click('Delete your post');
  expect(screen.getByRole('dialog')).toHaveTextContent('Its replies go too');
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByText('Post 1')).toBeNull());
  expect(screen.getByText('Post 2')).toBeInTheDocument();
  expect(sent('DELETE')).toEqual([['/api/community/reply', { postId: '1', replyId: 'r1' }], ['/api/community/posts', { postId: '1' }]]);
});

test('an application can be withdrawn, and the job then says so', async () => {
  const job = { _id: 'j1', title: 'Tester', companyName: 'Nimbus', type: 'Full-time', isActive: true, createdAt: new Date().toISOString() };
  const application = { _id: 'a1', status: 'reviewed', mockScore: 80, createdAt: new Date().toISOString(), job };
  serve((url, method) => url.pathname === '/api/jobs' ? { success: true, jobs: [job], pagination: { total: 1, hasMore: false } }
    : method === 'GET' ? { success: true, applications: [application], mockScore: 80, scoredRounds: 2 } : { success: true, withdrawnAt: new Date().toISOString() });
  render(<JobBoardPage />);
  await click('Your applications (1)');
  await click('Withdraw your application for Tester');
  expect(screen.getByRole('dialog')).toHaveTextContent('Nimbus will no longer see it');
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
  expect(await screen.findByText(/You withdrew this application/)).toBeInTheDocument();
  expect(screen.queryByText(/can see your practice average/)).toBeNull();
  expect(sent('DELETE')).toEqual([['/api/jobs/apply', { appId: 'a1' }]]);
  await click('Openings');
  expect(await screen.findByText('Withdrawn')).toBeInTheDocument();
});
