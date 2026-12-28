import { expect, test } from '@playwright/test';
import { boundingBoxOf, touchSwipe, visitStory } from './helpers';

test.describe('NumberField', () => {
  test.describe('given a field with a scrub area', () => {
    // While the pointer is locked, headless Chromium on Linux follows each
    // simulated move with an opposite one, so the distance is always 0. Headless
    // Chromium on macOS can't lock it at all.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        Element.prototype.requestPointerLock = () => Promise.reject(new Error('Denied'));
      });
    });

    // The number of events that a browser dispatches depends on how fast the
    // pointer moves
    for (const pixelsPerMove of [1, 4, 40]) {
      test(`should change the value by the distance dragged when moving ${pixelsPerMove}px at a time`, async ({
        page,
      }) => {
        await visitStory(page, 'numberfield--styled');
        const input = page.getByRole('textbox', { name: /amount/i });
        await expect(input).toHaveValue('100');
        const label = await boundingBoxOf(page.getByText('Amount'));
        const x = Math.round(label.x + 5);
        const y = Math.round(label.y + label.height / 2);

        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 40, y, { steps: 40 / pixelsPerMove });
        await expect(input).toHaveValue('120');
        await page.mouse.move(x, y, { steps: 40 / pixelsPerMove });
        await expect(input).toHaveValue('100');
        await page.mouse.up();
        await expect(input).toHaveValue('100');
      });
    }

    test('should be able to reach every value', async ({ page }) => {
      await visitStory(page, 'numberfield--styled');
      const input = page.getByRole('textbox', { name: /amount/i });
      await expect(input).toHaveValue('100');
      const label = await boundingBoxOf(page.getByText('Amount'));
      const x = Math.round(label.x + 5);
      const y = Math.round(label.y + label.height / 2);

      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 1, y);
      await expect(input).toHaveValue('100');
      await page.mouse.move(x + 2, y);
      await expect(input).toHaveValue('101');
      await page.mouse.move(x + 3, y);
      await expect(input).toHaveValue('101');
      await page.mouse.move(x + 4, y);
      await expect(input).toHaveValue('102');
      await page.mouse.up();
      await expect(input).toHaveValue('102');
    });

    test('should change the value less when `pixelSensitivity` is higher', async ({ page }) => {
      await visitStory(page, 'numberfield--vertical-scrub-area');
      const input = page.getByRole('textbox', { name: /drag up or down/i });
      await expect(input).toHaveValue('50');
      const label = await boundingBoxOf(page.getByText('Drag up or down'));
      const x = Math.round(label.x + 5);
      const y = Math.round(label.y + label.height / 2);

      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 40, { steps: 7 });
      await expect(input).toHaveValue('40');
      await page.mouse.up();
      await expect(input).toHaveValue('40');
    });

    test('should change the value when dragged by touch', async ({ page }) => {
      await visitStory(page, 'numberfield--styled');
      const input = page.getByRole('textbox', { name: /amount/i });
      await expect(input).toHaveValue('100');

      // The extra pixel keeps rounding from affecting the last step
      await touchSwipe(page, page.getByText('Amount'), 'toRight', 41);
      await expect(input).toHaveValue('120');
      await touchSwipe(page, page.getByText('Amount'), 'toLeft', 21);
      await expect(input).toHaveValue('110');
    });
  });

  test.describe('given a field within `Form`', () => {
    test.beforeEach(async ({ page }) => {
      await visitStory(page, 'numberfield--with-form-control');
    });

    test('should focus the visible input when the label is clicked', async ({ page }) => {
      await page.getByText(/^amount/i).click();
      await expect(page.getByRole('textbox', { name: /amount/i })).toBeFocused();
    });

    test('should submit the unformatted value when pressing Enter', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.pressSequentially('1250');
      await input.press('Enter');
      await expect(input).toHaveValue('1,250');
      await expect(input).toBeFocused();
      await expect(page.getByText(/submitted/i)).toContainText('{"amount":"1250"}');
    });

    test('should submit a value that is changed with the buttons', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await page.getByRole('button', { name: 'Increase' }).click();
      await expect(input).toHaveValue('1,000');
      await page.getByRole('button', { name: 'Increase' }).click();
      await expect(input).toHaveValue('1,050');
      await page.getByRole('button', { name: 'Submit' }).click();
      await expect(page.getByText(/submitted/i)).toContainText('{"amount":"1050"}');
    });

    test('should handle `valueMissing` validity', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await page.getByRole('button', { name: 'Submit' }).click();
      await expect(input).toBeFocused();
      await expect(input).toHaveAccessibleDescription('Enter an amount');
      await expect(page.getByText(/submitted/i)).not.toContainText('amount');

      await page.getByRole('button', { name: 'Increase' }).click();
      await expect(page.getByText('Enter an amount')).toHaveCount(0);
      await page.getByRole('button', { name: 'Submit' }).click();
      await expect(page.getByText(/submitted/i)).toContainText('{"amount":"1000"}');
    });

    test('should handle `rangeUnderflow` validity', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.pressSequentially('50');
      await input.press('Enter');
      await expect(input).toBeFocused();
      await expect(input).toHaveAccessibleDescription('Enter at least 1,000');
      await expect(page.getByText(/submitted/i)).not.toContainText('amount');

      await input.pressSequentially('00');
      await expect(page.getByText('Enter at least 1,000')).toHaveCount(0);
      await input.press('Enter');
      await expect(page.getByText(/submitted/i)).toContainText('{"amount":"5000"}');
    });

    test('should handle `stepMismatch` validity', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.pressSequentially('1025');
      await input.press('Enter');
      await expect(input).toBeFocused();
      await expect(input).toHaveAccessibleDescription('Enter a multiple of 50');
      await expect(page.getByText(/submitted/i)).not.toContainText('amount');

      await input.fill('1050');
      await expect(page.getByText('Enter a multiple of 50')).toHaveCount(0);
      await input.press('Enter');
      await expect(page.getByText(/submitted/i)).toContainText('{"amount":"1050"}');
    });

    test('should handle custom validity', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.pressSequentially('2000');
      await input.press('Enter');
      await expect(input).toBeFocused();
      await expect(input).toHaveAccessibleDescription('2,000 is already taken');
      await expect(page.getByText(/submitted/i)).not.toContainText('amount');

      await page.getByRole('button', { name: 'Increase' }).click();
      await expect(page.getByText('2,000 is already taken')).toHaveCount(0);
      await page.getByRole('button', { name: 'Submit' }).click();
      await expect(page.getByText(/submitted/i)).toContainText('{"amount":"2050"}');
    });

    test('should validate when the input loses focus', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.pressSequentially('50');
      await expect(input).toHaveAccessibleDescription('');
      await input.press('Tab');
      await expect(input).toHaveAccessibleDescription('Enter at least 1,000');

      await input.fill('2000');
      await expect(input).toHaveAccessibleDescription('');
      await input.press('Tab');
      await expect(input).toHaveAccessibleDescription('2,000 is already taken');
    });

    test('should restore a custom error when an edit ends at the original value', async ({
      page,
    }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.fill('2000');
      await input.press('Tab');
      await expect(input).toHaveAccessibleDescription('2,000 is already taken');

      await input.press('End');
      await input.press('0');
      await input.press('Backspace');
      await expect(input).toHaveAccessibleDescription('');
      await input.press('Tab');
      await expect(input).toHaveAccessibleDescription('2,000 is already taken');

      await input.press('Enter');
      await expect(input).toBeFocused();
      await expect(page.getByText(/submitted/i)).not.toContainText('amount');
    });

    test('should clear the value and message when the form is reset', async ({ page }) => {
      const input = page.getByRole('textbox', { name: /amount/i });
      await input.pressSequentially('50');
      await input.press('Enter');
      await expect(page.getByText('Enter at least 1,000')).toBeVisible();

      await page.getByRole('button', { name: 'Reset' }).click();
      await expect(input).toHaveValue('');
      await expect(page.getByText('Enter at least 1,000')).toHaveCount(0);
    });
  });
});
