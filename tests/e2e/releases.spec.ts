import { expect, test, type Page } from '@playwright/test';

async function mockReleases(page: Page, mode: 'available' | 'current' | 'offline' | 'updater-error') {
  await page.addInitScript(({ mode }) => {
    const calls: string[] = [];
    const callbacks = new Map<number, (message: unknown) => void>();
    let nextCallback = 1;
    const host = window as unknown as {
      __TAURI_INTERNALS__: {
        invoke: (command: string, args: Record<string, unknown>) => Promise<unknown>;
        transformCallback: (callback: (message: unknown) => void) => number;
      };
      releaseCalls: string[];
    };
    host.releaseCalls = calls;
    host.__TAURI_INTERNALS__ = {
      transformCallback: (callback) => {
        const id = nextCallback++;
        callbacks.set(id, callback);
        return id;
      },
      invoke: async (command, args) => {
        if (command === 'check_release') {
          calls.push(command);
          if (mode === 'offline') throw new Error('Offline');
          return { currentVersion: '1.2.3', available: mode === 'available' || mode === 'updater-error'
            ? { version: '1.3.0', kind: 'minor', notes: 'New board filters',
                url: 'https://github.com/kgjoner/cetro/releases/tag/v1.3.0' } : null };
        }
        if (command === 'open_release') {
          calls.push('open:' + String(args.version));
          return null;
        }
        if (command === 'plugin:updater|check') {
          calls.push('updater:check');
          if (mode === 'updater-error') throw new Error('Update unavailable');
          return {
            rid: 12,
            currentVersion: '1.2.3',
            version: '1.3.0',
            rawJson: {},
          };
        }
        if (command === 'plugin:updater|download_and_install') {
          calls.push('updater:install');
          const channel = args.onEvent as { id: number };
          const callback = callbacks.get(channel.id);
          callback?.({ index: 0, message: { event: 'Started', data: { contentLength: 100 } } });
          callback?.({ index: 1, message: { event: 'Progress', data: { chunkLength: 100 } } });
          callback?.({ index: 2, message: { event: 'Finished' } });
          return null;
        }
        if (command === 'restart_app') {
          calls.push(command);
          return null;
        }
        if (command === 'list_items') return [];
        if (command === 'get_retention_period') return 'week';
        if (command === 'get_storage_info') return {
          dataDir: '/default/cetro', backupDir: null, lastBackup: null, backupError: null,
        };
        throw new Error('Unexpected command: ' + command);
      },
    };
  }, { mode });
}

test('shows an available release and opens its release page', async ({ page }) => {
  await mockReleases(page, 'available');
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Version 1.3.0' })).toBeVisible();
  await page.getByRole('link', { name: 'View release' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { releaseCalls: string[] }).releaseCalls))
    .toContain('open:1.3.0');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText('New board filters')).toBeVisible();
});

test('dismisses the notice until the next startup', async ({ page }) => {
  await mockReleases(page, 'available');
  await page.goto('/');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('complementary', { name: 'Available update' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText('New board filters')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Dismiss' })).toBeVisible();
});

test('offline checks leave the board usable and can be retried in settings', async ({ page }) => {
  await mockReleases(page, 'offline');
  await page.goto('/');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText('Could not check for updates. Try again later.')).toBeVisible();
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { releaseCalls: string[] }).releaseCalls.length))
    .toBeGreaterThan(1);
});

test('reports when the installed version is current', async ({ page }) => {
  await mockReleases(page, 'current');
  await page.goto('/');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByText('Cetro is up to date.')).toBeVisible();
});

test('downloads a signed update and restarts the app', async ({ page }) => {
  await mockReleases(page, 'available');
  await page.goto('/');
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { releaseCalls: string[] }).releaseCalls))
    .toEqual(['check_release', 'updater:check', 'updater:install', 'restart_app']);
});

test('reports an updater failure without disabling normal use', async ({ page }) => {
  await mockReleases(page, 'updater-error');
  await page.goto('/');
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Could not install the update. Try again or use the release page.',
  );
  await expect(page.getByRole('button', { name: 'Update now' })).toBeEnabled();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('heading', { name: 'Work board' })).toBeVisible();
});
