import * as React from 'react';
import userEvent from '@testing-library/user-event';
import { act, cleanup, render, waitFor, fireEvent, screen } from '@testing-library/react';
import * as FocusScope from './focus-scope';
import type { RenderResult } from '@testing-library/react';
import { afterEach, describe, it, beforeEach, vi, expect } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';

const INNER_NAME_INPUT_LABEL = 'Name';
const INNER_EMAIL_INPUT_LABEL = 'Email';
const INNER_SUBMIT_LABEL = 'Submit';

describe('FocusScope', () => {
  afterEach(cleanup);

  describe('given a default FocusScope', () => {
    let rendered: RenderResult;
    let tabbableFirst: HTMLInputElement;
    let tabbableSecond: HTMLInputElement;
    let tabbableLast: HTMLButtonElement;

    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <TestField label={INNER_EMAIL_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          <TestField label="other" />
          <button>some outer button</button>
        </div>,
      );
      tabbableFirst = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      tabbableSecond = rendered.getByLabelText(INNER_EMAIL_INPUT_LABEL) as HTMLInputElement;
      tabbableLast = rendered.getByText(INNER_SUBMIT_LABEL) as HTMLButtonElement;
    });

    it('should move focus back into the scope when it moves to an outside element', async () => {
      const outerInput = rendered.getByLabelText('other') as HTMLInputElement;
      tabbableSecond.focus();
      outerInput.focus();
      await waitFor(() => expect(tabbableSecond).toHaveFocus());
    });

    it('should focus the next element in the scope on tab', async () => {
      tabbableFirst.focus();
      await userEvent.tab();
      await waitFor(() => expect(tabbableSecond).toHaveFocus());
    });

    it('should focus the last element in the scope on shift+tab from the first element in scope', async () => {
      tabbableFirst.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(tabbableLast).toHaveFocus());
    });

    it('should focus the first element in scope on tab from the last element in scope', async () => {
      tabbableLast.focus();
      await userEvent.tab();
      await waitFor(() => expect(tabbableFirst).toHaveFocus());
    });

    it('should wrap focus on a plain shift+tab keydown from the first element in scope', () => {
      tabbableFirst.focus();
      const notCancelled = fireEvent.keyDown(tabbableFirst, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 9,
      });
      expect(notCancelled).toBe(false);
      expect(tabbableLast).toHaveFocus();
    });

    it('should leave a tab that belongs to an IME composition to the input method', () => {
      tabbableFirst.focus();
      const notCancelled = fireEvent.keyDown(tabbableFirst, {
        key: 'Tab',
        shiftKey: true,
        isComposing: true,
      });
      expect(notCancelled).toBe(true);
      expect(tabbableFirst).toHaveFocus();
    });

    it('should leave a tab the IME processed (keyCode 229) to the input method', () => {
      tabbableFirst.focus();
      const notCancelled = fireEvent.keyDown(tabbableFirst, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 229,
      });
      expect(notCancelled).toBe(true);
      expect(tabbableFirst).toHaveFocus();
    });
  });

  describe('given a FocusScope where the first focusable has a negative tabindex', () => {
    let rendered: RenderResult;
    let tabbableSecond: HTMLInputElement;
    let tabbableLast: HTMLButtonElement;

    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} tabIndex={-1} />
              <TestField label={INNER_EMAIL_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          <TestField label="other" />
          <button>some outer button</button>
        </div>,
      );
      tabbableSecond = rendered.getByLabelText(INNER_EMAIL_INPUT_LABEL) as HTMLInputElement;
      tabbableLast = rendered.getByText(INNER_SUBMIT_LABEL) as HTMLButtonElement;
    });

    it('should skip the element with a negative tabindex on tab', async () => {
      tabbableLast.focus();
      await userEvent.tab();
      await waitFor(() => expect(tabbableSecond).toHaveFocus());
    });

    it('should skip the element with a negative tabindex on shift+tab', async () => {
      tabbableSecond.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(tabbableLast).toHaveFocus());
    });
  });

  describe('given a trapped FocusScope with branches', () => {
    function BranchHarness({ withBranch }: { withBranch: boolean }) {
      const [branch, setBranch] = React.useState<HTMLElement | null>(null);
      return (
        <div>
          <FocusScope.Root asChild loop trapped branches={withBranch && branch ? [branch] : []}>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          {/* Simulates portalled content of a nested layer living outside the scope's subtree */}
          <div ref={setBranch}>
            <input aria-label="branch-input" />
          </div>
        </div>
      );
    }

    it('reclaims focus moved into an unregistered outside node', async () => {
      const rendered = render(<BranchHarness withBranch={false} />);
      const inner = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      const branchInput = rendered.getByLabelText('branch-input') as HTMLInputElement;
      inner.focus();
      branchInput.focus();
      await waitFor(() => expect(inner).toHaveFocus());
      expect(branchInput).not.toHaveFocus();
    });

    it('keeps focus when it moves into a registered branch', async () => {
      const rendered = render(<BranchHarness withBranch />);
      const inner = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      const branchInput = rendered.getByLabelText('branch-input') as HTMLInputElement;
      inner.focus();
      branchInput.focus();
      await waitFor(() => expect(branchInput).toHaveFocus());
    });
  });

  describe('given a trapped FocusScope whose content gets removed', () => {
    function RemovableContentHarness() {
      const [hasHint, setHasHint] = React.useState(true);
      const [hasRemovableButton, setHasRemovableButton] = React.useState(true);
      return (
        <FocusScope.Root trapped data-testid="scope">
          <TestField label={INNER_NAME_INPUT_LABEL} />
          {hasHint && <p>hint</p>}
          <button type="button" onClick={() => setHasHint(false)}>
            remove hint
          </button>
          {hasRemovableButton && (
            <button type="button" onClick={() => setHasRemovableButton(false)}>
              remove me
            </button>
          )}
        </FocusScope.Root>
      );
    }

    it('moves focus to the container when the focused element is removed', async () => {
      const rendered = render(<RemovableContentHarness />);
      const scope = rendered.getByTestId('scope');
      const removableButton = rendered.getByText('remove me');
      removableButton.focus();
      fireEvent.click(removableButton);
      await waitFor(() => expect(scope).toHaveFocus());
    });

    // Regression test for https://github.com/radix-ui/primitives/issues/2436
    it('does not move focus to the container when another element is removed while focus is on the body', async () => {
      const rendered = render(<RemovableContentHarness />);
      const scope = rendered.getByTestId('scope');
      const input = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      input.focus();
      // Browsers report the body as the active element while focus moves between two elements.
      input.blur();
      fireEvent.click(rendered.getByText('remove hint'));
      await waitFor(() => expect(rendered.queryByText('hint')).not.toBeInTheDocument());
      // Let the mutation observer callback run.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(scope).not.toHaveFocus();
      expect(document.body).toHaveFocus();
    });
  });

  describe('given a FocusScope with internal focus handlers', () => {
    const handleLastFocusableElementBlur = vi.fn();
    let rendered: RenderResult;
    let tabbableFirst: HTMLInputElement;
    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <button onBlur={handleLastFocusableElementBlur}>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
        </div>,
      );
      tabbableFirst = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
    });

    it('should properly blur the last element in the scope before cycling back', async () => {
      // Tab back and then tab forward to cycle through the scope
      tabbableFirst.focus();
      await userEvent.tab({ shift: true });
      await userEvent.tab();
      await waitFor(() => expect(handleLastFocusableElementBlur).toHaveBeenCalledTimes(1));
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3963
  describe('ref stability', () => {
    it('keeps a stable composed ref (no infinite render loop)', () => {
      assertStableComposedRef((ref) => (
        <FocusScope.Root asChild ref={ref}>
          <button type="button">Click me</button>
        </FocusScope.Root>
      ));
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4148
  describe('unmount timer', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });

    it('does not read realm globals after the environment has been torn down', () => {
      vi.useFakeTimers();
      const onUnmountAutoFocus = vi.fn();
      const rendered = render(
        <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
          <TestField label={INNER_NAME_INPUT_LABEL} />
        </FocusScope.Root>,
      );
      const body = document.body;

      rendered.unmount();

      // Simulate a test runner restoring Node's globals once the test file has finished (vitest +
      // jsdom): the container's document still exists, but the globals no longer belong to it.
      // Node's `CustomEvent` isn't a jsdom `Event`, so dispatching one would throw.
      class NodeCustomEvent {
        constructor(public type: string) {}
      }
      vi.stubGlobal('CustomEvent', NodeCustomEvent);
      vi.stubGlobal('HTMLInputElement', undefined);
      vi.stubGlobal('document', undefined);

      expect(() => vi.runAllTimers()).not.toThrow();
      expect(onUnmountAutoFocus).toHaveBeenCalledTimes(1);
      expect(body.ownerDocument.activeElement).toBe(body);
    });

    it('still restores focus and honours `preventDefault` after unmount', () => {
      vi.useFakeTimers();
      const outer = document.createElement('input');
      document.body.appendChild(outer);
      outer.focus();

      const rendered = render(
        <FocusScope.Root trapped>
          <TestField label={INNER_NAME_INPUT_LABEL} />
        </FocusScope.Root>,
      );
      expect(rendered.getByLabelText(INNER_NAME_INPUT_LABEL)).toHaveFocus();
      rendered.unmount();
      vi.runAllTimers();
      expect(outer).toHaveFocus();

      const prevented = render(
        <FocusScope.Root trapped onUnmountAutoFocus={(event) => event.preventDefault()}>
          <TestField label={INNER_EMAIL_INPUT_LABEL} />
        </FocusScope.Root>,
      );
      const inner = prevented.getByLabelText(INNER_EMAIL_INPUT_LABEL);
      expect(inner).toHaveFocus();
      prevented.unmount();
      vi.runAllTimers();
      expect(outer).not.toHaveFocus();

      outer.remove();
    });
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/4226
  describe('Suspense hide and reveal', () => {
    const pending = new Promise<never>(() => {});

    function Suspend({ suspended }: { suspended: boolean }) {
      if (suspended) {
        throw pending;
      }
      return null;
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      cleanup();
      act(() => vi.runOnlyPendingTimers());
      vi.useRealTimers();
    });

    it('keeps a revealed scope registered so the next scope can pause it', () => {
      const onUnmountAutoFocus = vi.fn((event: Event) => event.preventDefault());
      function Test({ suspended = false, secondOpen = false }) {
        return (
          <React.Suspense fallback={<p>Loading</p>}>
            <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
              <TestField label="First scope" />
              <Suspend suspended={suspended} />
            </FocusScope.Root>
            {secondOpen && (
              <FocusScope.Root trapped>
                <TestField label="Second scope" />
              </FocusScope.Root>
            )}
          </React.Suspense>
        );
      }

      const rendered = render(<Test />);
      rendered.rerender(<Test suspended />);
      expect(screen.getByText('Loading')).toBeVisible();
      rendered.rerender(<Test />);
      expect(screen.queryByText('Loading')).not.toBeInTheDocument();
      act(() => vi.runOnlyPendingTimers());
      expect(onUnmountAutoFocus).not.toHaveBeenCalled();

      rendered.rerender(<Test secondOpen />);
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
      screen.getByLabelText('First scope').focus();
      expect(screen.getByLabelText('Second scope')).toHaveFocus();

      rendered.rerender(<Test />);
      act(() => vi.runOnlyPendingTimers());
      expect(screen.getByLabelText('First scope')).toHaveFocus();
      expect(onUnmountAutoFocus).not.toHaveBeenCalled();
    });

    it('keeps the top scope active when sibling scopes are hidden and revealed together', () => {
      const onUnmountAutoFocus = vi.fn((event: Event) => event.preventDefault());
      function Test({ suspended = false }) {
        return (
          <>
            <input aria-label="Outside" />
            <React.Suspense fallback={<p>Loading</p>}>
              <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
                <TestField label="First scope" />
              </FocusScope.Root>
              <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
                <TestField label="Second scope" />
                <Suspend suspended={suspended} />
              </FocusScope.Root>
            </React.Suspense>
          </>
        );
      }

      const rendered = render(<Test />);
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
      rendered.rerender(<Test suspended />);
      expect(screen.getByText('Loading')).toBeVisible();
      rendered.rerender(<Test />);
      expect(screen.queryByText('Loading')).not.toBeInTheDocument();
      act(() => vi.runOnlyPendingTimers());
      expect(onUnmountAutoFocus).not.toHaveBeenCalled();

      screen.getByLabelText('Second scope').focus();
      screen.getByLabelText('Outside').focus();
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
      screen.getByLabelText('First scope').focus();
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
    });

    it('keeps the top scope active when nested scopes are hidden and revealed together', () => {
      const onUnmountAutoFocus = vi.fn((event: Event) => event.preventDefault());
      function Test({ suspended = false, secondOpen = false }) {
        return (
          <React.Suspense fallback={<p>Loading</p>}>
            <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
              <TestField label="First scope" />
              {secondOpen && (
                <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
                  <TestField label="Second scope" />
                  <Suspend suspended={suspended} />
                </FocusScope.Root>
              )}
            </FocusScope.Root>
          </React.Suspense>
        );
      }

      const rendered = render(<Test />);
      rendered.rerender(<Test secondOpen />);
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
      rendered.rerender(<Test suspended secondOpen />);
      expect(screen.getByText('Loading')).toBeVisible();
      rendered.rerender(<Test secondOpen />);
      expect(screen.queryByText('Loading')).not.toBeInTheDocument();
      act(() => vi.runOnlyPendingTimers());
      expect(onUnmountAutoFocus).not.toHaveBeenCalled();

      screen.getByLabelText('Second scope').focus();
      screen.getByLabelText('First scope').focus();
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
    });
  });

  describe('given a FocusScope with hidden elements', () => {
    let rendered: RenderResult;
    let visibleFirst: HTMLInputElement;
    let visibleLast: HTMLButtonElement;

    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <TestField label="hidden-display" style={{ display: 'none' }} />
              <TestField label="hidden-visibility" style={{ visibility: 'hidden' }} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
        </div>,
      );
      visibleFirst = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      visibleLast = rendered.getByText(INNER_SUBMIT_LABEL) as HTMLButtonElement;
    });

    it('should skip elements with display: none when looping backward', async () => {
      visibleFirst.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(visibleLast).toHaveFocus());
    });

    it('should skip elements with visibility: hidden when looping forward', async () => {
      visibleLast.focus();
      await userEvent.tab();
      await waitFor(() => expect(visibleFirst).toHaveFocus());
    });
  });
});

