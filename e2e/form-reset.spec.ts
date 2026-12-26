import { expect, test } from '@playwright/test';
import { visitStory } from './helpers';

test.describe('Canceled form reset', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'checkbox--canceled-reset');
    await page.getByLabel('Native').fill('changed');
    await page.getByRole('checkbox', { name: 'Controlled checkbox', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Uncontrolled checkbox' }).click();
    await expect(page.getByLabel('Changes')).toHaveText('1');
  });

  test('preserves React state, callbacks and FormData when a real reset click is canceled', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByLabel('Native')).toHaveValue('changed');
    await expect(
      page.getByRole('checkbox', { name: 'Controlled checkbox', exact: true }),
    ).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Uncontrolled checkbox' })).toBeChecked();
    await expect(page.getByLabel('Changes')).toHaveText('1');
    await expect(page.getByLabel('Submitted values')).toHaveText(
      '{"native":"changed","controlled":"on","uncontrolled":"on"}',
    );
  });

  test('still resets controls when a real reset click is not canceled', async ({ page }) => {
    await page.getByLabel('Cancel reset').uncheck();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'Controlled checkbox', exact: true }),
    ).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Uncontrolled checkbox' })).not.toBeChecked();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByLabel('Native')).toHaveValue('initial');
    await expect(page.getByLabel('Changes')).toHaveText('2');
    await expect(page.getByLabel('Submitted values')).toHaveText('{"native":"initial"}');
  });

  test('preserves the form data when a canceled scripted reset is immediately followed by submit', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Reset and submit' }).click();
    await expect(page.getByLabel('Submitted values')).toHaveText(
      '{"native":"changed","controlled":"on","uncontrolled":"on"}',
    );
    await expect(page.getByLabel('Changes')).toHaveText('1');
  });

  test('submits the defaults when a normal scripted reset is immediately followed by submit', async ({
    page,
  }) => {
    await page.getByLabel('Cancel reset').uncheck();
    await page.getByRole('button', { name: 'Reset and submit' }).click();
    await expect(page.getByLabel('Submitted values')).toHaveText('{"native":"initial"}');
    await expect(page.getByLabel('Changes')).toHaveText('2');
  });
});
