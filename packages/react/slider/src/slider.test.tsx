import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';
import * as Slider from './slider';

function getThumbValue() {
  return Number(screen.getByRole('slider').getAttribute('aria-valuenow'));
}

function getThumbValues() {
  return screen.getAllByRole('slider').map((thumb) => Number(thumb.getAttribute('aria-valuenow')));
}

describe('Slider', () => {
  afterEach(cleanup);

  it('steps by a normal step value on arrow key press', async () => {
    const user = userEvent.setup();

    render(
      <Slider.Root defaultValue={[0]} min={0} max={1} step={0.1}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    await user.tab();
    await user.keyboard('{ArrowRight}');

    expect(getThumbValue()).toBeCloseTo(0.1, 10);
  });

  it('preserves a fractional minimum when stepping with arrow keys', async () => {
    const user = userEvent.setup();

    render(
      <Slider.Root defaultValue={[0.025]} min={0.025} max={0.525} step={0.05}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(getThumbValue()).toBe(0.075);

    await user.keyboard('{ArrowRight}');
    expect(getThumbValue()).toBe(0.125);

    await user.keyboard('{ArrowLeft}');
    expect(getThumbValue()).toBe(0.075);
  });

  it('snaps a track click to a step offset from a fractional minimum', () => {
    render(
      <Slider.Root data-testid="root" defaultValue={[0.025]} min={0.025} max={0.525} step={0.05}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    const root = screen.getByTestId('root');
    shimBoundingClientRect(root, { width: 100, height: 10, right: 100, bottom: 10 });
    shimPointerCapture(root);
    fireEvent.pointerDown(root, { pointerId: 1, clientX: 10 });
    fireEvent.pointerUp(root, { pointerId: 1, clientX: 10 });

    expect(getThumbValue()).toBe(0.075);
  });

  it('keeps finite steps when scaling by the minimum precision would overflow', async () => {
    const user = userEvent.setup();

    render(
      <Slider.Root defaultValue={[1e-309]} min={1e-309} max={1} step={0.1}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(getThumbValue()).toBe(0.1);
  });

  it.each([
    { min: -0.5, step: 1, expected: 0.5 },
    { min: 1.5e-7, step: 1e-7, expected: 2.5e-7 },
  ])(
    'steps from $min by $step without losing the minimum precision',
    async ({ min, step, expected }) => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      const onValueCommit = vi.fn();

      render(
        <form data-testid="form">
          <Slider.Root
            min={min}
            max={min + step * 10}
            step={step}
            name="amount"
            defaultValue={[min]}
            onValueChange={onValueChange}
            onValueCommit={onValueCommit}
          >
            <Slider.Thumb />
          </Slider.Root>
        </form>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');

      expect(getThumbValue()).toBe(expected);
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith([expected]);
      expect(onValueCommit).toHaveBeenCalledExactlyOnceWith([expected]);
      expect(new FormData(screen.getByTestId('form') as HTMLFormElement).get('amount')).toBe(
        String(expected),
      );

      await user.keyboard('{ArrowLeft}');
      expect(getThumbValue()).toBe(min);
    },
  );

  it('keeps fractional bounds for Home, End and large keyboard steps', async () => {
    const user = userEvent.setup();
    render(
      <Slider.Root min={0.5} max={20.5} step={1} defaultValue={[1.5]}>
        <Slider.Thumb />
      </Slider.Root>,
    );
    screen.getByRole('slider').focus();
    await user.keyboard('{Home}{ArrowLeft}');
    expect(getThumbValue()).toBe(0.5);
    await user.keyboard('{PageUp}');
    expect(getThumbValue()).toBe(10.5);
    await user.keyboard('{End}{ArrowRight}');
    expect(getThumbValue()).toBe(20.5);
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(getThumbValue()).toBe(10.5);
  });

  // https://github.com/radix-ui/primitives/issues/3041
  describe('when the value is off the step grid', () => {
    it('steps down to the previous whole number from a fractional value', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[3.2]} step={1}>
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{ArrowLeft}');
      expect(getThumbValue()).toBe(3);
      await user.keyboard('{ArrowLeft}');
      expect(getThumbValue()).toBe(2);
    });

    it('steps up to the next tenth from a value given in hundredths', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[0.28]} step={0.1}>
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(0.3);
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(0.4);
    });

    it.each([
      { value: 0.4 - 0.3, expected: 0 },
      { value: 0.3 - 0.2 - 0.1, expected: -0.1 },
    ])(
      'ignores floating-point error in an aligned value of $value',
      async ({ value, expected }) => {
        const user = userEvent.setup();
        render(
          <Slider.Root defaultValue={[value]} min={-1} step={0.1}>
            <Slider.Thumb />
          </Slider.Root>,
        );

        await user.tab();
        await user.keyboard('{ArrowLeft}');
        expect(getThumbValue()).toBe(expected);
      },
    );

    it('snaps to the next aligned value on arrow up without skipping a step', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[49000]} min={1000} max={100000} step={5000}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(51000);

      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(56000);
    });

    it('snaps to the next aligned value on arrow down without skipping a step', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[49000]} min={1000} max={100000} step={5000}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{ArrowLeft}');
      expect(getThumbValue()).toBe(46000);
    });
  });

  // https://github.com/radix-ui/primitives/issues/3852
  it('steps correctly when step is serialized in scientific notation', async () => {
    const user = userEvent.setup();
    render(
      <Slider.Root defaultValue={[0]} min={0} max={1} step={1e-7}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    await user.tab();
    await user.keyboard('{ArrowRight}');

    expect(getThumbValue()).toBeCloseTo(1e-7, 12);
    await user.keyboard('{ArrowRight}');
    expect(getThumbValue()).toBeCloseTo(2e-7, 12);
  });

  it('preserves precision for fractional scientific-notation steps', async () => {
    const user = userEvent.setup();
    render(
      <Slider.Root defaultValue={[0]} min={0} max={1} step={1.5e-7}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    await user.tab();
    await user.keyboard('{ArrowRight}');

    expect(getThumbValue()).toBeCloseTo(1.5e-7, 12);
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/3963
  describe('ref stability', () => {
    it('keeps a stable composed ref on the root', () => {
      assertStableComposedRef((ref) => (
        <Slider.Root ref={ref} defaultValue={[50]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
      ));
    });

    it('keeps a stable composed ref on the thumb', () => {
      assertStableComposedRef((ref) => (
        <Slider.Root defaultValue={[50]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb ref={ref} />
        </Slider.Root>
      ));
    });
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/3698
  describe('when dragging a range thumb to overlap another', () => {
    function renderRangeSlider(ui: React.ReactNode) {
      const result = render(ui);
      // The root slider element's bounding rect maps pointer coordinates to
      // values, so with a width of 100 over the [100, 110] range each unit of
      // value equals 10px (e.g. 107 → 70px).
      const slider = result.getByTestId('slider');
      shimBoundingClientRect(slider, {
        width: 100,
        height: 10,
        right: 100,
        bottom: 10,
      });
      shimPointerCapture(slider);
      return { ...result, slider };
    }

    it('calls `onValueCommit` with the narrowed value', () => {
      const handleValueCommit = vi.fn();
      const { slider } = renderRangeSlider(
        <Slider.Root
          defaultValue={[105, 107]}
          min={100}
          max={110}
          step={1}
          onValueCommit={handleValueCommit}
          data-testid="slider"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // Grab the right thumb (value 107 → 70px), then drag it left onto the
      // left thumb (value 105 → 50px) so both thumbs share the same value.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 70 });
      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 50 });
      fireEvent.pointerUp(slider, { pointerId: 1, clientX: 50 });

      expect(handleValueCommit).toHaveBeenCalledTimes(1);
      expect(handleValueCommit).toHaveBeenCalledWith([105, 105]);
    });

    it('does not call `onValueCommit` when the value is unchanged', () => {
      const handleValueCommit = vi.fn();
      const { slider } = renderRangeSlider(
        <Slider.Root
          defaultValue={[105, 107]}
          min={100}
          max={110}
          step={1}
          onValueCommit={handleValueCommit}
          data-testid="slider"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // Press and release on the right thumb without moving it.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 70 });
      fireEvent.pointerUp(slider, { pointerId: 1, clientX: 70 });

      expect(handleValueCommit).not.toHaveBeenCalled();
    });
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/1760
  describe('when pointer capture is lost during a drag', () => {
    it('calls `onValueCommit` when capture is lost before `pointerup`', () => {
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // With a width of 100 over the [0, 100] range, each pixel equals one unit
      // of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(slider);

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 70 });
      // Browsers can revoke capture without ever firing `pointerup` when the
      // pointer is released outside of the window.
      fireEvent.lostPointerCapture(slider, { pointerId: 1 });

      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([70]);
    });

    it('calls `onValueCommit` when a touch drag is cancelled', () => {
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // With a width of 100 over the [0, 100] range, each pixel equals one unit
      // of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(slider);

      fireEvent.pointerDown(slider, { pointerId: 1, pointerType: 'touch', clientX: 50 });
      fireEvent.pointerMove(slider, { pointerId: 1, pointerType: 'touch', clientX: 70 });
      fireEvent.pointerCancel(slider, { pointerId: 1, pointerType: 'touch' });
      fireEvent.lostPointerCapture(slider, { pointerId: 1, pointerType: 'touch' });

      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([70]);
    });

    it('calls `onValueCommit` once when capture is lost after `pointerup`', () => {
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // With a width of 100 over the [0, 100] range, each pixel equals one unit
      // of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(slider);

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 70 });
      fireEvent.pointerUp(slider, { pointerId: 1, clientX: 70 });
      // Releasing capture in `pointerup` makes browsers fire `lostpointercapture` afterwards.
      fireEvent.lostPointerCapture(slider, { pointerId: 1 });

      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([70]);
    });
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/4288
  describe('when the main button is released while another button is pressed', () => {
    it('ends the slide and ignores later moves', () => {
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root data-testid="slider" defaultValue={[20]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      let hasCapture = false;
      slider.setPointerCapture = () => (hasCapture = true);
      slider.releasePointerCapture = () => (hasCapture = false);
      slider.hasPointerCapture = () => hasCapture;

      fireEvent.pointerDown(slider, { pointerId: 1, button: 0, buttons: 1, clientX: 30 });
      // Pressing the right button doesn't interrupt the slide
      fireEvent.pointerMove(slider, { pointerId: 1, button: 2, buttons: 3, clientX: 30 });
      fireEvent.pointerMove(slider, { pointerId: 1, button: -1, buttons: 3, clientX: 60 });
      expect(getThumbValue()).toBe(60);
      expect(handleValueCommit).not.toHaveBeenCalled();

      fireEvent.pointerMove(slider, { pointerId: 1, button: 0, buttons: 2, clientX: 60 });
      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([60]);

      fireEvent.pointerMove(slider, { pointerId: 1, button: -1, buttons: 2, clientX: 80 });
      fireEvent.pointerUp(slider, { pointerId: 1, button: 2, buttons: 0, clientX: 80 });
      expect(getThumbValue()).toBe(60);
      expect(handleValueCommit).toHaveBeenCalledOnce();
    });
  });

  describe('when a dragged thumb ties with another thumb', () => {
    it('keeps moving the dragged thumb after a controlled parent separates the thumbs', () => {
      function RangeSlider() {
        const [value, setValue] = React.useState([100, 103]);
        return (
          <Slider.Root
            data-testid="slider"
            min={100}
            max={110}
            step={1}
            value={value}
            onValueChange={(nextValue) => {
              // Both thumbs can't sit at the minimum, so the upper thumb is
              // moved up a step instead.
              const isTiedAtMinimum = nextValue.every((thumbValue) => thumbValue === 100);
              setValue(isTiedAtMinimum ? [100, 101] : nextValue);
            }}
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
            <Slider.Thumb />
          </Slider.Root>
        );
      }
      render(<RangeSlider />);

      // With a width of 100 over the [100, 110] range, each unit of value
      // equals 10px (e.g. 103 → 30px).
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(slider);

      // Grab the upper thumb and drag it onto the lower thumb at the minimum.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 30 });
      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 0 });
      expect(getThumbValues()).toEqual([100, 101]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 50 });
      expect(getThumbValues()).toEqual([100, 105]);
    });
  });

  describe('when a key press commits a value', () => {
    it('calls `onValueCommit` once per change in strict mode', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <React.StrictMode>
          <Slider.Root defaultValue={[50]} onValueCommit={handleValueCommit}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        </React.StrictMode>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}{ArrowRight}');

      expect(handleValueCommit.mock.calls).toEqual([[[51]], [[52]]]);
    });

    it('allows `onValueCommit` to update the state of another component', async () => {
      const user = userEvent.setup();
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

      function App() {
        const [committedValue, setCommittedValue] = React.useState([50]);
        return (
          <>
            <output>{String(committedValue)}</output>
            <Slider.Root defaultValue={[50]} onValueCommit={setCommittedValue}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </>
        );
      }

      render(<App />);
      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');

      expect(screen.getByRole('status')).toHaveTextContent('51');
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('calls `onValueCommit` with the new value for each arrow key press', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}{ArrowUp}{ArrowLeft}{ArrowDown}');

      expect(handleValueCommit.mock.calls).toEqual([[[51]], [[52]], [[51]], [[50]]]);
    });

    it('calls `onValueCommit` with the new value for each larger step', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{PageUp}{PageDown}{Shift>}{ArrowUp}{ArrowDown}{/Shift}');

      expect(handleValueCommit.mock.calls).toEqual([[[60]], [[50]], [[60]], [[50]]]);
    });

    it('calls `onValueCommit` with the new value when Home and End move the thumb', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{End}{Home}');

      expect(handleValueCommit.mock.calls).toEqual([[[100]], [[0]]]);
    });

    it('calls `onValueCommit` with the new value for each key press in a controlled slider', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();

      function ControlledSlider() {
        const [value, setValue] = React.useState([50]);
        return (
          <Slider.Root value={value} onValueChange={setValue} onValueCommit={handleValueCommit}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        );
      }

      render(<ControlledSlider />);
      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}{ArrowRight}');

      expect(handleValueCommit.mock.calls).toEqual([[[51]], [[52]]]);
    });

    it('does not call `onValueCommit` when a key press does not change the value', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root defaultValue={[100]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}{PageUp}{End}');

      expect(handleValueCommit).not.toHaveBeenCalled();
    });

    it('does not call `onValueCommit` when `minStepsBetweenThumbs` blocks a key press', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root
          defaultValue={[50, 51]}
          minStepsBetweenThumbs={1}
          onValueCommit={handleValueCommit}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [firstThumb] = screen.getAllByRole('slider');
      firstThumb!.focus();
      await user.keyboard('{ArrowRight}');

      expect(getThumbValues()).toEqual([50, 51]);
      expect(handleValueCommit).not.toHaveBeenCalled();
    });

    it('does not call `onValueCommit` again when the thumb loses focus', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <>
          <Slider.Root defaultValue={[50]} onValueCommit={handleValueCommit}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <button type="button">Next</button>
        </>,
      );

      await user.tab();
      await user.keyboard('{ArrowRight}');
      await user.tab();

      expect(screen.getByRole('button')).toHaveFocus();
      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([51]);
    });
  });

  describe('when a key press changes the value', () => {
    it('calls `onValueCommit` after `onValueChange` in an uncontrolled slider', async () => {
      const user = userEvent.setup();
      const calls: { callback: string; value: number[] }[] = [];
      render(
        <Slider.Root
          defaultValue={[50]}
          onValueChange={(value) => calls.push({ callback: 'onValueChange', value })}
          onValueCommit={(value) => calls.push({ callback: 'onValueCommit', value })}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}{End}');

      expect(calls).toEqual([
        { callback: 'onValueChange', value: [51] },
        { callback: 'onValueCommit', value: [51] },
        { callback: 'onValueChange', value: [100] },
        { callback: 'onValueCommit', value: [100] },
      ]);
    });

    it('calls `onValueCommit` after `onValueChange` in a controlled slider', async () => {
      const user = userEvent.setup();
      const calls: { callback: string; value: number[] }[] = [];

      function ControlledSlider() {
        const [value, setValue] = React.useState([50]);
        return (
          <Slider.Root
            value={value}
            onValueChange={(nextValue) => {
              calls.push({ callback: 'onValueChange', value: nextValue });
              setValue(nextValue);
            }}
            onValueCommit={(nextValue) =>
              calls.push({ callback: 'onValueCommit', value: nextValue })
            }
          >
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        );
      }

      render(<ControlledSlider />);
      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}{End}');

      expect(calls).toEqual([
        { callback: 'onValueChange', value: [51] },
        { callback: 'onValueCommit', value: [51] },
        { callback: 'onValueChange', value: [100] },
        { callback: 'onValueCommit', value: [100] },
      ]);
    });
  });

  describe('when pressing an element inside a thumb', () => {
    it('focuses the thumb without moving it', () => {
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb>
            <span data-testid="thumb-icon" />
          </Slider.Thumb>
        </Slider.Root>,
      );

      // With a width of 100 over the [0, 100] range, each pixel equals one unit
      // of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      const thumbIcon = screen.getByTestId('thumb-icon');
      shimPointerCapture(thumbIcon);

      fireEvent.pointerDown(thumbIcon, { pointerId: 1, clientX: 56 });
      fireEvent.pointerUp(thumbIcon, { pointerId: 1, clientX: 56 });

      expect(screen.getByRole('slider')).toHaveFocus();
      expect(getThumbValue()).toBe(50);
      expect(handleValueCommit).not.toHaveBeenCalled();
    });
  });

  describe('when pressing a button other than the main one', () => {
    it.each([
      ['middle', 1],
      ['right', 2],
    ])('does not slide with the %s button', (_name, button) => {
      const handleValueChange = vi.fn();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[20]}
          onValueChange={handleValueChange}
          onValueCommit={handleValueCommit}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );
      const slider = screen.getByTestId('slider');
      const thumb = screen.getByRole('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });

      for (const target of [slider, thumb]) {
        shimPointerCapture(target);
        // As in browsers, the pointer is only captured once requested
        const setPointerCapture = vi.fn();
        target.setPointerCapture = setPointerCapture;
        target.hasPointerCapture = () => setPointerCapture.mock.calls.length > 0;
        fireEvent.pointerDown(target, { button, pointerId: 1, clientX: 60 });
        fireEvent.pointerMove(target, { pointerId: 1, clientX: 80 });
        fireEvent.pointerUp(target, { button, pointerId: 1, clientX: 80 });
      }

      expect(getThumbValue()).toBe(20);
      expect(handleValueChange).not.toHaveBeenCalled();
      expect(handleValueCommit).not.toHaveBeenCalled();
    });
  });

  describe('thumbAlignment', () => {
    it('maps the pointer across the whole slider with the default `edge-proportional`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // The 20px thumb is drawn within the 120px slider, but the pointer still
      // maps across its full width, so each 1.2px equals one unit of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      shimPointerCapture(slider);
      shimOffsetSize(screen.getByRole('slider'), { width: 20, height: 20 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 30 });
      expect(getThumbValue()).toBe(25);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 120 });
      expect(getThumbValue()).toBe(100);
    });

    it('moves a pressed thumb to the value under the pointer with the default `edge-proportional`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider is drawn with its center at 60px at a
      // value of 50, but the pointer maps across the full width.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      const thumb = screen.getByRole('slider');
      shimPointerCapture(thumb);
      shimOffsetSize(thumb, { width: 20, height: 20 });

      fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 66 });
      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 66 });
      expect(getThumbValue()).toBe(55);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 120 });
      expect(getThumbValue()).toBe(100);
    });

    it('moves the thumb nearest by value when thumbs differ in size with the default `edge-proportional`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 100]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, 85px maps to 42.5, which is nearer by value to the
      // 20px thumb at 0 than to the 60px thumb at 100. On screen, the 60px
      // thumb's edge at 140px is nearer than the 20px thumb's edge at 20px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 85 });
      expect(getThumbValues()).toEqual([43, 100]);
    });

    it('moves the thumb nearest by value when thumbs are close together with the default `edge-proportional`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 10]}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, 12px maps to 6, which is nearer by value to the thumb
      // at 10 than to the thumb at 0. On screen, the 20px thumb at 0 is drawn
      // from 0px to 20px, covering the pointer, while the thumb at 10 is drawn
      // from 18px to 38px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [firstThumb, secondThumb] = screen.getAllByRole('slider');
      shimOffsetSize(firstThumb!, { width: 20, height: 20 });
      shimOffsetSize(secondThumb!, { width: 20, height: 20 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 12 });
      expect(getThumbValues()).toEqual([0, 6]);
    });

    it('keeps the thumb center under the pointer with `edge`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider travels between 10px and 110px, so each
      // pixel within that range equals one unit of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      shimPointerCapture(slider);
      shimOffsetSize(screen.getByRole('slider'), { width: 20, height: 20 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 30 });
      expect(getThumbValue()).toBe(20);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 110 });
      expect(getThumbValue()).toBe(100);
    });

    it('ignores the thumb size with `center`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="center">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // The thumb center travels the full 120px width of the slider.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      shimPointerCapture(slider);
      shimOffsetSize(screen.getByRole('slider'), { width: 20, height: 20 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 30 });
      expect(getThumbValue()).toBe(25);
    });

    it('keeps the grabbed point of the thumb under the pointer with `edge`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider travels between 10px and 110px, so its
      // center is at 60px at a value of 50.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      const thumb = screen.getByRole('slider');
      shimPointerCapture(thumb);
      shimOffsetSize(thumb, { width: 20, height: 20 });

      // Grab the thumb 6px right of its center.
      fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 66 });
      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 66 });
      expect(getThumbValue()).toBe(50);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 76 });
      expect(getThumbValue()).toBe(60);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 116 });
      expect(getThumbValue()).toBe(100);
    });

    it('keeps the grabbed point of a vertical thumb under the pointer with `edge`', () => {
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[50]}
          orientation="vertical"
          thumbAlignment="edge"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider that starts at the bottom travels
      // between 110px and 10px, so its center is at 60px at a value of 50.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 10, height: 120, right: 10, bottom: 120 });
      const thumb = screen.getByRole('slider');
      shimPointerCapture(thumb);
      shimOffsetSize(thumb, { width: 20, height: 20 });

      // Grab the thumb 6px above its center.
      fireEvent.pointerDown(thumb, { pointerId: 1, clientY: 54 });
      fireEvent.pointerMove(thumb, { pointerId: 1, clientY: 54 });
      expect(getThumbValue()).toBe(50);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientY: 44 });
      expect(getThumbValue()).toBe(60);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientY: 4 });
      expect(getThumbValue()).toBe(100);
    });

    it('keeps the grabbed point of the thumb under the pointer with `center`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="center">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // The thumb center travels the full 100px width of the slider, so it is
      // at 50px at a value of 50.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      const thumb = screen.getByRole('slider');
      shimPointerCapture(thumb);
      shimOffsetSize(thumb, { width: 20, height: 20 });

      // Grab the thumb 6px right of its center.
      fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 56 });
      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 56 });
      expect(getThumbValue()).toBe(50);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 66 });
      expect(getThumbValue()).toBe(60);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 106 });
      expect(getThumbValue()).toBe(100);
    });

    it('keeps the grabbed point of a right-to-left thumb under the pointer with `center`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} dir="rtl" thumbAlignment="center">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // The thumb center travels the full 100px width of the slider from right
      // to left, so it is at 50px at a value of 50.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      const thumb = screen.getByRole('slider');
      shimPointerCapture(thumb);
      shimOffsetSize(thumb, { width: 20, height: 20 });

      // Grab the thumb 6px left of its center.
      fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 44 });
      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 44 });
      expect(getThumbValue()).toBe(50);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 34 });
      expect(getThumbValue()).toBe(60);

      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: -6 });
      expect(getThumbValue()).toBe(100);
    });

    it('forgets the grab offset once a drag ends', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider travels between 10px and 110px, so its
      // center is at 60px at a value of 50.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      shimPointerCapture(slider);
      const thumb = screen.getByRole('slider');
      shimPointerCapture(thumb);
      shimOffsetSize(thumb, { width: 20, height: 20 });

      // Grab the thumb 6px right of its center.
      fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 66 });
      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 76 });
      fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 76 });
      expect(getThumbValue()).toBe(60);

      fireEvent.pointerDown(slider, { pointerId: 2, clientX: 30 });
      expect(getThumbValue()).toBe(20);
    });

    it('keeps the grabbed point under the pointer when pressing an element inside the thumb with `edge`', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb>
            <span data-testid="thumb-icon" />
          </Slider.Thumb>
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider travels between 10px and 110px, so its
      // center is at 60px at a value of 50.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      shimOffsetSize(screen.getByRole('slider'), { width: 20, height: 20 });
      const thumbIcon = screen.getByTestId('thumb-icon');
      shimPointerCapture(thumbIcon);

      // Grab the thumb 6px right of its center, on the element inside it.
      fireEvent.pointerDown(thumbIcon, { pointerId: 1, clientX: 66 });
      expect(getThumbValue()).toBe(50);

      fireEvent.pointerMove(thumbIcon, { pointerId: 1, clientX: 76 });
      expect(getThumbValue()).toBe(60);

      fireEvent.pointerMove(thumbIcon, { pointerId: 1, clientX: 116 });
      expect(getThumbValue()).toBe(100);
    });

    it('moves the thumb with the nearest edge when thumbs differ in size', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 100]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 20px thumb at 0 spans 0–20px and the 60px thumb
      // at 100 spans 140–200px. The 60px thumb travels between 30px and 170px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      // 85px is 65px from the small thumb's edge and 55px from the large one's.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 85 });
      expect(getThumbValues()).toEqual([0, 39]);
    });

    it('uses the size of the dragged thumb when thumbs differ in size', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 100]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 60px thumb travels between 30px and 170px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimPointerCapture(largeThumb!);
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(largeThumb!, { pointerId: 1, clientX: 170 });
      fireEvent.pointerMove(largeThumb!, { pointerId: 1, clientX: 58 });
      expect(getThumbValues()).toEqual([0, 20]);
    });

    it('moves the thumb with the nearest edge when vertical thumbs differ in size', () => {
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[0, 100]}
          orientation="vertical"
          thumbAlignment="edge"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider that starts at the bottom, the 20px thumb at 0 spans
      // 180–200px and the 60px thumb at 100 spans 0–60px. The 60px thumb
      // travels between 170px and 30px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 10, height: 200, right: 10, bottom: 200 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      // 115px is 65px from the small thumb's edge and 55px from the large one's.
      fireEvent.pointerDown(slider, { pointerId: 1, clientY: 115 });
      expect(getThumbValues()).toEqual([0, 39]);
    });

    it('moves the thumb with the nearest edge when right-to-left thumbs differ in size', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 100]} dir="rtl" thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider that starts at the right, the 20px thumb at 0 spans
      // 180–200px and the 60px thumb at 100 spans 0–60px. The 60px thumb
      // travels between 170px and 30px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      // 115px is 65px from the small thumb's edge and 55px from the large one's.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 115 });
      expect(getThumbValues()).toEqual([0, 39]);
    });

    it('skips a nearer thumb that would have to pass its neighbour to reach the pointer', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[90, 100]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 20px thumb at 90 spans 162–182px and the 60px
      // thumb at 100 spans 140–200px. The large thumb's edge is nearer to 50px,
      // but it would reach 50px at 14, below the small thumb's value. The small
      // thumb travels between 10px and 190px, so it reaches 50px at 22.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
      expect(getThumbValues()).toEqual([22, 100]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 50 });
      expect(getThumbValues()).toEqual([22, 100]);
    });

    it('skips a nearer thumb that cannot pass its neighbour when thumb order is preserved', () => {
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[90, 100]}
          preserveThumbOrder
          thumbAlignment="edge"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 20px thumb at 90 spans 162–182px and the 60px
      // thumb at 100 spans 140–200px. The large thumb's edge is nearer to 50px,
      // but it can't move below the small thumb's value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
      expect(getThumbValues()).toEqual([22, 100]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 20 });
      expect(getThumbValues()).toEqual([6, 100]);
    });

    it('moves a small thumb hidden under a larger one when thumb order is preserved', () => {
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[100, 100]}
          preserveThumbOrder
          thumbAlignment="edge"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 20px thumb at 100 spans 180–200px and is covered
      // by the 60px thumb at 100, which spans 140–200px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
      expect(getThumbValues()).toEqual([22, 100]);
    });

    it('moves the thumb on the side of the pointer when stacked thumbs preserve their order', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50, 50]} preserveThumbOrder>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // Each pixel of the 100px slider equals one unit of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(slider);

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 80 });
      expect(getThumbValues()).toEqual([50, 80]);
    });

    it('keeps the value continuous when dragging a thumb past a differently sized thumb', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 80]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 20px thumb travels between 10px and 190px and
      // reaches the 60px thumb's value of 80 at 154px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 10 });
      expect(getThumbValues()).toEqual([0, 80]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 154 });
      expect(getThumbValues()).toEqual([80, 80]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 156 });
      expect(getThumbValues()).toEqual([80, 81]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 158 });
      expect(getThumbValues()).toEqual([80, 82]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 190 });
      expect(getThumbValues()).toEqual([80, 100]);
    });

    it('keeps the value continuous when dragging a grabbed thumb past a differently sized thumb', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[20, 100]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 60px thumb travels between 30px and 170px and
      // reaches the 20px thumb's value of 20 at 58px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimPointerCapture(largeThumb!);
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(largeThumb!, { pointerId: 1, clientX: 170 });
      fireEvent.pointerMove(largeThumb!, { pointerId: 1, clientX: 58 });
      expect(getThumbValues()).toEqual([20, 20]);

      fireEvent.pointerMove(largeThumb!, { pointerId: 1, clientX: 55 });
      expect(getThumbValues()).toEqual([18, 20]);

      fireEvent.pointerMove(largeThumb!, { pointerId: 1, clientX: 44 });
      expect(getThumbValues()).toEqual([10, 20]);
    });

    it('uses the current size of the dragged thumb when it changes during a drag', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[50]} thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>,
      );

      // A 20px thumb on a 120px slider travels between 10px and 110px. Once it
      // grows to 40px, it travels between 20px and 100px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 120, height: 10, right: 120, bottom: 10 });
      shimPointerCapture(slider);
      const thumb = screen.getByRole('slider');
      shimOffsetSize(thumb, { width: 20, height: 20 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 30 });
      expect(getThumbValue()).toBe(20);

      shimOffsetSize(thumb, { width: 40, height: 40 });
      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 80 });
      expect(getThumbValue()).toBe(75);
    });

    it('stops a dragged thumb at a differently sized neighbour when thumb order is preserved', () => {
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[0, 80]}
          preserveThumbOrder
          thumbAlignment="edge"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, the 20px thumb travels between 10px and 190px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 10 });
      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 190 });
      expect(getThumbValues()).toEqual([80, 80]);

      fireEvent.pointerMove(slider, { pointerId: 1, clientX: 100 });
      expect(getThumbValues()).toEqual([50, 80]);
    });

    it('moves the thumb with the nearest edge when inverted thumbs differ in size', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 100]} inverted thumbAlignment="edge">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider that starts at the right, the 20px thumb at 0 spans
      // 180–200px and the 60px thumb at 100 spans 0–60px. The 60px thumb
      // travels between 170px and 30px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      // 115px is 65px from the small thumb's edge and 55px from the large one's.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 115 });
      expect(getThumbValues()).toEqual([0, 39]);
    });

    it('moves the thumb with the nearest edge when inverted vertical thumbs differ in size', () => {
      render(
        <Slider.Root
          data-testid="slider"
          defaultValue={[0, 100]}
          orientation="vertical"
          inverted
          thumbAlignment="edge"
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider that starts at the top, the 20px thumb at 0 spans
      // 0–20px and the 60px thumb at 100 spans 140–200px. The 60px thumb
      // travels between 30px and 170px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 10, height: 200, right: 10, bottom: 200 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      // 85px is 65px from the small thumb's edge and 55px from the large one's.
      fireEvent.pointerDown(slider, { pointerId: 1, clientY: 85 });
      expect(getThumbValues()).toEqual([0, 39]);
    });

    it('moves the thumb with the nearest edge when `center` thumbs differ in size', () => {
      render(
        <Slider.Root data-testid="slider" defaultValue={[0, 100]} thumbAlignment="center">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      // On a 200px slider, every thumb center travels the full width. The 20px
      // thumb at 0 spans -10–10px and the 60px thumb at 100 spans 170–230px.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 200, height: 10, right: 200, bottom: 10 });
      shimPointerCapture(slider);
      const [smallThumb, largeThumb] = screen.getAllByRole('slider');
      shimOffsetSize(smallThumb!, { width: 20, height: 20 });
      shimOffsetSize(largeThumb!, { width: 60, height: 60 });

      // 96px is nearer to 0 than to 100 by value, but it is 86px from the small
      // thumb's edge and 74px from the large one's.
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 96 });
      expect(getThumbValues()).toEqual([0, 48]);
    });
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/4280
  describe('Home and End keys on a range slider', () => {
    it('moves the focused second thumb to the minimum and follows it with focus', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root defaultValue={[20, 80]} min={0} max={100} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [firstThumb, secondThumb] = screen.getAllByRole('slider');
      await user.tab();
      await user.tab();
      expect(secondThumb).toHaveFocus();

      await user.keyboard('{Home}');

      expect(getThumbValues()).toEqual([0, 20]);
      expect(firstThumb).toHaveFocus();
      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([0, 20]);
    });

    it('moves the focused first thumb to the maximum and follows it with focus', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root defaultValue={[20, 80]} min={0} max={100} onValueCommit={handleValueCommit}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [firstThumb, secondThumb] = screen.getAllByRole('slider');
      await user.tab();
      expect(firstThumb).toHaveFocus();

      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([80, 100]);
      expect(secondThumb).toHaveFocus();
      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([80, 100]);
    });

    it('keeps focus on the second thumb and respects the minimum gap on Home', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root
          defaultValue={[20, 80]}
          min={0}
          max={100}
          minStepsBetweenThumbs={5}
          preserveThumbOrder
          onValueCommit={handleValueCommit}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [, secondThumb] = screen.getAllByRole('slider');
      await user.tab();
      await user.tab();
      expect(secondThumb).toHaveFocus();

      await user.keyboard('{Home}');

      expect(getThumbValues()).toEqual([20, 25]);
      expect(secondThumb).toHaveFocus();
      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([20, 25]);
    });

    it('keeps focus on the first thumb and respects the minimum gap on End', async () => {
      const user = userEvent.setup();
      const handleValueCommit = vi.fn();
      render(
        <Slider.Root
          defaultValue={[20, 80]}
          min={0}
          max={100}
          minStepsBetweenThumbs={5}
          preserveThumbOrder
          onValueCommit={handleValueCommit}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [firstThumb] = screen.getAllByRole('slider');
      await user.tab();
      expect(firstThumb).toHaveFocus();

      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([75, 80]);
      expect(firstThumb).toHaveFocus();
      expect(handleValueCommit).toHaveBeenCalledExactlyOnceWith([75, 80]);
    });
  });

  describe('preserveThumbOrder', () => {
    it('allows thumbs to swap by default', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[10, 30]} min={0} max={100} step={1}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getAllByRole('slider')[0]!.focus();
      for (let i = 0; i < 25; i++) {
        await user.keyboard('{ArrowRight}');
      }

      // The first thumb crosses the second and they swap positions.
      expect(getThumbValues()).toEqual([30, 35]);
    });

    it('keeps focus on the moving thumb when it reaches the value of another thumb', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[10, 11]} min={0} max={100} step={1}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [, secondThumb] = screen.getAllByRole('slider');
      secondThumb!.focus();
      await user.keyboard('{ArrowLeft}');

      expect(getThumbValues()).toEqual([10, 10]);
      expect(secondThumb).toHaveFocus();
    });

    it('keeps focus next to the crossed thumb when the moving thumb lands on the value of another thumb', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[0, 10, 20]} min={0} max={100} step={1}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      const [, secondThumb, thirdThumb] = screen.getAllByRole('slider');
      thirdThumb!.focus();
      await user.keyboard('{Home}');

      // The third thumb crosses the second and lands on the first thumb's value
      expect(getThumbValues()).toEqual([0, 0, 10]);
      expect(secondThumb).toHaveFocus();
    });

    it('prevents a thumb from crossing its neighbor when set', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[10, 30]} min={0} max={100} step={1} preserveThumbOrder={true}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getAllByRole('slider')[0]!.focus();
      for (let i = 0; i < 25; i++) {
        await user.keyboard('{ArrowRight}');
      }

      // The first thumb stops at the second thumb's value instead of swapping.
      expect(getThumbValues()).toEqual([30, 30]);
    });

    it('respects `minStepsBetweenThumbs` when preserving order', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[10, 30]}
          min={0}
          max={100}
          step={1}
          minStepsBetweenThumbs={5}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      screen.getAllByRole('slider')[0]!.focus();
      for (let i = 0; i < 25; i++) {
        await user.keyboard('{ArrowRight}');
      }

      // The first thumb stops 5 steps short of the second thumb.
      expect(getThumbValues()).toEqual([25, 30]);
    });

    it('stops a fractional thumb exactly `minStepsBetweenThumbs` short of its neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[0.125, 0.425]}
          min={0.025}
          max={0.525}
          step={0.05}
          minStepsBetweenThumbs={2}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([0.325, 0.425]);
    });

    it('stops a thumb exactly `minStepsBetweenThumbs` short of an off-grid neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[1, 2]}
          min={0}
          max={2.6}
          step={1}
          minStepsBetweenThumbs={1}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.tab();
      await user.keyboard('{End}');
      expect(getThumbValues()).toEqual([1, 2.6]);

      await user.tab({ shift: true });
      await user.keyboard('{ArrowRight}');
      expect(getThumbValues()).toEqual([1.6, 2.6]);
    });

    it('does not cross an off-grid neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[3, 6.6]} min={0} max={10} step={1} preserveThumbOrder={true}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([6.6, 6.6]);
    });

    it('stops a thumb exactly at a high-precision neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[0, 14 / 137]}
          min={0}
          max={1}
          step={0.1}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([14 / 137, 14 / 137]);
    });

    it('stops a thumb `minStepsBetweenThumbs` short of a high-precision neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[0, 17 / 6]}
          min={0}
          max={10}
          step={1}
          minStepsBetweenThumbs={1}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([17 / 6 - 1, 17 / 6]);
    });

    it('stops a thumb a fractional `minStepsBetweenThumbs` short of a high-precision neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[0, 5 / 18]}
          min={0}
          max={1}
          step={0.2}
          minStepsBetweenThumbs={1}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([5 / 18 - 0.2, 5 / 18]);
    });

    it('stops a thumb a fractional `minStepsBetweenThumbs` short of a neighbor with 15 significant digits', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[0, 0.611111111100082]}
          min={0}
          max={1}
          step={0.2}
          minStepsBetweenThumbs={1}
          preserveThumbOrder={true}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{End}');

      expect(getThumbValues()).toEqual([0.411111111100082, 0.611111111100082]);
    });
  });

  describe('minStepsBetweenThumbs', () => {
    it('allows a fractional thumb to step to exactly the minimum distance from its neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root
          defaultValue={[0.275, 0.425]}
          min={0.025}
          max={0.525}
          step={0.05}
          minStepsBetweenThumbs={2}
        >
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValues()).toEqual([0.325, 0.425]);

      await user.keyboard('{ArrowRight}');
      expect(getThumbValues()).toEqual([0.325, 0.425]);
    });

    it('does not allow a thumb to step closer than the minimum distance from an off-grid neighbor', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[1, 2]} min={0} max={2.6} step={1} minStepsBetweenThumbs={1}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.tab();
      await user.keyboard('{End}');
      expect(getThumbValues()).toEqual([1, 2.6]);

      await user.tab({ shift: true });
      await user.keyboard('{ArrowRight}');
      expect(getThumbValues()).toEqual([1, 2.6]);
    });

    it('respects a fractional `minStepsBetweenThumbs`', async () => {
      const user = userEvent.setup();
      render(
        <Slider.Root defaultValue={[3, 4]} min={0} max={10} step={1} minStepsBetweenThumbs={0.4}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
          <Slider.Thumb />
        </Slider.Root>,
      );

      await user.tab();
      await user.keyboard('{ArrowRight}');

      expect(getThumbValues()).toEqual([3, 4]);
    });
  });

  describe('within a form that is reset', () => {
    function renderSliderInForm(props: React.ComponentProps<typeof Slider.Root>) {
      return render(
        <form>
          <Slider.Root {...props}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <button type="reset">Reset</button>
        </form>,
      );
    }

    it('should restore its `defaultValue` when the form is reset (uncontrolled)', async () => {
      const user = userEvent.setup();
      renderSliderInForm({ name: 'volume', defaultValue: [20], min: 0, max: 100 });

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(21);

      await user.click(screen.getByText('Reset'));
      expect(getThumbValue()).toBe(20);
    });

    it('should restore its initial `value` when the form is reset (controlled)', async () => {
      function ControlledSlider() {
        const [value, setValue] = React.useState([20]);
        return (
          <form>
            <Slider.Root name="volume" value={value} onValueChange={setValue} min={0} max={100}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
            <button type="reset">Reset</button>
          </form>
        );
      }

      const user = userEvent.setup();
      render(<ControlledSlider />);

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(21);

      await user.click(screen.getByText('Reset'));
      expect(getThumbValue()).toBe(20);
    });

    it('should keep its value when the form cancels the reset', async () => {
      const onValueChange = vi.fn();
      const user = userEvent.setup();
      const { container } = render(
        <form onReset={(event) => event.preventDefault()}>
          <Slider.Root name="volume" defaultValue={[20]} onValueChange={onValueChange}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <button type="reset">Reset</button>
        </form>,
      );
      const form = container.querySelector('form')!;

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(21);
      expect(onValueChange).toHaveBeenCalledTimes(1);

      await user.click(screen.getByText('Reset'));
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(getThumbValue()).toBe(21);
      expect(new FormData(form).get('volume')).toBe('21');
      expect(onValueChange).toHaveBeenCalledTimes(1);
    });

    it('should not move focus to the thumb when the form is reset (uncontrolled)', async () => {
      const user = userEvent.setup();
      renderSliderInForm({ name: 'volume', defaultValue: [20], min: 0, max: 100 });

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');

      await user.click(screen.getByText('Reset'));
      expect(screen.getByText('Reset')).toHaveFocus();
    });

    it('should not move focus to the thumb when the form is reset (controlled)', async () => {
      function ControlledSlider() {
        const [value, setValue] = React.useState([20]);
        return (
          <form>
            <Slider.Root name="volume" value={value} onValueChange={setValue} min={0} max={100}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
            <button type="reset">Reset</button>
          </form>
        );
      }

      const user = userEvent.setup();
      render(<ControlledSlider />);

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');

      await user.click(screen.getByText('Reset'));
      expect(screen.getByText('Reset')).toHaveFocus();
    });

    it('should still focus the thumb that moves when the track is pressed after a reset', async () => {
      const user = userEvent.setup();
      render(
        <form>
          <Slider.Root data-testid="slider" name="volume" defaultValue={[20]} min={0} max={100}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <button type="reset">Reset</button>
        </form>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      await user.click(screen.getByText('Reset'));
      expect(screen.getByText('Reset')).toHaveFocus();

      // With a width of 100 over the [0, 100] range, each pixel equals one unit
      // of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(slider);
      fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
      fireEvent.pointerUp(slider, { pointerId: 1, clientX: 50 });

      expect(getThumbValue()).toBe(50);
      expect(screen.getByRole('slider')).toHaveFocus();
    });

    it('should still focus the thumb that moves when the form is reset during a drag', async () => {
      const user = userEvent.setup();
      render(
        <form data-testid="form">
          <Slider.Root data-testid="slider" name="range" defaultValue={[20, 60]} min={0} max={100}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
            <Slider.Thumb />
          </Slider.Root>
        </form>,
      );

      const [firstThumb, secondThumb] = screen.getAllByRole('slider');
      firstThumb!.focus();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValues()).toEqual([21, 60]);

      // With a width of 100 over the [0, 100] range, each pixel equals one unit
      // of value.
      const slider = screen.getByTestId('slider');
      shimBoundingClientRect(slider, { width: 100, height: 10, right: 100, bottom: 10 });
      shimPointerCapture(firstThumb!);
      fireEvent.pointerDown(firstThumb!, { pointerId: 1, clientX: 21 });

      // The form is reset while the first thumb is still held.
      act(() => (screen.getByTestId('form') as HTMLFormElement).reset());
      expect(getThumbValues()).toEqual([20, 60]);
      expect(firstThumb).toHaveFocus();

      // The first thumb is dragged past the second, so they swap positions.
      fireEvent.pointerMove(firstThumb!, { pointerId: 1, clientX: 86 });
      expect(getThumbValues()).toEqual([60, 86]);
      expect(secondThumb).toHaveFocus();
    });
  });

  describe('with external form association', () => {
    it('should restore its `defaultValue` when reset from an external form', async () => {
      const user = userEvent.setup();
      render(
        <>
          <form id="slider-reset-form">
            <button type="reset">Reset</button>
          </form>
          <Slider.Root name="volume" form="slider-reset-form" defaultValue={[20]} min={0} max={100}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        </>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(21);

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(getThumbValue()).toBe(20);
    });

    it('should restore its `defaultValue` when rendered into a document from another window', () => {
      const iframe = document.createElement('iframe');
      document.body.append(iframe);
      const iframeBody = iframe.contentDocument!.body;

      const { unmount } = render(
        ReactDOM.createPortal(
          <>
            <form id="slider-reset-form">
              <button type="reset">Reset</button>
            </form>
            <Slider.Root
              name="volume"
              form="slider-reset-form"
              defaultValue={[20]}
              min={0}
              max={100}
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </>,
          iframeBody,
        ),
      );
      // The iframe has its own globals, like a `window.open` popup
      expect(iframeBody.querySelector('form')).not.toBeInstanceOf(HTMLFormElement);

      const thumb = within(iframeBody).getByRole('slider');
      act(() => thumb.focus());
      fireEvent.keyDown(thumb, { key: 'ArrowRight' });
      expect(thumb).toHaveAttribute('aria-valuenow', '21');

      fireEvent.click(within(iframeBody).getByRole('button', { name: 'Reset' }));
      expect(thumb).toHaveAttribute('aria-valuenow', '20');

      unmount();
      iframe.remove();
    });

    it('should not move focus to the thumb when reset from an external form', async () => {
      const user = userEvent.setup();
      render(
        <>
          <form id="slider-reset-form">
            <button type="reset">Reset</button>
          </form>
          <Slider.Root name="volume" form="slider-reset-form" defaultValue={[20]} min={0} max={100}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        </>,
      );

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(screen.getByRole('button', { name: 'Reset' })).toHaveFocus();
    });

    it('should restore its initial `value` when reset from an external form', async () => {
      function ControlledSlider() {
        const [value, setValue] = React.useState([20]);
        return (
          <>
            <form id="slider-reset-form">
              <button type="reset">Reset</button>
            </form>
            <Slider.Root
              name="volume"
              form="slider-reset-form"
              value={value}
              onValueChange={setValue}
              min={0}
              max={100}
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </>
        );
      }

      const user = userEvent.setup();
      render(<ControlledSlider />);

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      expect(getThumbValue()).toBe(21);

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(getThumbValue()).toBe(20);
    });
  });

  describe('given an uncontrolled Slider in a form with an action', () => {
    function ActionForm() {
      const [saved, formAction] = React.useActionState(
        (_previous: number, formData: FormData) => Number(formData.get('volume')),
        50,
      );
      return (
        <form action={formAction}>
          <Slider.Root name="volume" defaultValue={[saved]} min={0} max={100}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
          <output data-testid="saved">{saved}</output>
          <button type="submit">Save</button>
        </form>
      );
    }

    it('should keep the `defaultValue` saved by the action after the form resets', async () => {
      const user = userEvent.setup();
      const { container } = render(<ActionForm />);
      const form = container.querySelector('form')!;

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('51'));

      expect(getThumbValue()).toBe(51);
      expect(new FormData(form).get('volume')).toBe('51');
    });

    it('should keep the `defaultValue` saved by each action after the form resets', async () => {
      const user = userEvent.setup();
      const { container } = render(<ActionForm />);
      const form = container.querySelector('form')!;

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('51'));

      screen.getByRole('slider').focus();
      await user.keyboard('{ArrowRight}');
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('52'));

      expect(getThumbValue()).toBe(52);
      expect(new FormData(form).get('volume')).toBe('52');
    });
  });

  describe('given an uncontrolled Slider whose `defaultValue` changes', () => {
    function FormWithDefault(props: {
      defaultValue?: number[];
      onValueChange?: (value: number[]) => void;
    }) {
      return (
        <form>
          <Slider.Root name="volume" min={0} max={100} {...props}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        </form>
      );
    }

    it('should reset to the current `defaultValue`', async () => {
      const { rerender, container } = render(<FormWithDefault defaultValue={[20]} />);
      rerender(<FormWithDefault defaultValue={[40]} />);
      const form = container.querySelector('form')!;
      expect(getThumbValue()).toBe(20);

      await act(async () => form.reset());
      expect(getThumbValue()).toBe(40);
      expect(new FormData(form).get('volume')).toBe('40');
    });

    it('should reset to the value it was rendered with first when `defaultValue` is removed', async () => {
      const { rerender, container } = render(<FormWithDefault defaultValue={[20]} />);
      rerender(<FormWithDefault defaultValue={[40]} />);
      rerender(<FormWithDefault />);
      const form = container.querySelector('form')!;

      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' });
      expect(getThumbValue()).toBe(21);

      await act(async () => form.reset());
      expect(getThumbValue()).toBe(20);
      expect(new FormData(form).get('volume')).toBe('20');
    });

    it('should not call `onValueChange` when the form is reset to the values it already has', async () => {
      const onValueChange = vi.fn();
      const { rerender, container } = render(
        <FormWithDefault defaultValue={[20]} onValueChange={onValueChange} />,
      );
      rerender(<FormWithDefault defaultValue={[20]} onValueChange={onValueChange} />);
      const form = container.querySelector('form')!;

      await act(async () => form.reset());
      expect(onValueChange).not.toHaveBeenCalled();
      expect(getThumbValue()).toBe(20);
      expect(new FormData(form).get('volume')).toBe('20');
    });
  });

  describe('given an uncontrolled range Slider whose `defaultValue` is removed', () => {
    function RangeForm(props: { defaultValue?: number[] }) {
      return (
        <form>
          <Slider.Root name="price" min={0} max={100} {...props}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
            <Slider.Thumb />
          </Slider.Root>
        </form>
      );
    }

    it('should reset both thumbs to the values they were rendered with first', async () => {
      const { rerender, container } = render(<RangeForm defaultValue={[20, 80]} />);
      rerender(<RangeForm />);
      const form = container.querySelector('form')!;

      fireEvent.keyDown(screen.getAllByRole('slider')[0]!, { key: 'ArrowRight' });
      expect(screen.getAllByRole('slider')[0]).toHaveAttribute('aria-valuenow', '21');

      await act(async () => form.reset());
      const thumbs = screen.getAllByRole('slider');
      expect(thumbs).toHaveLength(2);
      expect(thumbs[0]).toHaveAttribute('aria-valuenow', '20');
      expect(thumbs[1]).toHaveAttribute('aria-valuenow', '80');
      expect(new FormData(form).getAll('price[]')).toEqual(['20', '80']);
      expect(new FormData(form).has('price')).toBe(false);
    });
  });

  describe('given a controlled Slider with a `defaultValue` in a form', () => {
    it('should not call `onValueChange` when the form is reset to the value it was rendered with first', async () => {
      const onValueChange = vi.fn();
      function ControlledSlider() {
        return (
          <form>
            <Slider.Root
              name="volume"
              value={[20]}
              defaultValue={[40]}
              onValueChange={onValueChange}
              min={0}
              max={100}
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </form>
        );
      }
      const { rerender, container } = render(<ControlledSlider />);
      rerender(<ControlledSlider />);
      const form = container.querySelector('form')!;

      await act(async () => form.reset());
      expect(onValueChange).not.toHaveBeenCalled();
      expect(getThumbValue()).toBe(20);
      expect(new FormData(form).get('volume')).toBe('20');
    });
  });

  describe('given a disabled Slider in a form', () => {
    it('should omit values from FormData while disabled and include them once enabled', async () => {
      const user = userEvent.setup();
      function PriceForm({ disabled }: { disabled: boolean }) {
        return (
          <form>
            <Slider.Root name="price" defaultValue={[20, 80]} disabled={disabled}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb aria-label="Minimum price" />
              <Slider.Thumb aria-label="Maximum price" />
            </Slider.Root>
          </form>
        );
      }

      const { rerender, container } = render(<PriceForm disabled={true} />);
      const form = container.querySelector('form')!;

      expect(new FormData(form).getAll('price[]')).toEqual([]);

      rerender(<PriceForm disabled={false} />);
      expect(new FormData(form).getAll('price[]')).toEqual(['20', '80']);

      await user.tab();
      await user.keyboard('{ArrowRight}');
      expect(new FormData(form).getAll('price[]')).toEqual(['21', '80']);

      rerender(<PriceForm disabled={true} />);
      expect(new FormData(form).getAll('price[]')).toEqual([]);
    });

    it('should omit values from an external form associated via `form` while disabled', () => {
      function ExternalFormSlider({ disabled }: { disabled: boolean }) {
        return (
          <>
            <form id="external-price-form" />
            <Slider.Root form="external-price-form" defaultValue={[20, 80]} disabled={disabled}>
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb name="minPrice" aria-label="Minimum price" />
              <Slider.Thumb name="maxPrice" aria-label="Maximum price" />
            </Slider.Root>
          </>
        );
      }

      const { rerender, container } = render(<ExternalFormSlider disabled={true} />);
      const form = container.querySelector('form')!;

      expect(new FormData(form).get('minPrice')).toBeNull();
      expect(new FormData(form).get('maxPrice')).toBeNull();

      rerender(<ExternalFormSlider disabled={false} />);
      expect(new FormData(form).get('minPrice')).toBe('20');
      expect(new FormData(form).get('maxPrice')).toBe('80');
    });
  });
});

