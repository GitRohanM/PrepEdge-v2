import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import HomePage from '@/app/page';
import SignupPage from '@/app/signup/page';
import LoginPage from '@/app/login/page';
import PricingPage from '@/app/pricing/page';
import { Features } from '@/components/landing/Features';
import { Progress } from '@/components/landing/Progress';
import { rounds } from '@/components/landing/sampleRounds';
import { SAMPLE_SCORES } from '@/lib/demo/mode';
import { AI_LIMITS_NOTE, PLANS, PLAN_LIMITS } from '@/lib/payments/plans';

const mockPush = jest.fn(), mockReplace = jest.fn();
let mockDemoLink;
jest.mock('@/lib/demo/mode', () => ({
  ...jest.requireActual('@/lib/demo/mode'),
  get DEMO_LINK() { return mockDemoLink; },
}));
jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: jest.fn(),
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));
jest.mock('react-hot-toast', () => ({ error: jest.fn() }));
beforeEach(() => {
  window.scrollTo = jest.fn();
  mockPush.mockClear();
  mockDemoLink = 'https://demo.example.com/demo';
});

test('both visitor actions lead to the demo and the footer identifies the author and source', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  const links = screen.getAllByRole('link', { name: 'Try the demo' });
  expect(links).toHaveLength(2);
  for (const link of links) expect(link).toHaveAttribute('href', mockDemoLink);
  const footer = within(screen.getByRole('contentinfo'));
  expect(footer.getByText('Built by Rohan Manav')).toBeVisible();
  expect(footer.getByRole('link', { name: /View source on GitHub/ })).toHaveAttribute('href', 'https://github.com/GitRohanM/PrepEdge-v2');
});

test('without a configured demo, visitors can still preview questions on the homepage', () => {
  mockDemoLink = '';
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  expect(screen.queryByRole('link', { name: 'Try the demo' })).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Preview 3 questions' })[0]);
  expect(screen.getByRole('heading', { name: rounds[0].question })).toHaveFocus();
});

test('pricing navigation opens the homepage comparison and keeps checkout accessible', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  const nav = within(screen.getByRole('navigation', { name: 'Main navigation' }));
  expect(nav.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/#pricing');
  const pricing = within(document.getElementById('pricing'));
  expect(pricing.getByText(AI_LIMITS_NOTE)).toBeVisible();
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
  expect(screen.queryByRole('link', { name: 'Try the demo' })).not.toBeInTheDocument();
  for (const name of ['Rehearse the room', 'The chair is empty.']) {
    const section = within(screen.getByRole('region', { name }));
    expect(section.getByRole('link', { name: 'Go to dashboard' })).toHaveAttribute('href', '/interviewer');
  }
});

test('the preview leads through every sample question to sign-up', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<HomePage />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Preview 3 questions' })[0]);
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
  fireEvent.click(screen.getAllByRole('button', { name: 'Preview 3 questions' })[0]);
  fireEvent.click(screen.getByRole('button', { name: rounds[0].answers[0].text }));
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
  fireEvent.click(screen.getByRole('button', { name: 'Leave the chair' }));
  const [seat, lastSeat] = screen.getAllByRole('button', { name: 'Preview 3 questions' });
  expect(seat).toHaveFocus();
  fireEvent.click(lastSeat);
  expect(screen.getByRole('heading', { name: rounds[0].question })).toHaveFocus();
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
});

test('the skill blocks switch between the first and second answer', () => {
  render(<Progress />);
  expect(screen.getByText(/daily limits.*History/)).toBeVisible();
  expect(screen.getByText('88')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'First answer' }));
  expect(screen.getByText('44')).toBeVisible();
  expect(screen.queryByText('88')).not.toBeInTheDocument();
});

