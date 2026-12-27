import { expect, test } from '@playwright/test';
import { visitStory } from './helpers';

test.describe('NumberField', () => {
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