describe('Slider.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root
        defaultValue={[50]}
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
      </Slider.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root
        defaultValue={[50]}
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
        </article>
      </Slider.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveAttribute('data-orientation', 'horizontal');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/3010
  it('sets `touch-action: none` by default', () => {
    render(
      <Slider.Root defaultValue={[50]} data-testid="root">
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    expect(screen.getByTestId('root').style.touchAction).toBe('none');
  });

  it('allows the `style` prop to override `touch-action`', () => {
    render(
      <Slider.Root defaultValue={[50]} data-testid="root" style={{ touchAction: 'pan-y' }}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    expect(screen.getByTestId('root').style.touchAction).toBe('pan-y');
  });

  it('does not set `touch-action` when disabled', () => {
    render(
      <Slider.Root defaultValue={[50]} data-testid="root" disabled>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb />
      </Slider.Root>,
    );

    expect(screen.getByTestId('root').style.touchAction).toBe('');
  });
});

describe('Slider.Track', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.Track
          ref={ref}
          data-testid="track"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Slider.Range />
        </Slider.Track>
      </Slider.Root>,
    );

    const track = screen.getByTestId('track');
    expect(track).toHaveClass('custom-class');
    expect(track.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(track);

    fireEvent.click(track);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.Track
          asChild
          ref={ref}
          data-testid="track"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <Slider.Range />
          </article>
        </Slider.Track>
      </Slider.Root>,
    );

    const track = screen.getByTestId('track');
    expect(track.tagName).toBe('ARTICLE');
    expect(track).toHaveAttribute('data-orientation', 'horizontal');
    expect(track).toHaveClass('custom-class');
    expect(track.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(track);

    fireEvent.click(track);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Slider.Range', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.Track>
          <Slider.Range
            ref={ref}
            data-testid="range"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </Slider.Track>
      </Slider.Root>,
    );

    const range = screen.getByTestId('range');
    expect(range).toHaveClass('custom-class');
    // The range positions itself with `left`/`right`, so this also proves `style` is merged.
    expect(range.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(range.style.right).toBe('50%');
    expect(ref.current).toBe(range);

    fireEvent.click(range);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.Track>
          <Slider.Range
            asChild
            ref={ref}
            data-testid="range"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </Slider.Range>
        </Slider.Track>
      </Slider.Root>,
    );

    const range = screen.getByTestId('range');
    expect(range.tagName).toBe('ARTICLE');
    expect(range).toHaveAttribute('data-orientation', 'horizontal');
    expect(range).toHaveClass('custom-class');
    expect(range.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(range);

    fireEvent.click(range);
    expect(onClick).toHaveBeenCalled();
  });

  it('produces finite positions when min equals max', () => {
    render(
      <Slider.Root defaultValue={[5]} min={5} max={5}>
        <Slider.Track>
          <Slider.Range data-testid="range" />
        </Slider.Track>
      </Slider.Root>,
    );

    const range = screen.getByTestId('range');
    expect(range.style.left).toBe('0%');
    expect(range.style.right).toBe('100%');
  });

  describe('origin', () => {
    function renderRange(props: React.ComponentProps<typeof Slider.Root>, origin?: number) {
      render(
        <Slider.Root min={-100} max={100} {...props}>
          <Slider.Track>
            <Slider.Range data-testid="range" origin={origin} />
          </Slider.Track>
        </Slider.Root>,
      );
      const range = screen.getByTestId('range');
      return [range.style.left, range.style.right];
    }

    it('fills from `min` by default', () => {
      expect(renderRange({ defaultValue: [50] })).toEqual(['0%', '25%']);
    });

    it('fills from `origin` to a thumb above it', () => {
      expect(renderRange({ defaultValue: [50] }, 0)).toEqual(['50%', '25%']);
    });

    it('fills from `origin` to a thumb below it', () => {
      expect(renderRange({ defaultValue: [-50] }, 0)).toEqual(['25%', '50%']);
    });

    it('has no width when the thumb is at `origin`', () => {
      expect(renderRange({ defaultValue: [0] }, 0)).toEqual(['50%', '50%']);
    });

    it('clamps an `origin` outside of `min` and `max`', () => {
      expect(renderRange({ defaultValue: [50] }, 200)).toEqual(['75%', '0%']);
    });

    it('follows `inverted`', () => {
      expect(renderRange({ defaultValue: [50], inverted: true }, 0)).toEqual(['25%', '50%']);
    });

    it('is ignored with multiple thumbs', () => {
      expect(renderRange({ defaultValue: [-60, 20] }, 80)).toEqual(['20%', '40%']);
    });
  });

  describe('thumbAlignment', () => {
    function setThumbSize(size: { width: number; height: number }) {
      return (thumb: HTMLSpanElement | null) => {
        if (thumb) {
          shimOffsetSize(thumb, size);
        }
      };
    }

    it('ends at the value with the default `edge-proportional`', () => {
      render(
        <Slider.Root defaultValue={[25]}>
          <Slider.Track>
            <Slider.Range data-testid="range" />
          </Slider.Track>
          <Slider.Thumb ref={setThumbSize({ width: 20, height: 20 })} />
        </Slider.Root>,
      );

      const range = screen.getByTestId('range');
      expect(range.style.left).toBe('0%');
      expect(range.style.right).toBe('75%');
    });

    it('ends at the value with `center`', () => {
      render(
        <Slider.Root defaultValue={[25]} thumbAlignment="center">
          <Slider.Track>
            <Slider.Range data-testid="range" />
          </Slider.Track>
          <Slider.Thumb ref={setThumbSize({ width: 20, height: 20 })} />
        </Slider.Root>,
      );

      const range = screen.getByTestId('range');
      expect(range.style.left).toBe('0%');
      expect(range.style.right).toBe('75%');
    });
  });
});

