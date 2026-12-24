import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import CallbackPage from '@/app/auth/callback/page';
import ContactPage from '@/app/contact/page';
import ForgotPasswordPage from '@/app/forgot-password/page';
import ResetPasswordPage from '@/app/reset-password/page';
import SignupPage from '@/app/signup/page';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, usePathname: () => '/', useSearchParams: jest.fn() }));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));

const says = data => fetch.mockResolvedValueOnce({ ok: true, json: async () => data });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = name => fireEvent.click(screen.getByRole('button', { name }));
const sent = url => fetch.mock.calls.filter(([to]) => to === url).map(([, { body }]) => body && JSON.parse(body));
beforeEach(() => {
  jest.clearAllMocks();
  fetch.mockReset();
  fetch.mockResolvedValue({ ok: false, json: async () => ({ success: false }) });
  useSearchParams.mockReturnValue(new URLSearchParams());
});
afterEach(() => { jest.useRealTimers(); window.history.replaceState(null, '', '/'); });

describe('forgot password', () => {
  test('shows a problem, and then where the link went', async () => {
    render(<ForgotPasswordPage />);
    type('Email address', 'asha@example.com');
    says({ success: false, message: 'Too many reset requests. Try again in an hour.' });
    press(/Send reset link/);
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many reset requests');
    fetch.mockRejectedValueOnce(new TypeError('offline'));
    press(/Send reset link/);
    expect(await screen.findByText('Connection error. Please try again.')).toBeVisible();
    says({ success: true });
    press(/Send reset link/);
    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeVisible();
    expect(screen.getByText('asha@example.com')).toBeVisible();
    expect(sent('/api/auth/forgot-password')).toHaveLength(3);
  });
});

describe('reset password', () => {
  test('sends the code from the link once both passwords match, and leads to the login', async () => {
    useSearchParams.mockReturnValue(new URLSearchParams('token=code-from-email'));
    render(<ResetPasswordPage />);
    type('New password', 'Second!Pass2');
    type('Confirm password', 'Other!Pass2');
    press(/Update password/);
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
    type('Confirm password', 'Second!Pass2');
    says({ success: false, message: 'Reset link is invalid or has expired' });
    press(/Update password/);
    expect(await screen.findByText(/invalid or has expired/)).toBeVisible();
    says({ success: true });
    press(/Update password/);
    expect(await screen.findByRole('heading', { name: 'Password updated' })).toBeVisible();
    expect(sent('/api/auth/reset-password').at(-1)).toEqual({ token: 'code-from-email', password: 'Second!Pass2' });
  });
});

describe('sign up', () => {
  test('explains a weak password, sends the form and names the address', async () => {
    render(<SignupPage />);
    fireEvent.click(screen.getByText('Company'));
    for (const [label, value] of [['Full name', 'Leena'], ['Email address', 'leena@example.com'], ['Company name', 'Orbit'], ['Password', 'weak']]) type(label, value);
    press(/Create account/);
    expect(screen.getByRole('alert')).toHaveTextContent('8 to 72 characters');
    expect(sent('/api/auth/register')).toEqual([]);
    type('Password', 'First!Pass1');
    says({ success: false, message: 'Email already registered' });
    press(/Create account/);
    expect(await screen.findByText('Email already registered')).toBeVisible();
    says({ success: true });
    press(/Create account/);
    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeVisible();
    expect(sent('/api/auth/register').at(-1)).toMatchObject({ accountType: 'company', name: 'Leena', email: 'leena@example.com', companyName: 'Orbit' });
  });
});

describe('coming back from Google or GitHub', () => {
  const pass = ms => act(() => jest.advanceTimersByTimeAsync(ms));
  beforeEach(() => jest.useFakeTimers());

  test('opens the right workspace, also when the login needs a second try', async () => {
    fetch.mockReset();
    says({ success: false });
    says({ success: true, user: { accountType: 'company' } });
    render(<CallbackPage />);
    await pass(700);
    expect(mockRouter.replace).not.toHaveBeenCalled();
    await pass(1300);
    expect(mockRouter.replace).toHaveBeenCalledWith('/company');
    expect(sent('/api/auth/oauth-session')).toHaveLength(2);
  });

  test('shows why it failed, then leads to the login page', async () => {
    fetch.mockResolvedValue({ json: async () => ({ success: false, message: 'Account has been disabled. Contact support.' }) });
    render(<CallbackPage />);
    await pass(2000);
    expect(screen.getByRole('status')).toHaveTextContent('Account has been disabled');
    await pass(2600);
    expect(mockRouter.replace).toHaveBeenCalledWith('/login?error=oauth_failed');
  });
});

describe('contact', () => {
  test('takes the subject from the link, checks the form and keeps it after a failure', async () => {
    window.history.replaceState(null, '', '/contact?type=Bug%20Report&subject=Refund');
    render(<ContactPage />);
    expect(screen.getByRole('button', { name: 'Bug Report' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Subject (optional)')).toHaveValue('Refund');
    fireEvent.submit(screen.getByLabelText(/^Message/).closest('form'));
    expect(screen.getByText('Name is required')).toBeVisible();
    expect(screen.getByText('Email is required')).toBeVisible();
    expect(sent('/api/contact')).toEqual([]);

    type(/^Name/, 'Asha');
    type(/^Email address/, 'asha@example.com');
    type(/^Message/, 'My refund has not arrived yet.');
    says({ success: false, message: 'Your message could not be sent.' });
    press(/Send message/);
    expect(await screen.findByText('Your message could not be sent.')).toBeVisible();
    expect(screen.getByLabelText(/^Message/)).toHaveValue('My refund has not arrived yet.');
    says({ success: true });
    press(/Send message/);
    expect(await screen.findByText(/The reply will go to asha@example.com/)).toBeVisible();
    await waitFor(() => expect(sent('/api/contact').at(-1)).toMatchObject({ type: 'Bug Report', subject: 'Refund', name: 'Asha' }));
  });
});
