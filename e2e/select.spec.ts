import { expect, test } from '@playwright/test';
import { touchSwipe, visitStory } from './helpers';

test.describe('Select', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--cypress');
  });

  test('aligns the selected item with the trigger under CSS zoom', async ({ page }) => {
    await page.addStyleTag({ content: 'body { zoom: 0.9; } #storybook-root { padding: 150px; }' });
    const trigger = page.getByLabel(/choose a size/);
    const value = await trigger.getByText('Medium').boundingBox();
    await trigger.click();
    const item = await page
      .getByRole('option', { name: 'Medium' })
      .getByText('Medium')
      .boundingBox();

    expect(Math.abs(item!.x - value!.x)).toBeLessThan(2);
    expect(Math.abs(item!.y + item!.height / 2 - (value!.y + value!.height / 2))).toBeLessThan(2);
  });

  test('aligns the selected item under nested CSS zoom without currentCSSZoom', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Element.prototype, 'currentCSSZoom', {
        value: undefined,
        configurable: true,
      });
    });
    await visitStory(page, 'select--cypress');
    await page.addStyleTag({
      content: 'html { zoom: 1.2; } body { zoom: 1.25; } #storybook-root { padding: 150px; }',
    });
    const trigger = page.getByLabel(/choose a size/);
    const value = await trigger.getByText('Medium').boundingBox();
    await trigger.click();
    const item = await page
      .getByRole('option', { name: 'Medium' })
      .getByText('Medium')
      .boundingBox();

    expect(Math.abs(item!.x - value!.x)).toBeLessThan(2);
    expect(Math.abs(item!.y + item!.height / 2 - (value!.y + value!.height / 2))).toBeLessThan(2);
  });

  test('aligns the last item with scroll buttons under CSS zoom', async ({ page }) => {
    await visitStory(page, 'select--position');
    await page.addStyleTag({ content: 'body { zoom: 1.25; }' });
    const trigger = page.getByLabel(/choose an item/i).first();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.getByRole('option', { name: 'item 50' }).scrollIntoViewIfNeeded();
    await page.getByRole('option', { name: 'item 50' }).click();
    await expect(trigger).toContainText('item 50');

    const value = await trigger.getByText('item 50').boundingBox();
    await trigger.click();
    await expect(page.getByRole('listbox')).toBeVisible();
    const item = await page
      .getByRole('option', { name: 'item 50' })
      .getByText('item 50')
      .boundingBox();

    expect(Math.abs(item!.x - value!.x)).toBeLessThan(2);
    expect(Math.abs(item!.y + item!.height / 2 - (value!.y + value!.height / 2))).toBeLessThan(2);
    await expect(page.getByRole('listbox').getByText('▼')).toHaveCount(0);
  });

  test('keeps the scroll position when a scroll button reappears', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 400 });
    await visitStory(page, 'select--position');
    await page.addStyleTag({ content: '[role="listbox"] { row-gap: 4px; }' });
    const trigger = page.getByLabel(/choose an item/i).first();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.press('Enter');
    const listbox = page.getByRole('listbox');
    const viewport = listbox.locator('[data-radix-select-viewport]');
    await expect(listbox.getByRole('option', { name: 'item 25' })).toBeFocused();

    await viewport.evaluate((el) => el.scrollTo(0, 0));
    await expect(listbox.getByText('▲')).toHaveCount(0);
    await viewport.evaluate((el) => el.scrollBy(0, 10));
    await expect(listbox.getByText('▲')).toBeVisible();
    await expect(viewport).toHaveJSProperty('scrollTop', 10);

    // Moving focus with the keyboard should still reveal the entire next item.
    await viewport.evaluate((el) => el.scrollTo(0, 0));
    await expect(listbox.getByText('▲')).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    await expect(listbox.getByText('▲')).toBeVisible();
    const nextItem = listbox.getByRole('option', { name: 'item 26' });
    await expect(nextItem).toBeFocused();
    await expect(nextItem).toBeInViewport({ ratio: 1 });
  });

  test('stays closed when Space is pressed during a typeahead search', async ({ page }) => {
    const trigger = page.getByLabel(/choose a size/);
    await trigger.focus();
    await page.keyboard.press('l');
    await page.keyboard.press('Space');

    await expect(trigger).toContainText('Large');
    await expect(page.getByRole('listbox')).toBeHidden();
  });

  test('focuses the trigger without opening when its label is clicked', async ({ page }) => {
    const trigger = page.getByLabel(/choose a size/);
    await page.getByText('choose a size:').click({ position: { x: 5, y: 5 } });

    await expect(trigger).toBeFocused();
    await expect(page.getByRole('listbox')).toBeHidden();

    await trigger.click();
    await expect(page.getByRole('listbox')).toBeVisible();
  });

  test.describe('given a select inside a form', () => {
    test('should submit and react to changes', async ({ page }) => {
      // submit without change
      await page.getByText('buy', { exact: true }).click();
      await expect(page.getByText(/t-shirt size/)).toContainText('size M');

      // react to changes
      await page.getByLabel(/choose a size/).click();
      await page.getByRole('option', { name: /small/i }).click();
      await expect(page.getByText(/t-shirt size/)).toContainText('size S');
    });
  });

  test.describe('given a select with no value', () => {
    test('should display the placeholder', async ({ page }) => {
      await expect(page.getByText('…', { exact: true })).toBeAttached();
    });

    test('can be reset to the placeholder', async ({ page }) => {
      const modelTrigger = page.getByLabel(/choose a model/);
      await modelTrigger.click();
      await page.getByRole('option', { name: /model x/i }).click();
      await expect(page.getByRole('listbox')).toHaveCount(0);
      await expect(modelTrigger).toContainText('Model X');
      await page.getByText('unset', { exact: true }).click();
      await expect(modelTrigger).toContainText('…');
      await expect(modelTrigger).not.toContainText('Model X');
    });

    test('submits an empty value after being reset to the placeholder', async ({ page }) => {
      await page.getByLabel(/choose a model/).click();
      await page.getByRole('option', { name: /model x/i }).click();
      await page.getByText('unset', { exact: true }).click();
      await page.getByText('submit model', { exact: true }).click();
      await expect(page.getByText('Submitted model: empty', { exact: true })).toBeAttached();
    });
  });

  test.describe('given an open select whose value changes externally', () => {
    test('keeps the positioned content stable', async ({ page }) => {
      const colorTrigger = page.getByLabel(/choose an open color/);
      await colorTrigger.click();
      const listbox = page.getByRole('listbox');
      const before = await listbox.evaluate((el) => {
        const rect = el.parentElement!.getBoundingClientRect();
        return { left: rect.left, top: rect.top };
      });

      await page.getByText('toggle open color value', { exact: true }).evaluate((el) => {
        (el as HTMLElement).click();
      });

      await expect(listbox).toBeAttached();
      await expect(colorTrigger).toContainText('Pick a color');
      const after = await listbox.evaluate((el) => {
        const rect = el.parentElement!.getBoundingClientRect();
        return { left: rect.left, top: rect.top };
      });

      expect(Math.abs(after.left - before.left)).toBeLessThan(1);
      expect(Math.abs(after.top - before.top)).toBeLessThan(1);
    });
  });
});

