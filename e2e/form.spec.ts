import { expect, test, type Locator, type Page } from '@playwright/test';
import { visitStory } from './helpers';

test.describe('Form', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'form--cypress');
    await page.getByText('reset', { exact: true }).click();
  });

  async function checkControlMessageAssociation(control: Locator, message: Locator) {
    await expect(control).toHaveAttribute('aria-describedby', /.+/);
    const describedBy = await control.getAttribute('aria-describedby');
    await expect(message).toHaveAttribute('id', describedBy ?? '');
  }

  test.describe('given a form', () => {
    test('should associate label and control', async ({ page }) => {
      await page.getByText(/email/i).click();
      await expect(page.getByLabel(/email/i)).toBeFocused();
    });

    test('allows custom label and control association', async ({ page }) => {
      await page.getByText(/country/i).click();
      await expect(page.getByLabel(/country/i)).toBeFocused();
    });
  });

  test.describe('given a form with client-side validation', () => {
    test('should prevent submitting when there are errors', async ({ page }) => {
      await page.getByText('submit', { exact: true }).click();
      await expect(page.getByText(/data/i)).toContainText('{}');
    });

    test('should focus the first control with an error', async ({ page }) => {
      await page.getByText('submit', { exact: true }).click();
      await expect(page.getByLabel(/name/i)).toBeFocused();
    });

    test('should handle `valueMissing` validity', async ({ page }) => {
      const control = page.getByLabel(/name/i);
      await page.getByText('submit', { exact: true }).click();
      const message = page.getByText(/missing/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.pressSequentially('John');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/missing/)).toHaveCount(0);
    });

    test('should handle `valid` validity', async ({ page }) => {
      const control = page.getByLabel(/name/i);
      await control.focus();
      await control.pressSequentially('John');
      await page.keyboard.press('Tab');
      const message = page.getByText('valid!', { exact: true });
      await checkControlMessageAssociation(control, message);

      await page.getByText('submit', { exact: true }).click();
      await expect(page.getByText(/data/i)).toContainText('"name": "John"');
    });

    test('should handle `rangeOverflow` validity', async ({ page }) => {
      const control = page.getByLabel(/age/i);
      await control.focus();
      await control.pressSequentially('200');
      await page.keyboard.press('Tab');
      const message = page.getByText(/too large/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('50');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/does not match the required step/)).toHaveCount(0);
    });

    test('should handle `rangeUnderflow` validity', async ({ page }) => {
      const control = page.getByLabel(/age/i);
      await control.focus();
      await control.pressSequentially('-50');
      await page.keyboard.press('Tab');
      const message = page.getByText(/too small/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('50');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/does not match the required step/)).toHaveCount(0);
    });

    test('should handle `stepMismatch` validity', async ({ page }) => {
      const control = page.getByLabel(/age/i);
      await control.focus();
      await control.pressSequentially('10.5');
      await page.keyboard.press('Tab');
      const message = page.getByText(/does not match the required step/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('50');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/does not match the required step/)).toHaveCount(0);
    });

    test('should handle `typeMismatch` validity', async ({ page }) => {
      const control = page.getByLabel(/email/i);
      await control.focus();
      await control.pressSequentially('john.doe');
      await page.keyboard.press('Tab');
      const message = page.getByText(/does not match the required type/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.pressSequentially('@gmail.com');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/does not match the required type/)).toHaveCount(0);
    });

    test('should handle `tooShort` validity', async ({ page }) => {
      const control = page.getByLabel(/password/i);
      await control.focus();
      await control.pressSequentially('pass');
      await page.keyboard.press('Tab');
      const message = page.getByText(/too short/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('password');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/too short/)).toHaveCount(0);
    });

    // the browser makes it impossible to type too long
    test.skip('should handle `tooLong` validity', async ({ page }) => {
      const control = page.getByLabel(/password/i);
      await control.focus();
      await control.pressSequentially('password is way too long');
      await page.keyboard.press('Tab');
      const message = page.getByText(/too long/);
      await checkControlMessageAssociation(control, message);
    });

    test('should handle `patternMismatch` validity', async ({ page }) => {
      const control = page.getByLabel(/pin/i);
      await control.focus();
      await control.pressSequentially('pin');
      await page.keyboard.press('Tab');
      const message = page.getByText(/does not match the required pattern/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('1234');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/does not match the required pattern/)).toHaveCount(0);
    });

    test('should handle custom validity (sync custom validator)', async ({ page }) => {
      const control = page.getByLabel(/secret 1/i);
      await control.focus();
      await control.pressSequentially('secret');
      await page.keyboard.press('Tab');
      const message = page.getByText(/not valid/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('shush');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/not valid/)).toHaveCount(0);
    });

    test('restores a custom error when an edit ends at the original value', async ({ page }) => {
      const control = page.getByLabel(/secret 1/i);
      const message = page.getByText(/not valid/);
      await page.getByLabel(/name/i).fill('Test');
      await control.fill('equal');
      await control.press('Tab');
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.press('End');
      await control.press('Backspace');
      await control.press('l');
      await expect(message).toHaveCount(0);
      await control.press('Tab');

      await expect(control).toHaveAttribute('data-invalid', 'true');
      await checkControlMessageAssociation(control, message);
      await page.getByText('submit', { exact: true }).click();
      await expect(control).toBeFocused();
      await expect(page.getByText(/data/i)).toContainText('{}');
    });

    test('should handle custom validity (async custom validator)', async ({ page }) => {
      const control = page.getByLabel(/secret 2/i);
      await control.focus();
      await control.pressSequentially('secret');
      await page.keyboard.press('Tab');
      const message = page.getByText(/not valid/);
      await checkControlMessageAssociation(control, message);

      await control.focus();
      await control.clear();
      await control.pressSequentially('shush');
      await page.keyboard.press('Tab');
      await expect(page.getByText(/not valid/)).toHaveCount(0);
    });

    test('should allow custom error messages', async ({ page }) => {
      const control = page.getByLabel(/country/i);
      await control.focus();
      await control.pressSequentially('Portugal');
      await page.keyboard.press('Tab');
      const message = page.getByText(/country should be "france" or "spain"/i);
      await checkControlMessageAssociation(control, message);
    });
  });

  test.describe('given a form with server-side validation', () => {
    test.beforeEach(async ({ page }) => {
      await page.getByLabel(/simulate server errors/i).click();
      await page.getByLabel(/name/i).focus();
      await page.getByLabel(/name/i).pressSequentially('John');
      await page.getByText(/submit/i).click();
    });

    test('should focus the first control with a server error', async ({ page }) => {
      await expect(page.getByLabel(/email/i)).toBeFocused();
    });

    test('allows showing custom server error messages per-field', async ({ page }) => {
      const control = page.getByLabel(/email/i);
      const message = page.getByText(/email is actually required server side/i);
      await checkControlMessageAssociation(control, message);
    });

    test('allows re-using client-side matchers for server errors', async ({ page }) => {
      const control = page.getByLabel(/pin/i);
      const message = page.getByText(/does not match the required pattern/);
      await checkControlMessageAssociation(control, message);
    });

    test('allows re-submitting the form with server errors', async ({ page }) => {
      await page.getByLabel(/email/i).focus();
      await page.getByLabel(/email/i).pressSequentially('john.doe@gmail.com');
      await page.getByLabel(/email/i).press('Enter');
      await expect(page.getByLabel(/email/i)).toBeFocused();
    });
  });
});

