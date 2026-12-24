import { act, fireEvent, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { useSearchParams } from 'next/navigation';
import LoginPage from '@/app/login/page';
import ResetPasswordPage from '@/app/reset-password/page';
import SignupPage from '@/app/signup/page';
import { Year } from '@/components/landing/Year';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => '/', useSearchParams: jest.fn() }));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));
// React's server side asks for these when it loads, and the test browser doesn't have them.
global.TextEncoder ??= require('util').TextEncoder;
global.MessageChannel ??= class { port1 = {}; port2 = { postMessage() {} }; };
const { renderToString } = require('react-dom/server.browser');

const at = query => useSearchParams.mockReturnValue(new URLSearchParams(query));
// While Next.js builds a page there is no address. Whatever asks for it is left out, up to the next Suspense.
const whileBuilding = () => useSearchParams.mockImplementation(() => { throw new Error('no address yet'); });
beforeEach(() => { fetch.mockReset(); fetch.mockResolvedValue({ ok: false }); });

test.each([['Welcome back', LoginPage], ['Join PrepEdge', SignupPage], ['Set a new password', ResetPasswordPage]])('"%s" is in the page that is built once for everybody', (title, Page) => {
  whileBuilding();
  expect(renderToString(<Page />)).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
});

test('the login page still explains what went wrong on the way, until the next try', async () => {
  at('verified=expired');
  render(<LoginPage />);
  expect(screen.getByRole('alert')).toHaveTextContent('no longer valid');
  fetch.mockResolvedValue({ json: async () => ({ success: false, message: 'Invalid email or password' }) });
  fireEvent.submit(screen.getByLabelText('Email address').closest('form'));
  expect(await screen.findByText('Invalid email or password')).toBeVisible();
  expect(screen.getAllByRole('alert')).toHaveLength(1);
});

test('a reset link is called invalid only after the address was read', () => {
  at('token=abc');
  const { unmount } = render(<ResetPasswordPage />);
  expect(screen.getByRole('heading', { name: 'Set a new password' })).toBeVisible();
  expect(screen.getByRole('button', { name: /Update password/ })).toBeEnabled();
  unmount();
  at('');
  render(<ResetPasswordPage />);
  expect(screen.getByRole('heading', { name: 'Invalid reset link' })).toBeVisible();
});

test('the footer shows this year, also on a page that was built last year', async () => {
  process.env.BUILD_YEAR = '2020';
  const root = document.body.appendChild(document.createElement('div'));
  root.innerHTML = renderToString(<Year />);
  expect(root).toHaveTextContent('2020');
  const complaints = jest.fn();
  await act(async () => { hydrateRoot(root, <Year />, { onRecoverableError: complaints }); });
  expect(root).toHaveTextContent(String(new Date().getFullYear()));
  expect(complaints).not.toHaveBeenCalled();
  delete process.env.BUILD_YEAR;
});
