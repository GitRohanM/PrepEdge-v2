import { expect, test } from '@playwright/test';
import { COACH, STRONG, WEAK } from './fake-ai.mjs';
import { enter, watch } from './watch';

test('a visitor opens the demo, answers a question, tries again and sees both scores', async ({ page }) => {
  const problems = watch(page);
  await enter(page, 'Student');
  await expect(page.getByRole('heading', { level: 1, name: /^Welcome back/ })).toBeVisible();

  await page.getByRole('link', { name: 'Set up an interview' }).click();
  await page.getByRole('radio', { name: 'Behavioral' }).check();
  await page.getByRole('radio', { name: 'Typing' }).check();
  await page.getByRole('slider').fill('3');
  await page.getByRole('button', { name: /Start interview|Start a new round/ }).click();
  await expect(page.getByText('Question 1 of 3')).toBeVisible();
  const question = await page.getByRole('heading', { level: 1 }).innerText();

  await page.getByLabel('Your answer').fill('I talk to the person and we find a solution together.');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Your feedback' })).toBeVisible();
  await expect(page.locator('.practice-score')).toContainText(String(WEAK));
  await expect(page.locator('.practice-score')).toContainText('Scored by AI');

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Add an example from your own work')).toBeVisible();
  await page.getByLabel('Your new answer').fill('For example, in my last project we disagreed about the design, so I built both and we measured them.');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Up ${STRONG - WEAK} points.` })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Save and leave' })).toHaveAttribute('href', '/dashboard');
  await expect(page.getByRole('list', { name: 'Scores out of 100' })).toHaveText(new RegExp(`${WEAK}.*First answer.*${STRONG}.*New answer`, 's'));

  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByText('Question 2 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Finish now' }).click();
  await page.getByRole('button', { name: 'Finish round' }).click();
  // The first answer counts. The second one was for practice.
  await expect(page.getByRole('heading', { level: 1, name: `You scored ${WEAK} out of 100.` })).toBeVisible();

  // It is really saved: History has the round, with the question that was asked.
  await page.goto('/dashboard/history');
  await page.getByRole('button', { name: new RegExp(`1 of 3 answered.*${WEAK}%`) }).click();
  await expect(page.getByText(question).first()).toBeVisible();
  await problems.none();
});

test('a slow first load enables the demo only when the first click will work', async ({ page, context }) => {
  const problems = watch(page);
  await context.grantPermissions([]);
  let release;
  const scripts = new Promise(resolve => { release = resolve; });
  await page.route('**/_next/static/**/*.js*', async route => {
    await scripts;
    await route.continue();
  });
  let sessions = 0, answers = 0;
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/auth/demo') sessions++;
    if (path === '/api/interviews/answer') answers++;
  });

  const comparison = page.getByRole('button', { name: 'View a sample comparison' });
  try {
    await page.goto('/demo', { waitUntil: 'commit' });
    await expect(comparison).toBeVisible();
    // Inspect the server HTML before the browser can run React.
    await expect(page.locator('.account-form button:disabled')).toHaveCount(7);
    await expect(page.getByRole('status')).toHaveText('Loading demo…');
    await expect(page.getByRole('status')).toBeVisible();
  } finally {
    release();
  }
  await expect(comparison).toHaveAccessibleDescription('One question, answered twice: 58 points, then 83.');
  await comparison.click();
  await expect(page.getByRole('heading', { name: 'Up 25 points.' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Scores out of 100' })).toHaveText(/58.*First answer.*83.*New answer/s);
  expect(sessions).toBe(1);
  expect(answers).toBe(0);
  await problems.none();
});

test('a double click starts one session and a failed attempt can be retried by keyboard', async ({ page }) => {
  let attempts = 0, failFirst;
  const pending = new Promise(resolve => { failFirst = resolve; });
  await page.route('**/api/auth/demo', async route => {
    if (++attempts > 1) return route.continue();
    await pending;
    await route.fulfill({ status: 503, json: { success: false } });
  });

  await page.goto('/demo');
  const comparison = page.getByRole('button', { name: 'View a sample comparison' });
  try {
    await comparison.dblclick();
    await expect(page.locator('.account-form button:disabled')).toHaveCount(7);
  } finally {
    failFirst();
  }
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Please try again');
  expect(attempts).toBe(1);
  await expect(page.locator('.account-form button:enabled')).toHaveCount(7);
  await comparison.press('Enter');
  await expect(page.getByRole('heading', { name: 'Up 25 points.' })).toBeVisible();
  expect(attempts).toBe(2);
});

test('leaving the sample comparison opens the main PrepEdge homepage', async ({ page }) => {
  await page.goto('/demo');
  const home = new URL('/', await page.getByRole('link', { name: 'Back to PrepEdge' }).getAttribute('href'));
  expect(home.origin).not.toBe(new URL(page.url()).origin);
  // Intercept the external navigation so the test never needs the live site.
  await page.route(home.href, route => route.fulfill({ contentType: 'text/html', body: '<h1>PrepEdge</h1>' }));
  await page.getByRole('button', { name: 'View a sample comparison' }).click();
  await page.getByRole('link', { name: 'Leave the room' }).click();
  await expect(page).toHaveURL(home.href);
});

test('the sample comparison works without microphone access or a scoring request', async ({ page, context }) => {
  const problems = watch(page);
  await context.grantPermissions([]);
  const requests = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/interviews/answer') requests.push(request.method());
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: 'View a sample comparison' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Up 25 points.' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Scores out of 100' })).toHaveText(/58.*First answer.*83.*New answer/s);
  await expect(page.getByText('Sample comparison', { exact: true })).toBeVisible();
  await expect(page.getByText(/measuring load time before and after the fix/)).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByRole('button', { name: 'Back to your results' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'You scored 76 out of 100.' })).toBeVisible();
  await page.reload(); // the shortcut works once, so it can't cover a round that is still open
  await expect(page.getByRole('button', { name: 'Start interview' })).toBeVisible();
  await problems.none();
});

test('visitors can preview questions and type an answer if the microphone is blocked', async ({ page, context }) => {
  const problems = watch(page);
  await context.grantPermissions([]);
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Preview 3 questions' }).click();
  await expect(page.getByText('Sample question 1 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Leave the chair' }).click();
  await expect(page.getByRole('button', { name: 'Preview 3 questions' })).toBeFocused();
  await page.getByRole('button', { name: 'Try an interview' }).click();
  await page.waitForURL('**/dashboard/interview');
  // The local demo has no transcription service. Exercise the browser permission check on its own.
  await page.evaluate(() => localStorage.setItem('prepedge:live-words', 'off'));
  await page.getByRole('radio', { name: 'Speaking' }).check();
  await page.getByRole('button', { name: 'Start interview' }).click();
  await page.getByRole('button', { name: 'Start recording' }).click();
  const sheet = page.getByRole('region', { name: 'Answer sheet' });
  await expect(sheet.getByRole('alert')).toContainText('microphone is blocked');
  await page.getByRole('button', { name: 'Just type' }).click();
  await page.getByLabel('Your answer').fill('I measured the response time before and after the change.');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('heading', { name: 'Your feedback' })).toBeVisible();
  await problems.none();
});

test('Save and leave waits for speech and restores it once without submitting', async ({ page }) => {
  const problems = watch(page);
  // Headless runners may have no usable input device. Feed a browser audio track
  // to the real MediaRecorder. The separate permission test uses getUserMedia directly.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      const input = audio.createMediaStreamDestination();
      const source = audio.createOscillator();
      source.connect(input);
      source.start();
      return input.stream;
    };
  });
  let release;
  const transcript = new Promise(resolve => { release = resolve; });
  let uploads = 0, submissions = 0;
  page.on('request', request => { if (request.url().endsWith('/api/interviews/answer')) submissions++; });
  await page.route('**/api/interviews/transcribe', async route => {
    uploads++;
    await transcript;
    await route.fulfill({ json: { success: true, text: 'Then I measured again.' } });
  });
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Try an interview' }).click();
  await page.waitForURL('**/dashboard/interview');
  await page.evaluate(() => localStorage.setItem('prepedge:live-words', 'off'));
  await page.getByRole('radio', { name: 'Speaking' }).check();
  await page.getByRole('button', { name: 'Start interview' }).click();
  await page.getByLabel('Your answer').fill('I checked first.');
  await page.getByRole('button', { name: 'Start recording' }).click();
  await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible();
  await page.getByRole('button', { name: 'Save and leave' }).click();
  await expect(page.getByText('Turning your voice into text…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saving answer…' })).toBeDisabled();
  release();
  await page.waitForURL('**/dashboard');
  await page.goto('/dashboard/interview');
  await page.getByRole('button', { name: 'Resume interview' }).click();
  await expect(page.getByLabel('Your answer')).toHaveValue('I checked first. Then I measured again.');
  const drafts = () => page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('prepedge-practice-draft:')));
  expect(await drafts()).toHaveLength(1);
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Try an interview' }).click();
  await page.waitForURL('**/dashboard/interview');
  expect(await drafts()).toEqual([]);
  expect(uploads).toBe(1);
  expect(submissions).toBe(0);
  await problems.none();
});

test('deleting a newer interview in another tab keeps a retry in the first round', async ({ page, context }) => {
  const first = watch(page);
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Try an interview' }).click();
  await page.getByRole('radio', { name: 'Technical' }).check();
  await page.getByRole('slider').fill('3');
  await page.getByRole('button', { name: 'Start interview' }).click();
  await page.getByLabel('Your answer').fill('I measured the response time before changing the query.');
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByLabel('Your new answer').fill('I first measured the slowest query.');

  const other = await context.newPage();
  const second = watch(other);
  await other.goto('/dashboard/interview');
  await other.getByRole('radio', { name: 'Behavioral' }).check();
  await other.getByRole('button', { name: 'Start a new round' }).click();
  await other.getByLabel('Your answer').fill('A draft for the other interview.');
  await other.reload();
  await other.getByRole('button', { name: 'Resume interview' }).click();
  await expect(other.getByLabel('Your answer')).toHaveValue('A draft for the other interview.');
  await other.reload();
  await other.getByRole('button', { name: 'Delete it' }).click();
  await other.getByRole('button', { name: 'Delete round' }).click();
  await expect(other.getByRole('button', { name: 'Start interview' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Resume interview' }).click();
  await expect(page.getByLabel('Your new answer')).toHaveValue('I first measured the slowest query.');
  await expect(page.getByText('Question 1 of 3')).toBeVisible();
  await first.none();
  await second.none();
});

test('the coach answers', async ({ page }) => {
  const problems = watch(page);
  await enter(page, 'Student');
  await expect(page.getByRole('heading', { level: 1, name: /^Welcome back/ })).toBeVisible();
  await page.goto('/dashboard/coach');
  await page.getByRole('textbox').fill('How do I end an answer?');
  await page.keyboard.press('Enter');
  await expect(page.getByText(COACH)).toBeVisible();
  await problems.none();
});
