import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import { renderToPipeableStream } from 'react-dom/server';
import { PassThrough } from 'node:stream';
import { act, render, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hideOthers } from '@radix-ui/utils/aria-hidden';
import * as Dialog from '@radix-ui/react-dialog';
import * as Toast from './toast';
import { describe, it, afterEach, beforeEach, vi, expect, type Mock } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';

// Regression test for https://github.com/radix-ui/primitives/issues/3963
describe('ref stability', () => {
  afterEach(cleanup);

  it('keeps a stable composed ref on the Toast root', () => {
    assertStableComposedRef((ref) => (
      <Toast.Provider>
        <Toast.Root ref={ref} open>
          <Toast.Title>Title</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>
    ));
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/2906
describe('escape key removal', () => {
  afterEach(cleanup);

  function renderToasts(onOpenChange: { first: Mock; second: Mock; third: Mock }) {
    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity} onOpenChange={onOpenChange.first}>
          <Toast.Title>Toast 1</Toast.Title>
        </Toast.Root>
        <Toast.Root open duration={Infinity} onOpenChange={onOpenChange.second}>
          <Toast.Title>Toast 2</Toast.Title>
        </Toast.Root>
        <Toast.Root open duration={Infinity} onOpenChange={onOpenChange.third}>
          <Toast.Title>Toast 3</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );
  }

  it('closes only the focused (non-topmost) toast on Escape', () => {
    const onOpenChange = { first: vi.fn(), second: vi.fn(), third: vi.fn() };
    renderToasts(onOpenChange);

    const focusedToast = screen.getByText('Toast 2').closest('li')!;
    focusedToast.focus();
    fireEvent.keyDown(focusedToast, { key: 'Escape' });

    expect(onOpenChange.second).toHaveBeenCalledWith(false);
    expect(onOpenChange.first).not.toHaveBeenCalled();
    expect(onOpenChange.third).not.toHaveBeenCalled();
  });

  it('closes the topmost toast on Escape when focus is outside any toast', () => {
    const onOpenChange = { first: vi.fn(), second: vi.fn(), third: vi.fn() };
    renderToasts(onOpenChange);

    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(onOpenChange.third).toHaveBeenCalledWith(false);
    expect(onOpenChange.first).not.toHaveBeenCalled();
    expect(onOpenChange.second).not.toHaveBeenCalled();
  });
});

describe('changing duration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each([Infinity, -Infinity])('cancels the pending close for duration %s', (nextDuration) => {
    const onOpenChange = vi.fn();

    function renderToast(duration: number) {
      return (
        <Toast.Provider>
          <Toast.Root open duration={duration} onOpenChange={onOpenChange}>
            <Toast.Title>Title</Toast.Title>
          </Toast.Root>
          <Toast.Viewport />
        </Toast.Provider>
      );
    }

    const { rerender } = render(renderToast(2000));
    act(() => void vi.advanceTimersByTime(1000));

    rerender(renderToast(nextDuration));
    act(() => void vi.advanceTimersByTime(3000));
    expect(onOpenChange).not.toHaveBeenCalled();

    rerender(renderToast(2000));
    act(() => void vi.advanceTimersByTime(1999));
    expect(onOpenChange).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2233
  it('closes after resume when duration changes from Infinity to a finite value while paused', () => {
    const onOpenChange = vi.fn();

    function renderToast(duration: number) {
      return (
        <Toast.Provider>
          <Toast.Root open duration={duration} onOpenChange={onOpenChange}>
            <Toast.Title>Title</Toast.Title>
          </Toast.Root>
          <Toast.Viewport />
        </Toast.Provider>
      );
    }

    const { rerender } = render(renderToast(Infinity));

    // window blur pauses the toast
    fireEvent.blur(window);

    // update the toast to a finite duration
    rerender(renderToast(3000));

    // resume the toast
    fireEvent.focus(window);

    // advancing past the new duration should now close the toast
    vi.advanceTimersByTime(3000);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/3355
describe('pause state when the last toast leaves', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function ToastList() {
    const [toastIds, setToastIds] = React.useState<number[]>([]);
    const nextIdRef = React.useRef(1);
    return (
      <Toast.Provider duration={3000}>
        <button
          onClick={() => {
            const id = nextIdRef.current++;
            setToastIds((ids) => [...ids, id]);
          }}
        >
          Raise toast
        </button>
        {toastIds.map((id) => (
          <Toast.Root
            key={id}
            onOpenChange={(open) => {
              if (!open) {
                setToastIds((ids) => ids.filter((toastId) => toastId !== id));
              }
            }}
          >
            <Toast.Title>Toast {id}</Toast.Title>
            <Toast.Close>Dismiss {id}</Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport />
      </Toast.Provider>
    );
  }

  it('closes the next toast after the last toast was dismissed while the pointer was over it', () => {
    render(<ToastList />);

    fireEvent.click(screen.getByText('Raise toast'));
    act(() => void vi.advanceTimersByTime(0));
    expect(screen.getByText('Toast 1')).toBeInTheDocument();

    // hovering the toast pauses it
    fireEvent.pointerMove(screen.getByText('Toast 1'));
    fireEvent.click(screen.getByText('Dismiss 1'));
    act(() => void vi.advanceTimersByTime(0));
    expect(screen.queryByText('Toast 1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Raise toast'));
    act(() => void vi.advanceTimersByTime(0));
    expect(screen.getByText('Toast 2')).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(3000));
    expect(screen.queryByText('Toast 2')).not.toBeInTheDocument();
  });

  it('closes the next toast after the last toast was dismissed while focus was inside the viewport', () => {
    render(<ToastList />);

    fireEvent.click(screen.getByText('Raise toast'));
    act(() => void vi.advanceTimersByTime(0));

    // focusing a button in the toast pauses it
    act(() => screen.getByText('Dismiss 1').focus());
    fireEvent.click(screen.getByText('Dismiss 1'));
    act(() => void vi.advanceTimersByTime(0));
    expect(screen.queryByText('Toast 1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Raise toast'));
    act(() => void vi.advanceTimersByTime(0));
    expect(screen.getByText('Toast 2')).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(3000));
    expect(screen.queryByText('Toast 2')).not.toBeInTheDocument();
  });
});

// Regression test for https://github.com/radix-ui/primitives/pull/3703
describe('timer cleanup', () => {
  let clearTimeoutSpy: Mock<(id: number | undefined) => void>;
  beforeEach(() => {
    vi.useFakeTimers();
    clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
  });

  afterEach(() => {
    clearTimeoutSpy.mockRestore();
    cleanup();
    vi.useRealTimers();
  });

  it('should clear the close timer when the component unmounts before duration expires', () => {
    const { unmount } = render(
      <Toast.Provider duration={5000}>
        <Toast.Root defaultOpen>
          <Toast.Title>Title</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    // Advance time but not enough to trigger auto-close
    vi.advanceTimersByTime(1000);

    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it('should not error when unmounting before time expires', () => {
    const { unmount } = render(
      <Toast.Provider duration={5000}>
        <Toast.Root defaultOpen>
          <Toast.Title>Title</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    // Advance time but not enough to trigger auto-close
    vi.advanceTimersByTime(1000);

    expect(() => {
      unmount();
      // Advance time past the original duration to ensure no errors occur. In
      // test environments, the dangling timeout would cause "ReferenceError:
      // document is not defined" errors since the DOM test environment would have
      // been torn down by this point.
      vi.advanceTimersByTime(5000);
    }).not.toThrow();
  });
});

describe('native radio groups in a toast', () => {
  afterEach(cleanup);

  it('treats a group with a checked radio as one tab stop', async () => {
    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <button type="button">First</button>
          <input type="radio" name="size" aria-label="a" />
          <input type="radio" name="size" aria-label="b" defaultChecked />
          <input type="radio" name="size" aria-label="c" />
          <button type="button">Last</button>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    screen.getByText('First').focus();
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByText('Last')).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByText('First')).toHaveFocus();
  });

  it('leaves a group with nothing checked on tab', async () => {
    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <button type="button">First</button>
          <input type="radio" name="size" aria-label="a" />
          <input type="radio" name="size" aria-label="b" />
          <button type="button">Last</button>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    screen.getByRole('radio', { name: 'a' }).focus();
    await userEvent.tab();
    expect(screen.getByText('Last')).toHaveFocus();

    screen.getByRole('radio', { name: 'b' }).focus();
    await userEvent.tab({ shift: true });
    expect(screen.getByText('First')).toHaveFocus();
  });

  it('moves on from a focused radio that is not the checked one', async () => {
    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <button type="button">First</button>
          <input type="radio" name="size" aria-label="a" defaultChecked />
          <input type="radio" name="size" aria-label="b" />
          <button type="button">Last</button>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    screen.getByRole('radio', { name: 'b' }).focus();
    await userEvent.tab();
    expect(screen.getByText('Last')).toHaveFocus();
  });
});

describe('Toast.Root', () => {
  afterEach(cleanup);

  it.each([
    { expectedEvent: 'cancel', swipeDistance: 25 },
    { expectedEvent: 'end', swipeDistance: 75 },
  ] as const)(
    'ends an active swipe with $expectedEvent when pointer capture is lost',
    ({ expectedEvent, swipeDistance }) => {
      const onSwipeStart = vi.fn();
      const onSwipeCancel = vi.fn();
      const onSwipeEnd = vi.fn();

      render(
        <Toast.Provider swipeThreshold={50}>
          <Toast.Root
            open
            duration={Infinity}
            data-testid="toast"
            onSwipeStart={onSwipeStart}
            onSwipeCancel={onSwipeCancel}
            onSwipeEnd={onSwipeEnd}
          >
            <Toast.Title>Title</Toast.Title>
          </Toast.Root>
          <Toast.Viewport />
        </Toast.Provider>,
      );

      const toast = screen.getByTestId('toast');
      toast.setPointerCapture = vi.fn();

      fireEvent.pointerDown(toast, { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
      fireEvent.pointerMove(toast, {
        clientX: swipeDistance,
        clientY: 0,
        pointerId: 1,
        pointerType: 'mouse',
      });
      fireEvent.lostPointerCapture(toast, { pointerId: 1 });

      expect(onSwipeStart).toHaveBeenCalledOnce();
      expect(onSwipeCancel).toHaveBeenCalledTimes(expectedEvent === 'cancel' ? 1 : 0);
      expect(onSwipeEnd).toHaveBeenCalledTimes(expectedEvent === 'end' ? 1 : 0);
      const endEvent = (expectedEvent === 'end' ? onSwipeEnd : onSwipeCancel).mock.calls[0]?.[0];
      expect(endEvent).toMatchObject({ detail: { delta: { x: swipeDistance, y: 0 } } });
      expect(toast).toHaveAttribute('data-swipe', expectedEvent);
    },
  );

  it('finishes a swipe only once when releasing pointer capture', () => {
    const onSwipeCancel = vi.fn();
    const onSwipeEnd = vi.fn();

    render(
      <Toast.Provider swipeThreshold={50}>
        <Toast.Root
          open
          duration={Infinity}
          data-testid="toast"
          onSwipeCancel={onSwipeCancel}
          onSwipeEnd={onSwipeEnd}
        >
          <Toast.Title>Title</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const toast = screen.getByTestId('toast');
    toast.setPointerCapture = vi.fn();
    toast.hasPointerCapture = vi.fn(() => true);
    toast.releasePointerCapture = vi.fn((pointerId: number) => {
      fireEvent.lostPointerCapture(toast, { pointerId });
    });
    const onClick = vi.fn();
    toast.addEventListener('click', onClick);

    fireEvent.pointerDown(toast, { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(toast, {
      clientX: 75,
      clientY: 0,
      pointerId: 1,
      pointerType: 'mouse',
    });
    fireEvent.pointerUp(toast, { pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(toast);

    expect(toast.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(onSwipeEnd).toHaveBeenCalledOnce();
    expect(onSwipeCancel).not.toHaveBeenCalled();
    expect(onClick.mock.calls[0]?.[0]).toMatchObject({ defaultPrevented: true });
  });

  it('cancels an active swipe when the pointer is canceled', () => {
    const onSwipeCancel = vi.fn();
    const onSwipeEnd = vi.fn();

    render(
      <Toast.Provider swipeThreshold={50}>
        <Toast.Root
          open
          duration={Infinity}
          data-testid="toast"
          onSwipeCancel={onSwipeCancel}
          onSwipeEnd={onSwipeEnd}
        >
          <Toast.Title>Title</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const toast = screen.getByTestId('toast');
    toast.setPointerCapture = vi.fn();

    fireEvent.pointerDown(toast, { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(toast, {
      clientX: 75,
      clientY: 0,
      pointerId: 1,
      pointerType: 'touch',
    });
    fireEvent.pointerCancel(toast, { pointerId: 1, pointerType: 'touch' });
    fireEvent.lostPointerCapture(toast, { pointerId: 1, pointerType: 'touch' });

    expect(onSwipeCancel).toHaveBeenCalledOnce();
    expect(onSwipeCancel.mock.calls[0]?.[0]).toMatchObject({
      detail: { delta: { x: 75, y: 0 } },
    });
    expect(onSwipeEnd).not.toHaveBeenCalled();
    expect(toast).toHaveAttribute('data-swipe', 'cancel');
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLLIElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root
          open
          duration={Infinity}
          ref={ref}
          data-testid="toast"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Toast.Title>Title</Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const toast = screen.getByTestId('toast');
    expect(toast).toHaveClass('custom-class');
    expect(toast.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(toast);

    fireEvent.click(toast);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLLIElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root
          open
          duration={Infinity}
          asChild
          ref={ref}
          data-testid="toast"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <Toast.Title>Title</Toast.Title>
          </article>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const toast = screen.getByTestId('toast');
    expect(toast.tagName).toBe('ARTICLE');
    expect(toast).toHaveAttribute('data-state', 'open');
    expect(toast).toHaveAttribute('data-swipe-direction', 'right');
    expect(toast).toHaveClass('custom-class');
    expect(toast.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(toast);

    fireEvent.click(toast);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Toast.Viewport', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLOListElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Viewport
          ref={ref}
          data-testid="viewport"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Toast.Provider>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLOListElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Viewport
          asChild
          ref={ref}
          data-testid="viewport"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </Toast.Viewport>
      </Toast.Provider>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport.tagName).toBe('ARTICLE');
    expect(viewport).toHaveAttribute('tabindex', '-1');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4115
  it('stays in the accessibility tree while a modal layer hides the rest of the page', () => {
    render(
      <Toast.Provider>
        <main>
          <button type="button">Outside</button>
          <Toast.Root open duration={Infinity}>
            <Toast.Title>Saved</Toast.Title>
            <Toast.Action altText="Undo the save">Undo</Toast.Action>
          </Toast.Root>
          <Toast.Viewport />
        </main>
        <div data-testid="modal-content">
          <button type="button">Inside</button>
        </div>
      </Toast.Provider>,
    );

    const undo = hideOthers(new Set([screen.getByTestId('modal-content')]), document.body);

    expect(screen.queryByRole('button', { name: 'Outside' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inside' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Notifications/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

    undo();
  });

  it('stays in the accessibility tree while a modal dialog is open', () => {
    render(
      <Toast.Provider>
        <main>
          <Dialog.Root>
            <Dialog.Trigger>Open dialog</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Content>
                <Dialog.Title>Dialog</Dialog.Title>
                <Dialog.Description>Dialog description</Dialog.Description>
                <Dialog.Close>Close dialog</Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <Toast.Root open duration={Infinity}>
            <Toast.Title>Saved</Toast.Title>
            <Toast.Action altText="Undo the save">Undo</Toast.Action>
          </Toast.Root>
          <Toast.Viewport />
        </main>
      </Toast.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }));

    expect(screen.queryByRole('button', { name: 'Open dialog' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Notifications/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));

    expect(screen.getByRole('button', { name: 'Open dialog' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it('shows toasts that open after a modal layer hides the rest of the page', () => {
    function App({ isToastOpen }: { isToastOpen: boolean }) {
      return (
        <Toast.Provider>
          <main>
            <button type="button">Outside</button>
            <Toast.Root open={isToastOpen} duration={Infinity}>
              <Toast.Title>Saved</Toast.Title>
              <Toast.Action altText="Undo the save">Undo</Toast.Action>
            </Toast.Root>
            <Toast.Viewport />
          </main>
          <div data-testid="modal-content">
            <button type="button">Inside</button>
          </div>
        </Toast.Provider>
      );
    }

    const { rerender } = render(<App isToastOpen={false} />);
    const undo = hideOthers(new Set([screen.getByTestId('modal-content')]), document.body);

    rerender(<App isToastOpen />);

    expect(screen.queryByRole('button', { name: 'Outside' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

    undo();
  });

  it('stays in the accessibility tree when it mounts after a modal layer hides the rest of the page', async () => {
    function App({ hasViewport }: { hasViewport: boolean }) {
      return (
        <Toast.Provider>
          <main>
            <button type="button">Outside</button>
            <Toast.Root open duration={Infinity}>
              <Toast.Title>Saved</Toast.Title>
              <Toast.Action altText="Undo the save">Undo</Toast.Action>
            </Toast.Root>
            {hasViewport && <Toast.Viewport />}
          </main>
          <div data-testid="modal-content">
            <button type="button">Inside</button>
          </div>
        </Toast.Provider>
      );
    }

    const { rerender } = render(<App hasViewport={false} />);
    const undo = hideOthers(new Set([screen.getByTestId('modal-content')]), document.body);

    await act(async () => rerender(<App hasViewport />));

    expect(screen.queryByRole('button', { name: 'Outside' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Notifications/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

    undo();
  });

  it('stays in the accessibility tree when it remounts during a modal layer', async () => {
    function App({ viewportKey }: { viewportKey: string }) {
      return (
        <Toast.Provider>
          <main>
            <button type="button">Outside</button>
            <Toast.Root open duration={Infinity}>
              <Toast.Title>Saved</Toast.Title>
              <Toast.Action altText="Undo the save">Undo</Toast.Action>
            </Toast.Root>
            <Toast.Viewport key={viewportKey} />
          </main>
          <div data-testid="modal-content">
            <button type="button">Inside</button>
          </div>
        </Toast.Provider>
      );
    }

    const { rerender } = render(<App viewportKey="first" />);
    const undo = hideOthers(new Set([screen.getByTestId('modal-content')]), document.body);

    await act(async () => rerender(<App viewportKey="second" />));

    expect(screen.queryByRole('button', { name: 'Outside' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Notifications/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

    undo();
  });

  it('lets the rest of the page be hidden again when it unmounts during a modal layer', async () => {
    function App({ hasViewport }: { hasViewport: boolean }) {
      return (
        <Toast.Provider>
          <main>{hasViewport ? <Toast.Viewport /> : <button type="button">Late</button>}</main>
          <div data-testid="modal-content">
            <button type="button">Inside</button>
          </div>
        </Toast.Provider>
      );
    }

    const { rerender } = render(<App hasViewport />);
    const undo = hideOthers(new Set([screen.getByTestId('modal-content')]), document.body);
    expect(screen.getByRole('region', { name: /Notifications/ })).toBeInTheDocument();

    await act(async () => rerender(<App hasViewport={false} />));

    expect(screen.queryByRole('button', { name: 'Late' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inside' })).toBeInTheDocument();

    undo();

    expect(screen.getByRole('button', { name: 'Late' })).toBeInTheDocument();
  });
});

describe('Toast.Title', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title
            ref={ref}
            data-testid="title"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Title
          </Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const title = screen.getByTestId('title');
    expect(title).toHaveClass('custom-class');
    expect(title.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(title);

    fireEvent.click(title);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title
            asChild
            ref={ref}
            data-testid="title"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>Title</article>
          </Toast.Title>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const title = screen.getByTestId('title');
    expect(title.tagName).toBe('ARTICLE');
    expect(title).toHaveClass('custom-class');
    expect(title.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(title);

    fireEvent.click(title);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Toast.Description', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title>Title</Toast.Title>
          <Toast.Description
            ref={ref}
            data-testid="description"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Description
          </Toast.Description>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const description = screen.getByTestId('description');
    expect(description).toHaveClass('custom-class');
    expect(description.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(description);

    fireEvent.click(description);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title>Title</Toast.Title>
          <Toast.Description
            asChild
            ref={ref}
            data-testid="description"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>Description</article>
          </Toast.Description>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const description = screen.getByTestId('description');
    expect(description.tagName).toBe('ARTICLE');
    expect(description).toHaveClass('custom-class');
    expect(description.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(description);

    fireEvent.click(description);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Toast.Action', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title>Title</Toast.Title>
          <Toast.Action
            altText="Undo the change"
            ref={ref}
            data-testid="action"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Undo
          </Toast.Action>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const action = screen.getByTestId('action');
    expect(action).toHaveClass('custom-class');
    expect(action.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(action);

    // Composed with the action's own close handler rather than replaced by it.
    fireEvent.click(action);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title>Title</Toast.Title>
          <Toast.Action
            altText="Undo the change"
            asChild
            ref={ref}
            data-testid="action"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <button type="button">Undo</button>
          </Toast.Action>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const action = screen.getByTestId('action');
    expect(action.tagName).toBe('BUTTON');
    // The `altText` the action announces instead of its contents must reach the same element.
    expect(action).toHaveAttribute('data-radix-toast-announce-alt', 'Undo the change');
    expect(action).toHaveClass('custom-class');
    expect(action.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(action);

    fireEvent.click(action);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Toast.Close', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title>Title</Toast.Title>
          <Toast.Close
            ref={ref}
            data-testid="close"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Close
          </Toast.Close>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const close = screen.getByTestId('close');
    expect(close).toHaveAttribute('type', 'button');
    expect(close).toHaveClass('custom-class');
    expect(close.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(close);

    // Composed with the close button's own click handler rather than replaced by it.
    fireEvent.click(close);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Toast.Provider>
        <Toast.Root open duration={Infinity}>
          <Toast.Title>Title</Toast.Title>
          <Toast.Close
            asChild
            ref={ref}
            data-testid="close"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <button type="button">Close</button>
          </Toast.Close>
        </Toast.Root>
        <Toast.Viewport />
      </Toast.Provider>,
    );

    const close = screen.getByTestId('close');
    expect(close.tagName).toBe('BUTTON');
    expect(close).toHaveAttribute('data-radix-toast-announce-exclude', '');
    expect(close).toHaveClass('custom-class');
    expect(close.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(close);

    fireEvent.click(close);
    expect(onClick).toHaveBeenCalled();
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/3301
describe('hydration alongside a pending Suspense boundary', () => {
  function createSuspendedTree() {
    function Deferred(): React.ReactElement {
      throw new Promise(() => {});
    }

    return (
      <div id="root">
        <Toast.Provider>
          <React.Suspense fallback={<span id="fallback">loading</span>}>
            <Deferred />
          </React.Suspense>
          <Toast.Root open duration={Infinity}>
            <Toast.Title>Hydrated toast</Toast.Title>
          </Toast.Root>
          <Toast.Viewport />
        </Toast.Provider>
      </div>
    );
  }

  function renderShell(element: React.ReactElement) {
    return new Promise<string>((resolve, reject) => {
      let html = '';
      let settled = false;
      const pass = new PassThrough();
      const finish = (value: string) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      pass.on('data', (chunk) => {
        html += chunk.toString();
        if (html.includes('<!--/$-->')) {
          finish(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''));
        }
      });
      const { pipe, abort } = renderToPipeableStream(element, {
        onShellReady() {
          pipe(pass);
        },
        onShellError: reject,
        onError() {},
      });
      setTimeout(() => {
        abort();
        finish(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''));
      }, 500);
    });
  }

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });

  it('keeps the suspended sibling hydrated when the viewport mounts', async () => {
    const ui = createSuspendedTree();
    const html = await renderShell(ui);
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = html;

    const errors: string[] = [];
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' '));
    };
    const readyState = Object.getOwnPropertyDescriptor(Document.prototype, 'readyState');
    Object.defineProperty(document, 'readyState', {
      configurable: true,
      get: () => 'loading',
    });

    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      root = hydrateRoot(container, ui, {
        onRecoverableError(error) {
          errors.push(error instanceof Error ? error.message : String(error));
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 50));

      const hydrationError = errors.find((message) =>
        message.includes('received an update before it finished hydrating'),
      );
      expect(hydrationError).toBeUndefined();
      expect(container.querySelector('#fallback')).not.toBeNull();
      expect(container.textContent).toContain('Hydrated toast');
    } finally {
      console.error = originalConsoleError;
      if (readyState) {
        Object.defineProperty(document, 'readyState', readyState);
      }
      root?.unmount();
    }
  });
});

describe('given a Toast rendered in another window', () => {
  afterEach(cleanup);

  it('focuses the viewport when the hotkey is pressed in the iframe document', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;

    try {
      const { unmount } = render(
        ReactDOM.createPortal(
          <Toast.Provider>
            <Toast.Root open duration={Infinity}>
              <Toast.Title>Iframe toast</Toast.Title>
            </Toast.Root>
            <Toast.Viewport data-testid="viewport" />
          </Toast.Provider>,
          iframeDocument.body,
        ),
      );

      const viewport = iframeDocument.querySelector('[data-testid="viewport"]') as HTMLElement;
      expect(iframeDocument.activeElement).not.toBe(viewport);

      fireEvent.keyDown(document, { code: 'F8' });
      expect(iframeDocument.activeElement).not.toBe(viewport);

      fireEvent.keyDown(iframeDocument, { code: 'F8' });
      expect(iframeDocument.activeElement).toBe(viewport);

      unmount();
    } finally {
      iframe.remove();
    }
  });
});
