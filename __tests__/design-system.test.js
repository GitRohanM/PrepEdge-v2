import { fireEvent, render, screen } from '@testing-library/react';
import { CountUp } from '@/components/ui/count-up';
import { SkillBreakdown } from '@/components/ui/skill-breakdown';
import CandidatesPage from '@/app/company/candidates/page';
import HistoryPage from '@/app/dashboard/history/page';
import JobBoardPage from '@/app/dashboard/jobs/page';
import BookSessionPage from '@/app/dashboard/book/page';

const response = data => ({ json: async () => data });

test('skill meters distinguish a measured zero from a missing score', () => {
  const { rerender } = render(<SkillBreakdown />);
  expect(screen.getByText('No skill scores yet')).toBeVisible();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

  rerender(<SkillBreakdown dimensions={{ conceptUnderstanding: 0, problemSolvingApproach: 79 }} />);
  expect(screen.getAllByRole('progressbar')).toHaveLength(2);
  expect(screen.getByRole('progressbar', { name: 'Technical ability' })).toHaveAttribute('aria-valuenow', '0');
  expect(screen.getByRole('progressbar', { name: 'Problem solving' })).toHaveAttribute('aria-valuenow', '79');
});

test('reduced motion shows the final stat without starting a counter', () => {
  const original = window.matchMedia;
  const frames = jest.spyOn(window, 'requestAnimationFrame');
  window.matchMedia = query => ({ matches: query === '(prefers-reduced-motion: reduce)' });
  try {
    const { container } = render(<CountUp value="86.5%" />);
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent('86.5%');
    expect(frames).not.toHaveBeenCalled();
  } finally {
    frames.mockRestore();
    window.matchMedia = original;
  }
});

test('a failed applicant request offers retry before showing an empty result', async () => {
  fetch.mockResolvedValueOnce(response({ success: false }))
    .mockResolvedValueOnce(response({ success: true, applications: [] }));
  render(<CandidatesPage />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading applicants');
  expect(await screen.findByRole('alert')).toHaveTextContent(/load your applicants/);
  expect(screen.queryByText('No applications yet')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No applications yet')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('history shows each interview with its feedback and never invents a score', async () => {
  const sessions = [{ _id: '1', role: 'Data analyst', createdAt: '2026-06-01', difficulty: 'Easy', summary: { avgScore: 0, answeredQuestions: 0 } }];
  fetch.mockImplementation(async url => response(url.startsWith('/api/report')
    ? { success: true, session: { answers: [{ questionText: 'What is SQL?', userAnswer: 'A language.', evaluation: { score: 70, feedback: 'Good start.' } }] } }
    : { success: true, sessions, total: 11 }));
  render(<HistoryPage />);
  const entry = await screen.findByRole('button', { name: /Data analyst/ });
  expect(entry).toHaveTextContent('Not scored');
  fireEvent.click(entry);
  expect(entry).toHaveAttribute('aria-expanded', 'true');
  expect(await screen.findByText('Good start.')).toBeVisible();
  expect(screen.queryByRole('list', { name: /Average score/ })).not.toBeInTheDocument();
});

test('history searches every page on the server, starting from the first', async () => {
  const urls = [];
  fetch.mockImplementation(async url => { urls.push(url); return response({ success: true, sessions: [{ _id: '1', role: 'Data analyst' }], total: 25 }); });
  render(<HistoryPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Older' }));
  await screen.findByText('Page 2 of 3');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'C++' } });
  expect(await screen.findByText('Page 1 of 3')).toBeVisible();
  expect(urls.at(-1)).toBe('/api/interviews/sessions?status=completed&page=1&limit=10&search=C%2B%2B');
});

test('a schedule retry preserves the selected service', async () => {
  const service = { _id: 's', type: 'Technical review', duration: 30, price: 300 };
  const interviewer = { _id: 'i', name: 'Demo coach', services: [service] };
  fetch.mockResolvedValueOnce(response({ success: true, user: {} }))
    .mockResolvedValueOnce(response({ success: true, interviewers: [interviewer] }))
    .mockResolvedValueOnce(response({ success: false }))
    .mockResolvedValueOnce(response({ success: true, slots: [] }));
  render(<BookSessionPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Book a session with Demo coach/ }));
  const option = await screen.findByRole('button', { name: /Technical review/ });
  fireEvent.click(option);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No available slots')).toBeInTheDocument();
  expect(option).toHaveAttribute('aria-pressed', 'true');
});

test('job cards use only posted information and distinguish listing expiry from an employer deadline', async () => {
  const job = { _id: '1', title: 'Data analyst', companyName: 'Test team', createdAt: new Date().toISOString(), isActive: true };
  fetch.mockResolvedValueOnce(response({ success: true, jobs: [job] }))
    .mockResolvedValueOnce(response({ success: true, applications: [] }));
  render(<JobBoardPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View job details' }));
  expect(screen.getByText('Salary not listed')).toBeInTheDocument();
  expect(screen.getByText('No job description provided')).toBeInTheDocument();
  expect(screen.getByText(/PrepEdge listing expires/)).toBeInTheDocument();
  expect(screen.queryByText(/% match|application deadline|stipend/i)).not.toBeInTheDocument();
});
