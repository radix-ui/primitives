import { expect, test, type Locator } from '@playwright/test';
import { visitStory } from './helpers';

for (const orientation of ['horizontal', 'vertical']) {
  test(`the ${orientation} indicator follows the active trigger when a sibling resizes`, async ({
    page,
  }) => {
    await visitStory(page, 'navigationmenu--resizing-items');
    const menu = page.locator(`nav[data-orientation="${orientation}"]`);
    const trigger = menu.getByRole('button', { name: 'Products' });
    const indicator = menu.getByTestId('indicator');
    const axis = orientation === 'horizontal' ? 'x' : 'y';

    const position = (locator: Locator) =>
      locator.evaluate((node, axis: 'x' | 'y') => node.getBoundingClientRect()[axis], axis);

    await expect(indicator).toBeVisible();
    const start = await position(trigger);
    await expect.poll(() => position(indicator)).toBeCloseTo(start, 0);

    await page.getByRole('button', { name: 'Toggle first item size' }).click();
    const end = await position(trigger);
    expect(end).toBeGreaterThan(start);
    await expect.poll(() => position(indicator)).toBeCloseTo(end, 0);
  });
}
