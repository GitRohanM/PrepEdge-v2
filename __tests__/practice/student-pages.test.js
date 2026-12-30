import { fireEvent, render, screen } from '@testing-library/react';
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
