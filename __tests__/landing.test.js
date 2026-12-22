import { fireEvent, render, screen, within } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import HomePage from '@/app/page';
import SignupPage from '@/app/signup/page';
import PricingPage from '@/app/pricing/page';
import { Progress } from '@/components/landing/Progress';
import { rounds } from '@/components/landing/sampleRounds';
import { PLANS, PLAN_LIMITS } from '@/lib/plans';

jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: jest.fn(),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));
beforeEach(() => { window.scrollTo = jest.fn(); });

test('pricing navigation opens the homepage comparison and keeps checkout accessible', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  const nav = within(screen.getByRole('navigation', { name: 'Main navigation' }));
  expect(nav.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/#pricing');
  const pricing = within(document.getElementById('pricing'));
  expect(pricing.getByText(PLAN_LIMITS.free.interviewsPerMonth + ' mock interviews per month')).toBeVisible();
  for (const { price } of Object.values(PLANS)) expect(pricing.getByText('₹' + price.monthly)).toBeVisible();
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

test('taking a seat leads through every sample question to sign-up', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Take a seat' })[0]);
  rounds.forEach(({ question, answers }, i) => {
    expect(screen.getByRole('heading', { name: question })).toHaveFocus();
    expect(screen.queryByText('Sample score')).not.toBeInTheDocument();
    const best = Math.max(...answers.map(answer => answer.score));
    for (const { text, score, tip } of answers) {
      fireEvent.click(screen.getByRole('button', { name: text }));
      expect(screen.getByText('Sample score').parentElement).toHaveTextContent('Sample score ' + score + ' out of 100');
      expect(screen.getByText(score === best ? 'Stronger answer.' : 'Room to improve.').parentElement).toHaveTextContent(tip);
    }
    if (i < rounds.length - 1) fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  });
  expect(screen.queryByRole('button', { name: 'Next question' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/signup');
});

test('leaving the chair returns focus to the room and starts over next time', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Take a seat' })[0]);
  fireEvent.click(screen.getByRole('button', { name: rounds[0].answers[0].text }));
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  fireEvent.click(screen.getByRole('button', { name: 'Leave the chair' }));
  const [seat, lastSeat] = screen.getAllByRole('button', { name: 'Take a seat' });
  expect(seat).toHaveFocus();
  fireEvent.click(lastSeat);
  expect(screen.getByRole('heading', { name: rounds[0].question })).toHaveFocus();
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
});

test('the skill blocks switch between the first and second answer', () => {
  render(<Progress />);
  expect(screen.getByText('88')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'First answer' }));
  expect(screen.getByText('44')).toBeVisible();
  expect(screen.queryByText('88')).not.toBeInTheDocument();
});

test('the pricing page switches every plan between monthly and yearly prices', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<PricingPage />);
  const plans = within(screen.getByRole('region', { name: 'Plans' }));
  for (const { price } of Object.values(PLANS)) expect(plans.getByText('₹' + price.monthly)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Annual/ }));
  for (const { price } of Object.values(PLANS)) expect(plans.getByText('₹' + Math.round(price.annual / 12))).toBeVisible();
  expect(plans.getByText('₹4,788 paid once per year')).toBeVisible();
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