test.describe('Select extension overlay interactions', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--with-extension-overlay');
  });

  test('closes when an external overlay stops later mouse events', async ({ page }) => {
    await page.getByText('Trigger overlay', { exact: true }).click();
    await expect(page.getByTestId('external-overlay')).toBeAttached();
    await page.getByText(/choose a number/i).click();
    await expect(page.getByRole('listbox')).toBeAttached();

    await page.getByTestId('external-overlay-button').click();

    await expect(page.getByRole('listbox')).toHaveCount(0);
  });
});

test.describe('Select with a scroll area', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--with-scroll-area');
    await page.getByRole('combobox').click();
    const blueberry = page.getByRole('option', { name: 'Blueberry' });
    await blueberry.hover();
    await expect(blueberry).toBeFocused();
  });

  test('highlights the item scrolled under a stationary mouse', async ({ page }) => {
    // Scroll three items without moving the mouse.
    await page.mouse.wheel(0, 75);
    const mango = page.getByRole('option', { name: 'Mango' });
    await expect(mango).toBeFocused();
    await expect(mango).toHaveAttribute('data-highlighted', '');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox')).toContainText('Mango');
  });

  test('keeps keyboard focus when the list scrolls under the mouse', async ({ page }) => {
    await page.keyboard.press('End');
    const kiwi = page.getByRole('option', { name: 'Kiwi' });
    await expect(kiwi).toBeInViewport({ ratio: 1 });
    await expect(kiwi).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox')).toContainText('Kiwi');
  });
});

