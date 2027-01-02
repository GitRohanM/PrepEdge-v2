import { ReadableStream } from 'node:stream/web';
import { TextDecoder, TextEncoder } from 'node:util';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ResumePage from '@/app/dashboard/resume/page';
import CoachPage from '@/app/dashboard/coach/page';
import StudyPlanPage from '@/app/dashboard/study-plan/page';
import { RichText } from '@/components/student/rich-text';
import { coversToday } from '@/lib/practice/student-progress';
import { resourceUrl } from '@/lib/learning/study-resources';

const mockUser = { name: 'Asha', planSummary: { limits: { resumeAnalysesPerMonth: 3 }, left: { resumeAnalyses: 1, interviews: 2 } } };
jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: () => mockUser }));

// The test browser has no text decoder of its own.
Object.assign(global, { TextDecoder, TextEncoder });
const type = contentType => ({ get: () => contentType });
const json = (data, status = 200) => ({ status, headers: type('application/json'), json: async () => data });
const reply = handler => { fetch.mockReset(); fetch.mockImplementation(async (url, options = {}) => handler(url, options)); };

describe('resume check', () => {
  const analysis = {
    scores: { overall: 64, ats: 70, skills: 58, format: 80, content: 48 }, aiSummary: 'Solid projects.', hiringRecommendation: 'Maybe',
    recommendations: ['Add numbers to your results'], missingSkills: ['Docker'], matchedSkills: ['React'], sectionFeedback: { skills: 'Group them.' },
  };
  const pick = container => fireEvent.change(container.querySelector('input[type=file]'), { target: { files: [new File(['cv'], 'cv.pdf', { type: 'application/pdf' })] } });

  test('only a newly saved result updates the workspace allowance, including zero', async () => {
    const saved = { ...analysis, _id: 'a1', originalFilename: 'saved.pdf', createdAt: '2026-01-01' };
    const results = [{ success: false, message: 'File rejected' }, { success: true, analysis: { _fallback: true } },
      { success: true, analysis: saved, remaining: 0 }];
    reply(url => json(url.includes('history') ? { success: true, resumes: [saved] } : results.shift()));
    const updated = jest.fn(event => { mockUser.planSummary = event.detail.planSummary; });
    const initial = mockUser.planSummary;
    window.addEventListener('prepedge:user-updated', updated);
    try {
      const { container } = render(<ResumePage />);
      const back = async () => fireEvent.click(await screen.findByText('Analyze another resume'));
      const submit = () => { pick(container); fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' })); };
      fireEvent.click(await screen.findByRole('button', { name: /^saved.pdf/ }));
      await back();
      submit();
      await screen.findByText('File rejected');
      submit();
      await back();
      expect(screen.getByText(/1 of 3 free resume analyses/)).toBeVisible();
      expect(updated).not.toHaveBeenCalled();
      submit();
      await back();
      expect(screen.getByText(/used your 3 free resume analyses/)).toBeVisible();
      expect(updated).toHaveBeenCalledTimes(1);
      expect(mockUser.planSummary.left.interviews).toBe(2);
    } finally {
      window.removeEventListener('prepedge:user-updated', updated);
      mockUser.planSummary = initial;
    }
  });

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
    fireEvent.click(await screen.findByRole('button', { name: /^old-cv.pdf/ }));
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

  // A reply that arrives piece by piece. `more` sends the next line, `end` closes the connection.
  function talks() {
    let pipe;
    const body = new ReadableStream({ start(controller) { pipe = controller; } });
    const raw = text => act(async () => { pipe.enqueue(new TextEncoder().encode(text)); await new Promise(resolve => setTimeout(resolve)); });
    reply((url, { method }) => method === 'POST' ? { status: 200, headers: type('application/x-ndjson; charset=utf-8'), body } : json({ success: true, messages: [] }));
    return { raw, more: line => raw(JSON.stringify(line) + '\n'), end: () => act(async () => { pipe.close(); await new Promise(resolve => setTimeout(resolve)); }) };
  }

  test('a reply appears as it is written, without invented scores', async () => {
    const { raw, more, end } = talks();
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    ask('What is scope?');
    expect(await screen.findByText('Your coach is thinking…')).toBeVisible();
    const log = within(screen.getByRole('log'));
    await more({ text: 'Use ' });
    expect(log.getByText('Use')).toBeVisible();
    expect(screen.queryByText('Your coach is thinking…')).not.toBeInTheDocument();
    expect(screen.getByRole('log')).toHaveAttribute('aria-busy', 'true');
    fireEvent.change(screen.getByLabelText('Message your coach'), { target: { value: 'Next' } });
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
    // A line can arrive in two parts.
    await raw('{"text":"**clos');
    await raw('ures** ✓"}\n{"done":true}\n');
    await end();
    expect(log.getByText('closures').tagName).toBe('STRONG');
    expect(log.getByText('What is scope?')).toBeVisible();
    expect(screen.getByRole('log')).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByLabelText('Message your coach')).toHaveValue('Next');
    expect(screen.queryByText(/Confidence|Improvement|Coaching hours/i)).not.toBeInTheDocument();
  });

  test.each([
    ['the coach stops', [{ text: 'Half an ans' }, { error: 'The coach stopped halfway, so this message wasn’t counted.' }], 'stopped halfway'],
    ['the connection drops', [{ text: 'Half an ans' }], 'lost the connection'],
  ])('half a reply is taken back when %s', async (name, lines, problem) => {
    const { more, end } = talks();
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    ask('My long question');
    await screen.findByText('Your coach is thinking…');
    for (const line of lines) await more(line);
    await end();
    expect(await screen.findByRole('alert')).toHaveTextContent(problem);
    expect(screen.getByLabelText('Message your coach')).toHaveValue('My long question');
    expect(within(screen.getByRole('log')).queryByText(/My long question|Half an/)).not.toBeInTheDocument();
  });

  test('a failed reply never replaces what the student is typing next, and both can still be sent', async () => {
    const { more, end } = talks();
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    ask('What is scope?');
    await screen.findByText('Your coach is thinking…');
    const box = screen.getByLabelText('Message your coach');
    fireEvent.change(box, { target: { value: 'And closures?' } });
    await more({ error: 'The coach stopped halfway.' });
    await end();
    expect(await screen.findByRole('alert')).toHaveTextContent('The coach stopped halfway. Send “What is scope?” again');
    expect(box).toHaveValue('And closures?');

    const second = talks();
    fireEvent.click(screen.getByRole('button', { name: 'Send “What is scope?” again' }));
    await screen.findByText('Your coach is thinking…');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(box).toHaveValue('And closures?');
    await second.more({ text: 'Where a name works.' });
    await second.more({ done: true });
    await second.end();
    expect(box).toHaveValue('And closures?');
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'POST').map(([, { body }]) => JSON.parse(body).message).slice(-1)).toEqual(['What is scope?']);
    expect(within(screen.getByRole('log')).getByText('Where a name works.')).toBeVisible();
  });

  test('Enter sends, Shift and Enter begin a new line, and Enter during a reply keeps the draft', async () => {
    const sent = () => fetch.mock.calls.filter(([, options]) => options?.method === 'POST').map(([, { body }]) => JSON.parse(body).message);
    const { more, end } = talks();
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    const box = screen.getByLabelText('Message your coach');
    const enter = options => fireEvent.keyDown(box, { key: 'Enter', ...options }); // false when the page handled the key itself

    expect(enter()).toBe(false); // an empty box sends nothing
    fireEvent.change(box, { target: { value: 'What is scope?' } });
    expect(enter({ shiftKey: true })).toBe(true);
    expect(enter({ isComposing: true })).toBe(true); // Enter also confirms a word in Hindi or Japanese keyboards
    expect(sent()).toEqual([]);
    expect(enter()).toBe(false);
    await screen.findByText('Your coach is thinking…');
    expect(sent()).toEqual(['What is scope?']);
    expect(box).toHaveValue('');

    fireEvent.change(box, { target: { value: 'And closures?' } });
    enter();
    expect(sent()).toHaveLength(1);
    expect(box).toHaveValue('And closures?');
    await more({ text: 'Where a name works.' });
    await more({ done: true });
    await end();
    expect(box).toHaveFocus(); // ready for the next question
    talks();
    enter();
    await waitFor(() => expect(sent()).toHaveLength(1)); // a fresh connection counts from the start
    expect(sent()).toEqual(['And closures?']);
  });

  test('the question stays at the top while the reply grows, until the student scrolls', async () => {
    const { more } = talks();
    render(<CoachPage />);
    await screen.findByText('What do you want to get better at?');
    const pane = screen.getByRole('log').parentElement;
    // The question sits 600 pixels down. Until the reply is long enough, the page cannot scroll that far.
    let furthest = 100, at = 0;
    Object.defineProperty(pane, 'scrollTop', { get: () => at, set: value => { at = Math.max(0, Math.min(value, furthest)); } });
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () { return { top: this.className === 'from-you' ? 600 - at : 0 }; });
    ask('What is scope?');
    await screen.findByText('Your coach is thinking…');
    expect(at).toBe(100);
    furthest = 2000; await more({ text: 'One ' });
    expect(at).toBe(588);
    furthest = 4000; await more({ text: 'two ' });
    expect(at).toBe(588);
    at = 900; fireEvent.scroll(pane);
    await more({ text: 'three' });
    expect(at).toBe(900);
    jest.restoreAllMocks();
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

  test('replies hide Markdown marks that the page has no style for', () => {
    const { container } = render(<RichText text={'It is *hoisted*, so 2 * 3 * 4 and `a*b*c` stay.\n\n---\n\n> Say this out loud.\n***\n- One'} />);
    expect(container.querySelector('em')).toHaveTextContent('hoisted');
    expect(container.textContent).toBe('It is hoisted, so 2 * 3 * 4 and a*b*c stay.Say this out loud.One');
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

  test('a ticked task is saved and stays ticked, and goes back when it could not be saved', async () => {
    let fails = false;
    reply((url, { method }) => json(method === 'PUT' ? { success: !fails, message: 'Your plan has changed.' } : { success: true, hasSessions: true, currentRole: 'Backend Engineer', plan }));
    render(<StudyPlanPage />);
    const task = () => screen.getByRole('checkbox', { name: 'Read about indexes' });
    await screen.findByText('Preparing for Backend Engineer.');
    expect(screen.getByRole('progressbar', { name: 'Tasks done' })).toHaveAttribute('aria-valuenow', '0');
    fireEvent.click(task());
    expect(task()).toBeChecked();
    expect(screen.getByText('1 of 1')).toBeVisible();
    expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ day: 0, task: 0, text: 'Read about indexes', done: true });
    fireEvent.click(task()); // the first click is still being saved
    expect(fetch.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(1);
    await waitFor(() => expect(task()).toBeChecked());

    fireEvent.click(screen.getByRole('button', { name: 'Make a new plan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep my current plan' }));
    expect(task()).toBeChecked();

    fails = true;
    await act(async () => fireEvent.click(task()));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your plan has changed.');
    expect(task()).toBeChecked();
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
