import { expect, test, type Page } from '@playwright/test';

async function showToast(page: Page) {
  await page.goto('/board');
  await expect(page.getByRole('heading', { name: 'Work board' })).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/stores/item.ts';
    const { useItemStore } = await import(/* @vite-ignore */ path);
    useItemStore.setState({ parentChanges: [{ id: 999, title: 'Personal goals', status: 'Active' }] });
  });
}

test('toast countdown pauses on focus and can be dismissed', async ({ page }) => {
  await showToast(page);
  const toast = page.locator('.toast');
  await expect(toast.getByRole('status')).toContainText('Personal goals');
  const dismiss = toast.getByRole('button', { name: 'Dismiss' });
  await dismiss.focus();
  await expect(toast.locator('.toast-countdown')).toHaveCSS('animation-play-state', 'paused');
  await dismiss.click();
  await expect(toast).toHaveCount(0);
});

test('toast expires and respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await showToast(page);
  const toast = page.locator('.toast');
  await expect(toast.locator('.toast-countdown')).toHaveCSS('animation-timing-function', 'steps(10)');
  await expect(toast.locator('.toast-countdown')).toHaveCSS('animation-duration', '6.5s');
  await expect(toast).toBeVisible();
  await expect(toast).toHaveCount(0, { timeout: 9000 });
});

test('toast stays mounted when opening and closing the item panel', async ({ page }) => {
  await showToast(page);
  const toast = page.locator('.toast');
  await expect(toast).toBeVisible();
  await toast.evaluate(element => element.setAttribute('data-test-instance', 'original'));
  await page.getByRole('button', { name: 'New item' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.toast')).toHaveAttribute('data-test-instance', 'original');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.toast')).toHaveAttribute('data-test-instance', 'original');
});
