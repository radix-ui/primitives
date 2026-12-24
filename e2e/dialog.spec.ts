import { expect, test, type Locator, type Page } from '@playwright/test';
import { visitStory } from './helpers';

test.describe('Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--cypress');
  });

  async function shouldBeOpen(page: Page) {
    await expect(page.getByText('title', { exact: true })).toBeAttached();
  }
  async function shouldBeClosed(page: Page) {
    await expect(page.getByText('title', { exact: true })).toHaveCount(0);
  }
  async function shouldNotAllowOutsideInteraction(page: Page, action: 'realClick' | 'realTouch') {
    const countUp = page.getByLabel('count up');
    const count = await countUp.textContent();
    // Let Dialog's dismiss/pointer-events effects settle after opening.
    await page.waitForTimeout(150);
    if (action === 'realTouch') {
      await countUp.click({ force: true });
    } else {
      await countUp.tap({ force: true });
    }
    await expect(countUp).toHaveText(count ?? '');
  }
  async function shouldAllowOutsideInteraction(page: Page, action: 'realClick' | 'realTouch') {
    const countUp = page.getByLabel('count up');
    const count = await countUp.textContent();
    await page.waitForTimeout(150);
    if (action === 'realTouch') {
      await countUp.click({ force: true });
    } else {
      await countUp.tap({ force: true });
    }
    await expect(countUp).not.toHaveText(count ?? '');
  }

  test.describe('given a modal dialog', () => {
    test('can be open/closed with a keyboard', async ({ page }) => {
      // using keyboard on open/close buttons
      await page.getByText('open', { exact: true }).focus();
      await page.keyboard.press('Space');
      await shouldBeOpen(page);
      await expect(page.getByText('close', { exact: true })).toBeFocused();
      await page.keyboard.press('Space');
      await shouldBeClosed(page);
      await expect(page.getByText('open', { exact: true })).toBeFocused();

      // using keyboard on open button and close with escape
      await page.keyboard.press('Space');
      await shouldBeOpen(page);
      await page.keyboard.press('Escape');
      await shouldBeClosed(page);
    });

    test('can be open/closed with a pointer', async ({ page }) => {
      // using pointer on open/close buttons
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      await page.getByText('close', { exact: true }).click();
      await shouldBeClosed(page);
      await expect(page.getByText('open', { exact: true })).toBeFocused();

      // using mouse inside dialog, then on a button outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      await page.getByText('title', { exact: true }).click();
      await shouldBeOpen(page);
      await shouldNotAllowOutsideInteraction(page, 'realClick');
      await shouldBeClosed(page);

      // using touch on a button outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      await shouldNotAllowOutsideInteraction(page, 'realTouch');
      await shouldBeClosed(page);

      // using mouse on an input outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').click({ force: true });
      await expect(page.getByPlaceholder('name')).not.toBeFocused();
      await shouldBeClosed(page);

      // using touch on an input outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').tap({ force: true });
      await expect(page.getByPlaceholder('name')).not.toBeFocused();
      await shouldBeClosed(page);

      // turn on animation
      await page.getByLabel('animated').click();

      // using mouse on an input outside an animated dialog
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').click({ force: true });
      await expect(page.getByPlaceholder('name')).not.toBeFocused();
      await shouldBeClosed(page);

      // finally, ensure that pointer-events have been reset and interactions restored
      await shouldAllowOutsideInteraction(page, 'realClick');

      // using touch on an input outside an animated dialog
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').tap({ force: true });
      await expect(page.getByPlaceholder('name')).not.toBeFocused();
      await shouldBeClosed(page);

      // finally, ensure that pointer-events have been reset and interactions restored
      await shouldAllowOutsideInteraction(page, 'realTouch');
    });

    test('keeps focus trapped even if focused element is removed', async ({ page }) => {
      await page.getByText('open', { exact: true }).click();
      await expect(page.getByText('close', { exact: true })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByText('destroy me', { exact: true })).toBeFocused();
      await page.keyboard.press('Space');
      await page.keyboard.press('Tab');
      await expect(page.getByText('close', { exact: true })).toBeFocused();
    });

    // Regression test for https://github.com/radix-ui/primitives/issues/2436
    test('does not steal focus when an unfocused element is removed while focus moves', async ({
      page,
    }) => {
      await page.getByText('open', { exact: true }).click();
      await page.getByLabel('field with hint').click();
      await expect(page.getByText('hint', { exact: true })).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(page.getByText('hint', { exact: true })).toHaveCount(0);
      await expect(page.getByLabel('next field')).toBeFocused();
    });
  });

  test.describe('given a non-modal dialog', () => {
    test.beforeEach(async ({ page }) => {
      await page.getByLabel('modal').click();
    });

    test('can be open/closed with a keyboard', async ({ page }) => {
      // using keyboard on open/close buttons
      await page.getByText('open', { exact: true }).focus();
      await page.keyboard.press('Space');
      await shouldBeOpen(page);
      await expect(page.getByText('close', { exact: true })).toBeFocused();
      await page.keyboard.press('Space');
      await shouldBeClosed(page);
      await expect(page.getByText('open', { exact: true })).toBeFocused();

      // using keyboard on open button and close with escape
      await page.keyboard.press('Space');
      await shouldBeOpen(page);
      await page.keyboard.press('Escape');
      await shouldBeClosed(page);
    });

    test('can be open/closed with a pointer', async ({ page }) => {
      // using pointer on open/close buttons
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      await page.getByText('close', { exact: true }).click();
      await shouldBeClosed(page);
      await expect(page.getByText('open', { exact: true })).toBeFocused();

      // using mouse inside dialog, then on a button outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      await page.getByText('title', { exact: true }).click();
      await shouldBeOpen(page);
      await shouldAllowOutsideInteraction(page, 'realClick');
      await shouldBeClosed(page);

      // using touch on a button outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      await shouldAllowOutsideInteraction(page, 'realTouch');
      await shouldBeClosed(page);

      // using mouse on an input outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').click();
      await expect(page.getByPlaceholder('name')).toBeFocused();
      await shouldBeClosed(page);

      // using touch on an input outside
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').tap();
      await expect(page.getByPlaceholder('name')).toBeFocused();
      await shouldBeClosed(page);

      // turn on animation
      await page.getByLabel('animated').click();

      // using mouse on an input outside an animated dialog
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').click();
      await expect(page.getByPlaceholder('name')).toBeFocused();
      await shouldBeClosed(page);

      // finally, ensure that pointer-events have been reset and interactions restored
      await shouldAllowOutsideInteraction(page, 'realClick');

      // using touch on an input outside an animated dialog
      await page.getByText('open', { exact: true }).click();
      await shouldBeOpen(page);
      // Let Dialog's dismiss/pointer-events effects settle after opening.
      await page.waitForTimeout(150);
      await page.getByPlaceholder('name').tap();
      await expect(page.getByPlaceholder('name')).toBeFocused();
      await shouldBeClosed(page);

      // finally, ensure that pointer-events have been reset and interactions restored
      await shouldAllowOutsideInteraction(page, 'realTouch');
    });
  });
});