test.describe('Select pointer cancellation (#3146)', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--with-extension-overlay');
  });

  test('closes on release of an outside press, not on press', async ({ page }) => {
    await page.getByRole('combobox').click();
    await expect(page.getByRole('listbox')).toBeVisible();

    await page.mouse.move(900, 600);
    await page.mouse.down();
    await expect(page.getByTestId('select-state')).toHaveText('open');
    await expect(page.getByRole('listbox')).toBeVisible();

    await page.mouse.up();
    await expect(page.getByTestId('select-state')).toHaveText('closed');
    await expect(page.getByRole('listbox')).toHaveCount(0);
  });

  test('stays open without selecting when an outside press is released inside', async ({
    page,
  }) => {
    await page.getByRole('combobox').click();
    const option = page.getByRole('option', { name: 'One' });
    await expect(option).toBeVisible();

    await page.mouse.move(900, 600);
    await page.mouse.down();
    await option.hover();
    await page.mouse.up();

    await expect(page.getByTestId('select-state')).toHaveText('open');
    await expect(page.getByRole('combobox', { includeHidden: true })).toContainText('Two');
  });

  test('stays open without selecting when an outside touch is released inside', async ({
    page,
  }) => {
    await page.getByRole('combobox').click();
    const option = page.getByRole('option', { name: 'One' });
    await expect(option).toBeVisible();
    const box = (await option.boundingBox())!;
    const inside = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const outside = { x: 900, y: 600 };

    // Real touch input, so the browser applies implicit pointer capture to the press target.
    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [outside],
      });
      const steps = 6;
      for (let step = 1; step <= steps; step += 1) {
        const progress = step / steps;
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            {
              x: outside.x + (inside.x - outside.x) * progress,
              y: outside.y + (inside.y - outside.y) * progress,
            },
          ],
        });
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await client.detach();
    }

    await expect(page.getByTestId('select-state')).toHaveText('open');
    await expect(page.getByRole('combobox', { includeHidden: true })).toContainText('Two');
  });

  test('closes on release of an outside touch', async ({ page }) => {
    await page.getByRole('combobox').click();
    await expect(page.getByRole('listbox')).toBeVisible();

    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: 900, y: 600 }],
      });
      await expect(page.getByTestId('select-state')).toHaveText('open');
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await client.detach();
    }

    await expect(page.getByTestId('select-state')).toHaveText('closed');
  });

  test('stays open without selecting when an outside pen press is released inside', async ({
    page,
  }) => {
    await page.getByRole('combobox').click();
    const option = page.getByRole('option', { name: 'One' });
    await expect(option).toBeVisible();
    const box = (await option.boundingBox())!;
    const inside = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const outside = { x: 900, y: 600 };

    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        buttons: 1,
        clickCount: 1,
        pointerType: 'pen',
        ...outside,
      });
      await client.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        button: 'left',
        buttons: 1,
        pointerType: 'pen',
        ...inside,
      });
      await client.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        clickCount: 1,
        pointerType: 'pen',
        ...inside,
      });
    } finally {
      await client.detach();
    }

    await expect(page.getByTestId('select-state')).toHaveText('open');
    await expect(page.getByRole('combobox', { includeHidden: true })).toContainText('Two');
  });

  test('closes on release of an outside pen press', async ({ page }) => {
    await page.getByRole('combobox').click();
    await expect(page.getByRole('listbox')).toBeVisible();

    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        buttons: 1,
        clickCount: 1,
        pointerType: 'pen',
        x: 900,
        y: 600,
      });
      await expect(page.getByTestId('select-state')).toHaveText('open');
      await client.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        clickCount: 1,
        pointerType: 'pen',
        x: 900,
        y: 600,
      });
    } finally {
      await client.detach();
    }

    await expect(page.getByTestId('select-state')).toHaveText('closed');
  });

  test('still selects with a press, drag and release from the trigger', async ({ page }) => {
    await page.getByRole('combobox').hover();
    await page.mouse.down();
    const option = page.getByRole('option', { name: 'Three' });
    await expect(option).toBeVisible();
    await option.hover();
    await page.mouse.up();

    await expect(page.getByTestId('select-state')).toHaveText('closed');
    await expect(page.getByRole('combobox')).toContainText('Three');
  });
});

test.describe('Select nested in Dialog', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--dismisses-only-select-inside-dialog');
  });

  test('dismisses only the select when clicking inside dialog outside select', async ({ page }) => {
    await page.getByText('Open dialog', { exact: true }).click();
    await page.getByRole('combobox', { name: /choose a value/i }).click();

    await expect(page.getByText('Dialog with nested select', { exact: true })).toBeVisible();
    await expect(page.getByText('dialog: open | select: open', { exact: true })).toBeVisible();

    await page.getByText('Dialog with nested select', { exact: true }).click({ force: true });

    await expect(page.getByText('Dialog with nested select', { exact: true })).toBeVisible();
    await expect(page.getByText('dialog: open | select: closed', { exact: true })).toBeVisible();
    await expect(page.getByRole('option', { name: 'One' })).toHaveCount(0);
  });
});