test('the homepage shows the comparison that the demo opens, with both answers and every skill', () => {
  render(<Features />);
  const [first, second] = SAMPLE_SCORES;
  expect(screen.getByRole('heading', { name: `Same question, ${second - first} points higher.` })).toBeVisible();
  expect(within(screen.getByRole('list', { name: 'Scores out of 100' })).getAllByRole('listitem').map(item => item.textContent))
    .toEqual([first + 'First answer', second + 'New answer']);
  expect(screen.getByRole('list', { name: 'Change in each skill' })).toHaveTextContent('Problem solving+4445 before, 89 now');
  expect(screen.getByText('I would make the images smaller and use caching.')).toBeVisible();
  expect(screen.getByText(/load time fell from 5.8 to 2.1 seconds/)).toBeVisible();
});

test('the pricing page switches every plan between monthly and yearly prices', () => {
  fetch.mockResolvedValueOnce({ ok: false });
  render(<PricingPage />);
  const plans = within(screen.getByRole('region', { name: 'Plans' }));
  expect(plans.getByText(AI_LIMITS_NOTE)).toBeVisible();
  expect(plans.queryByText(/unlimited/i)).not.toBeInTheDocument();
  for (const { price } of Object.values(PLANS)) expect(plans.getByText('₹' + price.monthly)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Annual/ }));
  for (const { price } of Object.values(PLANS)) expect(plans.getByText('₹' + Math.round(price.annual / 12))).toBeVisible();
  expect(plans.getByText('₹4,788 paid once per year')).toBeVisible();
});

describe('choosing a paid plan', () => {
  const visit = async user => {
    fetch.mockReset();
    fetch.mockResolvedValue(user ? { ok: true, json: async () => ({ success: true, user }) } : { ok: false });
    render(<PricingPage />);
    if (user) await screen.findByRole('link', { name: 'Dashboard' });
  };

  test('takes a student to Billing with the chosen period, and orders nothing by itself', async () => {
    await visit({ accountType: 'student' });
    fireEvent.click(screen.getByRole('button', { name: 'Get Pro' }));
    fireEvent.click(screen.getByRole('button', { name: /Annual/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Get Elite' }));
    expect(mockPush.mock.calls).toEqual([['/dashboard/billing'], ['/dashboard/billing?cycle=annual']]);
    expect(fetch.mock.calls.some(([url]) => url.includes('subscriptions'))).toBe(false);
  });

  test('is only for students', async () => {
    await visit({ accountType: 'company' });
    fireEvent.click(screen.getByRole('button', { name: 'Get Pro' }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('student accounts only'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('continues on Billing after logging in, but no other address is followed', async () => {
    await visit();
    fireEvent.click(screen.getByRole('button', { name: /Annual/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Get Pro' }));
    const [[login]] = mockPush.mock.calls;
    expect(login).toBe('/login?next=%2Fdashboard%2Fbilling%3Fcycle%3Dannual');
    for (const [address, destination] of [[login, '/dashboard/billing?cycle=annual'], ['/login?next=https://example.com/dashboard/billing', '/dashboard'], ['/login', '/dashboard']]) {
      cleanup();
      mockPush.mockClear();
      useSearchParams.mockReturnValue(new URL(address, 'http://test').searchParams);
      fetch.mockResolvedValue({ json: async () => ({ success: true, user: { accountType: 'student' } }) });
      render(<LoginPage />);
      fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'asha@example.com' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Any!Pass1' } });
      fireEvent.submit(screen.getByLabelText('Email address').closest('form'));
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith(destination));
    }
  });
});

test('the login page sends somebody who is still logged in to their own workspace', async () => {
  for (const [user, query, destination] of [[{ accountType: 'company' }, '', '/company'], [{ accountType: 'student' }, 'next=/dashboard/billing', '/dashboard/billing']]) {
    cleanup();
    mockReplace.mockClear();
    useSearchParams.mockReturnValue(new URLSearchParams(query));
    fetch.mockResolvedValue({ ok: true, json: async () => ({ success: true, user }) });
    render(<LoginPage />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(destination));
  }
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
