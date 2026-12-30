import { expect, test } from '@playwright/test';
import { problemsOf } from '../lib/site/live-check';
import { enter, watch } from './watch';

for (const [role, home, least] of [['Student', '/dashboard', 12], ['Interviewer', '/interviewer', 4], ['Company', '/company', 3], ['Admin', '/admin', 11]]) {
  test(`every page in the menu opens: ${role}`, async ({ page }) => {
    const problems = watch(page);
    await enter(page, role);
    await page.waitForURL('**' + home);
    const menu = page.getByRole('navigation', { name: 'Workspace' }).getByRole('link');
    await expect(menu.first()).toBeVisible();
    const addresses = await menu.evaluateAll(links => links.map(link => link.getAttribute('href')));
    expect(addresses.length).toBeGreaterThanOrEqual(least);
    for (const address of [...addresses, home === '/admin' ? '/admin/notifications' : home + '/profile', home + '/notifications']) {
      await test.step(address, async () => {
        await page.goto(address);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.waitForLoadState('networkidle');
        await expect(page.getByText(/couldn’t (load|open)/i)).toHaveCount(0);
      });
    }
    await problems.none();
  });
}

test('without a visit, a workspace leads to the entrance', async ({ page }) => {
  await page.goto('/dashboard/history');
  await expect(page.getByRole('heading', { level: 1, name: 'Try PrepEdge' })).toBeVisible();
});

test('the check that GitHub runs on the live sites finds nothing wrong here', async ({ baseURL }) => {
  expect(await problemsOf(baseURL)).toEqual([]);
});
