import * as React from 'react';
import * as ReactDOM from 'react-dom';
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

    it('does not recurse when an outside element refocuses itself on blur', async () => {
      const rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          <input aria-label="outside-input" onBlur={(event) => event.currentTarget.focus()} />
        </div>,
      );
      const inner = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      const outsideInput = rendered.getByLabelText('outside-input') as HTMLInputElement;
      inner.focus();
      outsideInput.focus();
      await waitFor(() => expect(inner).toHaveFocus());
      expect(outsideInput).not.toHaveFocus();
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

  // Regression tests for https://github.com/radix-ui/primitives/issues/4261
  describe('when the focused element is removed', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('recovers focus immediately while the document has focus', async () => {
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      render(
        <FocusScope.Root trapped data-testid="scope">
          <input aria-label="removable" />
        </FocusScope.Root>,
      );
      const input = screen.getByLabelText('removable');
      expect(input).toHaveFocus();

      await act(async () => input.remove());

      expect(screen.getByTestId('scope')).toHaveFocus();
    });

    it('waits for the document to regain focus and keeps subsequent tabbing trapped', async () => {
      const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      render(
        <>
          <FocusScope.Root trapped loop data-testid="scope">
            <input aria-label="removable" />
            <input aria-label="remaining" />
            <button>Last</button>
          </FocusScope.Root>
          <input aria-label="outside" />
        </>,
      );
      const scope = screen.getByTestId('scope');
      const focus = vi.spyOn(scope, 'focus');
      hasFocus.mockReturnValue(false);
      fireEvent(window, new FocusEvent('blur'));

      await act(async () => screen.getByLabelText('removable').remove());

      expect(document.body).toHaveFocus();
      expect(focus).not.toHaveBeenCalled();

      hasFocus.mockReturnValue(true);
      fireEvent(window, new FocusEvent('focus'));
      expect(scope).toHaveFocus();

      await userEvent.tab();
      expect(screen.getByLabelText('remaining')).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByLabelText('remaining')).toHaveFocus();
      screen.getByLabelText('outside').focus();
      expect(screen.getByLabelText('remaining')).toHaveFocus();
    });

    it('preserves a control already focused when the document regains focus', async () => {
      const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      render(
        <FocusScope.Root trapped data-testid="scope">
          <input aria-label="removable" />
          <input aria-label="remaining" />
        </FocusScope.Root>,
      );
      const focus = vi.spyOn(screen.getByTestId('scope'), 'focus');
      hasFocus.mockReturnValue(false);
      await act(async () => screen.getByLabelText('removable').remove());
      expect(focus).not.toHaveBeenCalled();

      hasFocus.mockReturnValue(true);
      screen.getByLabelText('remaining').focus();
      fireEvent(window, new FocusEvent('focus'));

      expect(screen.getByLabelText('remaining')).toHaveFocus();
      expect(focus).not.toHaveBeenCalled();
    });

    it('does not let a paused scope recover focus from a newer scope', async () => {
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      render(
        <FocusScope.Root trapped data-testid="paused-scope">
          <input aria-label="removable" />
        </FocusScope.Root>,
      );
      const pausedFocus = vi.spyOn(screen.getByTestId('paused-scope'), 'focus');
      render(
        <FocusScope.Root trapped onMountAutoFocus={(event) => event.preventDefault()}>
          <input aria-label="new-scope" />
        </FocusScope.Root>,
      );

      await act(async () => screen.getByLabelText('removable').remove());
      fireEvent(window, new FocusEvent('focus'));

      expect(pausedFocus).not.toHaveBeenCalled();
    });

    it('cancels deferred recovery when trapping is disabled', async () => {
      const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      const rendered = render(
        <FocusScope.Root trapped data-testid="scope">
          <input aria-label="removable" />
        </FocusScope.Root>,
      );
      const focus = vi.spyOn(screen.getByTestId('scope'), 'focus');
      hasFocus.mockReturnValue(false);
      await act(async () => screen.getByLabelText('removable').remove());
      expect(focus).not.toHaveBeenCalled();

      rendered.rerender(
        <FocusScope.Root trapped={false} data-testid="scope">
          <input aria-label="removable" />
        </FocusScope.Root>,
      );
      hasFocus.mockReturnValue(true);
      fireEvent(window, new FocusEvent('focus'));

      expect(focus).not.toHaveBeenCalled();
    });

    it('recovers focus when a nested scope unmounts and the parent resumes', async () => {
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      function Example({ open }: { open: boolean }) {
        return (
          <FocusScope.Root trapped data-testid="scope">
            <input aria-label="remaining" />
            {open && (
              <FocusScope.Root onUnmountAutoFocus={(event) => event.preventDefault()}>
                <input aria-label="removable" />
              </FocusScope.Root>
            )}
          </FocusScope.Root>
        );
      }
      const rendered = render(<Example open={false} />);
      rendered.rerender(<Example open />);
      expect(screen.getByLabelText('removable')).toHaveFocus();

      rendered.rerender(<Example open={false} />);

      await waitFor(() => expect(screen.getByTestId('scope')).toHaveFocus());
      await userEvent.tab();
      expect(screen.getByLabelText('remaining')).toHaveFocus();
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

    it('keeps the top scope active when only the scope below it suspends', () => {
      function Test({ suspended = false }) {
        return (
          <>
            <React.Suspense fallback={<p>Loading</p>}>
              <FocusScope.Root trapped>
                <TestField label="First scope" />
                <Suspend suspended={suspended} />
              </FocusScope.Root>
            </React.Suspense>
            <FocusScope.Root trapped>
              <TestField label="Second scope" />
            </FocusScope.Root>
          </>
        );
      }

      const rendered = render(<Test />);
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
      rendered.rerender(<Test suspended />);
      expect(screen.getByText('Loading')).toBeVisible();
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
      rendered.rerender(<Test />);
      act(() => vi.runOnlyPendingTimers());
      expect(screen.getByLabelText('Second scope')).toHaveFocus();

      screen.getByLabelText('First scope').focus();
      expect(screen.getByLabelText('Second scope')).toHaveFocus();
    });

    it('keeps the parent trap until focus enters a revealed portalled scope', () => {
      function Test({ suspended = false }) {
        return (
          <>
            <button type="button">outside</button>
            <React.Suspense fallback={<p>Loading</p>}>
              <FocusScope.Root trapped>
                <button type="button">parent</button>
                {ReactDOM.createPortal(
                  <FocusScope.Root trapped onMountAutoFocus={(event) => event.preventDefault()}>
                    <button type="button">child</button>
                    <Suspend suspended={suspended} />
                  </FocusScope.Root>,
                  document.body,
                )}
              </FocusScope.Root>
            </React.Suspense>
          </>
        );
      }

      const rendered = render(<Test />);
      expect(screen.getByText('parent')).toHaveFocus();
      rendered.rerender(<Test suspended />);
      expect(screen.getByText('Loading')).toBeVisible();
      rendered.rerender(<Test />);
      act(() => vi.runOnlyPendingTimers());

      screen.getByText('outside').focus();
      expect(screen.getByText('parent')).toHaveFocus();
      screen.getByText('child').focus();
      expect(screen.getByText('child')).toHaveFocus();
      screen.getByText('parent').focus();
      expect(screen.getByText('child')).toHaveFocus();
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

  describe('given a FocusScope with a native radio group', () => {
    it('focuses the checked radio when it mounts', () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" defaultChecked />
            <button type="button">last</button>
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    });

    it('wraps on tab from a checked radio at the end', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <button type="button">first</button>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" defaultChecked />
            <input type="radio" name="size" aria-label="c" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'b' }).focus();
      await userEvent.tab();
      expect(screen.getByText('first')).toHaveFocus();
    });

    it('wraps on shift+tab to an enabled radio when the checked one is in a disabled fieldset', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <button type="button">first</button>
            <fieldset disabled>
              <input type="radio" name="size" aria-label="a" defaultChecked />
            </fieldset>
            <input type="radio" name="size" aria-label="b" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      expect(screen.getByText('first')).toHaveFocus();
      await userEvent.tab({ shift: true });
      expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByText('first')).toHaveFocus();
    });

    it('wraps on tab from an unchecked radio after the checked one', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <button type="button">first</button>
            <input type="radio" name="size" aria-label="a" defaultChecked />
            <input type="radio" name="size" aria-label="b" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'b' }).focus();
      await userEvent.tab();
      expect(screen.getByText('first')).toHaveFocus();
    });

    it('wraps on tab from the first radio of a group at the end with nothing checked', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <button type="button">first</button>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'a' }).focus();
      await userEvent.tab();
      expect(screen.getByText('first')).toHaveFocus();
    });

    it('wraps on shift+tab from a checked radio at the start', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" defaultChecked />
            <button type="button">last</button>
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'b' }).focus();
      await userEvent.tab({ shift: true });
      expect(screen.getByText('last')).toHaveFocus();
    });

    it('wraps on shift+tab from the last radio of a group at the start with nothing checked', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" />
            <button type="button">last</button>
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'b' }).focus();
      await userEvent.tab({ shift: true });
      expect(screen.getByText('last')).toHaveFocus();
    });

    it('wraps to the checked radio on tab', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" defaultChecked />
            <button type="button">last</button>
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByText('last').focus();
      await userEvent.tab();
      expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    });

    it('wraps to the checked radio on shift+tab', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <button type="button">first</button>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" defaultChecked />
            <input type="radio" name="size" aria-label="c" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByText('first').focus();
      await userEvent.tab({ shift: true });
      expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    });

    it('does not skip a button between the radios on tab', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" />
            <button type="button">middle</button>
            <input type="radio" name="size" aria-label="b" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'a' }).focus();
      await userEvent.tab();
      expect(screen.getByText('middle')).toHaveFocus();
    });

    it('does not skip a button between the radios on shift+tab', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" />
            <button type="button">middle</button>
            <input type="radio" name="size" aria-label="b" />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'b' }).focus();
      await userEvent.tab({ shift: true });
      expect(screen.getByText('middle')).toHaveFocus();
    });

    // Chromium skips the last radio here if focus was on the first one before
    it('moves to the rest of the group itself on tab from a button between the radios', () => {
      render(
        <FocusScope.Root loop trapped>
          <input type="radio" name="size" aria-label="a" />
          <button type="button">middle</button>
          <input type="radio" name="size" aria-label="b" />
          <input type="radio" name="size" aria-label="c" />
        </FocusScope.Root>,
      );
      const middle = screen.getByText('middle');
      middle.focus();
      const notCancelled = fireEvent.keyDown(middle, { key: 'Tab', keyCode: 9 });
      expect(notCancelled).toBe(false);
      expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    });

    it('leaves tab to the browser when moving into a group that focus was not in', () => {
      render(
        <FocusScope.Root loop trapped>
          <button type="button">first</button>
          <input type="radio" name="size" aria-label="a" />
          <input type="radio" name="size" aria-label="b" defaultChecked />
        </FocusScope.Root>,
      );
      const first = screen.getByText('first');
      first.focus();
      const notCancelled = fireEvent.keyDown(first, { key: 'Tab', keyCode: 9 });
      expect(notCancelled).toBe(true);
      expect(first).toHaveFocus();
    });

    // `user-event` skips the checked radio here, like Safari does
    it('does not leave the scope on tab from an unchecked radio before the checked one', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <button type="button">first</button>
            <input type="radio" name="size" aria-label="a" />
            <input type="radio" name="size" aria-label="b" defaultChecked />
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'a' }).focus();
      await userEvent.tab();
      expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    });

    it('does not leave the scope on shift+tab from an unchecked radio after the checked one', async () => {
      render(
        <div>
          <button type="button">outside before</button>
          <FocusScope.Root loop trapped>
            <input type="radio" name="size" aria-label="a" defaultChecked />
            <input type="radio" name="size" aria-label="b" />
            <button type="button">last</button>
          </FocusScope.Root>
          <button type="button">outside after</button>
        </div>,
      );

      screen.getByRole('radio', { name: 'b' }).focus();
      await userEvent.tab({ shift: true });
      expect(screen.getByRole('radio', { name: 'a' })).toHaveFocus();
    });
  });

  describe('given a portalled FocusScope nested in another that mount in the same update', () => {
    // Regression tests for https://github.com/radix-ui/primitives/issues/4383
    it('focuses the nested scope', () => {
      render(
        <FocusScope.Root>
          <button type="button">parent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root>
              <button type="button">child</button>
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );

      expect(screen.getByText('child')).toHaveFocus();
    });

    it('auto-focuses the parent scope before the nested scope', () => {
      const calls: string[] = [];

      render(
        <FocusScope.Root onMountAutoFocus={() => calls.push('parent')}>
          <button type="button">parent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root onMountAutoFocus={() => calls.push('child')}>
              <button type="button">child</button>
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );

      expect(calls).toEqual(['parent', 'child']);
    });

    it('keeps the focus of the parent scope when the nested scope prevents auto-focus', () => {
      render(
        <FocusScope.Root>
          <button type="button">parent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root onMountAutoFocus={(event) => event.preventDefault()}>
              <button type="button">child</button>
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );

      expect(screen.getByText('parent')).toHaveFocus();
    });

    it('traps focus in the nested scope rather than the parent scope', async () => {
      render(
        <FocusScope.Root trapped>
          <button type="button">parent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root trapped>
              <button type="button">child</button>
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );

      expect(screen.getByText('child')).toHaveFocus();
      screen.getByText('parent').focus();
      await waitFor(() => expect(screen.getByText('child')).toHaveFocus());
    });

    it('focuses the most deeply nested scope', () => {
      render(
        <FocusScope.Root>
          <button type="button">grandparent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root>
              <button type="button">parent</button>
              {ReactDOM.createPortal(
                <FocusScope.Root>
                  <button type="button">child</button>
                </FocusScope.Root>,
                document.body,
              )}
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );

      expect(screen.getByText('child')).toHaveFocus();
    });

    it('lets an inline nested scope auto-focus when the parent focused into it', () => {
      const onChildMountAutoFocus = vi.fn((event: Event) => {
        event.preventDefault();
        screen.getByLabelText('child field').focus();
      });

      function App() {
        const [open, setOpen] = React.useState(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              open
            </button>
            {open ? (
              <FocusScope.Root>
                <FocusScope.Root onMountAutoFocus={onChildMountAutoFocus}>
                  <button type="button">cancel</button>
                  <TestField label="child field" />
                </FocusScope.Root>
              </FocusScope.Root>
            ) : null}
          </>
        );
      }

      render(<App />);
      const openButton = screen.getByText('open');
      openButton.focus();
      fireEvent.click(openButton);

      expect(onChildMountAutoFocus).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('child field')).toHaveFocus();
    });

    it('keeps the parent trap when the nested scope prevents auto-focus', async () => {
      render(
        <>
          <button type="button">outside</button>
          <FocusScope.Root trapped loop>
            <button type="button">parent first</button>
            <button type="button">parent last</button>
            {ReactDOM.createPortal(
              <FocusScope.Root trapped loop onMountAutoFocus={(event) => event.preventDefault()}>
                <button type="button">child</button>
              </FocusScope.Root>,
              document.body,
            )}
          </FocusScope.Root>
        </>,
      );

      expect(screen.getByText('parent first')).toHaveFocus();
      await userEvent.tab({ shift: true });
      expect(screen.getByText('parent last')).toHaveFocus();

      screen.getByText('outside').focus();
      await waitFor(() => expect(screen.getByText('parent last')).toHaveFocus());
    });

    it('moves the trap to the nested scope once focus moves into it', async () => {
      render(
        <FocusScope.Root trapped loop>
          <button type="button">parent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root trapped loop onMountAutoFocus={(event) => event.preventDefault()}>
              <button type="button">child</button>
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );

      expect(screen.getByText('parent')).toHaveFocus();
      screen.getByText('child').focus();
      expect(screen.getByText('child')).toHaveFocus();

      screen.getByText('parent').focus();
      await waitFor(() => expect(screen.getByText('child')).toHaveFocus());
    });

    // Like `Select`, which prevents auto-focus and focuses its selected item later
    it('does not reclaim focus as it moves into a nested scope that prevented auto-focus', () => {
      render(
        <FocusScope.Root trapped loop>
          <button type="button">parent</button>
          {ReactDOM.createPortal(
            <FocusScope.Root trapped loop onMountAutoFocus={(event) => event.preventDefault()}>
              <button type="button">child</button>
            </FocusScope.Root>,
            document.body,
          )}
        </FocusScope.Root>,
      );
      const parentButton = screen.getByText('parent');
      const childButton = screen.getByText('child');
      expect(parentButton).toHaveFocus();
      const focusParentButton = vi.spyOn(parentButton, 'focus');

      fireEvent.focusOut(parentButton, { relatedTarget: childButton });
      childButton.focus();

      expect(focusParentButton).not.toHaveBeenCalled();
      expect(childButton).toHaveFocus();
    });
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/3353
  describe('given a trapped FocusScope that opens in the light DOM', () => {
    let rendered: RenderResult;

    beforeEach(() => {
      rendered = render(<OpenableScopeHarness />);
    });

    it('focuses the first tabbable element when it mounts', () => {
      const trigger = rendered.getByText('open');
      trigger.focus();
      fireEvent.click(trigger);
      expect(rendered.getByLabelText(INNER_NAME_INPUT_LABEL)).toHaveFocus();
    });

    it('focuses the first element in scope on tab from the last element in scope', () => {
      fireEvent.click(rendered.getByText('open'));
      const closeButton = rendered.getByText('close');
      closeButton.focus();
      const notCancelled = fireEvent.keyDown(closeButton, { key: 'Tab', keyCode: 9 });
      expect(notCancelled).toBe(false);
      expect(rendered.getByLabelText(INNER_NAME_INPUT_LABEL)).toHaveFocus();
    });

    it('focuses the last element in scope on shift+tab from the first element in scope', () => {
      fireEvent.click(rendered.getByText('open'));
      const nameInput = rendered.getByLabelText(INNER_NAME_INPUT_LABEL);
      const notCancelled = fireEvent.keyDown(nameInput, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 9,
      });
      expect(notCancelled).toBe(false);
      expect(rendered.getByText('close')).toHaveFocus();
    });

    it('moves focus back into the scope when it moves to an outside element', async () => {
      fireEvent.click(rendered.getByText('open'));
      rendered.getByText('outside').focus();
      await waitFor(() => expect(rendered.getByLabelText(INNER_NAME_INPUT_LABEL)).toHaveFocus());
    });

    it('returns focus to the trigger when it unmounts', async () => {
      const trigger = rendered.getByText('open');
      trigger.focus();
      fireEvent.click(trigger);
      fireEvent.click(rendered.getByText('close'));
      await waitFor(() => expect(trigger).toHaveFocus());
    });
  });

  describe('given a trapped FocusScope that opens inside a shadow root', () => {
    let shadowHost: HTMLDivElement;
    let shadowRoot: ShadowRoot;
    let rendered: RenderResult;

    beforeEach(() => {
      shadowHost = document.createElement('div');
      document.body.append(shadowHost);
      shadowRoot = shadowHost.attachShadow({ mode: 'open' });
      const mountPoint = document.createElement('div');
      shadowRoot.append(mountPoint);
      rendered = render(<OpenableScopeHarness />, { container: mountPoint });
    });

    afterEach(() => {
      cleanup();
      shadowHost.remove();
    });

    it('focuses the first tabbable element when it mounts', () => {
      const trigger = rendered.getByText('open');
      trigger.focus();
      fireEvent.click(trigger);
      expect(shadowRoot.activeElement).toBe(rendered.getByLabelText(INNER_NAME_INPUT_LABEL));
    });

    it('focuses the first element in scope on tab from the last element in scope', () => {
      fireEvent.click(rendered.getByText('open'));
      const closeButton = rendered.getByText('close');
      closeButton.focus();
      const notCancelled = fireEvent.keyDown(closeButton, { key: 'Tab', keyCode: 9 });
      expect(notCancelled).toBe(false);
      expect(shadowRoot.activeElement).toBe(rendered.getByLabelText(INNER_NAME_INPUT_LABEL));
    });

    it('focuses the last element in scope on shift+tab from the first element in scope', () => {
      fireEvent.click(rendered.getByText('open'));
      const nameInput = rendered.getByLabelText(INNER_NAME_INPUT_LABEL);
      nameInput.focus();
      const notCancelled = fireEvent.keyDown(nameInput, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 9,
      });
      expect(notCancelled).toBe(false);
      expect(shadowRoot.activeElement).toBe(rendered.getByText('close'));
    });

    it('moves focus back into the scope when it moves to an outside element', async () => {
      fireEvent.click(rendered.getByText('open'));
      const nameInput = rendered.getByLabelText(INNER_NAME_INPUT_LABEL);
      nameInput.focus();
      rendered.getByText('outside').focus();
      await waitFor(() => expect(shadowRoot.activeElement).toBe(nameInput));
    });

    it('returns focus to the trigger when it unmounts', async () => {
      const trigger = rendered.getByText('open');
      trigger.focus();
      fireEvent.click(trigger);
      fireEvent.click(rendered.getByText('close'));
      await waitFor(() => expect(shadowRoot.activeElement).toBe(trigger));
    });
  });

  describe('given a trapped FocusScope that opens inside a nested shadow root', () => {
    let shadowHost: HTMLDivElement;
    let innerShadowRoot: ShadowRoot;
    let rendered: RenderResult;

    beforeEach(() => {
      shadowHost = document.createElement('div');
      document.body.append(shadowHost);
      const outerShadowRoot = shadowHost.attachShadow({ mode: 'open' });
      const innerShadowHost = document.createElement('div');
      outerShadowRoot.append(innerShadowHost);
      innerShadowRoot = innerShadowHost.attachShadow({ mode: 'open' });
      const mountPoint = document.createElement('div');
      innerShadowRoot.append(mountPoint);
      rendered = render(<OpenableScopeHarness />, { container: mountPoint });
    });

    afterEach(() => {
      cleanup();
      shadowHost.remove();
    });

    it('focuses the first tabbable element when it mounts', () => {
      const trigger = rendered.getByText('open');
      trigger.focus();
      fireEvent.click(trigger);
      expect(innerShadowRoot.activeElement).toBe(rendered.getByLabelText(INNER_NAME_INPUT_LABEL));
    });

    it('focuses the first element in scope on tab from the last element in scope', () => {
      fireEvent.click(rendered.getByText('open'));
      const closeButton = rendered.getByText('close');
      closeButton.focus();
      const notCancelled = fireEvent.keyDown(closeButton, { key: 'Tab', keyCode: 9 });
      expect(notCancelled).toBe(false);
      expect(innerShadowRoot.activeElement).toBe(rendered.getByLabelText(INNER_NAME_INPUT_LABEL));
    });

    it('focuses the last element in scope on shift+tab from the first element in scope', () => {
      fireEvent.click(rendered.getByText('open'));
      const nameInput = rendered.getByLabelText(INNER_NAME_INPUT_LABEL);
      nameInput.focus();
      const notCancelled = fireEvent.keyDown(nameInput, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 9,
      });
      expect(notCancelled).toBe(false);
      expect(innerShadowRoot.activeElement).toBe(rendered.getByText('close'));
    });

    it('moves focus back into the scope when it moves to an outside element', async () => {
      fireEvent.click(rendered.getByText('open'));
      const nameInput = rendered.getByLabelText(INNER_NAME_INPUT_LABEL);
      nameInput.focus();
      rendered.getByText('outside').focus();
      await waitFor(() => expect(innerShadowRoot.activeElement).toBe(nameInput));
    });

    it('returns focus to the trigger when it unmounts', async () => {
      const trigger = rendered.getByText('open');
      trigger.focus();
      fireEvent.click(trigger);
      fireEvent.click(rendered.getByText('close'));
      await waitFor(() => expect(innerShadowRoot.activeElement).toBe(trigger));
    });
  });

  describe('given a trapped FocusScope inside a shadow root with a branch in the document', () => {
    let shadowHost: HTMLDivElement;
    let branch: HTMLDivElement;
    let outsideButton: HTMLButtonElement;
    let shadowRoot: ShadowRoot;
    let rendered: RenderResult;

    beforeEach(() => {
      branch = document.createElement('div');
      branch.innerHTML = '<input aria-label="branch-input" />';
      outsideButton = document.createElement('button');
      outsideButton.textContent = 'outside';
      shadowHost = document.createElement('div');
      document.body.append(shadowHost, branch, outsideButton);
      shadowRoot = shadowHost.attachShadow({ mode: 'open' });
      const mountPoint = document.createElement('div');
      shadowRoot.append(mountPoint);
      rendered = render(
        <FocusScope.Root loop trapped branches={[branch]}>
          <TestField label={INNER_NAME_INPUT_LABEL} />
          <button>{INNER_SUBMIT_LABEL}</button>
        </FocusScope.Root>,
        { container: mountPoint },
      );
    });

    afterEach(() => {
      cleanup();
      shadowHost.remove();
      branch.remove();
      outsideButton.remove();
    });

    it('keeps focus when it moves into the branch', async () => {
      const branchInput = branch.querySelector('input')!;
      branchInput.focus();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(branchInput).toHaveFocus();
    });

    it('moves focus back into the branch when it moves from the branch to an outside element', async () => {
      const branchInput = branch.querySelector('input')!;
      branchInput.focus();
      outsideButton.focus();
      await waitFor(() => expect(branchInput).toHaveFocus());
    });

    it('moves focus back into the scope when it moves from the scope to an outside element', async () => {
      const nameInput = rendered.getByLabelText(INNER_NAME_INPUT_LABEL);
      nameInput.focus();
      outsideButton.focus();
      await waitFor(() => expect(shadowRoot.activeElement).toBe(nameInput));
    });
  });
});

function OpenableScopeHarness() {
  const [open, setOpen] = React.useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        open
      </button>
      {open && (
        <FocusScope.Root loop trapped>
          <TestField label={INNER_NAME_INPUT_LABEL} />
          <TestField label={INNER_EMAIL_INPUT_LABEL} />
          <button type="button" onClick={() => setOpen(false)}>
            close
          </button>
        </FocusScope.Root>
      )}
      <button type="button">outside</button>
    </div>
  );
}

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
