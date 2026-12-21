import { expect, test } from '@playwright/test';

test('window title follows the current page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Work board · Cetro');
  await page.getByRole('link', { name: 'Archive' }).click();
  await expect(page).toHaveTitle('Archive · Cetro');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveTitle('Settings · Cetro');
  await page.goBack();
  await expect(page).toHaveTitle('Archive · Cetro');
});
