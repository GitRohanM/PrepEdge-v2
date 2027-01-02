import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AnalyticsPage from '@/app/dashboard/analytics/page';
import DashboardPage from '@/app/dashboard/page';
import { studentProgress } from '@/lib/practice/student-progress';

// The browser test in e2e/ opens these pages with a full history. Here are the states it doesn't meet.
let mockUser;
jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: () => mockUser }));

let overview;
beforeEach(async () => {
  mockUser = { name: 'Asha Rao', role: '' };
  const newcomer = { totals: [], days: new Map(), olderDays: async () => new Set(), trend: [] };
  overview = { success: true, stats: { totalSessions: 0 }, studentProgress: await studentProgress(newcomer), recentSessions: [], scoreTrend: [], rolePerformance: [] };
  fetch.mockReset();
  fetch.mockImplementation(async url => ({ status: 200, json: async () => JSON.parse(JSON.stringify(url === '/api/analytics/overview' ? overview : { success: true, bookings: [] })) }));
});

test('a new student is welcomed and led to a first interview', async () => {
  render(<DashboardPage />);
  expect(screen.getByRole('heading', { level: 1, name: 'Welcome, Asha.' })).toBeVisible();
  expect(screen.getByText('Choose a role and practice your first interview.')).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Skill breakdown' })).toBeVisible();
  expect(screen.queryByText(/NaN|undefined|null/)).toBeNull();
  for (const link of screen.getAllByRole('link', { name: 'Set up an interview' })) expect(link).toHaveAttribute('href', '/dashboard/interview');
});

describe('the first steps', () => {
  beforeEach(() => { localStorage.clear(); mockUser = { _id: 'u1', name: 'Asha Rao', role: 'Backend Engineer' }; });

  test('lead to what is still open, and stay hidden for this student only', async () => {
    overview.firstSteps = { interview: true, secondTry: false, resume: false };
    render(<DashboardPage />);
    expect(await screen.findByText('2 of 4 done')).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'First steps done' })).toHaveAttribute('aria-valuenow', '50');
    expect(screen.queryByRole('link', { name: 'Finish a practice interview' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Improve one answer' }).closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('link', { name: 'Check your resume' })).toHaveAttribute('href', '/dashboard/resume');
    fireEvent.click(screen.getByRole('button', { name: 'Hide first steps' }));
    expect(screen.queryByText('Your first steps')).toBeNull();

    for (const [id, count] of [['u1', 0], ['u2', 1]]) {
      cleanup();
      mockUser = { ...mockUser, _id: id };
      render(<DashboardPage />);
      await screen.findByRole('heading', { name: 'Skill breakdown' });
      expect([id, screen.queryAllByText('Your first steps').length]).toEqual([id, count]);
    }
  });

  test.each([['everything is done', { interview: true, secondTry: true, resume: true }], ['the student is not new', null]])('are gone when %s', async (name, done) => {
    overview.firstSteps = done;
    render(<DashboardPage />);
    await screen.findByRole('heading', { name: 'Skill breakdown' });
    expect(screen.queryByText('Your first steps')).toBeNull();
  });
});

test('analytics without interviews says how to start', async () => {
  render(<AnalyticsPage />);
  expect(await screen.findByText('Your progress starts with one interview')).toBeVisible();
  expect(screen.queryByText(/You average/)).toBeNull();
});

test.each([['the dashboard', DashboardPage, 'We couldn’t load your progress.'], ['analytics', AnalyticsPage, 'We couldn’t load your analytics.']])(
  '%s says when it can’t load, and tries again', async (name, Page, message) => {
    const good = overview;
    overview = { success: false };
    render(<Page />);
    expect(await screen.findByText(message)).toBeVisible();
    overview = good;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText(Page === AnalyticsPage ? 'Your progress starts with one interview' : 'Skill breakdown')).toBeVisible();
    expect(screen.queryByText(message)).toBeNull();
  });