test('force-mounted Dialog hides the page only while open and preserves its content', async ({
  page,
}) => {
  await visitStory(page, 'dialog--forced-mount');

  await expect(page.getByRole('main')).toHaveText('Page content');
  const content = page.getByRole('dialog', { includeHidden: true });
  await expect(content).toBeAttached();
  await expect(content).toBeHidden();

  await page.getByRole('button', { name: 'open', exact: true }).click();
  await expect(page.getByRole('main')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('textbox', { name: 'Name' }).fill('Ada');

  await page.getByRole('button', { name: 'close', exact: true }).click();
  await expect(page.getByRole('main')).toHaveText('Page content');
  await expect(content).toBeAttached();
  await expect(content).toBeHidden();

  await page.getByRole('button', { name: 'open', exact: true }).click();
  await expect(page.getByRole('main')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada');
});

test.describe('Dialog with a nested DropdownMenu', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--with-dropdown-menu');
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4035
  test('dismissing the dropdown does not close the dialog', async ({ page }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-state')).toHaveText('open');

    // Open the nested dropdown menu.
    await page.getByText('open menu', { exact: true }).click();
    await expect(page.getByText('menu item', { exact: true })).toBeVisible();

    // Let Dialog's dismiss/pointer-events effects settle after opening.
    await page.waitForTimeout(150);

    // Click the dialog overlay outside the dropdown. While the modal dropdown
    // is open, the dialog content is `pointer-events: none`, so this mirrors a
    // user clicking "inside the dialog, outside the dropdown".
    await page.getByTestId('overlay').click({ position: { x: 5, y: 5 } });

    // The dropdown closes, but the dialog stays open.
    await expect(page.getByText('menu item', { exact: true })).toHaveCount(0);
    await expect(page.getByTestId('dialog-state')).toHaveText('open');
  });

  test('pressing Escape closes only the dropdown', async ({ page }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-state')).toHaveText('open');

    await page.getByText('open menu', { exact: true }).click();
    await expect(page.getByText('menu item', { exact: true })).toBeVisible();
    await page.waitForTimeout(150);

    await page.keyboard.press('Escape');

    await expect(page.getByText('menu item', { exact: true })).toHaveCount(0);
    await expect(page.getByTestId('dialog-state')).toHaveText('open');
  });
});

test.describe('Dialog extension overlay interactions', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--with-extension-overlay');
  });

  test('keeps the dialog open when interacting with a shadow tree inside the dialog', async ({
    page,
  }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-state')).toHaveText('open');

    const shadowButton = page.locator('[data-testid="inside-shadow-host"] button');
    await expect(shadowButton).toHaveText('inside shadow suggestion');
    await shadowButton.click();

    await expect(page.getByTestId('dialog-state')).toHaveText('open');
  });

  test('keeps the dialog open when an outside overlay stops later mouse events', async ({
    page,
  }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-state')).toHaveText('open');
    await page.getByText('Trigger overlay', { exact: true }).click();
    await expect(page.getByTestId('external-overlay')).toBeAttached();

    await page.getByTestId('external-overlay-button').click();

    await expect(page.getByTestId('dialog-state')).toHaveText('open');
  });

  test('closes the dialog when the overlay is tapped', async ({ page }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-state')).toHaveText('open');

    await page.touchscreen.tap(5, 5);

    await expect(page.getByTestId('dialog-state')).toHaveText('closed');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4385
test.describe('given a modal dialog inside a form with controls that shadow DOM properties', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--inside-form-with-shadowing-controls');
  });

  function getHiddenElements(page: Page) {
    return page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          '#storybook-root[aria-hidden="true"], #storybook-root [aria-hidden="true"]',
        ),
        (element) =>
          element.getAttribute('aria-label') ??
          element.getAttribute('data-testid') ??
          element.getAttribute('id') ??
          element.localName,
      ),
    );
  }

  test('opens without errors', async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));

    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('hides content outside the dialog from assistive technology', async ({ page }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();

    await expect
      .poll(() => getHiddenElements(page))
      .toEqual([
        'children',
        'firstElementChild',
        'nextElementSibling',
        'localName',
        // The trigger
        'button',
        'outside-content',
        // The form with `setAttribute` and `removeAttribute` controls
        'form',
      ]);
  });

  test('restores content outside the dialog when closed', async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));

    await page.getByText('open', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('dialog-content')).toHaveCount(0);

    await expect.poll(() => getHiddenElements(page)).toEqual([]);
    expect(await page.evaluate(() => document.querySelectorAll('[data-aria-hidden]').length)).toBe(
      0,
    );
    expect(errors).toEqual([]);
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4384
test.describe('given a modal dialog containing a popover that portals into an external container', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--nested-layers-in-external-container');
    await page.getByText('open dialog', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();
  });

  function isHidden(locator: Locator) {
    return locator.evaluate((element) => element.closest('[aria-hidden="true"]') !== null);
  }

  test('hides the external container when the dialog opens', async ({ page }) => {
    await expect.poll(() => isHidden(page.getByTestId('portal-host'))).toBe(true);
  });

  test('exposes the popover when it opens after the dialog', async ({ page }) => {
    await page.getByText('open popover', { exact: true }).click();
    const popoverContent = page.getByTestId('popover-content');
    await expect(popoverContent).toBeVisible();

    await expect.poll(() => isHidden(popoverContent)).toBe(false);
    await expect.poll(() => isHidden(page.getByTestId('portal-host-content'))).toBe(true);
  });

  test('hides the external container again once the popover closes', async ({ page }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByTestId('popover-content')).toHaveCount(0);
    await expect(page.getByTestId('dialog-content')).toBeVisible();
    await expect.poll(() => isHidden(page.getByTestId('portal-host'))).toBe(true);
  });

  test('restores the external container once the dialog closes', async ({ page }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('popover-content')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('dialog-content')).toHaveCount(0);

    await expect.poll(() => isHidden(page.getByTestId('portal-host'))).toBe(false);
    await expect.poll(() => isHidden(page.getByTestId('portal-host-content'))).toBe(false);
    expect(await page.evaluate(() => document.querySelectorAll('[data-aria-hidden]').length)).toBe(
      0,
    );
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4384
test.describe('given a modal dialog containing a select that portals into an external container', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--nested-layers-in-external-container');
    await page.getByText('open dialog', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();
  });

  function isHidden(locator: Locator) {
    return locator.evaluate((element) => element.closest('[aria-hidden="true"]') !== null);
  }

  test('exposes the select when it opens after the dialog', async ({ page }) => {
    await page.getByLabel('choose an option').click();
    const selectContent = page.getByTestId('select-content');
    await expect(selectContent).toBeVisible();

    await expect.poll(() => isHidden(selectContent)).toBe(false);
    await expect.poll(() => isHidden(page.getByTestId('portal-host-content'))).toBe(true);
  });

  test('hides the external container again once the select is dismissed', async ({ page }) => {
    await page.getByLabel('choose an option').click();
    await expect(page.getByTestId('select-content')).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByTestId('select-content')).toHaveCount(0);
    await expect(page.getByTestId('dialog-content')).toBeVisible();
    await expect.poll(() => isHidden(page.getByTestId('portal-host'))).toBe(true);
  });

  test('hides the external container again once an option is picked', async ({ page }) => {
    await page.getByLabel('choose an option').click();
    await expect(page.getByTestId('select-content')).toBeVisible();

    await page.getByRole('option', { name: 'last option' }).click();

    await expect(page.getByTestId('select-content')).toHaveCount(0);
    await expect(page.getByTestId('dialog-content')).toBeVisible();
    await expect.poll(() => isHidden(page.getByTestId('portal-host'))).toBe(true);
  });

  test('hides content added to the external container after the select closes', async ({
    page,
  }) => {
    await page.getByLabel('choose an option').click();
    await expect(page.getByTestId('select-content')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('select-content')).toHaveCount(0);

    await page.getByTestId('portal-host').evaluate((portalHost) => {
      const addedContent = document.createElement('p');
      addedContent.setAttribute('data-testid', 'added-content');
      portalHost.append(addedContent);
    });

    await expect.poll(() => isHidden(page.getByTestId('added-content'))).toBe(true);
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4390
test.describe('given a modal dialog containing a popover that portals into a shadow root container', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--nested-layer-in-shadow-root-container');
    await page.getByText('open dialog', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();
  });

  // `closest` stops at the shadow root, so walk up through shadow hosts
  function isHidden(locator: Locator) {
    return locator.evaluate((element) => {
      let node: Node | null = element;
      while (node) {
        if (node instanceof Element && node.getAttribute('aria-hidden') === 'true') {
          return true;
        }
        node = node instanceof ShadowRoot ? node.host : node.parentNode;
      }
      return false;
    });
  }

  test('hides the shadow host when the dialog opens', async ({ page }) => {
    await expect.poll(() => isHidden(page.getByTestId('shadow-host'))).toBe(true);
  });

  test('exposes the popover when it opens after the dialog', async ({ page }) => {
    await page.getByText('open popover', { exact: true }).click();
    const popoverContent = page.getByTestId('popover-content');
    await expect(popoverContent).toBeVisible();

    await expect.poll(() => isHidden(popoverContent)).toBe(false);
  });

  test('keeps hiding other content inside the shadow root when the popover opens', async ({
    page,
  }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();

    await expect.poll(() => isHidden(page.getByTestId('shadow-content'))).toBe(true);
  });

  test('keeps the live region inside the shadow root exposed after the popover closes', async ({
    page,
  }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();
    await expect.poll(() => isHidden(page.getByTestId('shadow-live-region'))).toBe(false);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('popover-content')).toHaveCount(0);

    await expect.poll(() => isHidden(page.getByTestId('shadow-live-region'))).toBe(false);
    await expect.poll(() => isHidden(page.getByTestId('shadow-content'))).toBe(true);
  });

  test('hides the popover while a select inside it is open in the same shadow root', async ({
    page,
  }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();

    await page.getByLabel('choose an option').click();
    await expect(page.getByTestId('select-content')).toBeVisible();

    await expect.poll(() => isHidden(page.getByTestId('popover-content'))).toBe(true);
    await expect.poll(() => isHidden(page.getByTestId('select-content'))).toBe(false);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('select-content')).toHaveCount(0);

    await expect.poll(() => isHidden(page.getByTestId('popover-content'))).toBe(false);
  });

  test('hides the popover container again once the popover closes', async ({ page }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByTestId('popover-content')).toHaveCount(0);
    await expect(page.getByTestId('dialog-content')).toBeVisible();
    await expect.poll(() => isHidden(page.getByTestId('shadow-portal-host'))).toBe(true);
  });

  test('restores the shadow host once the dialog closes', async ({ page }) => {
    await page.getByText('open popover', { exact: true }).click();
    await expect(page.getByTestId('popover-content')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('popover-content')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('dialog-content')).toHaveCount(0);

    await expect.poll(() => isHidden(page.getByTestId('shadow-host'))).toBe(false);
    await expect.poll(() => isHidden(page.getByTestId('shadow-content'))).toBe(false);
    expect(await page.evaluate(() => document.querySelectorAll('[data-aria-hidden]').length)).toBe(
      0,
    );
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4380,
// https://github.com/radix-ui/primitives/issues/4382 and
// https://github.com/radix-ui/primitives/issues/4383
test.describe('given a modal dialog that opens along with a nested layer', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--nested-layer-opening-with-dialog');
  });

  async function isFocusInsideNestedContent(page: Page) {
    return page
      .getByTestId('nested-content')
      .evaluate((content) => content.contains(content.ownerDocument.activeElement));
  }

  for (const layer of ['popover', 'modal popover', 'dropdown menu', 'select']) {
    for (const fromEffect of [false, true]) {
      const buttonName = `open dialog with ${layer}${fromEffect ? ' from effect' : ''}`;

      test.describe(`when opening the ${layer}${fromEffect ? ' from an effect' : ' in the same update'}`, () => {
        test.beforeEach(async ({ page }) => {
          await page.getByRole('button', { name: buttonName, exact: true }).click();
          await expect(page.getByTestId('dialog-content')).toBeVisible();
        });

        test('keeps the nested layer open and focused', async ({ page }) => {
          // Let any outside focus or dismissal from opening settle
          await page.waitForTimeout(150);

          await expect(page.getByTestId('nested-content')).toBeVisible();
          await expect.poll(() => isFocusInsideNestedContent(page)).toBe(true);
        });

        test('lets the nested layer receive pointer input', async ({ page }) => {
          const content = page.getByTestId('nested-content');
          await expect(content).toBeVisible();

          await expect
            .poll(() => content.evaluate((element) => getComputedStyle(element).pointerEvents))
            .not.toBe('none');
        });

        test('exposes the nested layer to assistive technology', async ({ page }) => {
          const content = page.getByTestId('nested-content');
          await expect(content).toBeVisible();

          await expect
            .poll(() =>
              content.evaluate((element) => element.closest('[aria-hidden="true"]') === null),
            )
            .toBe(true);
        });

        if (layer !== 'popover') {
          test('keeps focus in the nested layer on Tab', async ({ page }) => {
            await expect.poll(() => isFocusInsideNestedContent(page)).toBe(true);

            await page.keyboard.press('Tab');
            expect(await isFocusInsideNestedContent(page)).toBe(true);
            await page.keyboard.press('Shift+Tab');
            expect(await isFocusInsideNestedContent(page)).toBe(true);
          });
        }
      });
    }
  }
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3353
test.describe('given a modal dialog inside a shadow root', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'dialog--in-shadow-root');
    await page.getByText('open dialog', { exact: true }).click();
    await expect(page.getByTestId('dialog-content')).toBeVisible();
  });

  test('focuses the first field when the dialog opens', async ({ page }) => {
    await expect(page.getByLabel('Name')).toBeFocused();
  });

  test('wraps focus to the first field on tab from the last element', async ({ page }) => {
    await page.getByText('close dialog', { exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Name')).toBeFocused();
  });

  test('wraps focus to the last element on shift+tab from the first field', async ({ page }) => {
    await expect(page.getByLabel('Name')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('close dialog', { exact: true })).toBeFocused();
  });

  test('moves focus back into the dialog when it moves to an outside element', async ({ page }) => {
    await page.getByText('open dialog', { exact: true }).focus();
    await expect(page.getByLabel('Name')).toBeFocused();
  });

  test('returns focus to the trigger when the dialog closes', async ({ page }) => {
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('dialog-content')).toHaveCount(0);
    await expect(page.getByText('open dialog', { exact: true })).toBeFocused();
  });
});
