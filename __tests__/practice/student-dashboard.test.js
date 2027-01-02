import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import InterviewPage from '@/app/dashboard/interview/page';
import HistoryPage from '@/app/dashboard/history/page';
import { InterviewRequest } from '@/components/student/interview-request';
import { FocusNext, PracticeAgenda } from '@/components/student/practice-agenda';
import { ScoreChart } from '@/components/student/progress-panels';
import { RecentInterviews } from '@/components/student/recent-interviews';
import { focusSkill } from '@/lib/practice/student-progress';

const skill = focusSkill({ conceptUnderstanding: 54, communicationClarity: 78 });
const session = {
  _id: 'second', role: 'Backend Engineer', difficulty: 'Hard', questionType: 'Behavioural', totalQuestions: 7,
};
const response = data => ({ json: async () => data });

beforeEach(() => {
  fetch.mockReset();
});

test('an open student dashboard stops showing a missed request at the minute it starts', async () => {
  jest.useFakeTimers({ now: Date.parse('2035-05-01T09:59:59+05:30') });
  try {
    fetch.mockResolvedValueOnce(response({ success: true, bookings: [{ status: 'paid', date: '2035-05-01', startTime: '10:00' }] }));
    render(<PracticeAgenda />);
    expect(await screen.findByText('Awaiting confirmation')).toBeVisible();
    await act(async () => jest.advanceTimersByTimeAsync(1000));
    expect(screen.queryByText('Awaiting confirmation')).toBeNull();
  } finally { jest.useRealTimers(); }
});

test('the focused round uses the lowest skill and a retake uses the selected session settings', () => {
  const request = { current: null };
  render(
    <InterviewRequest.Provider value={request}>
      <FocusNext skill={skill} role="Frontend Engineer" />
      <RecentInterviews sessions={[{ ...session, _id: 'first', role: 'Other' }, session]} />
    </InterviewRequest.Provider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Start technical mock' }));
  expect(request.current).toMatchObject({ settings: { role: 'Frontend Engineer', count: 3, questionType: 'Technical' }, skill });
  fireEvent.click(screen.getByRole('button', { name: /Retake Backend Engineer/ }));
  expect(request.current.settings).toEqual({
    role: 'Backend Engineer', difficulty: 'Hard', questionType: 'Behavioural', count: 7, answerMode: 'text',
  });
});

test('the score chart starts at the newest score, and arrow keys go through the others', () => {
  const scores = [60, 75, 74].map((score, i) => ({ role: 'Backend Engineer', score, date: `2026-12-0${i + 1}T10:00:00Z` }));
  const { rerender } = render(<ScoreChart scores={scores.slice(0, 1)} />);
  expect(screen.getByText('One more score to see a trend')).toBeVisible();
  rerender(<ScoreChart scores={scores} />);
  expect(screen.getByText('1 Dec, Backend Engineer, 60%')).toBeInTheDocument();

  const chart = screen.getByRole('slider', { name: 'Interview scores' });
  const press = key => fireEvent.keyDown(chart, { key });
  expect(chart).toHaveAttribute('aria-valuetext', '3 Dec, Backend Engineer, 74%');
  expect(screen.getByText('Down 1 point')).toBeVisible();
  press('ArrowLeft');
  expect(chart).toHaveAttribute('aria-valuetext', '2 Dec, Backend Engineer, 75%');
  expect(screen.getByText('Up 15 points')).toBeVisible();
  press('Home');
  press('ArrowLeft'); // there is nothing before the first
  expect(chart).toHaveAttribute('aria-valuenow', '1');
  expect(screen.queryByText(/points?$|Same as before/)).not.toBeInTheDocument();

  rerender(<ScoreChart scores={scores.slice(-2)} />);
  expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '3 Dec, Backend Engineer, 74%');
});

