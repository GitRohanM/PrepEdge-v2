import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import InterviewPage from '@/app/dashboard/interview/page';
import { InterviewRequest } from '@/components/student/interview-request';
import { FocusNext } from '@/components/student/practice-agenda';
import { RecentInterviews } from '@/components/student/recent-interviews';
import { focusSkill } from '@/lib/student-progress';

const skill = focusSkill({ conceptUnderstanding: 54, communicationClarity: 78 });
const session = {
  _id: 'second', role: 'Backend Engineer', difficulty: 'Hard', questionType: 'Behavioural', totalQuestions: 7,
};
const response = data => ({ json: async () => data });

beforeEach(() => {
  fetch.mockReset();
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
  [{ success: false }, 'Take a seat'],
])('a pending or unverified session prevents an automatic start', async (result, label) => {
  const request = visitInterview(result);
  expect(await screen.findByText(label)).toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url === '/api/interviews/start')).toBe(false);
  expect(request.current).toBeNull();
});