describe('Slider.Thumb', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb
          ref={ref}
          data-testid="thumb"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Slider.Root>,
    );

    const thumb = screen.getByTestId('thumb');
    expect(thumb).toHaveClass('custom-class');
    expect(thumb.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(thumb);

    fireEvent.click(thumb);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb
          asChild
          ref={ref}
          data-testid="thumb"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </Slider.Thumb>
      </Slider.Root>,
    );

    const thumb = screen.getByTestId('thumb');
    expect(thumb.tagName).toBe('ARTICLE');
    expect(thumb).toHaveAttribute('role', 'slider');
    expect(thumb).toHaveAttribute('aria-valuenow', '50');
    expect(thumb).toHaveClass('custom-class');
    expect(thumb.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(thumb);

    fireEvent.click(thumb);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Slider.ThumbTrigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.ThumbProvider>
          <Slider.ThumbTrigger
            ref={ref}
            data-testid="thumb-trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </Slider.ThumbProvider>
      </Slider.Root>,
    );

    const trigger = screen.getByTestId('thumb-trigger');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]}>
        <Slider.ThumbProvider>
          <Slider.ThumbTrigger
            asChild
            ref={ref}
            data-testid="thumb-trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </Slider.ThumbTrigger>
        </Slider.ThumbProvider>
      </Slider.Root>,
    );

    const trigger = screen.getByTestId('thumb-trigger');
    expect(trigger.tagName).toBe('ARTICLE');
    expect(trigger).toHaveAttribute('role', 'slider');
    expect(trigger).toHaveAttribute('aria-valuenow', '50');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Slider.BubbleInput', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]} name="volume">
        <Slider.ThumbProvider>
          <Slider.ThumbTrigger />
          <Slider.BubbleInput
            ref={ref}
            data-testid="bubble-input"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </Slider.ThumbProvider>
      </Slider.Root>,
    );

    const input = screen.getByTestId('bubble-input');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    // The input exists only to carry the value into form data and is never
    // clicked by a user, but the handler still has to survive being spread onto it.
    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <Slider.Root defaultValue={[50]} name="volume">
        <Slider.ThumbProvider>
          <Slider.ThumbTrigger />
          <Slider.BubbleInput
            asChild
            ref={ref}
            data-testid="bubble-input"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <input />
          </Slider.BubbleInput>
        </Slider.ThumbProvider>
      </Slider.Root>,
    );

    const input = screen.getByTestId('bubble-input');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('name', 'volume');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not bubble a programmatic value change to ancestor `onInput` handlers', () => {
    const onAncestorInput = vi.fn();
    const onFormChange = vi.fn();

    function App({ value }: { value: number[] }) {
      return (
        <form onChange={onFormChange}>
          <div onInput={onAncestorInput}>
            <Slider.Root value={value} onValueChange={() => {}} name="volume">
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    const { rerender } = render(<App value={[50]} />);
    onAncestorInput.mockClear();
    onFormChange.mockClear();

    rerender(<App value={[0]} />);

    expect(onAncestorInput).not.toHaveBeenCalled();
    expect(onFormChange).toHaveBeenCalledTimes(1);
  });

  it('bubbles a user-driven value change to ancestor `onInput` handlers', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();
    const onFormChange = vi.fn();

    render(
      <form onChange={onFormChange}>
        <div onInput={onAncestorInput}>
          <Slider.Root defaultValue={[50]} name="volume">
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb />
          </Slider.Root>
        </div>
      </form>,
    );

    screen.getByRole('slider').focus();
    onAncestorInput.mockClear();
    onFormChange.mockClear();

    await user.keyboard('{ArrowRight}');

    expect(onAncestorInput).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledTimes(1);
  });

  it('bubbles a user-driven change to ancestor `onInput` handlers in a controlled slider', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();

    function App() {
      const [value, setValue] = React.useState([50]);
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root value={value} onValueChange={setValue} name="volume">
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);
    screen.getByRole('slider').focus();
    onAncestorInput.mockClear();

    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '51');
    expect(onAncestorInput).toHaveBeenCalledTimes(1);
  });

  it('bubbles a user-driven change to ancestor `onInput` handlers when the controlled value is applied later', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();

    function App() {
      const [value, setValue] = React.useState([50]);
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root
              value={value}
              onValueChange={(nextValue) => {
                setTimeout(() => setValue(nextValue));
              }}
              name="volume"
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);
    screen.getByRole('slider').focus();
    onAncestorInput.mockClear();

    await user.keyboard('{ArrowRight}');
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '51');
    expect(onAncestorInput).toHaveBeenCalledTimes(1);
  });

  it('bubbles a user-driven change to ancestor `onInput` handlers when the controlled value is applied in a transition', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();

    function App() {
      const [value, setValue] = React.useState([50]);
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root
              value={value}
              onValueChange={(nextValue) => {
                React.startTransition(() => setValue(nextValue));
              }}
              name="volume"
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);
    screen.getByRole('slider').focus();
    onAncestorInput.mockClear();

    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '51');
    expect(onAncestorInput).toHaveBeenCalledTimes(1);
  });

  it('bubbles the value a controlled parent applies in place of the user-requested one to ancestor `onInput` handlers', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();
    const onFormChange = vi.fn();

    const START_VALUE = 50;
    const NEXT_VALUE_OFFSET = 9;
    const STEP = 1;

    function App() {
      const [value, setValue] = React.useState([START_VALUE]);
      return (
        <form onChange={onFormChange}>
          <div onInput={onAncestorInput}>
            <Slider.Root
              value={value}
              onValueChange={([nextValue = 0]) => {
                const step = nextValue + NEXT_VALUE_OFFSET;
                return setValue([Math.min(step, 100)]);
              }}
              name="volume"
              step={STEP}
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');

    expect(onAncestorInput).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        target: expect.objectContaining({
          value: `${START_VALUE + NEXT_VALUE_OFFSET + STEP}`,
        }),
      }),
    );
    expect(onFormChange).toHaveBeenCalledTimes(1);
  });

  it('only bubbles the user-driven thumb change to ancestor `onInput` handlers in a range slider', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();

    function App() {
      const [value, setValue] = React.useState([20, 80]);
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root
              value={value}
              onValueChange={([start = 0]) => {
                // Programmatically keep the end thumb 60 units ahead.
                setTimeout(() => setValue([start, start + 60]));
              }}
              name="range"
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);
    const [startThumb, endThumb] = screen.getAllByRole('slider');
    startThumb!.focus();
    onAncestorInput.mockClear();

    await user.keyboard('{ArrowRight}');
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(startThumb).toHaveAttribute('aria-valuenow', '21');
    expect(endThumb).toHaveAttribute('aria-valuenow', '81');
    expect(onAncestorInput).toHaveBeenCalledTimes(1);
    expect(onAncestorInput.mock.calls[0]![0].target).toHaveValue('21');
  });

  it('only bubbles the user-driven thumb change to ancestor `onInput` handlers when a controlled parent moves another thumb in the same render', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();

    const START_VALUE = 20;
    const END_VALUE = 80;
    const STEP = 1;

    function App() {
      const [value, setValue] = React.useState([START_VALUE, END_VALUE]);
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root
              value={value}
              onValueChange={([start = 0]) =>
                setValue([
                  start,
                  // update end thumb to ensure the programmatic change is not
                  // captured as the user-driven change
                  start + 60,
                ])
              }
              name="range"
              step={STEP}
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);
    const [startThumb] = screen.getAllByRole('slider');
    startThumb!.focus();
    await user.keyboard('{ArrowRight}');

    expect(onAncestorInput).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        target: expect.objectContaining({
          value: `${START_VALUE + STEP}`,
        }),
      }),
    );
  });

  it('bubbles every thumb value a user drag changes to ancestor `onInput` handlers when a controlled parent adjusts the values', () => {
    const onAncestorInput = vi.fn();

    const START_VALUE = 20;
    const END_VALUE = 30;
    const STEP = 1;

    function App() {
      const [value, setValue] = React.useState([START_VALUE, END_VALUE]);
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root
              data-testid="slider"
              value={value}
              step={STEP}
              onValueChange={(nextValues) => {
                const next = nextValues.map((nextValue) => Math.min(nextValue + 1, 100));
                return setValue(next);
              }}
              name="range"
            >
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    render(<App />);

    // With a width of 100 over the [0, 100] range, each pixel equals one unit
    // of value.
    const slider = screen.getByTestId('slider');
    shimBoundingClientRect(slider, {
      width: 100,
      height: 10,
      right: 100,
      bottom: 10,
    });

    shimPointerCapture(slider);

    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 20 });

    // Dragging the start thumb past the end thumb re-sorts the values, so the
    // drag changes both thumb values: [20, 30] -> [30, 40].
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 40 });

    expect(onAncestorInput).toHaveBeenCalledTimes(2);
    expect(onAncestorInput.mock.calls.map(([event]) => event.target.value)).toEqual([
      //
      `${START_VALUE + 10 + STEP}`,
      `${END_VALUE + 10 + STEP}`,
    ]);
  });

  it('does not treat a programmatic change as user-driven after a rejected user interaction', async () => {
    const user = userEvent.setup();
    const onAncestorInput = vi.fn();

    function App({ value }: { value: number[] }) {
      return (
        <form>
          <div onInput={onAncestorInput}>
            <Slider.Root value={value} onValueChange={() => {}} name="volume">
              <Slider.Track>
                <Slider.Range />
              </Slider.Track>
              <Slider.Thumb />
            </Slider.Root>
          </div>
        </form>
      );
    }

    const { rerender } = render(<App value={[50]} />);
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');

    onAncestorInput.mockClear();

    rerender(<App value={[0]} />);

    expect(onAncestorInput).not.toHaveBeenCalled();
  });

  it('does not re-render the slider for pointer moves that do not change the value', () => {
    const onRender = vi.fn();

    render(
      <React.Profiler id="slider" onRender={onRender}>
        <Slider.Root data-testid="slider" defaultValue={[50]} step={10} name="volume">
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
      </React.Profiler>,
    );

    // With a width of 100 over the [0, 100] range, each pixel equals one unit
    // of value, so moves between 46px and 54px all snap to the same step (50).
    const slider = screen.getByTestId('slider');
    shimBoundingClientRect(slider, {
      width: 100,
      height: 10,
      right: 100,
      bottom: 10,
    });
    shimPointerCapture(slider);

    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 50 });
    onRender.mockClear();

    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 51 });
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 52 });
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 53 });

    expect(onRender).not.toHaveBeenCalled();
  });
});

