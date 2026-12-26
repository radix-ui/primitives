import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';
import * as DismissableLayer from './dismissable-layer';

async function waitForDocumentPointerDownListener() {
  await act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  });
}

async function flushMutationObserver() {
  // `MutationObserver` callbacks run as a microtask after the mutation.
  await act(async () => {
    await Promise.resolve();
  });
}

function renderDismissableLayer(
  props: React.ComponentProps<typeof DismissableLayer.Root> = {},
  extraContent?: React.ReactNode,
) {
  return render(
    <>
      <DismissableLayer.Root {...props}>
        <button type="button">inside</button>
      </DismissableLayer.Root>
      {extraContent}
      <button type="button">outside</button>
    </>,
  );
}

function dispatchComposedPointerDown(target: Element) {
  target.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      composed: true,
      pointerType: 'mouse',
    }),
  );
}

function firePointerMouseClick(target: Element) {
  fireEvent.pointerDown(target, { pointerType: 'mouse' });
  fireEvent.mouseDown(target);
  fireEvent.pointerUp(target, { pointerType: 'mouse' });
  fireEvent.mouseUp(target);
  fireEvent.click(target);
}

function ShadowButton() {
  const hostRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || host.shadowRoot) {
      return;
    }

    const shadowRoot = host.attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'inside shadow';
    shadowRoot.append(button);
  }, []);

  return <div data-testid="inside-shadow-host" ref={hostRef} />;
}

