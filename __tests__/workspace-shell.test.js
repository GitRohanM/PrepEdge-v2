// Where somebody without a working login ends up.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DashboardShell from '@/components/layout/DashboardShell';
import * as mode from '@/lib/demo/mode';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace, push: jest.fn() };
const mockQuery = new URLSearchParams();
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, usePathname: () => '/dashboard', useSearchParams: () => mockQuery }));
jest.mock('@/lib/demo/mode', () => ({ ...jest.requireActual('@/lib/demo/mode'), __esModule: true, DEMO: false }));

const response = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
const isStudent = user => user.accountType === 'student';
const open = answer => {
  fetch.mockReset();
  fetch.mockImplementation(async url => answer(String(url)));
  return render(<DashboardShell navItems={[]} roleName="Student" basePath="/dashboard" accountTypeCheck={isStudent}><p>Your workspace</p></DashboardShell>);
};
beforeEach(() => mockReplace.mockClear());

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
