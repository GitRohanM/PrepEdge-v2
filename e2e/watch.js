import { expect } from '@playwright/test';

// Vercel adds these two scripts to the live site only.
const expected = /_vercel\/(speed-)?insights/;

/** Collects what goes wrong in a page without anybody seeing it: crashes, console errors and failing requests. */
export function watch(page) {
  const problems = [];
  page.on('pageerror', error => problems.push('crash: ' + error.message));
  page.on('console', message => { if (message.type() === 'error' && !expected.test(message.text() + message.location().url)) problems.push('console: ' + message.text()); });
  page.on('response', response => { if (response.status() >= 400 && !expected.test(response.url())) problems.push(`${response.status()} ${response.url()}`); });
  return { none: () => expect(problems).toEqual([]) };
}

/** Comes in the way every visitor does. */
export async function enter(page, role) {
  await page.goto('/');
  await page.getByRole('button', { name: new RegExp('^' + role) }).click();
}