test('feedback loads only on demand and retries the same report', async () => {
  fetch.mockResolvedValueOnce(response({ success: false })).mockResolvedValueOnce(response({
    success: true, session: { answers: [{
      userAnswer: 'I would cache it.', questionText: 'How would you reduce latency?',
      evaluation: { score: 78, feedback: 'Mention invalidation.', modelUsed: 'rule-based-fallback' },
    }] },
  }));
  render(<RecentInterviews sessions={[session]} />);
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /View feedback for Backend Engineer/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Mention invalidation.')).toBeVisible();
  expect(screen.getByText(/basic estimate/)).toBeVisible();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/report?sessionId=second', '/api/report?sessionId=second']);
  fireEvent.click(screen.getByRole('button', { name: 'Close feedback' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test.each([0, 1])('History scores one answer at a time starting with index %i and recovers from failure', async first => {
  const answers = ['One', 'Two'].map(questionText => ({
    questionText, userAnswer: 'Saved answer', evaluation: { score: 0, modelUsed: 'unscored' },
  }));
  answers[0].retry = { evaluation: { score: 95 }, userAnswer: 'Second attempt' };
  let finish;
  const scored = (score, avgScore) => response({ success: true, evaluation: { score, modelUsed: 'groq/test' }, summary: { avgScore, answeredQuestions: 2 } });
  fetch.mockResolvedValueOnce(response({ success: true, total: 1, sessions: [{ ...session, unscored: true }] }))
    .mockResolvedValueOnce(response({ success: true, session: { answers } }))
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(response({ success: false, message: 'Try later.' }))
    .mockResolvedValueOnce(scored(80, 40));
  render(<HistoryPage />);
  const row = await screen.findByRole('button', { name: /Backend Engineer/ });
  fireEvent.click(row);
  const buttons = await screen.findAllByRole('button', { name: 'Score it now' });
  fireEvent.click(buttons[first]);
  expect(buttons[1 - first]).toBeDisabled();
  finish(scored(0, 0));
  await waitFor(() => expect(row).toHaveTextContent('0%'));
  expect(row).toHaveTextContent('includes answers without a score');
  fireEvent.click(buttons[1 - first]);
  expect(await screen.findByRole('alert')).toHaveTextContent('Try later.');
  fireEvent.click(buttons[1 - first]);
  await waitFor(() => expect(row).toHaveTextContent('40%'));
  expect(row).not.toHaveTextContent('includes answers without a score');
  expect(screen.getByText(/Your second try, 95%/)).toBeInTheDocument();
  expect(fetch.mock.calls.slice(2).map(([, options]) => JSON.parse(options.body).questionIndex)).toEqual([first, 1 - first, 1 - first]);
});

test('feedback shows a pending score until scoring returns a real zero', async () => {
  const onScored = jest.fn();
  fetch.mockResolvedValueOnce(response({
    success: true, session: { answers: [{
      userAnswer: 'I would cache it.', questionText: 'How would you reduce latency?',
      evaluation: { score: 0, modelUsed: 'unscored' },
    }] },
  })).mockResolvedValueOnce(response({
    success: true, evaluation: { score: 0, modelUsed: 'groq/test' }, summary: { avgScore: 0 },
  }));
  render(<RecentInterviews sessions={[{ ...session, avgScore: null, unscored: true }]} onScored={onScored} />);
  fireEvent.click(screen.getByRole('button', { name: /View feedback for Backend Engineer/ }));
  const score = await screen.findByRole('button', { name: 'Score it now' });
  expect(screen.getByText(/Not scored yet/)).toBeVisible();
  expect(screen.queryByText('0%')).not.toBeInTheDocument();
  fireEvent.click(score);
  expect(await screen.findByText('0%')).toBeVisible();
  expect(screen.queryByText(/Not scored yet/)).not.toBeInTheDocument();
  expect(onScored).toHaveBeenCalledWith({ summary: { avgScore: 0 }, unscored: false });
});

const settings = { role: 'Frontend Engineer', count: 3, difficulty: 'Medium', questionType: 'Technical', answerMode: 'text' };
function visitInterview(result) {
  const request = { current: { settings, skill } };
  fetch.mockImplementation(async url => {
    if (url.includes('status=in_progress')) return response(result);
    if (url === '/api/interviews/start') return response({
      success: true, sessionId: 'new', questions: [{ text: 'How does a closure work?', difficulty: 'Medium', category: 'Technical' }],
    });
    return response({ success: true, scoreTrend: [] });
  });
  render(
    <StrictMode>
      <InterviewRequest.Provider value={request}><InterviewPage /></InterviewRequest.Provider>
    </StrictMode>
  );
  return request;
}

test('one click creates only one interview even if effects run twice', async () => {
  const request = visitInterview({ success: true, sessions: [] });
  expect(await screen.findByRole('heading', { name: 'How does a closure work?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Hint' }));
  expect(screen.getByText(skill.tip)).toBeInTheDocument();
  const starts = fetch.mock.calls.filter(([url]) => url === '/api/interviews/start');
  expect(starts).toHaveLength(1);
  expect(JSON.parse(starts[0][1].body)).toEqual(settings);
  expect(request.current).toBeNull();
});

test.each([
  [{ success: true, sessions: [session] }, 'Resume interview'],
  [{ success: false }, 'Start interview'],
])('a pending or unverified session prevents an automatic start', async (result, label) => {
  const request = visitInterview(result);
  expect(await screen.findByText(label)).toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url === '/api/interviews/start')).toBe(false);
  expect(request.current).toBeNull();
});
