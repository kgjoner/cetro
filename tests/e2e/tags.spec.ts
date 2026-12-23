import { expect, test } from '@playwright/test';

test('creates, soft-removes, and auto-restores a tag inline', async ({ page }) => {
  await page.addInitScript(() => {
    const timestamp = '2026-12-18T12:00:00.000Z';
    const item = {
      id: 1,
      type: 'Task',
      title: 'Focused task',
      status: 'Backlog',
      priority: null,
      color: null,
      parentId: null,
      description: '',
      startDate: null,
      dueDate: null,
      targetDate: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      completedAt: null,
    };
    const tags: Array<{
      id: number;
      name: string;
      color: string | null;
      removedAt: string | null;
      createdAt: string;
      updatedAt: string;
    }> = [];
    const links = new Set<string>();
    const bridge = window as Window & {
      __TAURI_INTERNALS__: {
        invoke: (command: string, args: Record<string, unknown>) => Promise<unknown>;
      };
    };
    const summaries = () => tags.map((tag) => ({
      ...tag,
      openItemCount: links.has(`1:${tag.id}`) ? 1 : 0,
      finishedItemCount: 0,
    }));
    bridge.__TAURI_INTERNALS__ = {
      invoke: async (command, args) => {
        if (command === 'list_items') return args.itemType === 'Task' ? [{
          ...item,
          tags: summaries().filter((tag) => links.has(`1:${tag.id}`)),
        }] : [];
        if (command === 'list_tags') return summaries();
        if (command === 'create_tag') {
          const name = String(args.name).trim();
          const existing = tags.find((tag) => tag.name.toLowerCase() === name.toLowerCase());
          const restored = Boolean(existing?.removedAt);
          const tag = existing
            ? {
                ...existing,
                removedAt: null,
                color: args.colorProvided ? String(args.color).toUpperCase() : existing.color,
                updatedAt: timestamp,
              }
            : {
                id: tags.length + 1,
                name,
                color: args.colorProvided ? String(args.color).toUpperCase() : null,
                removedAt: null,
                createdAt: timestamp,
                updatedAt: timestamp,
              };
          const index = tags.findIndex((candidate) => candidate.id === tag.id);
          if (index === -1) tags.push(tag);
          else tags[index] = tag;
          if (args.workItemId != null) links.add(`${args.workItemId}:${tag.id}`);
          return { tag: summaries().find((candidate) => candidate.id === tag.id), restored };
        }
        if (command === 'remove_tag') {
          const tag = tags.find((candidate) => candidate.id === Number(args.id));
          if (tag) tag.removedAt = timestamp;
          if (args.scope === 'active') links.delete(`1:${args.id}`);
          if (args.scope === 'canceled') links.delete(`1:${args.id}`);
          return null;
        }
        if (command === 'restore_tag') {
          const tag = tags.find((candidate) => candidate.id === Number(args.id));
          if (tag) tag.removedAt = null;
          return summaries().find((candidate) => candidate.id === Number(args.id));
        }
        if (command === 'get_retention_period') return 'week';
        if (command === 'check_release') return { currentVersion: '0.1.0', available: null };
        if (command === 'get_storage_info') return {
          dataDir: '/test/cetro',
          backupDir: null,
          lastBackup: null,
          backupError: null,
        };
        if (command === 'update_tag') {
          const tag = tags.find((candidate) => candidate.id === Number(args.id));
          if (!tag) throw new Error('This tag no longer exists.');
          tag.name = String(args.name).trim();
          tag.color = args.color == null ? null : String(args.color).toUpperCase();
          return summaries().find((candidate) => candidate.id === tag.id);
        }
        if (command === 'attach_tag') {
          links.add(`${args.workItemId}:${args.tagId}`);
          return null;
        }
        if (command === 'detach_tag') {
          links.delete(`${args.workItemId}:${args.tagId}`);
          return null;
        }
        throw new Error(`Unexpected Tauri command: ${command}`);
      },
    };
  });

  await page.goto('/');
  await page.getByRole('button', { name: /Focused task/ }).click();
  await page.getByRole('button', { name: 'Add tag' }).click();
  const picker = page.getByRole('combobox', { name: 'Search or create tags' });
  await picker.fill('Deep work');
  await page.getByRole('option', { name: 'Create "Deep work"' }).click();
  await expect(page.getByRole('dialog').getByText('Deep work', { exact: true })).toBeVisible();
  await page.getByTitle('Edit tag "Deep work"').click();
  await page.getByLabel('Tag name').fill('Deep work');
  await page.locator('[id^="tag-edit-color-"]').fill('#223344');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Deep work', { exact: true })).toBeVisible();
  await page.getByTitle('Edit tag "Deep work"').click();
  await page.getByLabel('Tag name').fill('Unsaved name');
  await page.getByText('Description', { exact: true }).click();
  await expect(page.getByLabel('Tag name')).toHaveCount(0);

  await page.getByRole('button', { name: 'Close item details' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText('Deep work', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove tag "Deep work"' }).click();
  await expect(page.getByText('Keep tag on active work items')).toBeVisible();
  await page.getByLabel('Remove from all active work items').check();
  await expect(page.getByText(/0 finished items \(Done or Canceled\) will keep this tag to preserve history/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove tag', exact: true }).click();

  await page.getByRole('link', { name: 'Work board' }).click();
  await page.getByRole('button', { name: /Focused task/ }).click();
  await page.getByRole('button', { name: 'Add tag' }).click();
  await page.getByRole('combobox', { name: 'Search or create tags' }).fill('deep WORK');
  await page.getByRole('option', { name: 'Create "deep WORK"' }).click();
  await expect(page.getByText('Restored removed tag "Deep work"')).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Deep work', { exact: true })).toBeVisible();
});