describe('DismissableLayer', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('dismisses on an outside pointer interaction', async () => {
    const onPointerDownOutside = vi.fn();
    const onInteractOutside = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({ onPointerDownOutside, onInteractOutside, onDismiss });
    await waitForDocumentPointerDownListener();

    firePointerMouseClick(screen.getByText('outside'));

    expect(onPointerDownOutside).toHaveBeenCalledTimes(1);
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses immediately on pointer down outside by default', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss on pointer down inside', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('inside'));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not dismiss when pointer down outside is prevented', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({
      onPointerDownOutside: (event) => event.preventDefault(),
      onDismiss,
    });
    await waitForDocumentPointerDownListener();

    firePointerMouseClick(screen.getByText('outside'));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not dismiss when interact outside is prevented for a pointer down outside event', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({
      onInteractOutside: (event) => event.preventDefault(),
      onDismiss,
    });
    await waitForDocumentPointerDownListener();

    firePointerMouseClick(screen.getByText('outside'));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on focus outside', () => {
    const onFocusOutside = vi.fn();
    const onInteractOutside = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({ onFocusOutside, onInteractOutside, onDismiss });

    fireEvent.focusIn(screen.getByText('outside'));

    expect(onFocusOutside).toHaveBeenCalledTimes(1);
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss on focus inside', () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ onDismiss });

    fireEvent.focusIn(screen.getByText('inside'));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not dismiss when window regains focus on the previously focused outside element', async () => {
    const onFocusOutside = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({
      onPointerDownOutside: (event) => event.preventDefault(),
      onFocusOutside,
      onDismiss,
    });

    const outsideButton = screen.getByText('outside');
    outsideButton.focus();
    onFocusOutside.mockClear();
    onDismiss.mockClear();

    fireEvent(window, new Event('blur'));
    fireEvent(window, new Event('focus'));
    fireEvent.focusIn(outsideButton);

    expect(onFocusOutside).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();

    // After the scheduled clear, normal focus navigation to another outside element still dismisses
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    fireEvent.focusIn(outsideButton);
    expect(onFocusOutside).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('still dismisses when window regains focus onto a different outside element', () => {
    const onFocusOutside = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer(
      { onFocusOutside, onDismiss },
      <button type="button">other outside</button>,
    );

    const outsideButton = screen.getByText('outside');
    const otherOutsideButton = screen.getByText('other outside');
    outsideButton.focus();
    onFocusOutside.mockClear();
    onDismiss.mockClear();

    fireEvent(window, new Event('blur'));
    fireEvent(window, new Event('focus'));
    fireEvent.focusIn(otherOutsideButton);

    expect(onFocusOutside).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss when interacting with a branch', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer(
      { onDismiss },
      <DismissableLayer.Branch>
        <button type="button">branch</button>
      </DismissableLayer.Branch>,
    );
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('branch'));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('defers touch pointer down outside dismissal until click', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ deferPointerDownOutside: true, onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'), { pointerType: 'touch' });
    expect(onDismiss).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByText('outside'));
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4274
  it('defers touch pointer down outside dismissal until click even when deferPointerDownOutside is false', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ disableOutsidePointerEvents: true, onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'), { pointerType: 'touch' });
    expect(onDismiss).not.toHaveBeenCalled();
    expect(document.body.style.pointerEvents).toBe('none');

    await act(async () => {
      fireEvent.click(screen.getByText('outside'));
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('defers primary pen pointer down outside dismissal until click even when deferPointerDownOutside is false', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ disableOutsidePointerEvents: true, onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'), { button: 0, pointerType: 'pen' });
    expect(onDismiss).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByText('outside'));
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('still dismisses on touch outside click when stopPropagation is called and deferPointerDownOutside is false', async () => {
    const onDismiss = vi.fn();

    render(
      <>
        <DismissableLayer.Root onDismiss={onDismiss}>
          <button type="button">inside</button>
        </DismissableLayer.Root>
        <button type="button" onClick={(event) => event.stopPropagation()}>
          outside
        </button>
      </>,
    );
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    fireEvent.pointerDown(outside, { pointerType: 'touch' });
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.click(outside);
    await waitForDocumentPointerDownListener();

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not flush sync when a deferred outside click is dispatched from a passive effect', async () => {
    const onDismiss = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    function DispatchClickOnMount({
      targetRef,
    }: {
      targetRef: React.RefObject<HTMLButtonElement | null>;
    }) {
      React.useEffect(() => {
        targetRef.current?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, [targetRef]);

      return null;
    }

    function Test({ dispatchClick }: { dispatchClick: boolean }) {
      const outsideRef = React.useRef<HTMLButtonElement>(null);

      return (
        <form>
          <DismissableLayer.Root deferPointerDownOutside onDismiss={onDismiss}>
            <button type="button">inside</button>
          </DismissableLayer.Root>
          <button type="button" ref={outsideRef}>
            outside
          </button>
          {dispatchClick && <DispatchClickOnMount targetRef={outsideRef} />}
        </form>
      );
    }

    const rendered = render(<Test dispatchClick={false} />);
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'));

    await act(async () => {
      rendered.rerender(<Test dispatchClick />);
    });

    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringContaining('flushSync was called from inside a lifecycle method'),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses immediately on non-primary mouse pointer down outside', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'), { button: 2, pointerType: 'mouse' });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses immediately on non-primary pen pointer down outside', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'), { button: 2, pointerType: 'pen' });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('cancels pending touch outside dismissal when pointer down moves back inside', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ deferPointerDownOutside: true, onDismiss });
    await waitForDocumentPointerDownListener();

    fireEvent.pointerDown(screen.getByText('outside'), { pointerType: 'touch' });
    fireEvent.pointerDown(screen.getByText('inside'));
    fireEvent.click(screen.getByText('outside'));

    expect(onDismiss).not.toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/pull/4126#issuecomment-7982636012
  it('dismisses on focus outside after a deferred outside touch is canceled', async () => {
    const onPointerDownOutside = vi.fn();
    const onFocusOutside = vi.fn();
    const onInteractOutside = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({
      deferPointerDownOutside: true,
      onPointerDownOutside,
      onFocusOutside,
      onInteractOutside,
      onDismiss,
    });
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    fireEvent.pointerDown(outside, { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerCancel(outside, { pointerId: 1, pointerType: 'touch' });
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.focusIn(outside);

    expect(onPointerDownOutside).not.toHaveBeenCalled();
    expect(onFocusOutside).toHaveBeenCalledTimes(1);
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss on a click that follows a canceled deferred outside touch', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ deferPointerDownOutside: true, onDismiss });
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    fireEvent.pointerDown(outside, { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerCancel(outside, { pointerId: 1, pointerType: 'touch' });
    await act(async () => {
      outside.click();
    });

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('keeps a deferred outside touch pending when a different pointer is canceled', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ deferPointerDownOutside: true, onDismiss });
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    fireEvent.pointerDown(outside, { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerCancel(screen.getByText('inside'), { pointerId: 2, pointerType: 'touch' });
    await act(async () => {
      fireEvent.click(outside);
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('treats a shadow tree inside the layer as inside', async () => {
    const onDismiss = vi.fn();

    render(
      <>
        <DismissableLayer.Root onDismiss={onDismiss}>
          <ShadowButton />
        </DismissableLayer.Root>
        <button type="button">outside</button>
      </>,
    );
    await waitForDocumentPointerDownListener();

    const shadowButton = screen
      .getByTestId('inside-shadow-host')
      .shadowRoot?.querySelector('button');
    expect(shadowButton).toBeInstanceOf(HTMLButtonElement);

    dispatchComposedPointerDown(shadowButton!);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on pointer down outside when rendered into a document from another window', async () => {
    const onDismiss = vi.fn();
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    // The iframe has its own globals, like a `window.open` popup
    expect(iframeDocument.body).not.toBeInstanceOf(Node);

    const { unmount } = render(
      ReactDOM.createPortal(
        <>
          <DismissableLayer.Root onDismiss={onDismiss}>
            <button type="button">inside</button>
          </DismissableLayer.Root>
          <button type="button">outside</button>
        </>,
        iframeDocument.body,
      ),
    );
    await waitForDocumentPointerDownListener();

    const outside = [...iframeDocument.querySelectorAll('button')].find(
      (button) => button.textContent === 'outside',
    )!;
    fireEvent.pointerDown(outside);

    expect(onDismiss).toHaveBeenCalledTimes(1);
    unmount();
    iframe.remove();
  });

  it('dismisses when a registered dismiss surface in a document from another window stops propagation', async () => {
    const onDismiss = vi.fn();
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;

    function Surface() {
      const registerSurface = DismissableLayer.useDismissableLayerSurface();
      return (
        <div ref={registerSurface} onClick={(event) => event.stopPropagation()}>
          surface
        </div>
      );
    }

    const { unmount } = render(
      ReactDOM.createPortal(
        <>
          <DismissableLayer.Root deferPointerDownOutside onDismiss={onDismiss}>
            <button type="button">inside</button>
          </DismissableLayer.Root>
          <Surface />
        </>,
        iframeDocument.body,
      ),
    );
    await waitForDocumentPointerDownListener();

    const surface = [...iframeDocument.querySelectorAll('div')].find(
      (element) => element.textContent === 'surface',
    )!;
    firePointerMouseClick(surface);
    await waitForDocumentPointerDownListener();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    unmount();
    iframe.remove();
  });

  it('dismisses when a later outside interaction event is stopped by default', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ onDismiss });
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    const stopPropagation = (event: Event) => event.stopPropagation();
    outside.addEventListener('mousedown', stopPropagation);
    outside.addEventListener('mouseup', stopPropagation);
    outside.addEventListener('click', stopPropagation);

    fireEvent.pointerDown(outside);
    fireEvent.mouseDown(outside);
    fireEvent.mouseUp(outside);
    fireEvent.click(outside);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not dismiss when a later outside interaction event is stopped and pointer down outside is deferred', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ deferPointerDownOutside: true, onDismiss });
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    const stopPropagation = (event: Event) => event.stopPropagation();
    outside.addEventListener('mousedown', stopPropagation);
    outside.addEventListener('mouseup', stopPropagation);
    outside.addEventListener('click', stopPropagation);

    fireEvent.pointerDown(outside);
    fireEvent.mouseDown(outside);
    fireEvent.mouseUp(outside);
    fireEvent.click(outside);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses when a registered dismiss surface stops propagation', async () => {
    const onDismiss = vi.fn();

    function Surface() {
      const registerSurface = DismissableLayer.useDismissableLayerSurface();
      return (
        <div ref={registerSurface} onClick={(event) => event.stopPropagation()}>
          surface
        </div>
      );
    }

    render(
      <>
        <DismissableLayer.Root deferPointerDownOutside onDismiss={onDismiss}>
          <button type="button">inside</button>
        </DismissableLayer.Root>
        <Surface />
      </>,
    );
    await waitForDocumentPointerDownListener();

    firePointerMouseClick(screen.getByText('surface'));
    await waitForDocumentPointerDownListener();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses when a registered dismiss surface stops propagation without deferring', async () => {
    const onDismiss = vi.fn();

    function Surface() {
      const registerSurface = DismissableLayer.useDismissableLayerSurface();
      return (
        <div ref={registerSurface} onClick={(event) => event.stopPropagation()}>
          surface
        </div>
      );
    }

    render(
      <>
        <DismissableLayer.Root onDismiss={onDismiss}>
          <button type="button">inside</button>
        </DismissableLayer.Root>
        <Surface />
      </>,
    );
    await waitForDocumentPointerDownListener();

    firePointerMouseClick(screen.getByText('surface'));
    await waitForDocumentPointerDownListener();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('only exempts registered dismiss surfaces from stopped propagation', async () => {
    const onDismiss = vi.fn();

    function Surface() {
      const registerSurface = DismissableLayer.useDismissableLayerSurface();
      return (
        <div ref={registerSurface} onClick={(event) => event.stopPropagation()}>
          surface
        </div>
      );
    }

    render(
      <>
        <DismissableLayer.Root deferPointerDownOutside onDismiss={onDismiss}>
          <button type="button">inside</button>
        </DismissableLayer.Root>
        <Surface />
        <button type="button">outside</button>
      </>,
    );
    await waitForDocumentPointerDownListener();

    // A non-surface outside element that stops propagation should still block
    // dismissal.
    const outside = screen.getByText('outside');
    const stopPropagation = (event: Event) => event.stopPropagation();
    outside.addEventListener('mousedown', stopPropagation);
    outside.addEventListener('mouseup', stopPropagation);
    outside.addEventListener('click', stopPropagation);

    firePointerMouseClick(outside);
    await waitForDocumentPointerDownListener();
    expect(onDismiss).not.toHaveBeenCalled();

    firePointerMouseClick(screen.getByText('surface'));
    await waitForDocumentPointerDownListener();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('gives a registered dismiss surface a click listener of its own until it unmounts so iOS Safari dispatches click for taps on it', () => {
    const addEventListener = vi.spyOn(EventTarget.prototype, 'addEventListener');
    const removeEventListener = vi.spyOn(EventTarget.prototype, 'removeEventListener');

    function Surface() {
      const registerSurface = DismissableLayer.useDismissableLayerSurface();
      return <div ref={registerSurface}>surface</div>;
    }

    const rendered = render(<Surface />);
    const surface = screen.getByText('surface');

    const addedClickListeners = addEventListener.mock.calls
      .filter(
        ([type], index) => type === 'click' && addEventListener.mock.contexts[index] === surface,
      )
      .map(([, listener]) => listener);
    expect(addedClickListeners).toHaveLength(1);

    rendered.unmount();

    const removedClickListeners = removeEventListener.mock.calls
      .filter(
        ([type], index) => type === 'click' && removeEventListener.mock.contexts[index] === surface,
      )
      .map(([, listener]) => listener);
    expect(removedClickListeners).toEqual(addedClickListeners);
  });

  it('does not dismiss when focus moves outside during a deferred stopped interaction', async () => {
    const onDismiss = vi.fn();

    renderDismissableLayer({ deferPointerDownOutside: true, onDismiss });
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    const stopPropagation = (event: Event) => event.stopPropagation();
    outside.addEventListener('mousedown', stopPropagation);
    outside.addEventListener('mouseup', stopPropagation);
    outside.addEventListener('click', stopPropagation);

    fireEvent.pointerDown(outside);
    fireEvent.mouseDown(outside);
    fireEvent.focusIn(outside);
    fireEvent.mouseUp(outside);
    fireEvent.click(outside);

    expect(onDismiss).not.toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3971
  it('does not dismiss a deferred parent when a child layer dismisses first', async () => {
    const onParentDismiss = vi.fn();
    const onChildDismiss = vi.fn();

    render(
      <>
        <DismissableLayer.Root
          disableOutsidePointerEvents
          deferPointerDownOutside
          onDismiss={onParentDismiss}
        >
          <button type="button">parent</button>
        </DismissableLayer.Root>
        <DismissableLayer.Root disableOutsidePointerEvents onDismiss={onChildDismiss}>
          <button type="button">child</button>
        </DismissableLayer.Root>
        <button type="button">outside</button>
      </>,
    );
    await waitForDocumentPointerDownListener();

    firePointerMouseClick(screen.getByText('outside'));
    await waitForDocumentPointerDownListener();

    expect(onChildDismiss).toHaveBeenCalledTimes(1);
    expect(onParentDismiss).not.toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3461
  it('does not dismiss a deferred modal parent when a nested layer is dismissed by an outside touch tap', async () => {
    const onParentDismiss = vi.fn();
    const onChildDismiss = vi.fn();

    render(
      <>
        <DismissableLayer.Root
          disableOutsidePointerEvents
          deferPointerDownOutside
          onDismiss={onParentDismiss}
        >
          <button type="button">parent</button>
        </DismissableLayer.Root>
        <DismissableLayer.Root disableOutsidePointerEvents onDismiss={onChildDismiss}>
          <button type="button">child</button>
        </DismissableLayer.Root>
        <button type="button">outside</button>
      </>,
    );
    await waitForDocumentPointerDownListener();

    const outside = screen.getByText('outside');
    fireEvent.pointerDown(outside, { pointerType: 'touch' });
    fireEvent.touchStart(outside);
    fireEvent.touchEnd(outside);
    fireEvent.click(outside);
    await waitForDocumentPointerDownListener();

    expect(onChildDismiss).toHaveBeenCalledTimes(1);
    expect(onParentDismiss).not.toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3222
  //
  // While outside pointer events are disabled, `pointer-events: none` on the
  // `body` is inherited by any element appended to it afterwards. Drag
  // libraries (Plotly, d3, etc.) append a full-viewport "cover" element to the
  // `body` on pointer down and listen for `mousemove`/`mouseup` on it; if it
  // inherits `pointer-events: none` the drag never tracks or ends. A
  // `DismissableLayerProvider` can observe these inert elements and opt them
  // back into pointer interactions.
  describe('inert elements added to the body while outside pointer events are disabled', () => {
    afterEach(() => {
      document.body.style.pointerEvents = '';
    });

    function renderWithProvider(
      onInertElementsAdded: (nodes: Set<Element>) => void,
      layerProps: React.ComponentProps<typeof DismissableLayer.Root> = {
        disableOutsidePointerEvents: true,
      },
    ) {
      return render(
        <DismissableLayer.Provider onInertElementsAdded={onInertElementsAdded}>
          <DismissableLayer.Root {...layerProps}>
            <button type="button">inside</button>
          </DismissableLayer.Root>
        </DismissableLayer.Provider>,
      );
    }

    it('reports inert elements appended to the body to the provider handler', async () => {
      const onInertElementsAdded = vi.fn();
      renderWithProvider(onInertElementsAdded);
      expect(document.body.style.pointerEvents).toBe('none');

      const dragCover = document.createElement('div');
      document.body.appendChild(dragCover);
      await flushMutationObserver();

      expect(onInertElementsAdded).toHaveBeenCalledTimes(1);
      const nodes = onInertElementsAdded.mock.calls[0]![0] as Set<Element>;
      expect(nodes.has(dragCover)).toBe(true);

      dragCover.remove();
    });

    it('does not report elements with an explicit inline pointer-events value', async () => {
      const onInertElementsAdded = vi.fn();
      renderWithProvider(onInertElementsAdded);

      const cover = document.createElement('div');
      cover.style.pointerEvents = 'none';
      document.body.appendChild(cover);
      await flushMutationObserver();

      expect(onInertElementsAdded).not.toHaveBeenCalled();

      cover.remove();
    });

    it('does not report anything when outside pointer events are enabled', async () => {
      const onInertElementsAdded = vi.fn();
      renderWithProvider(onInertElementsAdded, { disableOutsidePointerEvents: false });
      expect(document.body.style.pointerEvents).toBe('');

      const cover = document.createElement('div');
      document.body.appendChild(cover);
      await flushMutationObserver();

      expect(onInertElementsAdded).not.toHaveBeenCalled();

      cover.remove();
    });

    it('leaves appended elements untouched when there is no provider', async () => {
      renderDismissableLayer({ disableOutsidePointerEvents: true });

      const cover = document.createElement('div');
      document.body.appendChild(cover);
      await flushMutationObserver();

      // Without a provider the default handler is a no-op, so we never mutate
      // the element's `pointer-events`.
      expect(cover.style.pointerEvents).toBe('');

      cover.remove();
    });

    it('routes to the top-most disabled layer, and falls back as layers unmount', async () => {
      const onBottomInert = vi.fn();
      const onTopInert = vi.fn();

      function TwoLayers({ showTop }: { showTop: boolean }) {
        return (
          <>
            <DismissableLayer.Provider onInertElementsAdded={onBottomInert}>
              <DismissableLayer.Root disableOutsidePointerEvents>
                <button type="button">bottom</button>
              </DismissableLayer.Root>
            </DismissableLayer.Provider>
            {showTop && (
              <DismissableLayer.Provider onInertElementsAdded={onTopInert}>
                <DismissableLayer.Root disableOutsidePointerEvents>
                  <button type="button">top</button>
                </DismissableLayer.Root>
              </DismissableLayer.Provider>
            )}
          </>
        );
      }

      const { rerender } = render(<TwoLayers showTop />);

      const firstCover = document.createElement('div');
      document.body.appendChild(firstCover);
      await flushMutationObserver();

      // Only the top-most layer's provider is notified.
      expect(onTopInert).toHaveBeenCalledTimes(1);
      expect(onBottomInert).not.toHaveBeenCalled();
      firstCover.remove();

      // Closing the top layer routes subsequent additions to the layer beneath.
      rerender(<TwoLayers showTop={false} />);

      const secondCover = document.createElement('div');
      document.body.appendChild(secondCover);
      await flushMutationObserver();

      expect(onBottomInert).toHaveBeenCalledTimes(1);
      expect(onTopInert).toHaveBeenCalledTimes(1);
      secondCover.remove();
    });

    it('stops reporting once the layer unmounts', async () => {
      const onInertElementsAdded = vi.fn();
      const { unmount } = renderWithProvider(onInertElementsAdded);
      unmount();
      await flushMutationObserver();
      expect(document.body.style.pointerEvents).toBe('');

      const cover = document.createElement('div');
      document.body.appendChild(cover);
      await flushMutationObserver();

      expect(onInertElementsAdded).not.toHaveBeenCalled();

      cover.remove();
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3963
  it('keeps a stable composed ref (no infinite render loop)', () => {
    assertStableComposedRef((ref) => (
      <DismissableLayer.Root ref={ref}>
        <button type="button">inside</button>
      </DismissableLayer.Root>
    ));
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4014
  it('calls the latest escape key handler after re-rendering', () => {
    const onEscapeKeyDown = vi.fn();

    function Test() {
      const [count, setCount] = React.useState(0);
      return (
        <DismissableLayer.Root onEscapeKeyDown={() => onEscapeKeyDown(count)}>
          <button type="button" onClick={() => setCount((value) => value + 1)}>
            increment
          </button>
        </DismissableLayer.Root>
      );
    }

    render(<Test />);

    fireEvent.click(screen.getByText('increment'));
    fireEvent.click(screen.getByText('increment'));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onEscapeKeyDown).toHaveBeenLastCalledWith(2);
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4014
  it('observes the latest state when preventing escape dismissal', () => {
    const onDismiss = vi.fn();

    function Test() {
      const [blocked, setBlocked] = React.useState(false);
      return (
        <DismissableLayer.Root
          onEscapeKeyDown={(event) => {
            if (blocked) event.preventDefault();
          }}
          onDismiss={onDismiss}
        >
          <button type="button" onClick={() => setBlocked(true)}>
            block
          </button>
        </DismissableLayer.Root>
      );
    }

    render(<Test />);

    fireEvent.click(screen.getByText('block'));
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('leaves an escape key that belongs to an IME composition to the input method', () => {
    const onEscapeKeyDown = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({ onEscapeKeyDown, onDismiss });

    const notCancelled = fireEvent.keyDown(document, { key: 'Escape', isComposing: true });

    expect(notCancelled).toBe(true);
    expect(onEscapeKeyDown).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('leaves an escape key the IME processed (keyCode 229) to the input method', () => {
    const onEscapeKeyDown = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({ onEscapeKeyDown, onDismiss });

    const notCancelled = fireEvent.keyDown(document, { key: 'Escape', keyCode: 229 });

    expect(notCancelled).toBe(true);
    expect(onEscapeKeyDown).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dismisses on the escape key that follows a finished composition', () => {
    const onEscapeKeyDown = vi.fn();
    const onDismiss = vi.fn();

    renderDismissableLayer({ onEscapeKeyDown, onDismiss });

    fireEvent.keyDown(document, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(document, { key: 'Escape', keyCode: 27 });

    expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4253
  it('dismisses the top layer on Escape even when it has not re-rendered since registering', () => {
    const onParentDismiss = vi.fn();
    const onChildDismiss = vi.fn();

    function Test() {
      const [childOpen, setChildOpen] = React.useState(false);
      return (
        <>
          <DismissableLayer.Root onDismiss={onParentDismiss}>
            <button type="button">parent</button>
          </DismissableLayer.Root>
          {childOpen && (
            <DismissableLayer.Root
              onDismiss={() => {
                onChildDismiss();
                setChildOpen(false);
              }}
            >
              <button type="button">child</button>
            </DismissableLayer.Root>
          )}
          <button type="button" onClick={() => setChildOpen(true)}>
            open child
          </button>
        </>
      );
    }

    render(<Test />);

    // Escape must arrive during registration, before the update re-renders the child.
    // Use a native event to avoid nesting act() inside the click.
    const pressEscape = () => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    };
    document.addEventListener('dismissableLayer.update', pressEscape, { once: true });
    try {
      fireEvent.click(screen.getByText('open child'));
    } finally {
      document.removeEventListener('dismissableLayer.update', pressEscape);
    }

    expect(onChildDismiss).toHaveBeenCalledTimes(1);
    expect(onParentDismiss).not.toHaveBeenCalled();

    // With the child gone, the next Escape dismisses the parent.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onParentDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('given a layer nested in a layer that disables outside pointer events', () => {
  afterEach(cleanupLayer);

  // Regression test for https://github.com/radix-ui/primitives/issues/4382
  it('enables pointer events on the nested layer when both mount in the same update', () => {
    function App() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            open
          </button>
          {open ? (
            <DismissableLayer.Root disableOutsidePointerEvents data-testid="parent">
              <DismissableLayer.Root data-testid="child" />
            </DismissableLayer.Root>
          ) : null}
        </>
      );
    }

    render(<App />);
    fireEvent.click(screen.getByText('open'));

    expect(screen.getByTestId('parent').style.pointerEvents).toBe('auto');
    expect(screen.getByTestId('child').style.pointerEvents).toBe('auto');
  });

  it('enables pointer events on the nested layer when it renders in a portal', () => {
    render(
      <DismissableLayer.Root disableOutsidePointerEvents data-testid="parent">
        {ReactDOM.createPortal(<DismissableLayer.Root data-testid="child" />, document.body)}
      </DismissableLayer.Root>,
    );

    expect(screen.getByTestId('child').style.pointerEvents).toBe('auto');
  });

  it('disables pointer events on the parent when the nested layer also disables them', () => {
    render(
      <DismissableLayer.Root disableOutsidePointerEvents data-testid="grandparent">
        <DismissableLayer.Root disableOutsidePointerEvents data-testid="parent">
          <DismissableLayer.Root data-testid="child" />
        </DismissableLayer.Root>
      </DismissableLayer.Root>,
    );

    expect(screen.getByTestId('grandparent').style.pointerEvents).toBe('none');
    expect(screen.getByTestId('parent').style.pointerEvents).toBe('auto');
    expect(screen.getByTestId('child').style.pointerEvents).toBe('auto');
  });

  it('dismisses the nested layer first on the escape key when both mount in the same update', () => {
    const onParentDismiss = vi.fn();
    const onChildDismiss = vi.fn();

    render(
      <DismissableLayer.Root disableOutsidePointerEvents onDismiss={onParentDismiss}>
        <DismissableLayer.Root onDismiss={onChildDismiss} />
      </DismissableLayer.Root>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onChildDismiss).toHaveBeenCalledTimes(1);
    expect(onParentDismiss).not.toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4383
  it('does not dismiss the nested layer when the parent focuses itself as both mount in the same update', () => {
    const onChildDismiss = vi.fn();

    render(
      <ParentLayerFocusingOnMount>
        {ReactDOM.createPortal(
          <DismissableLayer.Root onDismiss={onChildDismiss}>
            <button type="button">child</button>
          </DismissableLayer.Root>,
          document.body,
        )}
      </ParentLayerFocusingOnMount>,
    );

    expect(screen.getByText('parent')).toHaveFocus();
    expect(onChildDismiss).not.toHaveBeenCalled();
  });

  it('dismisses the nested layer when focus moves into the parent after they mount', async () => {
    const onChildDismiss = vi.fn();

    render(
      <DismissableLayer.Root disableOutsidePointerEvents>
        <button type="button">parent</button>
        {ReactDOM.createPortal(
          <DismissableLayer.Root onDismiss={onChildDismiss}>
            <button type="button">child</button>
          </DismissableLayer.Root>,
          document.body,
        )}
      </DismissableLayer.Root>,
    );
    await waitForDocumentPointerDownListener();

    act(() => screen.getByText('parent').focus());

    expect(onChildDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses the nested layer when focus moves outside of all layers as they mount', () => {
    const onChildDismiss = vi.fn();

    function App() {
      const outsideRef = React.useRef<HTMLButtonElement>(null);
      React.useEffect(() => outsideRef.current?.focus(), []);
      return (
        <>
          <button type="button" ref={outsideRef}>
            outside
          </button>
          <DismissableLayer.Root disableOutsidePointerEvents>
            {ReactDOM.createPortal(
              <DismissableLayer.Root onDismiss={onChildDismiss}>
                <button type="button">child</button>
              </DismissableLayer.Root>,
              document.body,
            )}
          </DismissableLayer.Root>
        </>
      );
    }

    render(<App />);

    expect(onChildDismiss).toHaveBeenCalledTimes(1);
  });

  it('keeps a sibling layer that mounts later above the nested layers', () => {
    function App() {
      const [showSibling, setShowSibling] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setShowSibling(true)}>
            show sibling
          </button>
          <DismissableLayer.Root data-testid="parent">
            <DismissableLayer.Root data-testid="child" />
          </DismissableLayer.Root>
          {showSibling ? (
            <DismissableLayer.Root disableOutsidePointerEvents data-testid="sibling" />
          ) : null}
        </>
      );
    }

    render(<App />);
    fireEvent.click(screen.getByText('show sibling'));

    expect(screen.getByTestId('parent').style.pointerEvents).toBe('none');
    expect(screen.getByTestId('child').style.pointerEvents).toBe('none');
    expect(screen.getByTestId('sibling').style.pointerEvents).toBe('auto');
  });
});

describe('DismissableLayer.Root', () => {
  afterEach(cleanupLayer);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DismissableLayer.Root
        ref={ref}
        data-testid="layer"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        Layer
      </DismissableLayer.Root>,
    );

    const layer = screen.getByTestId('layer');
    expect(layer.tagName).toBe('DIV');
    expect(layer).toHaveClass('custom-class');
    expect(layer.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(layer);

    fireEvent.click(layer);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DismissableLayer.Root
        asChild
        ref={ref}
        data-testid="layer"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>Layer</article>
      </DismissableLayer.Root>,
    );

    const layer = screen.getByTestId('layer');
    expect(layer.tagName).toBe('ARTICLE');
    expect(layer).toHaveClass('custom-class');
    expect(layer.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(layer);

    fireEvent.click(layer);
    expect(onClick).toHaveBeenCalled();
  });

  // With outside pointer events disabled the layer sets `pointerEvents` itself, which is the case
  // where a naive `style` assignment would drop the consumer's `style`.
  it('merges its own `pointerEvents` into the consumer’s `style`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DismissableLayer.Root
        disableOutsidePointerEvents
        ref={ref}
        data-testid="layer"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        Layer
      </DismissableLayer.Root>,
    );

    const layer = screen.getByTestId('layer');
    expect(layer.style.pointerEvents).toBe('auto');
    expect(layer).toHaveClass('custom-class');
    expect(layer.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(layer);

    fireEvent.click(layer);
    expect(onClick).toHaveBeenCalled();
  });

  // Regression test for httpp://github.com/radix-ui/primitives/issues/4093
  it('renders pointer-events auto override before the body is disabled', () => {
    let bodyPointerEvents = '';
    let layerPointerEvents = '';
    const handleUpdate = () => {
      bodyPointerEvents = document.body.style.pointerEvents;
      layerPointerEvents = screen.getByTestId('layer').style.pointerEvents;
    };
    document.addEventListener('dismissableLayer.update', handleUpdate);

    render(
      <DismissableLayer.Root disableOutsidePointerEvents data-testid="layer">
        <button type="button">inside</button>
      </DismissableLayer.Root>,
    );

    document.removeEventListener('dismissableLayer.update', handleUpdate);
    expect(bodyPointerEvents).toBe('none');
    expect(layerPointerEvents).toBe('auto');
  });
});

describe('DismissableLayer.Branch', () => {
  afterEach(cleanupLayer);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DismissableLayer.Root>
        <DismissableLayer.Branch
          ref={ref}
          data-testid="branch"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Branch
        </DismissableLayer.Branch>
      </DismissableLayer.Root>,
    );

    const branch = screen.getByTestId('branch');
    expect(branch.tagName).toBe('DIV');
    expect(branch).toHaveClass('custom-class');
    expect(branch.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(branch);

    fireEvent.click(branch);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DismissableLayer.Root>
        <DismissableLayer.Branch
          asChild
          ref={ref}
          data-testid="branch"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>Branch</article>
        </DismissableLayer.Branch>
      </DismissableLayer.Root>,
    );

    const branch = screen.getByTestId('branch');
    expect(branch.tagName).toBe('ARTICLE');
    expect(branch).toHaveClass('custom-class');
    expect(branch.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(branch);

    fireEvent.click(branch);
    expect(onClick).toHaveBeenCalled();
  });
});

// Focuses its own button from an effect that runs after those of its nested
// layers, like the mount auto-focus of a `FocusScope` wrapping a layer
function ParentLayerFocusingOnMount({ children }: { children: React.ReactNode }) {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => buttonRef.current?.focus(), []);
  return (
    <DismissableLayer.Root disableOutsidePointerEvents>
      <button type="button" ref={buttonRef}>
        parent
      </button>
      {children}
    </DismissableLayer.Root>
  );
}

function cleanupLayer() {
  cleanup();
  // A layer that disables outside pointer events sets this on the `body`.
  document.body.style.pointerEvents = '';
}
