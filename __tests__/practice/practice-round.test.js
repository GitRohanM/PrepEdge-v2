import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import InterviewPage from '@/app/dashboard/interview/page';
import { useSearchParams } from 'next/navigation';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { DRAFT_KEY, initialRound, roundReducer, skillAverages, readDraft, saveDraft, clearDrafts, draftedRetry } from '@/components/practice/round';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }), useSearchParams: jest.fn(() => new URLSearchParams()) }));
jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: jest.fn() }));

const evaluation = { score: 72, feedback: 'Clear answer.', strengths: ['Good example'], improvements: ['Name a trade-off'], conceptUnderstanding: 80, communicationClarity: 60, problemSolvingApproach: 70, realWorldApplication: 90, modelUsed: 'groq/test' };
const questions = [{ text: 'What is a closure?', category: 'Technical', difficulty: 'Easy' }, { text: 'What is hoisting?', category: 'Technical', difficulty: 'Easy' }];
const summary = { avgScore: 72, answeredQuestions: 1, totalQuestions: 2, grade: 'B', passed: true };
const json = (data, status = 200) => ({ status, json: async () => data });

function server(replies = {}) {
  const calls = [];
  fetch.mockReset();
  fetch.mockImplementation(async (url, options = {}) => {
    calls.push([url, options.body && typeof options.body === 'string' ? JSON.parse(options.body) : options.body]);
    const name = url.split('?')[0].split('/').pop();
    const reply = replies[name];
    if (reply) return json(typeof reply === 'function' ? reply(calls) : reply);
    return json({ sessions: { success: true, sessions: [] }, start: { success: true, sessionId: 's1', questions }, answer: { success: true, evaluation }, complete: { success: true, summary } }[name]);
  });
  return name => calls.filter(([url]) => url.includes('/' + name));
}

async function takeSeat() {
  fireEvent.click(await screen.findByRole('button', { name: 'Start interview' }));
  await screen.findByRole('heading', { name: questions[0].text });
}
const type = text => fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: text } });
const press = name => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => { localStorage.clear(); mockPush.mockClear(); useWorkspaceUser.mockReturnValue({ _id: 'u1' }); });

test('two tabs keep separate rounds, questions and attempts, including after a submit', async () => {
  server();
  render(<InterviewPage />);
  await takeSeat();
  type('First answer in tab one.');
  saveDraft('u1', 's2', 0, 'Second tab.');
  saveDraft('u1', 's1', 1, 'Next question.');
  saveDraft('u1', 's1', 'retry-0', 'Second try.');
  expect(readDraft('u1', 's1', 0)).toBe('First answer in tab one.');
  expect(readDraft('u2', 's1', 0)).toBe('');
  expect(draftedRetry('u2')).toBeUndefined();
  press('Submit');
  await screen.findByText('Clear answer.');
  expect(readDraft('u1', 's1', 0)).toBe('');
  expect(readDraft('u1', 's1', 1)).toBe('Next question.');
  expect(readDraft('u1', 's1', 'retry-0')).toBe('Second try.');
  clearDrafts('u1', 's1');
  expect(draftedRetry('u1')).toBeUndefined();
  expect(readDraft('u1', 's2', 0)).toBe('Second tab.');
});

test('only the matching session recovers an old draft, and a new demo clears practice data', () => {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ sessionId: 's1', index: 0, text: 'Old answer' }));
  expect(readDraft('u1', 's2', 0)).toBe('');
  expect(readDraft('u1', 's1', 0)).toBe('Old answer');
  saveDraft('u1', 's1', 0, 'New answer');
  expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  saveDraft('u2', 's2', 1, 'Another visit');
  localStorage.setItem('theme', 'dark');
  clearDrafts();
  expect(readDraft('u1', 's1', 0)).toBe('');
  expect(readDraft('u2', 's2', 1)).toBe('');
  expect(localStorage.getItem('theme')).toBe('dark');
});

test('resuming a three-question technical round keeps its setup for the next round', () => {
  const open = { _id: 's1', role: 'Backend Engineer', difficulty: 'Hard', questionType: 'Technical',
    questions: ['First', 'Second', 'Third'].map(questionText => ({ questionText })) };
  const resumed = roundReducer({ ...initialRound, open }, { type: 'resume' });
  expect(resumed.questions.map(q => q.text)).toEqual(['First', 'Second', 'Third']);
  expect(roundReducer(resumed, { type: 'reset' }).config).toMatchObject({
    count: 3, questionType: 'Technical', role: 'Backend Engineer', difficulty: 'Hard',
  });
});

test('a round goes from setup to feedback, the next question and results', async () => {
  const calls = server();
  render(<InterviewPage />);
  await takeSeat();
  type('A function that remembers its scope.');
  press('Submit');
  expect(await screen.findByText('Clear answer.')).toBeVisible();
  expect(screen.getByText('Scored by AI')).toBeVisible();
  press('Next question');
  expect(screen.getByRole('heading', { name: questions[1].text })).toHaveFocus();
  expect(screen.getByLabelText('Your answer')).toHaveValue('');
  press('Skip question');
  fireEvent.click(await screen.findByRole('button', { name: 'See your results' }));
  expect(await screen.findByRole('heading', { name: 'You scored 72 out of 100.' })).toBeVisible();
  expect(calls('answer').map(([, body]) => [body.questionIndex, body.answer])).toEqual([[0, 'A function that remembers its scope.'], [1, '(Skipped)']]);
  expect(calls('complete')).toHaveLength(1);
});

