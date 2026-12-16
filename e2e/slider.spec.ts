import { expect, test, type Locator, type Page } from '@playwright/test';
import { visitStory } from './helpers';

async function getBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Expected element to have a bounding box but it was not visible.');
  }
  return box;
}

async function touchDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps: number,
) {
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= steps; step++) {
    const x = from.x + ((to.x - from.x) * step) / steps;
    const y = from.y + ((to.y - from.y) * step) / steps;
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('Slider', () => {
  // Regression tests for https://github.com/radix-ui/primitives/issues/3010
  test.describe('given a touch drag', () => {
    test.beforeEach(async ({ page }) => {
      await visitStory(page, 'slider--styled');
    });

    test('should keep moving the thumb until the touch ends', async ({ page }) => {
      const slider = await getBox(page.getByTestId('slider'));
      const y = slider.y + slider.height / 2;

      await touchDrag(
        page,
        { x: slider.x + slider.width * 0.1, y },
        { x: slider.x + slider.width * 0.9, y },
        10,
      );

      await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', '90');
    });
  });

  test.describe('given a range with `edge` thumb alignment', () => {
    test.beforeEach(async ({ page }) => {
      await visitStory(page, 'slider--edge-thumb-alignment-range');
    });

    test('should end at the center of the thumb', async ({ page }) => {
      const example = page.getByTestId('single-thumb');
      const track = await getBox(example.getByTestId('track'));
      const range = await getBox(example.getByTestId('range'));
      const thumb = await getBox(example.getByRole('slider'));
      expect(range.x).toBeCloseTo(track.x, 0);
      expect(range.x + range.width).toBeCloseTo(thumb.x + thumb.width / 2, 0);
    });

    test('should end at the centers of differently sized thumbs', async ({ page }) => {
      const example = page.getByTestId('different-sizes');
      const range = await getBox(example.getByTestId('range'));
      const firstThumb = await getBox(example.getByRole('slider').nth(0));
      const secondThumb = await getBox(example.getByRole('slider').nth(1));
      expect(range.x).toBeCloseTo(firstThumb.x + firstThumb.width / 2, 0);
      expect(range.x + range.width).toBeCloseTo(secondThumb.x + secondThumb.width / 2, 0);
    });

    test('should end at the centers of differently sized thumbs drawn past each other', async ({
      page,
    }) => {
      const example = page.getByTestId('crossed-thumbs');
      const range = await getBox(example.getByTestId('range'));
      const firstThumb = await getBox(example.getByRole('slider').nth(0));
      const secondThumb = await getBox(example.getByRole('slider').nth(1));
      const firstThumbCenter = firstThumb.x + firstThumb.width / 2;
      const secondThumbCenter = secondThumb.x + secondThumb.width / 2;
      expect(firstThumbCenter).toBeGreaterThan(secondThumbCenter);
      expect(range.x).toBeCloseTo(secondThumbCenter, 0);
      expect(range.x + range.width).toBeCloseTo(firstThumbCenter, 0);
    });

    test('should fill from `origin` to the center of a thumb below it that is drawn past it', async ({
      page,
    }) => {
      const example = page.getByTestId('origin-near-start');
      const thumbElement = example.getByRole('slider');
      await thumbElement.focus();
      await page.keyboard.press('ArrowLeft');
      await expect(thumbElement).toHaveAttribute('aria-valuenow', '20');

      const track = await getBox(example.getByTestId('track'));
      const range = await getBox(example.getByTestId('range'));
      const thumb = await getBox(thumbElement);
      const origin = track.x + track.width * 0.21;
      const thumbCenter = thumb.x + thumb.width / 2;
      expect(thumbCenter).toBeGreaterThan(origin);
      expect(range.x).toBeCloseTo(origin, 0);
      expect(range.x + range.width).toBeCloseTo(thumbCenter, 0);
    });

    test('should fill from `origin` to the center of a thumb above it that is drawn past it', async ({
      page,
    }) => {
      const example = page.getByTestId('origin-near-end');
      const thumbElement = example.getByRole('slider');
      await thumbElement.focus();
      await page.keyboard.press('ArrowRight');
      await expect(thumbElement).toHaveAttribute('aria-valuenow', '81');

      const track = await getBox(example.getByTestId('track'));
      const range = await getBox(example.getByTestId('range'));
      const thumb = await getBox(thumbElement);
      const origin = track.x + track.width * 0.8;
      const thumbCenter = thumb.x + thumb.width / 2;
      expect(thumbCenter).toBeLessThan(origin);
      expect(range.x).toBeCloseTo(thumbCenter, 0);
      expect(range.x + range.width).toBeCloseTo(origin, 0);
    });

    test('should end at the center of a right-to-left thumb', async ({ page }) => {
      const example = page.getByTestId('right-to-left');
      const track = await getBox(example.getByTestId('track'));
      const range = await getBox(example.getByTestId('range'));
      const thumb = await getBox(example.getByRole('slider'));
      expect(range.x + range.width).toBeCloseTo(track.x + track.width, 0);
      expect(range.x).toBeCloseTo(thumb.x + thumb.width / 2, 0);
    });

    test('should end at the center of a vertical thumb', async ({ page }) => {
      const example = page.getByTestId('vertical');
      const track = await getBox(example.getByTestId('track'));
      const range = await getBox(example.getByTestId('range'));
      const thumb = await getBox(example.getByRole('slider'));
      expect(range.y + range.height).toBeCloseTo(track.y + track.height, 0);
      expect(range.y).toBeCloseTo(thumb.y + thumb.height / 2, 0);
    });
  });
});
