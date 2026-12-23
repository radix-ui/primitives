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
});
