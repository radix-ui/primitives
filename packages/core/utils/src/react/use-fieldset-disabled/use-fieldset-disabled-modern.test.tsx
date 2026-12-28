import * as React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFieldsetDisabled } from './use-fieldset-disabled-modern';

function Control() {
  const [element, setElement] = React.useState<HTMLSpanElement | null>(null);
  const isDisabled = useFieldsetDisabled(element);
  return (
    <span ref={setElement} data-testid="control">
      {isDisabled ? 'disabled' : 'enabled'}
    </span>
  );
}

const MemoizedControl = React.memo(Control);

describe('useFieldsetDisabled', () => {
  afterEach(cleanup);

  it('is enabled outside of a fieldset', () => {
    render(<Control />);
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');
  });

  it('is enabled in an enabled fieldset', () => {
    render(
      <fieldset>
        <Control />
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');
  });

  it('is disabled in a disabled fieldset', () => {
    render(
      <fieldset disabled>
        <Control />
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('disabled');
  });

  it('is disabled when an outer fieldset is disabled', () => {
    render(
      <fieldset disabled>
        <fieldset>
          <Control />
        </fieldset>
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('disabled');
  });

  it('is enabled in the first legend of a disabled fieldset', () => {
    render(
      <fieldset disabled>
        <legend>
          <Control />
        </legend>
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');
  });

  it('is disabled in a second legend of a disabled fieldset', () => {
    render(
      <fieldset disabled>
        <legend>First</legend>
        <legend>
          <Control />
        </legend>
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('disabled');
  });

  it('is disabled in the first legend of a fieldset inside of a disabled fieldset', () => {
    render(
      <fieldset disabled>
        <fieldset disabled>
          <legend>
            <Control />
          </legend>
        </fieldset>
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('disabled');
  });

  it('updates when the fieldset changes', () => {
    const { rerender } = render(
      <fieldset>
        <Control />
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');

    rerender(
      <fieldset disabled>
        <Control />
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('disabled');

    rerender(
      <fieldset>
        <Control />
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');
  });

  it('updates when the fieldset changes without re-rendering the control', async () => {
    const { rerender } = render(
      <fieldset>
        <MemoizedControl />
      </fieldset>,
    );
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');

    await act(async () =>
      rerender(
        <fieldset disabled>
          <MemoizedControl />
        </fieldset>,
      ),
    );
    expect(screen.getByTestId('control')).toHaveTextContent('disabled');

    await act(async () =>
      rerender(
        <fieldset>
          <MemoizedControl />
        </fieldset>,
      ),
    );
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');
  });

  it('does not update outside of `act` when the control re-renders with the fieldset', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <fieldset>
        <Control />
      </fieldset>,
    );

    rerender(
      <fieldset disabled>
        <Control />
      </fieldset>,
    );
    await new Promise((resolve) => setTimeout(resolve));

    rerender(
      <fieldset>
        <Control />
      </fieldset>,
    );
    await new Promise((resolve) => setTimeout(resolve));

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('updates when the fieldset changes in an effect on mount', async () => {
    function App() {
      const [isMounted, setIsMounted] = React.useState(false);
      React.useLayoutEffect(() => setIsMounted(true), []);
      return (
        <fieldset disabled={!isMounted}>
          <MemoizedControl />
        </fieldset>
      );
    }

    await act(async () => render(<App />));
    expect(screen.getByTestId('control')).toHaveTextContent('enabled');
  });

  it('only schedules one update when the fieldset changes', async () => {
    const onRender = vi.fn();
    function TrackedControl() {
      const [element, setElement] = React.useState<HTMLSpanElement | null>(null);
      useFieldsetDisabled(element);
      onRender();
      return <span ref={setElement} />;
    }

    const { rerender } = render(
      <fieldset>
        <TrackedControl />
      </fieldset>,
    );
    onRender.mockClear();

    rerender(
      <fieldset disabled>
        <TrackedControl />
      </fieldset>,
    );
    // Wait for the observer
    await act(async () => {});
    // Once with the `fieldset`, and once more to update
    expect(onRender).toHaveBeenCalledTimes(2);
  });
});
