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
