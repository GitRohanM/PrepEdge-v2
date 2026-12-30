// Where somebody without a working login ends up.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DashboardShell from '@/components/layout/DashboardShell';
import * as mode from '@/lib/demo/mode';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace, push: jest.fn() };
let mockPath = '/dashboard';
const mockQuery = new URLSearchParams();
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, usePathname: () => mockPath, useSearchParams: () => mockQuery }));
jest.mock('@/lib/demo/mode', () => ({ ...jest.requireActual('@/lib/demo/mode'), __esModule: true, DEMO: false }));

const response = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
const isStudent = user => user.accountType === 'student';
const open = answer => {
  fetch.mockReset();
  fetch.mockImplementation(async url => answer(String(url)));
  return render(<DashboardShell navItems={[]} roleName="Student" basePath="/dashboard" accountTypeCheck={isStudent}><p>Your workspace</p></DashboardShell>);
};
beforeEach(() => { mockReplace.mockClear(); mockPath = '/dashboard'; });

// On the demo site this also happens to a visitor whose day is over.
describe.each([[false, '/login'], [true, '/demo']])('on a site where the demo is %s', (demo, entrance) => {
  beforeEach(() => { mode.DEMO = demo; });

  test('a login that no longer works leads to ' + entrance, async () => {
    open(() => response({ success: false, message: 'Please log in again.' }, 401));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(entrance));
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/users/me', '/api/auth/refresh']);
    expect(screen.queryByText('Your workspace')).not.toBeInTheDocument();
  });

  test('logging out leads to ' + entrance, async () => {
    open(url => response(url.includes('users/me') ? { success: true, user: { name: 'Asha', email: 'asha@example.com', accountType: 'student' } } : { success: true }));
    expect(await screen.findByText('Your workspace')).toBeInTheDocument();
    fireEvent.keyDown(screen.getAllByRole('button', { name: /Account menu/ })[0], { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: /Log out/ }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(entrance));
    expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }));
  });
});

describe('a server problem does not end the login', () => {
  const me = { success: true, user: { name: 'Asha', email: 'asha@example.com', accountType: 'student' } };
  const isDown = { 'answers 503': () => response({ success: false }, 503), 'sends a page of HTML': () => ({ ok: false, status: 502, json: async () => JSON.parse('<html>') }), 'cannot be reached': () => { throw new TypeError('Failed to fetch'); } };
  beforeEach(() => { mode.DEMO = false; });

  test.each(Object.entries(isDown))('when it %s, an open workspace stays open on the next page', async (name, fail) => {
    let down = false;
    const { rerender } = open(url => down && url.includes('users/me') ? fail() : response(me));
    expect(await screen.findByText('Your workspace')).toBeInTheDocument();
    down = true;
    mockPath = '/dashboard/history';
    const asked = fetch.mock.calls.length;
    rerender(<DashboardShell navItems={[]} roleName="Student" basePath="/dashboard" accountTypeCheck={isStudent}><p>Your history</p></DashboardShell>);
    await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(asked));
    await act(async () => {});
    expect(screen.getByText('Your history')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('on the first page it can be tried again', async () => {
    let down = true;
    open(() => down ? isDown['answers 503']() : response(me));
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t open your workspace');
    down = false;
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(await screen.findByText('Your workspace')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('a suspended account still has to leave', async () => {
    open(() => response({ success: false, message: 'Account has been disabled.' }, 403));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  });
});

test('the browser tab names the page, and follows to the next one', async () => {
  mode.DEMO = false;
  fetch.mockReset();
  fetch.mockImplementation(async () => response({ success: true, user: { name: 'Asha', email: 'asha@example.com', accountType: 'student' } }));
  const Icon = () => null;
  const shell = <DashboardShell navItems={[{ path: '/dashboard', label: 'Overview', icon: Icon }, { path: '/dashboard/jobs', label: 'Job Board', icon: Icon }]} roleName="Student" basePath="/dashboard" accountTypeCheck={isStudent}><p>Page</p></DashboardShell>;
  const { rerender } = render(shell);
  await screen.findByText('Page');
  expect(document.title).toBe('Overview | PrepEdge');
  // Next.js puts the site's own title back after every move to another page.
  document.title = 'PrepEdge';
  await waitFor(() => expect(document.title).toBe('Overview | PrepEdge'));
  mockPath = '/dashboard/jobs';
  rerender(<div>{shell}</div>);
  await screen.findByText('Page');
  expect(document.title).toBe('Job Board | PrepEdge');
});