test.each([['Data Scientist', 'Data Scientist'], ['Frontend Developer', 'Frontend Engineer'], ['Product Manager', 'Product Manager'], [undefined, 'Frontend Engineer']])(
  'setup starts with the profile role %s', async (role, chosen) => {
    useWorkspaceUser.mockReturnValueOnce({ role });
    const calls = server({ start: { success: false, message: 'Only 3 questions like that are ready right now.' } });
    render(<InterviewPage />);
    expect(await screen.findByLabelText('Role')).toHaveValue(chosen);
    press('Start interview');
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 3 questions like that are ready right now.');
    expect(calls('start')[0][1].role).toBe(chosen);
  });

describe('on the Free plan', () => {
  const free = interviews => ({ role: 'Data Scientist', planSummary: { left: { interviews }, limits: { interviewsPerMonth: 5 } } });
  afterEach(() => useWorkspaceUser.mockReset());

  test('the page says how many interviews are left, and one fewer after a start', async () => {
    useWorkspaceUser.mockReturnValue(free(2));
    const updated = jest.fn();
    window.addEventListener('prepedge:user-updated', updated);
    server();
    render(<InterviewPage />);
    expect(await screen.findByText('2 of 5 free interviews left this month.')).toBeVisible();
    await takeSeat();
    expect(updated.mock.calls[0][0].detail.planSummary.left.interviews).toBe(1);
    window.removeEventListener('prepedge:user-updated', updated);
  });

  test('with none left, the page says when there are new ones, but an open round can still be finished', async () => {
    useWorkspaceUser.mockReturnValue(free(0));
    server({ sessions: { success: true, sessions: [{ _id: 's1', role: 'Data Scientist', answeredCount: 0, totalQuestions: 1, questions: [{ questionText: 'One' }] }] } });
    render(<InterviewPage />);
    expect(await screen.findByText(/You’ve used your 5 free interviews for .* New ones arrive on 1 /)).toBeVisible();
    expect(screen.getByRole('link', { name: 'See the plans' })).toHaveAttribute('href', '/dashboard/billing');
    expect(screen.getByRole('button', { name: 'Start a new round' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Resume interview' })).toBeEnabled();
  });

  test('a refusal stays on the page', async () => {
    fetch.mockReset();
    fetch.mockImplementation(async url => url.includes('/start')
      ? json({ success: false, code: 'UPGRADE_REQUIRED', feature: 'mock_interviews', usage: { used: 5, limit: 5, period: 'month' } }, 402) : json({ success: true, sessions: [] }));
    render(<InterviewPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Start interview' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('You’ve used your 5 free interviews');
    expect(alert).toHaveTextContent('See the plans');
  });
});

test('fast double clicks start one round and submit one answer', async () => {
  const calls = server();
  render(<InterviewPage />);
  const seat = await screen.findByRole('button', { name: 'Start interview' });
  act(() => { seat.click(); seat.click(); });
  await screen.findByRole('heading', { name: questions[0].text });
  type('An answer.');
  const submit = screen.getByRole('button', { name: 'Submit' });
  act(() => { submit.click(); submit.click(); });
  await screen.findByText('Clear answer.');
  expect(calls('start')).toHaveLength(1);
  expect(calls('answer')).toHaveLength(1);
});

test('a typed answer survives a refresh and a failed submit', async () => {
  const open = { _id: 's1', role: 'Backend Engineer', difficulty: 'Easy', answeredCount: 0, totalQuestions: 2, questions: questions.map(({ text, ...rest }) => ({ questionText: text, ...rest, answered: false })) };
  server({ answer: { success: false, message: 'AI is busy.' } });
  const first = render(<InterviewPage />);
  await takeSeat();
  type('Half an answer');
  press('Submit');
  expect(await screen.findByRole('alert')).toHaveTextContent('AI is busy. Your answer is still here.');
  expect(screen.getByLabelText('Your answer')).toHaveValue('Half an answer');
  first.unmount();

  server({ sessions: { success: true, sessions: [open] } });
  render(<InterviewPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Resume interview' }));
  expect(screen.getByLabelText('Your answer')).toHaveValue('Half an answer');
  press('Submit');
  await screen.findByText('Clear answer.');
  expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
});

test('a resumed round keeps earlier feedback with its own question', () => {
  const open = { _id: 's1', questions: [
    { questionText: 'One', answer: 'First', evaluation: { score: 40 } }, { questionText: 'Two' }, { questionText: 'Three', answer: 'Third', evaluation: { score: 90 } },
  ] };
  const resumed = roundReducer({ ...initialRound, phase: 'setup', open }, { type: 'resume' });
  expect(resumed).toMatchObject({ phase: 'question', index: 1 });
  const done = roundReducer({ ...resumed, phase: 'submitting' }, { type: 'evaluated', index: 1, answer: 'Second', evaluation: { score: 60 } });
  expect(done.questions.map(question => question.evaluation.score)).toEqual([40, 60, 90]);
});

test('a round with every question answered resumes at its feedback, and a failed finish can be retried', async () => {
  const open = { _id: 's1', role: 'Backend Engineer', answeredCount: 1, totalQuestions: 1, questions: [{ questionText: 'Only one', answer: 'Done', evaluation }] };
  let tries = 0;
  server({ sessions: { success: true, sessions: [open] }, complete: () => ++tries === 1 ? { success: false, message: 'No connection.' } : { success: true, summary } });
  render(<InterviewPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Resume interview' }));
  press('See your results');
  expect(await screen.findByRole('alert')).toHaveTextContent('No connection. Your answers are saved.');
  press('See your results');
  expect(await screen.findByRole('heading', { name: /You scored 72/ })).toBeVisible();
});

test('scores made without AI are labelled as estimates', async () => {
  server({ answer: { success: true, evaluation: { ...evaluation, modelUsed: 'rule-based-fallback' } } });
  render(<InterviewPage />);
  await takeSeat();
  type('An answer.');
  press('Submit');
  expect(await screen.findByText(/Basic estimate/)).toBeVisible();
  expect(screen.queryByText('Scored by AI')).not.toBeInTheDocument();
});

describe('an answer the AI could not score', () => {
  const saved = { success: true, evaluation: { modelUsed: 'unscored', modelAnswerHint: 'Cover: scope' }, problem: 'The AI couldn’t score this just now.' };
  async function finishUnscored(later) {
    const calls = server({ answer: calls => calls.at(-1)[1].scoreSaved ? later() : saved, complete: { success: true, summary: { ...summary, avgScore: null, grade: undefined, passed: false } } });
    render(<InterviewPage />);
    await takeSeat();
    type('An answer.');
    press('Submit');
    expect(await screen.findByRole('heading', { name: 'Not scored yet' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t score');
    expect(screen.queryByText(/out of 100/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    return calls;
  }

  test('shows no number, and can be scored at once', async () => {
    const calls = await finishUnscored(() => ({ success: true, evaluation, aiLeft: 2 }));
    press('Score it now');
    expect(await screen.findByText('Clear answer.')).toBeVisible();
    expect(screen.getByText('The AI can score 2 more answers for you today.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(calls('answer').at(-1)[1]).toEqual({ sessionId: 's1', questionIndex: 0, scoreSaved: true });
  });

  test('can be scored from the results, which then change', async () => {
    let tries = 0;
    await finishUnscored(() => ++tries === 1 ? { success: false, message: 'The AI has reached its limit for today.' } : { success: true, evaluation, summary });
    press('Next question');
    press('Skip question');
    fireEvent.click(await screen.findByRole('button', { name: 'See your results' }));
    expect(await screen.findByRole('heading', { name: 'Your answers are saved.' })).toBeVisible();
    fireEvent.click(screen.getAllByText('Score it now')[0]);
    expect(await screen.findByText(/reached its limit for today. Your answer is still saved/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByText('Score it now')[0]);
    expect(await screen.findByRole('heading', { name: 'You scored 72 out of 100.' })).toBeVisible();
  });
});

test('a very short answer is not sent, and nothing typed is lost', async () => {
  const calls = server();
  render(<InterviewPage />);
  await takeSeat();
  type('  Yes  ');
  press('Submit');
  expect(await screen.findByRole('alert')).toHaveTextContent('at least 10 characters');
  expect(screen.getByLabelText('Your answer')).toHaveValue('  Yes  ');
  expect(calls('answer')).toHaveLength(0);
  type('Ten chars.');
  press('Submit');
  await screen.findByText('Clear answer.');
});

test('a question already answered in another tab shows that first answer and says so', async () => {
  server({ answer: { success: true, evaluation, answer: 'What I said first.' } });
  render(<InterviewPage />);
  await takeSeat();
  type('What I typed later.');
  press('Submit');
  expect(await screen.findByRole('alert')).toHaveTextContent('your first answer is kept');
  expect(screen.getByText('What I said first.')).toBeInTheDocument();
  press('Next question');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('skipped questions do not pull down the skill averages', () => {
  const skipped = { answer: '(Skipped)', evaluation: { modelUsed: 'skipped', communicationClarity: 0 } };
  expect(skillAverages([{ answer: 'Yes', evaluation }, skipped, {}])[0]).toMatchObject({ name: 'Communication', score: 60 });
  expect(skillAverages([skipped])).toEqual([]);
});

describe('trying a question again', () => {
  const better = { ...evaluation, score: 90, feedback: 'Much stronger.', conceptUnderstanding: 95, communicationClarity: 55, keywordsMatched: ['Scope'] };
  const replies = (second = better) => ({ answer: calls => ({ success: true, evaluation: calls.at(-1)[1].retry ? second : evaluation }) });
  async function answerTwice(second) {
    const calls = server(replies(second));
    render(<InterviewPage />);
    await takeSeat();
    type('My first answer.');
    press('Submit');
    await screen.findByText('Clear answer.');
    press('Try again');
    expect(screen.getByText('Name a trade-off')).toBeVisible(); // the advice to work on
    expect(screen.getByLabelText('Your new answer')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Your new answer'), { target: { value: 'My second answer.' } });
    press('Submit');
    await screen.findByText('Much stronger.');
    return calls;
  }

  test('both answers are compared, and the round carries on from the first', async () => {
    const calls = await answerTwice();
    expect(calls('answer').map(([, body]) => body.retry)).toEqual([undefined, true]);
    expect(screen.getByRole('heading', { name: 'Up 18 points.' })).toHaveFocus();
    expect(screen.getByText('My first answer.')).toBeVisible();
    expect(screen.getByText('My second answer.')).toBeVisible();
    expect(screen.getByText('80 before, 95 now')).toBeVisible();
    expect(screen.getByText('−5')).toBeVisible();
    expect(screen.getByText('Scope')).toBeVisible();
    press('Next question');
    press('Skip question');
    fireEvent.click(await screen.findByRole('button', { name: 'See your results' }));
    await screen.findByRole('heading', { name: 'You scored 72 out of 100.' });

    fireEvent.click(screen.getByText('Compare your two answers'));
    press('Back to your results');
    fireEvent.click(screen.getByText('Try this question again'));
    press('Go back without a new answer');
    expect(screen.getByRole('heading', { name: 'You scored 72 out of 100.' })).toBeVisible();
    expect(calls('complete')).toHaveLength(1);
  });

  test('a lower score is shown honestly, and an estimate is not compared', async () => {
    await answerTwice({ ...better, score: 71 });
    expect(screen.getByRole('heading', { name: 'Down 1 point.' })).toBeVisible();
    cleanup();
    await answerTwice({ ...better, modelUsed: 'rule-based-fallback' });
    expect(screen.getByRole('heading', { name: 'Two answers, side by side.' })).toBeVisible();
    expect(screen.queryByRole('list', { name: 'Change in each skill' })).not.toBeInTheDocument();
    press('Try again'); // the AI was down, so the answer can be sent again as it is
    expect(screen.getByLabelText('Your new answer')).toHaveValue('My second answer.');
  });

  test('a saved second try from a finished round reopens without starting or scoring a round', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ sessionId: 's9', index: 'retry-0', text: 'Typed and spoken.' }));
    const calls = server({ report: { success: true, session: {
      _id: 's9', status: 'completed', role: 'Frontend Engineer', summary,
      answers: [{ questionText: questions[0].text, userAnswer: 'The original answer.', evaluation }],
    } } });
    render(<InterviewPage />);
    expect(await screen.findByLabelText('Your new answer')).toHaveValue('Typed and spoken.');
    expect(calls('start')).toHaveLength(0);
    expect(calls('answer')).toHaveLength(0);
    press('Go back without a new answer');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  test('a second try survives a refresh', async () => {
    const open = { _id: 's1', role: 'Backend Engineer', answeredCount: 1, totalQuestions: 2, questions: [{ questionText: 'One', answer: 'Done', evaluation }, { questionText: 'Two' }] };
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ sessionId: 's1', index: 'retry-0', text: 'Half a second try' }));
    server({ sessions: { success: true, sessions: [open] } });
    render(<InterviewPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Resume interview' }));
    expect(screen.getByRole('heading', { name: 'One' })).toBeVisible();
    expect(screen.getByLabelText('Your new answer')).toHaveValue('Half a second try');
    press('Go back without a new answer');
    expect(screen.getByText('Clear answer.')).toBeVisible();
    press('Next question');
    expect(screen.getByLabelText('Your answer')).toHaveValue('');
  });
});

describe('a link to the comparison', () => {
  beforeEach(() => useSearchParams.mockReturnValue(new URLSearchParams('show=comparison')));
  afterEach(() => useSearchParams.mockReturnValue(new URLSearchParams()));
  const saved = retry => ({ success: true, session: { _id: 's9', role: 'Frontend Engineer', difficulty: 'Medium', summary, answers: [
    { questionText: questions[0].text, userAnswer: 'A first answer.', evaluation },
    { questionText: questions[1].text, userAnswer: 'A weak answer.', evaluation: { ...evaluation, score: 58 }, retry },
  ] } });
  const latest = { success: true, sessions: [{ _id: 's9' }] };

  test('opens the latest round at the question that was answered twice', async () => {
    const calls = server({ sessions: latest, report: saved({ userAnswer: 'A better answer.', evaluation: { ...evaluation, score: 83 } }) });
    render(<InterviewPage />);
    expect(await screen.findByRole('heading', { name: 'Up 25 points.' })).toBeVisible();
    for (const text of [questions[1].text, 'A weak answer.', 'A better answer.']) expect(screen.getByText(text)).toBeVisible();
    expect(calls('report')[0][0]).toContain('sessionId=s9');
    expect(screen.getByRole('link', { name: 'Leave the room' })).toHaveAttribute('href', '/dashboard');
    press('Back to your results');
    expect(screen.getByRole('heading', { name: 'You scored 72 out of 100.' })).toBeVisible();
  });

  test('leads to the normal start when nothing was answered twice', async () => {
    server({ sessions: calls => calls.at(-1)[0].includes('in_progress') ? { success: true, sessions: [] } : latest, report: saved() });
    render(<InterviewPage />);
    expect(await screen.findByRole('button', { name: 'Start interview' })).toBeEnabled();
  });
});

describe('voice answers', () => {
  let track;
  beforeEach(() => {
    track = { stop: jest.fn(), readyState: 'live' };
    navigator.mediaDevices = { getUserMedia: jest.fn(async () => ({ getTracks: () => [track], getAudioTracks: () => [track] })) };
    global.MediaRecorder = class {
      static isTypeSupported(type) { return type === 'audio/mp4'; }
      constructor(stream, options) { this.mimeType = options.mimeType; this.state = 'inactive'; }
      start() { this.state = 'recording'; }
      stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['sound']) }); this.onstop(); }
    };
  });
  afterEach(() => { delete navigator.mediaDevices; delete global.MediaRecorder; });

  async function record() {
    await takeSeat();
    press('Use my voice');
    press('Start recording');
    await screen.findByRole('button', { name: 'Stop recording' });
  }

  test.each(['recording', 'transcribing'])('Save and leave waits while %s and resumes the combined draft once', async stage => {
    let finish;
    const transcript = new Promise(resolve => { finish = resolve; });
    const calls = server({ transcribe: () => transcript });
    const page = render(<InterviewPage />);
    await takeSeat();
    type('Typed first.');
    press('Use my voice');
    press('Start recording');
    await screen.findByRole('button', { name: 'Stop recording' });
    if (stage === 'transcribing') press('Stop recording');
    const leave = screen.getByRole('button', { name: 'Save and leave' });
    fireEvent.click(leave);
    fireEvent.click(leave);
    expect(mockPush).not.toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(calls('transcribe')).toHaveLength(1);
    const closing = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(closing);
    expect(closing.defaultPrevented).toBe(true);
    await act(async () => finish({ success: true, text: 'Spoken second.' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    expect(calls('answer')).toHaveLength(0);
    page.unmount();
    const open = { _id: 's1', questions: [{ questionText: questions[0].text }] };
    server({ sessions: { success: true, sessions: [open] } });
    render(<InterviewPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Resume interview' }));
    expect(screen.getByLabelText('Your answer')).toHaveValue('Typed first. Spoken second.');
  });

  test('a failed exit keeps the audio to retry and never submits the draft', async () => {
    let tries = 0;
    const calls = server({ transcribe: () => ++tries === 1 ? { success: false, message: 'Offline' } : { success: true, text: 'Recovered.' } });
    render(<InterviewPage />);
    await record();
    type('Existing text.');
    press('Save and leave');
    await screen.findByText(/Offline/);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Your answer')).toHaveValue('Existing text.');
    press('Try that recording again');
    await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('Existing text. Recovered.'));
    press('Save and leave');
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    expect(calls('answer')).toHaveLength(0);
  });

  test('a blocked draft write keeps a spoken retry editable until it can be saved', async () => {
    const calls = server({ transcribe: { success: true, text: 'More detail.' } });
    render(<InterviewPage />);
    await takeSeat();
    type('Original answer.');
    press('Submit');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    press('Use my voice');
    press('Start recording');
    await screen.findByRole('button', { name: 'Stop recording' });
    const blocked = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Full'); });
    try {
      press('Save and leave');
      expect(await screen.findByRole('alert')).toHaveTextContent(/save.*draft/i);
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Your new answer')).toHaveValue('More detail.');
    } finally { blocked.mockRestore(); }
    press('Save and leave');
    expect(readDraft('u1', 's1', 'retry-0')).toBe('More detail.');
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(calls('answer')).toHaveLength(1);
  });

  test('Safari audio is transcribed into the answer, and submitting waits for it', async () => {
    const calls = server({ transcribe: { success: true, text: 'spoken words' } });
    render(<InterviewPage />);
    await takeSeat();
    type('Typed first.');
    press('Use my voice');
    press('Start recording');
    const stop = await screen.findByRole('button', { name: 'Stop recording' });
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    fireEvent.click(stop);
    await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('Typed first. spoken words'));
    expect(calls('transcribe')[0][1].get('audio').name).toBe('recording.mp4');
    expect(track.stop).toHaveBeenCalled();
  });

  describe('can be heard again', () => {
    const play = jest.fn(async function () { this.dispatchEvent(new Event('play')); });
    beforeEach(() => {
      URL.createObjectURL = jest.fn(() => 'blob:answer');
      URL.revokeObjectURL = jest.fn();
      jest.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
      jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function () { this.dispatchEvent(new Event('pause')); });
    });
    afterEach(() => { cleanup(); jest.restoreAllMocks(); delete URL.createObjectURL; delete URL.revokeObjectURL; });

    async function speak(label = 'Your answer') {
      press('Start recording');
      fireEvent.click(await screen.findByRole('button', { name: 'Stop recording' }));
      await waitFor(() => expect(screen.getByLabelText(label)).toHaveValue('my spoken answer'));
      press('Submit');
    }

    test('after the feedback, next to a second try, and in the results', async () => {
      const calls = server({ transcribe: { success: true, text: 'my spoken answer' } });
      render(<InterviewPage />);
      await takeSeat();
      press('Use my voice');
      await speak();
      await screen.findByText('Clear answer.');
      expect(within(screen.getByRole('group', { name: 'Your answer' })).getByRole('slider', { name: 'Position' })).toBeVisible();
      press('Play');
      expect(await screen.findByRole('button', { name: 'Pause' })).toBeVisible();

      press('Try again');
      await speak('Your new answer');
      await screen.findByRole('heading', { name: 'Hear both answers' });
      const [first, second] = ['First answer', 'New answer'].map(name => within(screen.getByRole('group', { name })));
      fireEvent.click(first.getByRole('button', { name: 'Play' }));
      await first.findByRole('button', { name: 'Pause' });
      fireEvent.click(second.getByRole('button', { name: 'Play' })); // only one speaks at a time
      await second.findByRole('button', { name: 'Pause' });
      expect(first.getByRole('button', { name: 'Play' })).toBeVisible();

      press('Next question');
      press('Skip question');
      fireEvent.click(await screen.findByRole('button', { name: 'See your results' }));
      await screen.findByRole('heading', { name: 'You scored 72 out of 100.' });
      expect(screen.getAllByRole('group', { name: 'Your answer', hidden: true })).toHaveLength(1); // not for the skipped one
      expect(JSON.stringify(calls('answer'))).not.toMatch(/recording|audio/); // the sound is never sent along
    });

    test('but not for an answer from another tab', async () => {
      server({ transcribe: { success: true, text: 'my spoken answer' }, answer: { success: true, evaluation, answer: 'What I typed there.' } });
      render(<InterviewPage />);
      await takeSeat();
      press('Use my voice');
      await speak();
      await screen.findByText('Clear answer.');
      expect(screen.queryByRole('group', { name: 'Your answer' })).not.toBeInTheDocument();
    });
  });

  test('a failed transcription keeps the recording for another try', async () => {
    let tries = 0;
    server({ transcribe: () => ++tries === 1 ? { success: false, message: 'Try later.' } : { success: true, text: 'second time' } });
    render(<InterviewPage />);
    await record();
    press('Stop recording');
    fireEvent.click(await screen.findByRole('button', { name: 'Try that recording again' }));
    await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('second time'));
  });

  test('a login that runs out while speaking is renewed, and the recording is not lost', async () => {
    const calls = server();
    const answer = fetch.getMockImplementation();
    let expired = true;
    fetch.mockImplementation(async (url, options) => {
      const reply = await answer(url, options);
      if (url.endsWith('/refresh')) { expired = false; return { ok: true, status: 200 }; }
      if (!url.endsWith('/transcribe')) return reply;
      return expired ? json({ success: false, message: 'Please log in again.' }, 401) : json({ success: true, text: 'still here' });
    });
    render(<InterviewPage />);
    await record();
    press('Stop recording');
    await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('still here'));
    expect(calls('transcribe')).toHaveLength(2);
    expect(calls('refresh')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('leaving turns the microphone off without sending anything', async () => {
    const calls = server();
    const page = render(<InterviewPage />);
    await record();
    page.unmount();
    expect(track.stop).toHaveBeenCalled();
    expect(calls('transcribe')).toHaveLength(0);
  });

  test('a blocked microphone explains how to continue', async () => {
    server();
    navigator.mediaDevices.getUserMedia.mockRejectedValue(Object.assign(new Error(), { name: 'NotAllowedError' }));
    render(<InterviewPage />);
    await takeSeat();
    press('Use my voice');
    press('Start recording');
    expect(await screen.findByRole('alert')).toHaveTextContent(/microphone is blocked/);
    type('Typed instead');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  });

  describe('live words from Deepgram', () => {
    let sockets, recorder;
    const RealWebSocket = global.WebSocket;
    const say = (text, isFinal = false) => act(() => sockets.at(-1).onmessage({ data: JSON.stringify({ type: 'Results', is_final: isFinal, channel: { alternatives: [{ transcript: text }] } }) }));
    const connected = async () => {
      await waitFor(() => expect(sockets).toHaveLength(1));
      act(() => { sockets[0].readyState = 1; sockets[0].onopen(); });
    };
    beforeEach(() => {
      sockets = [];
      global.WebSocket = class {
        static OPEN = 1;
        constructor(url, protocols) { Object.assign(this, { url: new URL(url), protocols, readyState: 0, sent: [], close: jest.fn() }); sockets.push(this); }
        send(data) { this.sent.push(data); }
      };
      const Recorder = global.MediaRecorder;
      global.MediaRecorder = class extends Recorder {
        static isTypeSupported(type) { return type.startsWith('audio/webm'); }
        constructor(...options) { super(...options); recorder = this; }
      };
    });
    afterEach(() => { cleanup(); global.WebSocket = RealWebSocket; delete window.SpeechRecognition; jest.useRealTimers(); });

    test('get every piece of the recording, and show words before the transcript', async () => {
      server({ 'live-token': { success: true, token: 'pass' }, transcribe: { success: true, text: 'I used a REST API.' } });
      render(<InterviewPage />);
      await record();
      const [first, second] = [new Blob(['a']), new Blob(['b'])];
      recorder.ondataavailable({ data: first }); // before the connection is open
      await connected();
      recorder.ondataavailable({ data: second });
      const { url, protocols, sent } = sockets[0];
      expect(sent).toEqual([first, second]);
      expect(url.host).toBe('api.eu.deepgram.com');
      expect(protocols).toEqual(['bearer', 'pass']);
      expect(url.searchParams.get('mip_opt_out')).toBe('true');
      say('I used');
      expect(screen.getByText('I used')).toBeVisible();
      say('I used arrest', true);
      say('API');
      expect(screen.getByText('I used arrest API')).toBeVisible();
      press('Stop recording');
      expect(sent.at(-1)).toBe(JSON.stringify({ type: 'CloseStream' }));
      await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('I used a REST API.'));
      expect(screen.queryByText('I used arrest API')).not.toBeInTheDocument();
    });

    test('hand over to the browser when the connection drops, keeping the words so far', async () => {
      let speech;
      window.SpeechRecognition = class { static available() {} constructor() { speech = this; this.start = jest.fn(); this.abort = jest.fn(); } };
      server({ 'live-token': { success: true, token: 'pass' } });
      render(<InterviewPage />);
      await record();
      await connected();
      say('First part', true);
      act(() => sockets[0].onclose());
      expect(speech.start).toHaveBeenCalledWith(track);
      act(() => speech.onresult({ results: [[{ transcript: 'second part' }]] }));
      expect(screen.getByText('First part second part')).toBeVisible();
    });

    test('say so when no service works, while the recording carries on', async () => {
      server({ 'live-token': { success: false, message: 'Live words are not set up.' }, transcribe: { success: true, text: 'still recorded' } });
      render(<InterviewPage />);
      await record();
      expect(await screen.findByText(/Live words aren’t available right now/)).toBeVisible();
      press('Stop recording');
      await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('still recorded'));
      expect(sockets).toHaveLength(0);
    });

    test('explain a silence, then replace that message once words arrive', async () => {
      server({ 'live-token': { success: true, token: 'pass' } });
      render(<InterviewPage />);
      await takeSeat();
      press('Use my voice');
      jest.useFakeTimers();
      await act(async () => { press('Start recording'); await jest.advanceTimersByTimeAsync(10); });
      act(() => { sockets[0].readyState = 1; sockets[0].onopen(); });
      act(() => jest.advanceTimersByTime(8000));
      expect(screen.getByText(/No live words yet/)).toBeVisible();
      say('Hello');
      expect(screen.queryByText(/No live words yet/)).not.toBeInTheDocument();
      expect(screen.getByText('Hello')).toBeVisible();
    });

    describe('are made ready while the student reads the question', () => {
      const pass = { 'live-token': { success: true, token: 'pass' } };
      const messages = socket => socket.sent.filter(item => typeof item === 'string').map(item => JSON.parse(item).type);
      const voice = async () => { await takeSeat(); press('Use my voice'); };

      test('so speaking uses the open connection, which got no sound before that', async () => {
        const calls = server(pass);
        render(<InterviewPage />);
        await voice();
        await connected();
        expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
        expect(sockets[0].sent).toEqual([]);
        press('Start recording');
        await screen.findByRole('button', { name: 'Stop recording' });
        const piece = new Blob(['a']);
        recorder.ondataavailable({ data: piece });
        expect(sockets).toHaveLength(1);
        expect(sockets[0].sent).toEqual([piece]);
        expect(calls('live-token')).toHaveLength(1);
        say('Hello');
        expect(screen.getByText('Hello')).toBeVisible();
      });

      test('and stay ready for two minutes, then connect again when needed', async () => {
        server(pass);
        render(<InterviewPage />);
        await takeSeat();
        jest.useFakeTimers();
        await act(async () => { press('Use my voice'); await jest.advanceTimersByTimeAsync(10); });
        act(() => { sockets[0].readyState = 1; sockets[0].onopen(); });
        act(() => jest.advanceTimersByTime(9000)); // Deepgram would hang up after 10 quiet seconds
        expect(messages(sockets[0])).toEqual(['KeepAlive', 'KeepAlive']);
        act(() => jest.advanceTimersByTime(120000));
        expect(sockets[0].close).toHaveBeenCalled();
        expect(messages(sockets[0]).at(-1)).toBe('CloseStream');
        expect(sockets).toHaveLength(1); // nothing connects again until the student speaks
        await act(async () => { press('Start recording'); await jest.advanceTimersByTimeAsync(10); });
        expect(sockets).toHaveLength(2);
      });

      test('but never for someone who types, or who turned them off', async () => {
        const calls = server(pass);
        render(<InterviewPage />);
        await takeSeat();
        type('I would rather type.');
        expect(calls('live-token')).toHaveLength(0);
        press('Use my voice');
        await connected();
        press('Just type');
        expect(sockets[0].close).toHaveBeenCalled();
        press('Use my voice');
        await waitFor(() => expect(sockets).toHaveLength(2));
        fireEvent.click(screen.getByRole('checkbox', { name: /Show my words/ }));
        expect(sockets[1].close).toHaveBeenCalled();
        expect(calls('live-token')).toHaveLength(2);
      });

      test.each([['points at', fireEvent.pointerEnter], ['moves to', fireEvent.focus]])('but for another recording only once the student %s the button', async (name, reach) => {
        const calls = server({ ...pass, transcribe: { success: true, text: 'First part.' } });
        render(<InterviewPage />);
        await record();
        await connected();
        reach(screen.getByRole('button', { name: 'Stop recording' })); // still recording, so nothing to prepare
        press('Stop recording');
        await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('First part.'));
        expect(calls('live-token')).toHaveLength(1);

        const again = screen.getByRole('button', { name: 'Start recording' });
        reach(again);
        await waitFor(() => expect(sockets).toHaveLength(2));
        reach(again); // one connection is enough
        act(() => { sockets[1].readyState = 1; sockets[1].onopen(); });
        press('Start recording');
        await screen.findByRole('button', { name: 'Stop recording' });
        say('Second part');
        expect(screen.getByText('Second part')).toBeVisible();
        expect(sockets).toHaveLength(2);
        expect(calls('live-token')).toHaveLength(2);
      });

      test('and a student who only edits and submits never opens a second one', async () => {
        const calls = server({ ...pass, transcribe: { success: true, text: 'First part.' } });
        render(<InterviewPage />);
        await record();
        await connected();
        press('Stop recording');
        await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('First part.'));
        type('First part, and the result.');
        await act(async () => {});
        expect(calls('live-token')).toHaveLength(1);
        expect(sockets).toHaveLength(1);
      });

      test('without Deepgram the browser listens at once, and is not kept waiting by a second request', async () => {
        let speech;
        window.SpeechRecognition = class { static available() {} constructor() { speech = this; this.start = jest.fn(); this.abort = jest.fn(); } };
        const calls = server({ 'live-token': { success: false, message: 'Live words are not set up.' } });
        render(<InterviewPage />);
        await voice();
        await waitFor(() => expect(calls('live-token')).toHaveLength(1));
        await act(async () => {});
        press('Start recording');
        await screen.findByRole('button', { name: 'Stop recording' });
        expect(speech.start).toHaveBeenCalledWith(track);
        expect(calls('live-token')).toHaveLength(1);
      });
    });

    test('stop at once when the student leaves', async () => {
      server({ 'live-token': { success: true, token: 'pass' } });
      const page = render(<InterviewPage />);
      await record();
      await connected();
      page.unmount();
      expect(sockets[0].close).toHaveBeenCalled();
    });
  });

  describe('live words from the browser', () => {
    let speech;
    const hear = (...phrases) => act(() => speech.onresult({ results: phrases.map(transcript => [{ transcript }]) }));
    beforeEach(() => {
      window.SpeechRecognition = class {
        static available() {}
        constructor() { speech = this; this.start = jest.fn(); this.abort = jest.fn(); }
      };
    });
    afterEach(() => { delete window.SpeechRecognition; jest.useRealTimers(); });

    test('appear while speaking, then the accurate transcript replaces them', async () => {
      server({ transcribe: { success: true, text: 'I used a REST API.' } });
      render(<InterviewPage />);
      await record();
      expect(speech.start).toHaveBeenCalledWith(track); // the recorder's own microphone, not a second one
      hear('I used ', 'arrest a p i');
      expect(screen.getByText('I used arrest a p i')).toBeVisible();
      expect(screen.getByLabelText('Your answer')).toHaveValue('');
      press('Stop recording');
      await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('I used a REST API.'));
      expect(screen.queryByText('I used arrest a p i')).not.toBeInTheDocument();
      expect(speech.abort).toHaveBeenCalled();
    });

    test('carry on after a pause, but not after a problem that will not fix itself', async () => {
      server();
      render(<InterviewPage />);
      await record();
      jest.useFakeTimers();
      hear('First part');
      act(() => speech.onend());
      act(() => jest.advanceTimersByTime(300));
      expect(speech.start).toHaveBeenCalledTimes(2);
      hear('second part');
      expect(screen.getByText('First part second part')).toBeVisible();
      act(() => { speech.onerror({ error: 'network' }); speech.onend(); });
      act(() => jest.advanceTimersByTime(300));
      expect(speech.start).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('button', { name: 'Stop recording' })).toBeEnabled();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('can rescue an answer that could not be transcribed', async () => {
      server({ transcribe: { success: false, message: 'Try later.' } });
      render(<InterviewPage />);
      await record();
      hear('my rough words');
      press('Stop recording');
      fireEvent.click(await screen.findByRole('button', { name: 'Use the words on screen' }));
      expect(screen.getByLabelText('Your answer')).toHaveValue('my rough words');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('can be turned off, and that choice is remembered', async () => {
      server();
      speech = undefined;
      const page = render(<InterviewPage />);
      await takeSeat();
      press('Use my voice');
      const choice = screen.getByRole('checkbox', { name: /Show my words while I speak/ });
      expect(choice).toBeChecked();
      expect(screen.getByText(/Sends the sound to Deepgram/)).toBeVisible();
      fireEvent.click(choice);
      press('Start recording');
      await screen.findByRole('button', { name: 'Stop recording' });
      expect(speech).toBeUndefined();
      page.unmount();
      render(<InterviewPage />);
      await takeSeat();
      press('Use my voice');
      expect(screen.getByRole('checkbox', { name: /Show my words/ })).not.toBeChecked();
    });

    test.each([['is missing', () => { delete window.SpeechRecognition; }], ['could take over the microphone', () => { delete window.SpeechRecognition.available; }]])(
      'are not offered when speech recognition %s', async (name, change) => {
        change();
        speech = undefined;
        server({ transcribe: { success: true, text: 'spoken words' } });
        render(<InterviewPage />);
        await record();
        expect(speech).toBeUndefined();
        press('Stop recording');
        await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('spoken words'));
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      });

    test('that crash on starting never stop the recording', async () => {
      window.SpeechRecognition = class { static available() {} constructor() { throw new Error('broken'); } };
      server({ transcribe: { success: true, text: 'still works' } });
      render(<InterviewPage />);
      await record();
      press('Stop recording');
      await waitFor(() => expect(screen.getByLabelText('Your answer')).toHaveValue('still works'));
    });
  });
});
