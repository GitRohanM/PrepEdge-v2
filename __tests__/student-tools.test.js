import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ResumePage from '@/app/dashboard/resume/page';
import CoachPage from '@/app/dashboard/coach/page';
import StudyPlanPage from '@/app/dashboard/study-plan/page';
import { RichText } from '@/components/student/rich-text';
import { coversToday } from '@/lib/student-progress';
import { resourceUrl } from '@/lib/study-resources';

jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: () => ({ name: 'Asha', planSummary: { limits: {} } }) }));

const json = (data, status = 200) => ({ status, json: async () => data });
const reply = handler => { fetch.mockReset(); fetch.mockImplementation(async (url, options = {}) => handler(url, options)); };

describe('resume check', () => {
  const analysis = {
    scores: { overall: 64, ats: 70, skills: 58, format: 80, content: 48 }, aiSummary: 'Solid projects.', hiringRecommendation: 'Maybe',
    recommendations: ['Add numbers to your results'], missingSkills: ['Docker'], matchedSkills: ['React'], sectionFeedback: { skills: 'Group them.' },
  };
  const pick = container => fireEvent.change(container.querySelector('input[type=file]'), { target: { files: [new File(['cv'], 'cv.pdf', { type: 'application/pdf' })] } });

  test('shows the score, what to fix first and missing skills', async () => {
    reply(url => json(url.includes('history') ? { success: true, resumes: [] } : { success: true, analysis }));
    const { container } = render(<ResumePage />);
    pick(container);
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));
    expect(await screen.findByRole('heading', { name: 'Your resume scores 64 out of 100.' })).toBeVisible();
    expect(screen.getByText('Add numbers to your results')).toBeVisible();
    expect(screen.getByText('Docker')).toBeVisible();
  });

  test('an unavailable AI is explained instead of shown as a zero', async () => {
    reply(url => json(url.includes('history') ? { success: true, resumes: [] } : { success: true, analysis: { matchedSkills: ['React'], missingSkills: ['Docker'], _fallback: true } }));
    const { container } = render(<ResumePage />);
    pick(container);
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));
    expect(await screen.findByRole('heading', { name: 'We couldn’t score this resume.' })).toBeVisible();
    expect(screen.getByText(/didn’t use up an analysis/)).toBeVisible();
    expect(screen.getByText('Docker')).toBeVisible();
    expect(screen.queryByText(/scores 0|Would it get an interview/)).not.toBeInTheDocument();
  });

  test('an unscored result saved by an older release is not shown as a zero, or as free', async () => {
    const saved = { ...analysis, scores: { overall: 0 }, aiSummary: 'AI analysis is temporarily unavailable.', _id: '1', createdAt: '2026-06-01' };
    reply(() => json({ success: true, resumes: [saved] }));
    render(<ResumePage />);
    fireEvent.click(await screen.findByRole('button', { name: /Not scored/ }));
    expect(screen.getByRole('heading', { name: 'We couldn’t score this resume.' })).toBeVisible();
    expect(screen.queryByText(/didn’t use up/)).not.toBeInTheDocument();
  });

  test('a past analysis opens from the list', async () => {
    const saved = { ...analysis, _id: '1', originalFilename: 'old-cv.pdf', targetRole: 'Backend Engineer', createdAt: '2026-06-01' };
    reply(() => json({ success: true, resumes: [saved] }));
    render(<ResumePage />);
    fireEvent.click(await screen.findByRole('button', { name: /old-cv.pdf/ }));
    expect(screen.getByRole('heading', { name: 'Skills to add for Backend Engineer' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Analyze another resume' }));
    expect(screen.getByRole('heading', { name: 'Resume check' })).toBeVisible();
  });
});

describe('coach', () => {
  const ask = text => {
    fireEvent.change(screen.getByLabelText('Message your coach'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  };

  test('a reply joins the conversation without invented scores', async () => {
    reply((url, { method }) => json(method === 'POST' ? { success: true, reply: 'Use **closures**.' } : { success: true, messages: [] }));
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    ask('What is scope?');
    const log = within(screen.getByRole('log'));
    expect(await log.findByText('closures')).toBeVisible();
    expect(log.getByText('What is scope?')).toBeVisible();
    expect(screen.queryByText(/Confidence|Improvement|Coaching hours/i)).not.toBeInTheDocument();
  });

  test('a message without a reply goes back in the box', async () => {
    reply((url, { method }) => json(method === 'POST' ? { success: false, message: 'AI coach limit reached for this hour.' } : { success: true, messages: [] }));
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    ask('My long question');
    expect(await screen.findByRole('alert')).toHaveTextContent('AI coach limit reached');
    expect(screen.getByLabelText('Message your coach')).toHaveValue('My long question');
    expect(within(screen.getByRole('log')).queryByText('My long question')).not.toBeInTheDocument();
  });

  test('clearing asks first and keeps the conversation when it fails', async () => {
    reply((url, { method }) => json(method === 'POST' ? { success: false } : { success: true, messages: [{ role: 'user', content: 'Earlier question' }] }));
    render(<CoachPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Clear conversation' }));
    expect(fetch).toHaveBeenCalledTimes(1);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear conversation' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t clear');
    expect(screen.getByText('Earlier question')).toBeInTheDocument();
  });

  test('replies format code and lists, and never run HTML', () => {
    const { container } = render(<RichText text={'Try this:\n```js\nconst a = 1;\n```\n1. First\n2. Use `map`\n\n<img src=x onerror=alert(1)>'} />);
    expect(container.querySelector('pre code')).toHaveTextContent('const a = 1;');
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
    expect(container.querySelector('li code')).toHaveTextContent('map');
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('study plan', () => {
  const plan = { priorityTopics: ['Caching'], weekPlan: [{ day: 'Days 1-7', focus: 'Databases', tasks: ['Read about indexes'], resources: ['React docs', 'PrepEdge Mock Interview'] }] };

  test('a failed new plan keeps the current one', async () => {
    reply((url, { method }) => json(method !== 'POST' ? { success: true, hasSessions: true, currentRole: 'Backend Engineer', plan } : { success: false, message: 'Busy.' }));
    render(<StudyPlanPage />);
    expect(await screen.findByText('Preparing for Backend Engineer.')).toBeVisible();
    expect(screen.getByText('Today')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Make a new plan' }));
    expect(screen.getByRole('radio', { name: /Backend Engineer/ })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Create my plan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Busy.');
    fireEvent.click(screen.getByRole('button', { name: 'Keep my current plan' }));
    expect(screen.getByRole('heading', { name: 'Databases' })).toBeVisible();
  });

  test('another role is sent as typed', async () => {
    reply((url, { method }) => json(method !== 'POST' ? { success: true, hasSessions: true, currentRole: 'Software Developer' } : { success: true, plan }));
    render(<StudyPlanPage />);
    fireEvent.change(await screen.findByLabelText('Role name'), { target: { value: 'C++ & Games' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create my plan' }));
    await waitFor(() => expect(fetch).toHaveBeenLastCalledWith('/api/users/study-plan', expect.objectContaining({ method: 'POST', body: JSON.stringify({ role: 'C++ & Games' }) })));
    expect(await screen.findByText('Preparing for C++ & Games.')).toBeVisible();
  });

  test.each([[{ success: false }, 402, 'Study plans are part of Pro'], [{ success: true, hasSessions: false }, 200, 'Finish one interview first'], [{ success: false, message: 'Try later.' }, 429, 'Unable to load data']])('explains when a plan is not available', async (data, status, title) => {
    reply(() => json(data, status));
    render(<StudyPlanPage />);
    expect(await screen.findByRole('heading', { name: title })).toBeVisible();
  });

  test('finds today in weekday names and day ranges', () => {
    const wednesday = new Date('2026-12-23T06:00:00Z');
    expect(['Wednesday', 'Day 3', 'Days 2-4'].every(day => coversToday(day, wednesday))).toBe(true);
    expect(['Tuesday', 'Day 4', '', undefined].some(day => coversToday(day, wednesday))).toBe(false);
  });

  test('resources link to the right place, or to a search', () => {
    expect(resourceUrl('LeetCode problems')).toBe('https://leetcode.com');
    expect(resourceUrl('React Testing Library')).toBe('https://react.dev');
    expect(resourceUrl('https://example.com/a')).toBe('https://example.com/a');
    expect(resourceUrl('Clean Code & more')).toBe('https://www.google.com/search?q=Clean%20Code%20%26%20more');
  });
});
