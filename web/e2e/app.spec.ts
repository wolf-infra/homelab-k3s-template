import { expect, test } from '@playwright/test';

test('loads, adds a device, and the issue count updates', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Printable Mini Rack');
  await expect(page.locator('#grid li')).toHaveCount(6); // the reference build fills the 6U
  await expect(page.locator('#issue-count')).toBeHidden(); // and has no issues

  await page.getByRole('button', { name: 'Add a device' }).click();
  await page.locator('#add-hp-mini').click();

  // a seventh device in a 6U rack: one problem, and a fifth mini PC without a brick place
  await expect(page.locator('#grid li')).toHaveCount(7);
  await expect(page.locator('#issue-count')).toHaveText('1 problem, 1 warning');
  await expect(page).toHaveURL(/\?c=/);

  await page.keyboard.press('Escape'); // close the picker: it sits over the toolbar
  await expect(page.locator('#picker')).toBeHidden();
  await page.locator('#undo').click();
  await expect(page.locator('#issue-count')).toBeHidden();
});
