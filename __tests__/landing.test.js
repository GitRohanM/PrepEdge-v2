import { fireEvent, render, screen, within } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import HomePage from '@/app/page';
import SignupPage from '@/app/signup/page';
import { InteractiveDemo } from '@/components/landing/InteractiveDemo';
import { Testimonials } from '@/components/landing/Testimonials';
import { testimonials } from '@/components/landing/testimonialData';
import { LANDING_PRICES, PLAN_LIMITS } from '@/lib/plans';

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: jest.fn(),
}));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));

test('pricing navigation opens the homepage comparison and keeps checkout accessible', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  const nav = within(screen.getByRole('navigation', { name: 'Main navigation' }));
  expect(nav.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/#pricing');
  const pricing = within(document.getElementById('pricing'));
  expect(pricing.getByText(/Example monthly prices/)).toBeVisible();
  expect(pricing.getByText(PLAN_LIMITS.free.interviewsPerMonth + ' mock interviews per month')).toBeVisible();
  expect(pricing.getByText('₹' + LANDING_PRICES.pro)).toBeVisible();
  expect(pricing.getByRole('link', { name: 'Explore Pro' })).toHaveAttribute('href', '/pricing');
  expect(pricing.getByRole('link', { name: 'Get started free' })).toHaveAttribute('href', '/signup?type=student');
  expect(screen.getByRole('link', { name: 'Create a company account' })).toHaveAttribute('href', '/signup?type=company');
  expect(screen.getByRole('link', { name: 'Join as an interviewer' })).toHaveAttribute('href', '/signup?type=interviewer');
});

test('the landing page returns signed-in interviewers to their workspace', async () => {
  fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, user: { accountType: 'interviewer' } }) });
  render(<HomePage />);
  expect(await screen.findByRole('link', { name: 'Open interviewer dashboard' })).toHaveAttribute('href', '/interviewer');
  expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/interviewer');
});

test('each practice topic reveals a sample score and one tip, then resets on advance', () => {
  render(<InteractiveDemo />);
  for (const topic of ['Behavioral', 'Technical', 'System design']) {
    expect(screen.getByRole('button', { name: topic })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Sample score')).not.toBeInTheDocument();
    const answers = screen.getAllByRole('button', { name: /^[AB] / });
    for (const answer of answers) {
      fireEvent.click(answer);
      expect(screen.getByText('Sample score').parentElement).toHaveTextContent(/\d+\/100/);
      expect(screen.getByText('Tip')).toBeVisible();
    }
    fireEvent.click(screen.getByRole('button', { name: topic === 'System design' ? 'Start over' : 'Next question' }));
    expect(screen.getByRole('heading', { level: 3 })).toHaveFocus();
  }
  expect(screen.getByRole('button', { name: 'Behavioral' })).toHaveAttribute('aria-pressed', 'true');
});

test('testimonials keep the placeholder label on each sample', () => {
  render(<Testimonials />);
  for (const item of testimonials) {
    expect(screen.getByText(item.attribution)).toBeVisible();
    if (item.placeholder) expect(screen.getByText('Placeholder testimonial')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next testimonial' }));
  }
  expect(screen.getByText(testimonials[0].attribution)).toBeVisible();
});

test.each(['student', 'interviewer', 'company'])('the %s signup link selects an editable role', type => {
  useSearchParams.mockReturnValue(new URLSearchParams({ type }));
  render(<SignupPage />);
  const back = screen.getByRole('button', { name: /Step 2/ });
  expect(back).toHaveTextContent(new RegExp(type, 'i'));
  fireEvent.click(back);
  expect(screen.getByRole('heading', { name: 'Join PrepEdge' })).toBeVisible();
});

test('an unknown signup type keeps the role picker visible', () => {
  useSearchParams.mockReturnValue(new URLSearchParams({ type: 'invalid' }));
  render(<SignupPage />);
  expect(screen.getByRole('heading', { name: 'Join PrepEdge' })).toBeVisible();
});
