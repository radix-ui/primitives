import { expect, test } from '@playwright/test';
import { visitStory } from './helpers';

test.describe('Popover', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--with-extension-overlay');
  });

  test('keeps the popover open when an external overlay stops later mouse events', async ({
    page,
  }) => {
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('close', { exact: true })).toBeVisible();
    await page.getByText('Trigger overlay', { exact: true }).click();
    await expect(page.getByTestId('external-overlay')).toBeAttached();

    await page.getByTestId('external-overlay-button').click();

    await expect(page.getByText('close', { exact: true })).toBeVisible();
  });
});

test.describe('given a non-modal popover that does not loop focus', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('tabbing out of the last item focuses the element after the trigger', async ({ page }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByText('close', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('shift-tabbing out of the first item focuses the trigger', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('open', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('tabbing from the trigger moves focus back into the popover', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('open', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('clicking the trigger closes the popover', async ({ page }) => {
    const trigger = page.getByText('open', { exact: true });

    await trigger.click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('given a non-modal popover that does not loop focus and stays open', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order');
    await page.getByLabel('Prevent default onInteractOutside').check();
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByText('after', { exact: true })).toBeFocused();
  });

  test('tabbing on from the element after the trigger skips the popover', async ({ page }) => {
    // Focus leaves the page before wrapping back to the start of the document
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    await expect(page.getByLabel('Prevent default onInteractOutside')).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('shift-tabbing back from the element after the trigger focuses the last item', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('close', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover that does not loop focus and ends with a radio group', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-radio-group');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('tabbing out of the checked radio focuses the element after the trigger', async ({
    page,
  }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('medium')).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('tabbing out of an unchecked trailing radio focuses the element after the trigger', async ({
    page,
  }) => {
    await page.getByLabel('large').evaluate((element: HTMLInputElement) => element.focus());
    await expect(page.getByLabel('large')).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('given a non-modal popover with a radio group whose trigger is first on the page', () => {
  test('shift-tabbing past the trigger does not reach the unchecked radios', async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-radio-group');
    await page
      .getByText('before', { exact: true })
      .evaluate((element: HTMLButtonElement) => (element.disabled = true));
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('open', { exact: true })).toBeFocused();

    // Leaves the page, then comes back in from the end of it
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover with a button between radios in one group', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-split-radio-group');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByLabel('small')).toBeFocused();
  });

  test('tabbing from the first radio focuses the button between the radios', async ({ page }) => {
    await page.keyboard.press('Tab');

    await expect(page.getByText('middle', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test.describe('given a non-modal popover that starts with a checked radio group', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-radio-group-at-start');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByLabel('medium')).toBeFocused();
  });

  test('shift-tabbing from the autofocused radio focuses the trigger', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('open', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  // Not covered by the unit tests, since `user-event` leaves the radio group here
  test('shift-tabbing from a radio after the checked radio focuses the checked radio', async ({
    page,
  }) => {
    await page.getByLabel('small').check();
    await page.getByLabel('medium').evaluate((element: HTMLInputElement) => element.focus());
    await expect(page.getByLabel('medium')).toBeFocused();

    await page.keyboard.press('Shift+Tab');

    await expect(page.getByLabel('small')).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test.describe('given a non-modal popover that does not loop focus and starts with a radio group', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-roving-focus-group');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByRole('radio', { name: 'medium' })).toBeFocused();
  });

  test('shift-tabbing out of the checked radio focuses the trigger', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('open', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test.describe('given a non-modal popover that does not loop focus and ends with media controls', () => {
  test.beforeEach(async ({ page }) => {
    // The story loads a real clip for manual testing. The tab order through the
    // controls does not depend on that file, so the request is stubbed here.
    await page.route('**/*.mp3', (route) => route.abort());
    await visitStory(page, 'popover--non-modal-tab-order-media');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByLabel('clip')).toBeFocused();
  });

  test('tabbing through the media controls focuses the element after the trigger', async ({
    page,
  }) => {
    // Media controls can take more than one Tab, and the number of stops depends
    // on which controls the browser shows.
    for (let step = 0; step < 8; step++) {
      await page.keyboard.press('Tab');
      // The popover can unmount between a locator check and evaluate, so read
      // the current document instead of waiting for the audio element.
      const mediaFocused = await page.evaluate(() => {
        const clip = document.querySelector('[aria-label="clip"]');
        return clip === document.activeElement;
      });
      if (!mediaFocused) {
        break;
      }
    }

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('holding Tab through the final media exit focuses the element after the trigger', async ({
    page,
  }) => {
    for (let step = 0; step < 8; step++) {
      await page.keyboard.down('Tab');
      const mediaFocused = await page.evaluate(() => {
        const clip = document.querySelector('[aria-label="clip"]');
        return clip === document.activeElement;
      });
      if (!mediaFocused) {
        // Hold Tab through the exit so a missing redirect would leave focus
        // behind in the portal after the popover closes.
        await page.waitForTimeout(100);
        await page.keyboard.up('Tab');
        break;
      }
      await page.keyboard.up('Tab');
    }

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('shift-tabbing through the media controls focuses the trigger', async ({ page }) => {
    const audio = page.getByLabel('clip');

    await page.keyboard.press('Tab');
    await expect(audio).toBeFocused();

    for (let step = 0; step < 8; step++) {
      await page.keyboard.press('Shift+Tab');
      const mediaFocused = await page.evaluate(() => {
        const clip = document.querySelector('[aria-label="clip"]');
        return clip === document.activeElement;
      });
      if (!mediaFocused) {
        break;
      }
    }

    await expect(page.getByText('open', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test.describe('given nested non-modal popovers that do not loop focus', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-nested');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('outer first', { exact: true })).toBeFocused();
    await page.getByText('open nested', { exact: true }).click();
    await expect(page.getByText('inner first', { exact: true })).toBeFocused();
  });

  test('tabbing out of the nested popover focuses the element after its trigger', async ({
    page,
  }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByText('inner last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('outer last', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(1);

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('shift-tabbing out of the nested popover focuses its trigger', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('open nested', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(2);

    await page.keyboard.press('Tab');

    await expect(page.getByText('inner first', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover whose trigger is last in a modal dialog', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-in-dialog');
    await page.getByText('open dialog', { exact: true }).click();
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('tabbing out of the last item wraps to the start of the dialog', async ({ page }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('close dialog', { exact: true })).toBeFocused();
    await expect(page.getByText('first', { exact: true })).toHaveCount(0);
  });

  test('tabbing out of the last item wraps to a cross-origin frame at the start of the dialog', async ({
    page,
  }) => {
    await page.getByText('close dialog', { exact: true }).evaluate((element) => {
      const frame = document.createElement('iframe');
      frame.title = 'frame';
      frame.setAttribute('sandbox', '');
      frame.srcdoc = '<button>inside frame</button>';
      element.parentElement!.prepend(frame);
    });
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.locator('iframe[title="frame"]')).toBeFocused();
  });

  test('tabbing out of the last item stays in the dialog when an inert cross-origin frame follows', async ({
    page,
  }) => {
    await page.getByText('open', { exact: true }).evaluate((element) => {
      const frame = document.createElement('iframe');
      frame.setAttribute('sandbox', '');
      frame.setAttribute('inert', '');
      frame.srcdoc = '<button>inside frame</button>';
      element.parentElement!.append(frame);
    });
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('close dialog', { exact: true })).toBeFocused();
  });

  test('shift-tabbing past the trigger stays in the dialog when it is the first control', async ({
    page,
  }) => {
    // Leaves the trigger as the only control in the dialog
    await page
      .getByText('close dialog', { exact: true })
      .evaluate((element: HTMLButtonElement) => (element.disabled = true));
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('open', { exact: true })).toBeFocused();

    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('open', { exact: true })).toBeFocused();
  });

  test('shift-tabbing past the trigger focuses a control in a shadow root before it', async ({
    page,
  }) => {
    // Leaves the control in the shadow root as the only one before the trigger
    await page.getByText('close dialog', { exact: true }).evaluate((element: HTMLButtonElement) => {
      element.disabled = true;
      const host = document.createElement('div');
      host.attachShadow({ mode: 'open' }).innerHTML = '<button>shadow control</button>';
      element.after(host);
    });
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('open', { exact: true })).toBeFocused();

    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('shadow control', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover inside a shadow root', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-in-shadow-root');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('shift-tabbing out of the first item focuses the trigger', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('open', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('tabbing out of the last item focuses the element after the trigger', async ({ page }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover whose trigger is last in a shadow root', () => {
  test('tabbing out of the last item focuses the element after the shadow root', async ({
    page,
  }) => {
    await visitStory(page, 'popover--non-modal-tab-order-in-shadow-root');
    await page
      .getByText('after', { exact: true })
      .evaluate((element: HTMLButtonElement) => (element.disabled = true));
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('light after', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover with controls at its edges that refuse focus', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-unfocusable-edges');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('tabbing from the trigger focuses the first usable control', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByText('open', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('first', { exact: true })).toBeFocused();
  });

  test('shift-tabbing from the element after the trigger focuses the last usable control', async ({
    page,
  }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('after', { exact: true })).toBeFocused();

    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('last', { exact: true })).toBeFocused();
  });
});

test.describe('given closed force-mounted content that is hidden', () => {
  test('tabbing from the trigger focuses the element after it', async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-force-mount');
    await page.getByText('open', { exact: true }).focus();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover followed by a composite widget or frame', () => {
  test('tabbing out of the last item focuses the checked item of a radio group', async ({
    page,
  }) => {
    await visitStory(page, 'popover--non-modal-tab-order-before-radio-group');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByRole('radio', { name: 'medium' })).toBeFocused();
  });

  test('tabbing out of the last item focuses the first control in a frame', async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-before-iframe');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(
      page.frameLocator('iframe[title="frame"]').getByText('inside frame'),
    ).toBeFocused();
  });

  test('tabbing out of the last item skips an inert frame', async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-before-iframe');
    await page
      .locator('iframe[title="frame"]')
      .evaluate((element) => element.setAttribute('inert', ''));
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
  });

  test('tabbing out of the last item focuses the first control in a cross-origin frame', async ({
    page,
  }) => {
    await visitStory(page, 'popover--non-modal-tab-order-before-cross-origin-iframe');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(
      page.frameLocator('iframe[title="frame"]').getByText('inside frame'),
    ).toBeFocused();
  });

  test('tabbing out of the last item focuses the controls of a web component in order', async ({
    page,
  }) => {
    await visitStory(page, 'popover--non-modal-tab-order-before-web-component');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByText('shadow first', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.keyboard.press('Tab');
    await expect(page.getByText('slotted', { exact: true })).toBeFocused();
  });
});

test.describe('given a non-modal popover that contains a frame', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--non-modal-tab-order-with-iframe');
    await page.getByText('open', { exact: true }).click();
    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      page.frameLocator('iframe[title="frame"]').getByText('inside frame'),
    ).toBeFocused();
  });

  test('tabbing out of the frame focuses the item after it', async ({ page }) => {
    await page.keyboard.press('Tab');
    await expect(page.getByText('last', { exact: true })).toBeFocused();

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('tabbing out of the frame focuses the element after the trigger when it is last', async ({
    page,
  }) => {
    await page
      .getByText('last', { exact: true })
      .evaluate((element: HTMLButtonElement) => (element.disabled = true));

    await page.keyboard.press('Tab');

    await expect(page.getByText('after', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('shift-tabbing out of the frame focuses the item before it', async ({ page }) => {
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByText('first', { exact: true })).toBeFocused();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/3659
test.describe('given a custom anchor rendered before the trigger', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--custom-anchor-sibling');
  });

  test('positions the content against the anchor rather than the trigger', async ({ page }) => {
    await page.getByText('open', { exact: true }).click();
    const content = page.getByRole('dialog');
    await expect(content).toBeVisible();

    // The content is placed on the right side of the anchor, aligned to its start
    // with a 1px offset.
    const anchorBox = await page.getByText('Item', { exact: true }).boundingBox();
    await expect
      .poll(async () => (await content.boundingBox())?.x)
      .toBeCloseTo(anchorBox!.x + anchorBox!.width + 1, 0);
    await expect.poll(async () => (await content.boundingBox())?.y).toBeCloseTo(anchorBox!.y, 0);
  });
});

test.describe('non-modal popover nested in dialog', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--dismisses-only-popover-inside-dialog');

    // click twice to ensure the popover is not modal
    await page.getByLabel('Modal').click();
    await page.getByLabel('Modal').click();
  });

  test('dismisses both the popover and the dialog when clicking outside both layers', async ({
    page,
  }) => {
    await page.getByText('Open dialog', { exact: true }).click();
    await page.getByText('Open popover', { exact: true }).click();

    await expect(page.getByText('dialog: open | popover: open', { exact: true })).toBeVisible();

    await page.locator('body').click({ position: { x: 5, y: 5 }, force: true });

    // The dialog closing unmounts its content (including the status text), so we
    // assert the dismissable affordances are gone and the trigger is back.
    await expect(page.getByText('Close popover', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Close dialog', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Open dialog', { exact: true })).toBeVisible();
  });
});

test.describe('modal popover nested in dialog', () => {
  test.beforeEach(async ({ page }) => {
    await visitStory(page, 'popover--dismisses-only-popover-inside-dialog');
    await page.getByLabel('Modal').click();
  });

  test('dismisses only the popover when clicking outside the popover', async ({ page }) => {
    await page.getByText('Open dialog', { exact: true }).click();
    await page.getByText('Open popover', { exact: true }).click();

    await expect(page.getByText('dialog: open | popover: open', { exact: true })).toBeVisible();

    // A modal popover shields the dialog, so an outside interaction dismisses
    // only the popover while the dialog stays open.
    await page.locator('body').click({ position: { x: 5, y: 5 }, force: true });

    await expect(page.getByText('dialog: open | popover: closed', { exact: true })).toBeVisible();
    await expect(page.getByText('Close popover', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Close dialog', { exact: true })).toBeVisible();
  });
});