test.describe('Select nested in Popover', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--dismisses-only-select-in-popover');
  });

  test('dismisses only the open select when clicking another select trigger', async ({ page }) => {
    await page.getByText('Open popover', { exact: true }).click();
    await page.getByTestId('first-trigger').click();

    await expect(
      page.getByText('popover: open | first: open | second: closed', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('option', { name: 'One' })).toBeAttached();

    // Clicking the second trigger while the first select is open should close
    // the first select but keep the popover open.
    await page.getByTestId('second-trigger').click({ force: true });

    await expect(page.getByText(/^popover: open/)).toBeVisible();
    await expect(page.getByRole('option', { name: 'One' })).toHaveCount(0);
  });
});

test.describe('Select (shadow DOM)', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--cypress-shadow-dom');
  });

  test.describe('given a select with a shadow DOM portal', () => {
    test('should remain open after touch-scrolling and allow item selection', async ({ page }) => {
      const host = page.locator('.shadow-host');

      // open select with a touch event
      await host.getByLabel(/pick a food/i).tap();

      // wait for the content to be open and settled before interacting with it
      await expect(host.getByRole('listbox')).toBeVisible();

      // trigger a touch scroll, triggering the pointer move event and ensuring
      // we do not preventDefault on the upcoming pointer up event
      await touchSwipe(page, host.locator('[data-radix-select-viewport]'), 'toTop', 30);

      // assert the select content is still open after swiping
      await expect(host.getByRole('listbox')).toBeAttached();

      // Select an item after scrolling, ensuring it is scrolled into view and
      // visible so the touch reliably lands within the constrained viewport.
      const option = host.getByRole('option', { name: /Grapes/i });
      await option.scrollIntoViewIfNeeded();
      await expect(option).toBeVisible();

      // Retry until the option reports the same position on two consecutive
      // checks, i.e. any residual swipe momentum / scroll-into-view adjustment
      // has settled. Otherwise the row can shift by a few pixels between
      // computing the tap coordinates and dispatching the touch, landing it on
      // a neighbouring option.
      let previousTop = Number.NaN;
      await expect
        .poll(async () => {
          const box = await option.boundingBox();
          const currentTop = box?.y ?? Number.NaN;
          const isStable = currentTop === previousTop;
          previousTop = currentTop;
          return isStable;
        })
        .toBe(true);
      await option.tap();

      // selecting an item should close the content, which confirms the
      // selection registered before we assert on the bound value
      await expect(host.getByRole('listbox')).toHaveCount(0);

      // assert the select value has been updated.
      await expect(host.getByText('food: grapes')).toBeVisible();
    });
  });
});

test.describe('Select touch dismissal', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'select--with-scroll-area');
  });

  test('stays closed when a touch that starts on the trigger becomes a swipe', async ({ page }) => {
    const trigger = page.getByRole('combobox');

    await touchSwipe(page, trigger, 'toTop', 60);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('listbox')).toHaveCount(0);

    // A tap still opens the select after the swipe.
    await trigger.tap();
    await expect(page.getByRole('listbox')).toBeVisible();
  });

  test('closes and stays closed on a second tap over the trigger', async ({ page }) => {
    const trigger = page.getByRole('combobox');
    const box = (await trigger.boundingBox())!;

    // First tap opens the select.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('listbox')).toBeVisible();

    // Second tap over the trigger closes the select and does not reopen it.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('closes and stays closed when the second tap lands elsewhere on the trigger with slight movement', async ({
    page,
  }) => {
    const trigger = page.getByRole('combobox');
    const box = (await trigger.boundingBox())!;

    // First tap on the left side of the trigger opens the select.
    await page.touchscreen.tap(box.x + 8, box.y + box.height / 2);
    await expect(page.getByRole('listbox')).toBeVisible();

    // Second tap on the right side (>10px away) with a 1px finger jitter.
    const secondX = box.x + box.width - 8;
    const secondY = box.y + box.height / 2;
    const client = await page.context().newCDPSession(page);
    try {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: secondX, y: secondY }],
      });
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: secondX + 1, y: secondY }],
      });
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    } finally {
      await client.detach();
    }

    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
