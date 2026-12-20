import { expect, test } from '@playwright/test';
import { visitStory } from './helpers';

test.describe('RadioGroup', () => {
  test.describe('given a RadioGroup with default selection', () => {
    test.beforeEach(async ({ page }) => {
      await visitStory(page, 'radiogroup--parts');
    });

    test('should focus and check the target radio on arrow key presses', async ({ page }) => {
      const radios = page.getByRole('radio');

      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');

      await page.keyboard.press('ArrowDown');
      await expect(radios.nth(1)).toBeFocused();
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('ArrowRight');
      await expect(radios.nth(2)).toBeFocused();
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('ArrowDown');
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('ArrowLeft');
      await expect(radios.nth(2)).toBeFocused();
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('ArrowUp');
      await expect(radios.nth(1)).toBeFocused();
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');
    });

    test('should check the target radio when keyup fires before deferred focus runs', async ({
      page,
    }) => {
      const radios = page.getByRole('radio');

      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');

      await radios.nth(0).evaluate((element) => {
        element.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
        element.dispatchEvent(
          new KeyboardEvent('keyup', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
      });

      await expect(radios.nth(1)).toBeFocused();
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'false');
    });

    test('should move focus on End without checking it when preceded immediately by ArrowDown', async ({
      page,
    }) => {
      const radios = page.getByRole('radio');

      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();

      await radios.nth(0).evaluate((element) => {
        element.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        element.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
        );
      });

      await expect(radios.nth(2)).toBeFocused();
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');
    });
  });

  test.describe('given an unset RadioGroup with a disabled radio', () => {
    test.beforeEach(async ({ page }) => {
      await visitStory(page, 'radiogroup--legacy-unset');
    });

    test('should leave selection unchanged on ordinary focus and check on Space', async ({
      page,
    }) => {
      const radios = page.getByRole('radio');

      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'false');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('Space');
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');
    });

    test('should skip a disabled radio during arrow navigation', async ({ page }) => {
      const radios = page.getByRole('radio');

      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();

      await page.keyboard.press('ArrowDown');
      await expect(radios.nth(2)).toBeFocused();
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('ArrowUp');
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');
    });

    test('should move focus on End and Home without checking the focused radio', async ({
      page,
    }) => {
      const radios = page.getByRole('radio');

      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();

      await page.keyboard.press('End');
      await expect(radios.nth(2)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'false');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('Home');
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'false');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');
    });
  });

  test.describe('given a RadioGroup inside an open shadow root', () => {
    test.beforeEach(async ({ page }) => {
      await visitStory(page, 'radiogroup--shadow-dom');
    });

    test('should advance focus and selection one item at a time on quick arrow presses', async ({
      page,
    }) => {
      const host = page.getByTestId('radio-group-shadow-host');
      const radios = host.getByRole('radio');

      await expect(radios).toHaveCount(3);
      await radios.nth(0).focus();
      await expect(radios.nth(0)).toBeFocused();
      await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');

      await radios.nth(0).evaluate((element) => {
        element.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
        element.dispatchEvent(
          new KeyboardEvent('keyup', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
      });

      await expect(radios.nth(1)).toBeFocused();
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'false');

      await page.keyboard.press('ArrowDown');
      await expect(radios.nth(2)).toBeFocused();
      await expect(radios.nth(2)).toHaveAttribute('aria-checked', 'true');
      await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');
    });
  });
});