function TestField({ label, ...props }: { label: string } & React.ComponentProps<'input'>) {
  return (
    <label>
      <span>{label}</span>
      <input type="text" name={label.toLowerCase()} {...props} />
    </label>
  );
}

describe('FocusScope.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <FocusScope.Root
        ref={ref}
        data-testid="scope"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        Scope
      </FocusScope.Root>,
    );

    const scope = screen.getByTestId('scope');
    expect(scope.tagName).toBe('DIV');
    expect(scope).toHaveClass('custom-class');
    expect(scope.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scope);

    fireEvent.click(scope);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <FocusScope.Root
        asChild
        ref={ref}
        data-testid="scope"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>Scope</article>
      </FocusScope.Root>,
    );

    const scope = screen.getByTestId('scope');
    expect(scope.tagName).toBe('ARTICLE');
    // The scope's own `tabIndex` has to land on the slotted element too, since it is what makes the
    // container focusable when it holds no tabbable candidates.
    expect(scope).toHaveAttribute('tabindex', '-1');
    expect(scope).toHaveClass('custom-class');
    expect(scope.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scope);

    fireEvent.click(scope);
    expect(onClick).toHaveBeenCalled();
  });

  // A trapped scope adds focus listeners and a mutation observer around the same element, so it is
  // worth checking that the props still reach it.
  it('forwards props to the child element when `asChild` is set on a trapped, looping scope', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <FocusScope.Root
        trapped
        loop
        asChild
        ref={ref}
        data-testid="scope"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <button type="button">Inside</button>
        </article>
      </FocusScope.Root>,
    );

    const scope = screen.getByTestId('scope');
    expect(scope.tagName).toBe('ARTICLE');
    expect(scope).toHaveClass('custom-class');
    expect(scope.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scope);

    fireEvent.click(scope);
    expect(onClick).toHaveBeenCalled();
  });
});
