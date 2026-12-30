// What a visitor reads: page titles, one spelling, one list of roles, and forms that are honest in the demo.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import ResumePage from '@/app/dashboard/resume/page';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { FormDialog } from '@/components/ui/form-dialog';
import * as mode from '@/lib/demo/mode';
import { PRACTICE_ROLES, practiceRole, ROLES } from '@/lib/practice/practice-roles';

jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: jest.fn() }));
jest.mock('@/lib/demo/mode', () => ({ ...jest.requireActual('@/lib/demo/mode'), __esModule: true, DEMO: false }));

const files = dir => readdirSync(dir, { recursive: true }).map(file => path.join(dir, file)).filter(file => /\.jsx?$/.test(file));
const code = ['app', 'components', 'lib'].flatMap(files).map(file => [file.replaceAll('\\', '/'), readFileSync(file, 'utf8')]);

beforeEach(() => {
  mode.DEMO = false;
  window.scrollTo = jest.fn();
  fetch.mockReset();
  fetch.mockResolvedValue({ json: async () => ({ success: true, resumes: [] }) });
  useWorkspaceUser.mockReturnValue({ role: 'Frontend Developer' });
});

test('every public page that runs in the browser has its own title', () => {
  const titles = code.filter(([file, text]) => /^app\/(?!dashboard|admin|company|interviewer|api)[^/]+(\/[^/]+)?\/page\.js$/.test(file) && text.startsWith("'use client'"))
    .map(([file]) => [file, code.find(([other]) => other === file.replace('page.js', 'layout.js'))?.[1].match(/title: '([^']+)'/)?.[1]]);
  expect(titles.length).toBeGreaterThan(6);
  for (const [file, title] of titles) expect([file, title]).toEqual([file, expect.any(String)]);
  expect(new Set(titles.map(([, title]) => title)).size).toBe(titles.length);
});

test('sentences use American spelling', () => {
  const british = /(practis(e|ing)|analys(er|ed?|ing)\b|personalis\w+|organis\w+|licence|\bcentre|favourite\w*|recognis\w+|behavioural (questions|rounds|interview))/i;
  const found = code.filter(([file]) => !file.startsWith('app/api'))
    .flatMap(([file, text]) => text.split('\n').map(line => line.replace(/\/\/.*|\/?\*.*/, '')).filter(line => british.test(line) && !/analyser[.,;)! ?]|createAnalyser|'practised'/.test(line)).map(line => file + ': ' + line.trim()));
  expect(found).toEqual([]);
});

test('job roles are listed in one place, and older names become today’s', () => {
  const lists = code.filter(([file, text]) => file !== 'lib/practice/practice-roles.js' && /\[[^\]]*'Backend Engineer',[^\]]*'DevOps Engineer'/.test(text.replace(/\s+/g, ' ')));
  expect(lists.map(([file]) => file)).toEqual([]);
  expect(ROLES.slice(0, PRACTICE_ROLES.length)).toEqual(PRACTICE_ROLES);
  expect(['Frontend Developer', 'AI/ML Engineer', 'Zoologist'].map(practiceRole)).toEqual(['Frontend Engineer', 'ML Engineer', 'Zoologist']);
});

describe('the resume check', () => {
  test('starts with the student’s own role, also under its older name', async () => {
    const { unmount } = render(<ResumePage />);
    expect(screen.getByLabelText('Target role')).toHaveValue('Frontend Engineer');
    unmount();
    useWorkspaceUser.mockReturnValue({ role: 'Product Manager' });
    render(<ResumePage />);
    expect(screen.getByLabelText('Target role')).toHaveValue('Full Stack Developer');
  });

  test('shows an example in the demo instead of a form that would be refused', async () => {
    mode.DEMO = true;
    render(<ResumePage />);
    expect(screen.getByText(/Uploads are switched off in the demo/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Analyze resume' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open an example result' }));
    expect(screen.getByRole('heading', { name: 'Your resume scores 70 out of 100.' })).toBeVisible();
  });
});

test.each([[true, 'says so before anything is typed'], [false, 'is sent as usual']])('a form in a demo that is %s %s', async demo => {
  mode.DEMO = demo;
  const send = jest.fn(async () => {});
  render(<FormDialog trigger="Write" title="Write a post" description="Everyone can see it." action="Publish" onSubmit={send}><input aria-label="Title" /></FormDialog>);
  fireEvent.click(screen.getByRole('button', { name: 'Write' }));
  const button = await screen.findByRole('button', { name: 'Publish' });
  if (demo) {
    expect(screen.getByText(/Sending is switched off in the demo/)).toBeVisible();
    expect(button).toBeDisabled();
  } else {
    expect(screen.queryByText(/demo/)).toBeNull();
    fireEvent.click(button);
    expect(send).toHaveBeenCalledTimes(1);
  }
});
