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

for (const layout of ['next to the list', 'in a wrapper']) {
  for (const direction of ['left-to-right', 'right-to-left']) {
    test(`a viewport ${layout} knows the position of the active trigger, ${direction}`, async ({
      page,
    }) => {
      await visitStory(page, 'navigationmenu--viewport-below-trigger');
      await page.getByLabel('Wrap viewport').setChecked(layout === 'in a wrapper');
      await page.getByLabel('Right-to-left').setChecked(direction === 'right-to-left');

      const viewport = page.getByTestId('viewport');
      const largestError = async (trigger: Locator) =>
        viewport.evaluate(
          (viewport: HTMLElement, trigger) => {
            const container = viewport.offsetParent!;
            const origin = container.getBoundingClientRect();
            const rect = trigger!.getBoundingClientRect();
            const errorOf = (name: string, expected: number) => {
              const property = `--radix-navigation-menu-trigger-${name}`;
              const actual = getComputedStyle(viewport).getPropertyValue(property);
              return Math.abs(parseFloat(actual) - expected);
            };
            return Math.max(
              errorOf('left', rect.left - origin.left - container.clientLeft),
              errorOf('top', rect.top - origin.top - container.clientTop),
              errorOf('width', rect.width),
              errorOf('height', rect.height),
            );
          },
          await trigger.elementHandle(),
        );

      // Not with the mouse: its move opens the item, and then the click closes it
      const products = page.getByRole('button', { name: 'Products' });
      await products.press('Enter');
      expect(await largestError(products)).toBeLessThan(1);

      const company = page.getByRole('button', { name: 'Company' });
      await company.press('Enter');
      expect(await largestError(company)).toBeLessThan(1);

      // The observers also measure when they start, so wait for the end of the size transition
      await expect.poll(async () => (await viewport.boundingBox())!.width).toBe(120);
      const { x } = (await company.boundingBox())!;
      await page.setViewportSize({ width: 1200, height: 768 });
      await expect.poll(async () => (await company.boundingBox())!.x).not.toBeCloseTo(x, 0);
      await expect.poll(() => largestError(company)).toBeLessThan(1);

      await products.evaluate((node) => (node.style.paddingInline = '40px'));
      await expect.poll(() => largestError(company)).toBeLessThan(1);

      await company.evaluate((node) => (node.style.padding = '20px 30px'));
      await expect.poll(() => largestError(company)).toBeLessThan(1);

      await viewport.evaluate((node: HTMLElement) => {
        (node.offsetParent as HTMLElement).style.width = '600px';
      });
      await expect.poll(() => largestError(company)).toBeLessThan(1);
    });
  }
}

test('a position: fixed viewport tracks the active trigger across window scroll', async ({
  page,
}) => {
  await visitStory(page, 'navigationmenu--viewport-below-trigger');
  await page.getByLabel('Fixed viewport').setChecked(true);
  await page.evaluate(() => {
    document.body.style.minHeight = '2000px';
  });

  const viewport = page.getByTestId('viewport');
  const largestFixedError = async (trigger: Locator) =>
    viewport.evaluate(
      (viewport: HTMLElement, trigger) => {
        const rect = trigger!.getBoundingClientRect();
        const errorOf = (name: string, expected: number) => {
          const property = `--radix-navigation-menu-trigger-${name}`;
          const actual = getComputedStyle(viewport).getPropertyValue(property);
          return Math.abs(parseFloat(actual) - expected);
        };
        return Math.max(
          errorOf('left', rect.left),
          errorOf('top', rect.top),
          errorOf('width', rect.width),
          errorOf('height', rect.height),
        );
      },
      await trigger.elementHandle(),
    );

  const products = page.getByRole('button', { name: 'Products' });
  await products.press('Enter');
  await expect.poll(() => largestFixedError(products)).toBeLessThan(1);

  await page.evaluate(() => window.scrollTo(0, 120));
  await expect.poll(() => largestFixedError(products)).toBeLessThan(1);
});

test('a portaled viewport tracks the active trigger inside a position: fixed header across window scroll', async ({
  page,
}) => {
  await visitStory(page, 'navigationmenu--viewport-below-trigger');
  await page.getByLabel('Portal viewport').setChecked(true);
  await page.evaluate(() => {
    document.body.style.minHeight = '2000px';
    const nav = document.querySelector('nav')!;
    nav.style.position = 'fixed';
    nav.style.top = '0';
    nav.style.left = '0';
    nav.style.right = '0';
  });

  const viewport = page.getByTestId('viewport');
  const largestPortaledError = async (trigger: Locator) =>
    viewport.evaluate(
      (viewport: HTMLElement, trigger) => {
        const rect = trigger!.getBoundingClientRect();
        const errorOf = (name: string, expected: number) => {
          const property = `--radix-navigation-menu-trigger-${name}`;
          const actual = getComputedStyle(viewport).getPropertyValue(property);
          return Math.abs(parseFloat(actual) - expected);
        };
        return Math.max(
          errorOf('left', rect.left + window.scrollX),
          errorOf('top', rect.top + window.scrollY),
          errorOf('width', rect.width),
          errorOf('height', rect.height),
        );
      },
      await trigger.elementHandle(),
    );

  const company = page.getByRole('button', { name: 'Company' });
  await company.press('Enter');
  await expect.poll(() => largestPortaledError(company)).toBeLessThan(1);

  await page.evaluate(() => window.scrollTo(0, 300));
  await expect.poll(() => largestPortaledError(company)).toBeLessThan(1);
});
