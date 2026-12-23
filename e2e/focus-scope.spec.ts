import { expect, test } from '@playwright/test';
import { visitStoryById } from './helpers';

test.describe('FocusScope', () => {
  test('scrolls the focused element into view when tabbing wraps', async ({ page }) => {
    await visitStoryById(page, 'utilities-focusscope--basic');
    await page.addStyleTag({
      content: 'form { height: 90px; overflow: auto; } form > * { flex-shrink: 0; }',
    });
    await page.getByRole('button', { name: 'Trap' }).click();
    const firstName = page.getByPlaceholder('First name');
    const close = page.getByRole('button', { name: 'Close' });
    await expect(firstName).toBeFocused();
    await expect(close).not.toBeInViewport();

    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    await expect(close).toBeInViewport({ ratio: 1 });

    await page.keyboard.press('Tab');
    await expect(firstName).toBeFocused();
    await expect(firstName).toBeInViewport({ ratio: 1 });
  });

  // Browsers disagree on some of these, and `user-event` on others
  test('wraps around a native radio group at the end', async ({ page }) => {
    await visitStoryById(page, 'utilities-focusscope--native-radio-group');
    const first = page.getByRole('button', { name: 'first' });
    const small = page.getByLabel('small');
    const medium = page.getByLabel('medium');
    const large = page.getByLabel('large');
    await expect(first).toBeFocused();

    await page.keyboard.press('Shift+Tab');
    await expect(medium).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();

    await large.evaluate((element: HTMLInputElement) => element.focus());
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();

    await small.evaluate((element: HTMLInputElement) => element.focus());
    await page.keyboard.press('Tab');
    await expect(medium).toBeFocused();
  });

  test('reaches a button between the radios in a group', async ({ page }) => {
    await visitStoryById(page, 'utilities-focusscope--native-radio-group-split');
    const small = page.getByLabel('small');
    const middle = page.getByRole('button', { name: 'middle' });
    const large = page.getByLabel('large');
    await expect(small).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(middle).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(large).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(small).toBeFocused();

    await page.keyboard.press('Shift+Tab');
    await expect(large).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(middle).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(small).toBeFocused();
  });
});