/**
 * jsdom implements the `PointerEvent` interface but not the pointer capture
 * methods that the slide handlers rely on, so we stub them here.
 *
 * See https://github.com/jsdom/jsdom/pull/2666
 */
describe('given a Slider in a disabled fieldset', () => {
  afterEach(cleanup);

  it('should be disabled until the fieldset is enabled', () => {
    const { rerender } = render(
      <fieldset disabled>
        <Slider.Root data-testid="root" defaultValue={[50]}>
          <Slider.Track data-testid="track">
            <Slider.Range data-testid="range" />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
      </fieldset>,
    );
    const root = screen.getByTestId('root');
    const thumb = screen.getByRole('slider');
    shimBoundingClientRect(root, { width: 100, height: 10, right: 100, bottom: 10 });
    shimPointerCapture(root);

    expect(root).toHaveAttribute('aria-disabled', 'true');
    expect(root).toHaveAttribute('data-disabled');
    expect(screen.getByTestId('track')).toHaveAttribute('data-disabled');
    expect(screen.getByTestId('range')).toHaveAttribute('data-disabled');
    expect(thumb).toHaveAttribute('data-disabled');
    expect(thumb).not.toHaveAttribute('tabindex');
    fireEvent.pointerDown(root, { pointerId: 1, clientX: 10 });
    fireEvent.pointerUp(root, { pointerId: 1, clientX: 10 });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(getThumbValue()).toBe(50);

    rerender(
      <fieldset>
        <Slider.Root data-testid="root" defaultValue={[50]}>
          <Slider.Track data-testid="track">
            <Slider.Range data-testid="range" />
          </Slider.Track>
          <Slider.Thumb />
        </Slider.Root>
      </fieldset>,
    );
    expect(root).not.toHaveAttribute('aria-disabled');
    expect(root).not.toHaveAttribute('data-disabled');
    expect(thumb).toHaveAttribute('tabindex', '0');
    fireEvent.pointerDown(root, { pointerId: 1, clientX: 10 });
    fireEvent.pointerUp(root, { pointerId: 1, clientX: 10 });
    expect(getThumbValue()).toBe(10);
  });
});

function shimPointerCapture(element: HTMLElement) {
  element.setPointerCapture = () => {};
  element.releasePointerCapture = () => {};
  element.hasPointerCapture = () => true;
}

function shimBoundingClientRect(element: HTMLElement, rect: Partial<DOMRect>) {
  element.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    bottom: 0,
    right: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    ...rect,
    toJSON: () => {},
  });
}

function shimOffsetSize(element: HTMLElement, size: { width: number; height: number }) {
  Object.defineProperty(element, 'offsetWidth', { configurable: true, value: size.width });
  Object.defineProperty(element, 'offsetHeight', { configurable: true, value: size.height });
}
