import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { InteractiveDemo } from '@/components/landing/InteractiveDemo';
import SignupPage from '@/app/signup/page';
import BookSessionPage from '@/app/dashboard/book/page';
import FileUpload from '@/components/ui/file-upload';
import { GradientButton } from '@/components/ui/GradientButton';
import { dashboardPath } from '@/lib/dashboard-path';
import { Toaster } from 'react-hot-toast';

jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));

test('visitors can compare sample answers and move on with feedback cleared', () => {
  render(<InteractiveDemo />);
  fireEvent.click(screen.getByText(/We argued about/));
  expect(screen.getByText('Room to improve')).toBeVisible();
  fireEvent.click(screen.getByText(/A teammate wanted/));
  expect(screen.getByText('Stronger answer')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  expect(screen.getByText(/How would you speed up a slow database query/)).toBeVisible();
  expect(screen.queryByText('Stronger answer')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Technical' })).toHaveAttribute('aria-pressed', 'true');
});

test('signup fields and provider choices follow the selected account type', () => {
  render(<SignupPage />);
  fireEvent.click(screen.getByText('Student'));
  expect(screen.getByRole('combobox', { name: /Target role/ })).toBeVisible();
  expect(screen.getByRole('button', { name: /Google/ })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', { name: /Step 2/ }));
  fireEvent.click(screen.getByText('Company'));
  expect(screen.getByLabelText('Company name')).toBeVisible();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Step 2/ }));
  fireEvent.click(screen.getByText('Interviewer'));
  expect(screen.queryByLabelText('Company name')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /GitHub/ })).not.toBeInTheDocument();
});

test('removing a chosen resume clears the selection for the parent form', () => {
  const onFileSelect = jest.fn();
  const { container } = render(<FileUpload onFileSelect={onFileSelect} />);
  const file = new File(['example'], 'resume.pdf', { type: 'application/pdf' });
  fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
  expect(onFileSelect).toHaveBeenLastCalledWith(file);
  fireEvent.click(screen.getByRole('button', { name: 'Remove resume.pdf' }));
  expect(onFileSelect).toHaveBeenLastCalledWith(null);
  expect(screen.queryByText('resume.pdf')).not.toBeInTheDocument();
});

test('disabled actions cannot be clicked while a request is pending', () => {
  const submit = jest.fn();
  render(<GradientButton disabled onClick={submit}>Confirm booking</GradientButton>);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  expect(submit).not.toHaveBeenCalled();
});

test('a missing interviewer list shows a retry action instead of crashing', async () => {
  fetch.mockResolvedValueOnce({ json: async () => ({ success: true, user: {} }) })
    .mockResolvedValueOnce({ json: async () => ({ success: true }) });
  render(<BookSessionPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/load the interviewer list/);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible());
});

test('checkout sends only the chosen session and payment, and explains a lost connection', async () => {
  const reply = data => ({ json: async () => ({ success: true, ...data }) });
  const coach = {
    _id: 'coach', name: 'Meera', expertise: 'System Design', openSlotCount: 1, minPrice: 500,
    services: [{ _id: 'service', type: 'Mock interview', duration: 60, price: 500 }],
  };
  const posts = [];
  fetch.mockImplementation(async (url, options) => {
    if (options?.method === 'POST') posts.push([url, JSON.parse(options.body)]);
    if (url === '/api/users/me') return reply({ user: { name: 'Asha' } });
    if (url === '/api/interviewers') return reply({ interviewers: [coach] });
    if (url.startsWith('/api/slots')) return reply({ slots: [{ _id: 'slot', date: '2035-05-01', startTime: '10:00', endTime: '11:00' }] });
    if (url === '/api/razorpay/order') return reply({ isMock: true, order: { id: 'order_mock_1' } });
    throw new Error('offline');
  });
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  render(<><BookSessionPage /><Toaster /></>);
  fireEvent.click(await screen.findByText('Meera'));
  fireEvent.click(await screen.findByText('Mock interview'));
  fireEvent.click(await screen.findByText(/10:00 AM/));
  fireEvent.click(await screen.findByRole('button', { name: /Pay ₹500/ }));
  expect(await screen.findByText(/Check My Bookings in a few minutes before paying again/)).toBeInTheDocument();
  expect(posts).toEqual([
    ['/api/razorpay/order', { serviceId: 'service', slotId: 'slot', studentNotes: '' }],
    ['/api/bookings/create', {
      razorpayOrderId: 'order_mock_1', razorpayPaymentId: expect.any(String), razorpaySignature: 'mock_signature',
    }],
  ]);
});

test.each([
  [{ accountType: 'student' }, '/dashboard'],
  [{ accountType: 'interviewer' }, '/interviewer'],
  [{ accountType: 'company' }, '/company'],
  [{ accountType: 'student', isAdmin: true }, '/admin'],
])('routes %j to its own workspace', (user, destination) => {
  expect(dashboardPath(user)).toBe(destination);
});
