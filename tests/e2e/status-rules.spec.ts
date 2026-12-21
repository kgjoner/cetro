import { expect, test } from '@playwright/test';

test('execution promotes ancestors, fills dates, and prevents premature completion', async ({ page, request }) => {
  const suffix = String(Date.now());
  const goalTitle = `Status goal ${suffix}`;
  const taskTitle = `Status task ${suffix}`;
  const base = { status: 'Backlog', priority: null, color: null, parentId: null, description: '',
    startDate: null, dueDate: null, targetDate: null };
  async function create(input: object) {
    const response = await request.post('/__dev_data', { data: { command: 'create_item', args: { input } } });
    expect(response.ok()).toBeTruthy();
    return (await response.json()).value as { id: number };
  }
  const goal = await create({ ...base, type: 'Goal', title: goalTitle });
  await create({ ...base, type: 'Task', title: taskTitle, parentId: goal.id });
  await page.goto('/board');
  await page.getByRole('button', { name: new RegExp(taskTitle) }).click();
  const panel = page.getByRole('dialog');
  await panel.locator('#item-status').click();
  await page.getByRole('option', { name: 'Execution' }).click();
  await panel.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.toast').getByRole('status')).toContainText(goalTitle);
  await expect(panel.getByLabel('Start date')).not.toHaveValue('');
  await expect(panel.getByLabel('Due date')).not.toHaveValue('');
  await expect(panel.getByLabel('Target date')).toHaveValue(await panel.getByLabel('Due date').inputValue());
  await panel.getByRole('button', { name: 'Close item details' }).click();
  await page.getByLabel('Choose item level').click();
  await page.getByRole('option', { name: 'Goal' }).click();
  await page.getByRole('button', { name: new RegExp(goalTitle) }).click();
  await panel.locator('#item-status').click();
  await page.getByRole('option', { name: 'Done' }).click();
  await panel.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.toast').getByRole('alert')).toContainText('Finish or cancel all child items');
});