test.describe('Form controls in a form that is reset', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'form--canceled-reset');

    await page.getByLabel('Username').fill('taken');
    await page.getByRole('checkbox', { name: 'Checkbox' }).click();
    await page.getByRole('switch', { name: 'Switch' }).click();
    await page.getByRole('radio', { name: 'Two' }).click();
    await page.getByRole('combobox', { name: 'Select' }).click();
    await page.getByRole('option', { name: 'Banana' }).click();
    await page.getByRole('slider', { name: 'Slider' }).press('ArrowRight');
    await page.getByRole('textbox', { name: 'Number' }).fill('25');
    await page.getByRole('textbox', { name: 'Character 1 of 2' }).press('1');
    await page.getByRole('textbox', { name: 'Password', exact: true }).fill('secret');
    await page.getByRole('button', { name: 'Show' }).click();
    await expect(page.getByText('Username is taken')).toBeVisible();
  });

  function getFormData(page: Page) {
    return page.locator('form').evaluate((form: HTMLFormElement) => {
      return Object.fromEntries(new FormData(form)) as Record<string, string>;
    });
  }

  // This needs a real click. Browsers run microtasks between the `reset`
  // listeners in that case, which doesn't happen when a script resets the form.
  test('should keep their state when the reset is canceled', async ({ page }) => {
    const editedData = {
      username: 'taken',
      checkbox: 'on',
      switch: 'on',
      radio: 'Two',
      select: 'banana',
      slider: '51',
      number: '25',
      code: '1',
      password: 'secret',
    };
    expect(await getFormData(page)).toEqual(editedData);

    await page.getByRole('button', { name: 'Reset' }).click();
    // Wait for any work that is scheduled by the reset
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(await getFormData(page)).toEqual(editedData);
    await expect(page.getByRole('checkbox', { name: 'Checkbox' })).toBeChecked();
    await expect(page.getByRole('switch', { name: 'Switch' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Two' })).toBeChecked();
    await expect(page.getByRole('combobox', { name: 'Select' })).toHaveText(/Banana/);
    await expect(page.getByRole('slider', { name: 'Slider' })).toHaveAttribute(
      'aria-valuenow',
      '51',
    );
    await expect(page.getByRole('textbox', { name: 'Number' })).toHaveValue('25');
    await expect(page.getByRole('textbox', { name: 'Character 1 of 2' })).toHaveValue('1');
    await expect(page.getByRole('textbox', { name: 'Password', exact: true })).toHaveAttribute(
      'type',
      'text',
    );
    await expect(page.getByText('Username is taken')).toBeVisible();
  });

  test('should restore their default state when the reset is not canceled', async ({ page }) => {
    await page.getByLabel('Cancel reset').click();
    await page.getByRole('button', { name: 'Reset' }).click();

    await expect(page.getByRole('checkbox', { name: 'Checkbox' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Switch' })).not.toBeChecked();
    await expect(page.getByRole('radio', { name: 'One' })).toBeChecked();
    await expect(page.getByRole('combobox', { name: 'Select' })).toHaveText(/Apple/);
    await expect(page.getByRole('slider', { name: 'Slider' })).toHaveAttribute(
      'aria-valuenow',
      '50',
    );
    await expect(page.getByRole('textbox', { name: 'Number' })).toHaveValue('1');
    await expect(page.getByRole('textbox', { name: 'Character 1 of 2' })).toHaveValue('');
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'password');
    await expect(page.getByText('Username is taken')).toBeHidden();
    expect(await getFormData(page)).toEqual({
      username: '',
      radio: 'One',
      select: 'apple',
      slider: '50',
      number: '1',
      code: '',
      password: '',
    });
  });
});

test.describe('Form controls in a disabled fieldset', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'form--disabled-fieldset');
  });

  test('should skip every control outside of the legend when tabbing', async ({ page }) => {
    await page.getByLabel('Disable fieldset').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('checkbox', { name: /in legend/i })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Submit' })).toBeFocused();
  });

  test('should only respond to the pointer once the fieldset is enabled', async ({ page }) => {
    const select = page.getByRole('combobox', { name: 'Select' });
    const slider = page.getByRole('slider', { name: 'Slider' });
    const selectBox = (await select.boundingBox())!;
    const sliderBox = (await slider.boundingBox())!;
    const selectPosition = [
      selectBox.x + selectBox.width / 2,
      selectBox.y + selectBox.height / 2,
    ] as const;
    const trackPosition = [sliderBox.x - 20, sliderBox.y + sliderBox.height / 2] as const;

    await page.mouse.click(...trackPosition);
    await expect(slider).toHaveAttribute('aria-valuenow', '50');
    await page.mouse.click(...selectPosition);
    await expect(select).toHaveAttribute('aria-expanded', 'false');

    await page.getByLabel('Disable fieldset').click();
    await page.mouse.click(...trackPosition);
    await expect(slider).not.toHaveAttribute('aria-valuenow', '50');
    await page.mouse.click(...selectPosition);
    await expect(page.getByRole('listbox')).toBeVisible();
  });
});
