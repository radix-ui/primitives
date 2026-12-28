import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as Tooltip from './tooltip';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, it, expect, vi } from 'vitest';

describe('Tooltip rendering', () => {
  afterEach(cleanup);

  it('renders tooltip trigger', () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>
              Tooltip Content
              <Tooltip.Arrow />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    expect(screen.getByText('Tooltip Trigger')).toBeInTheDocument();
    expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();
  });

  it('renders tooltip content when trigger is hovered', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>
              Tooltip Content
              <Tooltip.Arrow />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();

    userEvent.hover(trigger);
    await waitFor(() => {
      expect(screen.getByText('Tooltip Content')).toBeVisible();
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2598
  it('appends the tooltip id to an existing aria-describedby', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger aria-describedby="existing-description">Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content id="tooltip-description">Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <span id="existing-description">Existing description</span>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    expect(trigger).toHaveAttribute('aria-describedby', 'existing-description');

    await userEvent.hover(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute(
        'aria-describedby',
        'existing-description tooltip-description',
      );
    });

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-describedby', 'existing-description');
    });
  });

  it('normalizes and deduplicates aria-describedby ids when the tooltip opens', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger
            aria-describedby={' existing-description\texisting-description tooltip-description '}
          >
            Tooltip Trigger
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content id="tooltip-description">Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    await userEvent.hover(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute(
        'aria-describedby',
        'existing-description tooltip-description',
      );
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2598
  it('appends the tooltip id to aria-describedby on an asChild trigger', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger asChild>
            <button aria-describedby="existing-description">Tooltip Trigger</button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content id="tooltip-description">Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <span id="existing-description">Existing description</span>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    expect(trigger).toHaveAttribute('aria-describedby', 'existing-description');

    await userEvent.hover(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute(
        'aria-describedby',
        'existing-description tooltip-description',
      );
    });

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-describedby', 'existing-description');
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3034
  it('does not duplicate content children', async () => {
    const onMount = vi.fn();

    function Child() {
      React.useEffect(() => {
        onMount();
      }, []);
      return <span>Tooltip Content</span>;
    }

    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>
              <Child />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    userEvent.hover(screen.getByText('Tooltip Trigger'));
    await waitFor(() => {
      expect(screen.getByText('Tooltip Content')).toBeVisible();
    });

    expect(screen.getAllByText('Tooltip Content')).toHaveLength(1);
    expect(onMount).toHaveBeenCalledTimes(1);
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3034
  it('uses aria-label without duplicating content children', async () => {
    const onMount = vi.fn();

    function Child() {
      React.useEffect(() => {
        onMount();
      }, []);
      return <span>Tooltip Content</span>;
    }

    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content aria-label="Accessible label">
              <Child />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    userEvent.hover(screen.getByText('Tooltip Trigger'));
    await waitFor(() => {
      expect(screen.getByText('Tooltip Content')).toBeVisible();
    });

    expect(screen.getAllByText('Tooltip Content')).toHaveLength(1);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Accessible label');
  });

  it('keeps aria-describedby in sync with a custom content id', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content id="custom-id">Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    userEvent.hover(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-describedby', 'custom-id');
      expect(screen.getByRole('tooltip')).toHaveAttribute('id', 'custom-id');
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3034
  it('keeps a custom id unique when combined with aria-label', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content aria-label="Accessible label" id="custom-id">
              Tooltip Content
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    userEvent.hover(trigger);
    await waitFor(() => {
      expect(screen.getByText('Tooltip Content')).toBeVisible();
    });

    // The id must not be duplicated across the visible content and the
    // visually hidden description.
    expect(document.querySelectorAll('#custom-id')).toHaveLength(1);

    // `aria-describedby` must resolve to the accessible label, not the visible
    // children.
    expect(trigger).toHaveAttribute('aria-describedby', 'custom-id');
    const description = document.getElementById('custom-id');
    expect(description).toHaveAttribute('role', 'tooltip');
    expect(description).toHaveTextContent('Accessible label');
    expect(description).not.toHaveTextContent('Tooltip Content');
  });

  it('renders tooltip content is dismissed when trigger is clicked', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>
              Tooltip Content
              <Tooltip.Arrow />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();

    userEvent.hover(trigger);
    await waitFor(() => {
      expect(screen.getByText('Tooltip Content')).toBeVisible();
    });

    userEvent.click(trigger);
    await waitFor(() => {
      expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();
    });
  });
});

describe('given a closed Tooltip', () => {
  afterEach(cleanup);

  it('does not re-render the trigger while the content is closed', async () => {
    let triggerRenderCount = 0;
    const TriggerButton = React.forwardRef<HTMLButtonElement, React.ComponentProps<'button'>>(
      function TriggerButton(props, forwardedRef) {
        triggerRenderCount++;
        return <button {...props} ref={forwardedRef} />;
      },
    );

    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <TriggerButton>Trigger</TriggerButton>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );
    await act(async () => {});

    expect(triggerRenderCount).toBe(1);
  });

  it('mounts in a single commit while the content is closed', async () => {
    const onRender = vi.fn();

    render(
      <React.Profiler id="tooltip" onRender={onRender}>
        <Tooltip.Provider>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      </React.Profiler>,
    );
    await act(async () => {});

    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('positions the content against the trigger once it opens', async () => {
    function Test(props: { open: boolean }) {
      return (
        <Tooltip.Provider>
          <Tooltip.Root open={props.open}>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      );
    }

    const { rerender } = render(<Test open={false} />);
    await act(async () => {});
    const getBoundingClientRect = vi.spyOn(screen.getByText('Trigger'), 'getBoundingClientRect');

    rerender(<Test open />);
    await act(async () => {});

    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    expect(getBoundingClientRect).toHaveBeenCalled();
  });
});

describe('Tooltip behavior', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/3299
  it('closes on window blur and allows hovering again without a pointerleave', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Content>Content</Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Trigger');
    await userEvent.hover(trigger);
    expect(await screen.findByRole('tooltip')).toBeInTheDocument();

    fireEvent.blur(window);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.focus(window);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.pointerMove(trigger);
    expect(await screen.findByRole('tooltip')).toBeInTheDocument();
  });

  it('cancels a pending hover when the window loses focus', () => {
    vi.useFakeTimers();
    try {
      render(
        <Tooltip.Provider>
          <Tooltip.Root delayDuration={100}>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Content>Content</Tooltip.Content>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );

      const trigger = screen.getByText('Trigger');
      fireEvent.pointerMove(trigger);
      fireEvent.blur(window);
      act(() => void vi.advanceTimersByTime(100));
      expect(trigger).toHaveAttribute('data-state', 'closed');

      fireEvent.focus(window);
      fireEvent.pointerMove(trigger);
      act(() => void vi.advanceTimersByTime(100));
      expect(trigger).toHaveAttribute('data-state', 'delayed-open');
    } finally {
      vi.useRealTimers();
    }
  });

  it('requests closing only once when the trigger and window both blur', () => {
    const onOpenChange = vi.fn();
    render(
      <Tooltip.Provider>
        <Tooltip.Root open onOpenChange={onOpenChange}>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Content>Content</Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Trigger');
    act(() => trigger.focus());
    fireEvent.pointerMove(trigger);
    fireEvent.blur(trigger);
    fireEvent.blur(window);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('closes when its trigger is scrolled in a document from another window', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;

    const { unmount } = render(
      ReactDOM.createPortal(
        <>
          <div data-testid="scroll-container">
            <Tooltip.Provider>
              <Tooltip.Root delayDuration={0}>
                <Tooltip.Trigger>Trigger</Tooltip.Trigger>
                <Tooltip.Content>Content</Tooltip.Content>
              </Tooltip.Root>
            </Tooltip.Provider>
          </div>
          <div data-testid="other-scroll-container" />
        </>,
        iframeBody,
      ),
    );
    const scrollContainer = within(iframeBody).getByTestId('scroll-container');
    // The iframe has its own globals, like a `window.open` popup
    expect(scrollContainer).not.toBeInstanceOf(Node);

    act(() => within(iframeBody).getByText('Trigger').focus());
    expect(await within(iframeBody).findByRole('tooltip')).toHaveTextContent('Content');

    fireEvent.scroll(within(iframeBody).getByTestId('other-scroll-container'));
    expect(within(iframeBody).getByRole('tooltip')).toHaveTextContent('Content');

    fireEvent.scroll(scrollContainer);
    expect(within(iframeBody).queryByRole('tooltip')).toBeNull();

    unmount();
    iframe.remove();
  });

  it('closes when the owning iframe window blurs', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const iframeWindow = iframe.contentWindow!;

    try {
      const { unmount } = render(
        ReactDOM.createPortal(
          <Tooltip.Provider>
            <Tooltip.Root delayDuration={0}>
              <Tooltip.Trigger>Trigger</Tooltip.Trigger>
              <Tooltip.Content>Content</Tooltip.Content>
            </Tooltip.Root>
          </Tooltip.Provider>,
          iframeDocument.body,
        ),
      );

      fireEvent.pointerMove(within(iframeDocument.body).getByText('Trigger'));
      expect(await within(iframeDocument.body).findByRole('tooltip')).toHaveTextContent('Content');

      fireEvent.blur(window);
      expect(within(iframeDocument.body).getByRole('tooltip')).toHaveTextContent('Content');

      fireEvent.blur(iframeWindow);
      expect(within(iframeDocument.body).queryByRole('tooltip')).toBeNull();

      unmount();
    } finally {
      iframe.remove();
    }
  });

  it('keeps the tooltip open when moving from an iframe trigger toward a parent-portaled tooltip', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    vi.spyOn(iframe, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 400, 400, 300));

    try {
      const { unmount } = render(
        ReactDOM.createPortal(
          <Tooltip.Provider>
            <Tooltip.Root delayDuration={0}>
              <Tooltip.Trigger>Trigger</Tooltip.Trigger>
              <Tooltip.Portal container={document.body}>
                <Tooltip.Content data-testid="tooltip-content">Content</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>,
          iframeDocument.body,
        ),
      );

      const trigger = within(iframeDocument.body).getByText('Trigger');
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 100, 60, 30));

      fireEvent.pointerMove(trigger);
      const content = await screen.findByTestId('tooltip-content');
      vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 360, 60, 40));

      // Leave the top edge of the trigger moving straight toward the parent-portaled tooltip.
      fireEvent.pointerLeave(trigger, { clientX: 50, clientY: 100 });
      fireEvent.pointerMove(iframeDocument.body, { clientX: 50, clientY: 90 });
      expect(screen.queryByTestId('tooltip-content')).not.toBeNull();

      // Moving outside the grace corridor dismisses the tooltip.
      fireEvent.pointerMove(iframeDocument.body, { clientX: 300, clientY: 90 });
      expect(screen.queryByTestId('tooltip-content')).toBeNull();

      unmount();
    } finally {
      iframe.remove();
    }
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/1944
  it('does not close when focusing a trigger causes the page to scroll it into view', async () => {
    const observers: Array<{
      callback: IntersectionObserverCallback;
      target: Element | null;
    }> = [];
    const OriginalIntersectionObserver = global.IntersectionObserver;

    global.IntersectionObserver = class IntersectionObserver {
      callback: IntersectionObserverCallback;
      target: Element | null = null;
      root = null;
      rootMargin = '0px';
      thresholds = [0];
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
        observers.push(this);
      }
      observe(target: Element) {
        this.target = target;
      }
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    } as unknown as typeof IntersectionObserver;

    try {
      render(
        <div data-testid="scroll-container">
          <Tooltip.Provider>
            <Tooltip.Root delayDuration={0}>
              <Tooltip.Trigger>Trigger</Tooltip.Trigger>
              <Tooltip.Content>Content</Tooltip.Content>
            </Tooltip.Root>
          </Tooltip.Provider>
        </div>,
      );

      const trigger = screen.getByText('Trigger');
      const scrollContainer = screen.getByTestId('scroll-container');
      act(() => trigger.focus());
      expect(await screen.findByRole('tooltip')).toBeInTheDocument();

      fireEvent.scroll(scrollContainer);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      const observer = observers[0];
      expect(observer?.target).toBe(trigger);
      act(() => {
        observer?.callback(
          [{ isIntersecting: true, target: trigger } as unknown as IntersectionObserverEntry],
          observer as unknown as IntersectionObserver,
        );
      });

      fireEvent.scroll(scrollContainer);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    } finally {
      global.IntersectionObserver = OriginalIntersectionObserver;
    }
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/1944
  it('does not close a force-mounted tooltip when re-focusing a trigger scrolled out of view', async () => {
    const observers: Array<{
      callback: IntersectionObserverCallback;
      target: Element | null;
    }> = [];
    const OriginalIntersectionObserver = global.IntersectionObserver;

    global.IntersectionObserver = class IntersectionObserver {
      callback: IntersectionObserverCallback;
      target: Element | null = null;
      root = null;
      rootMargin = '0px';
      thresholds = [0];
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
        observers.push(this);
      }
      observe(target: Element) {
        this.target = target;
      }
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    } as unknown as typeof IntersectionObserver;

    try {
      render(
        <div data-testid="scroll-container">
          <Tooltip.Provider>
            <Tooltip.Root delayDuration={0}>
              <Tooltip.Trigger>Trigger</Tooltip.Trigger>
              <Tooltip.Content forceMount>Content</Tooltip.Content>
            </Tooltip.Root>
          </Tooltip.Provider>
        </div>,
      );

      const trigger = screen.getByText('Trigger');
      const scrollContainer = screen.getByTestId('scroll-container');

      act(() => trigger.focus());
      expect(trigger).toHaveAttribute('data-state', 'instant-open');

      fireEvent.scroll(scrollContainer);
      expect(trigger).toHaveAttribute('data-state', 'instant-open');

      const firstObserver = observers.at(-1);
      expect(firstObserver?.target).toBe(trigger);
      act(() => {
        firstObserver?.callback(
          [{ isIntersecting: true, target: trigger } as unknown as IntersectionObserverEntry],
          firstObserver as unknown as IntersectionObserver,
        );
      });

      fireEvent.scroll(scrollContainer);
      expect(trigger).toHaveAttribute('data-state', 'closed');

      act(() => trigger.blur());
      act(() => trigger.focus());
      expect(trigger).toHaveAttribute('data-state', 'instant-open');

      fireEvent.scroll(scrollContainer);
      expect(trigger).toHaveAttribute('data-state', 'instant-open');
    } finally {
      global.IntersectionObserver = OriginalIntersectionObserver;
    }
  });

  it('closes when the pointer leaves a trigger that was replaced while open', async () => {
    function Test(props: { triggerKey: string }) {
      return (
        <Tooltip.Provider>
          <Tooltip.Root delayDuration={0}>
            <Tooltip.Trigger key={props.triggerKey}>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      );
    }

    const { rerender } = render(<Test triggerKey="a" />);
    await userEvent.hover(screen.getByText('Trigger'));
    await waitFor(() => {
      expect(screen.getByText('Content')).toBeVisible();
    });

    rerender(<Test triggerKey="b" />);
    const replacedTrigger = screen.getByText('Trigger');

    fireEvent.pointerLeave(replacedTrigger, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 100 });

    await waitFor(() => {
      expect(screen.queryByText('Content')).not.toBeInTheDocument();
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/1800
  // Switching away from and back to the browser tab refocuses the previously-focused
  // trigger, firing a synthetic `focus` event that must not reopen the tooltip.
  it('does not open on focus caused by the window regaining focus', () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Another Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Another Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    const anotherTrigger = screen.getByText('Another Trigger');

    // A genuine focus opens the tooltip.
    act(() => trigger.focus());
    expect(trigger).toHaveAttribute('data-state', 'instant-open');
    act(() => void fireEvent.blur(trigger));
    expect(trigger).toHaveAttribute('data-state', 'closed');

    // Simulate the window losing focus, then the tab regaining focus and refocusing
    // the trigger. The synthetic refocus must NOT reopen the tooltip.
    act(() => void window.dispatchEvent(new FocusEvent('blur')));
    act(() => void window.dispatchEvent(new FocusEvent('focus')));
    act(() => void fireEvent.focus(trigger));
    expect(trigger).toHaveAttribute('data-state', 'closed');
    expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();

    act(() => anotherTrigger.focus());
    expect(anotherTrigger).toHaveAttribute('data-state', 'instant-open');

    // A subsequent genuine focus still opens it (the guard is consumed once).
    act(() => trigger.focus());
    expect(trigger).toHaveAttribute('data-state', 'instant-open');
  });

  it('opens on later focus if the window regains focus without refocusing the trigger', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root delayDuration={0}>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <button>Outside</button>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByText('Tooltip Trigger');
    act(() => trigger.focus());
    fireEvent.blur(window);
    await act(async () => {
      fireEvent.focus(window);
      screen.getByText('Outside').focus();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(trigger).toHaveAttribute('data-state', 'closed');

    act(() => trigger.focus());
    expect(trigger).toHaveAttribute('data-state', 'instant-open');
  });

  it('does not open on window refocus when the trigger is inside a shadow root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.appendChild(container);

    try {
      render(
        <Tooltip.Provider>
          <Tooltip.Root delayDuration={0}>
            <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Tooltip Content</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>,
        { container },
      );

      const trigger = shadowRoot.querySelector('button')!;
      act(() => trigger.focus());
      expect(shadowRoot.activeElement).toBe(trigger);
      expect(trigger).toHaveAttribute('data-state', 'instant-open');
      act(() => void fireEvent.blur(trigger));
      expect(trigger).toHaveAttribute('data-state', 'closed');

      act(() => void window.dispatchEvent(new FocusEvent('blur')));
      act(() => void window.dispatchEvent(new FocusEvent('focus')));
      act(() => void fireEvent.focus(trigger));
      expect(trigger).toHaveAttribute('data-state', 'closed');
      expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();
    } finally {
      host.remove();
    }
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2375
  it('hovering one tooltip does not re-render sibling tooltips', async () => {
    const commitCounts: Record<string, number> = {};

    function ProfiledTooltip({ id }: { id: string }) {
      return (
        <React.Profiler
          id={id}
          onRender={() => {
            commitCounts[id] = (commitCounts[id] ?? 0) + 1;
          }}
        >
          <Tooltip.Root delayDuration={0}>
            <Tooltip.Trigger>Trigger {id}</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content {id}</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </React.Profiler>
      );
    }

    render(
      <Tooltip.Provider>
        <ProfiledTooltip id="a" />
        <ProfiledTooltip id="b" />
        <ProfiledTooltip id="c" />
      </Tooltip.Provider>,
    );

    const initial = { ...commitCounts };

    await userEvent.hover(screen.getByText('Trigger a'));
    await waitFor(() => {
      expect(screen.queryAllByText('Content a')[0]).toBeVisible();
    });

    // Sanity check: the hovered tooltip must actually re-render, otherwise the
    // assertions below would pass trivially.
    expect(commitCounts.a! - initial.a!).toBeGreaterThan(0);
    // The unrelated tooltips must not re-render at all.
    expect(commitCounts.b! - initial.b!).toBe(0);
    expect(commitCounts.c! - initial.c!).toBe(0);
  });

  it('skips the delay when moving between triggers within skipDelayDuration', () => {
    vi.useFakeTimers();
    try {
      render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );
      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      // Hovering the first trigger opens it only after the delay elapses
      act(() => void fireEvent.pointerMove(triggerA));
      expect(triggerA).toHaveAttribute('data-state', 'closed');
      act(() => void vi.advanceTimersByTime(100));
      expect(triggerA).toHaveAttribute('data-state', 'delayed-open');

      act(() => void fireEvent.click(triggerA));

      // Moving to the second trigger within the skip window opens instantly
      act(() => void fireEvent.pointerMove(triggerB));
      expect(triggerB).toHaveAttribute('data-state', 'instant-open');
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears the active skip-delay timer when the provider unmounts', () => {
    vi.useFakeTimers();
    try {
      const { unmount } = render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );
      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      act(() => void fireEvent.pointerMove(triggerA));
      act(() => void vi.advanceTimersByTime(100));
      expect(triggerA).toHaveAttribute('data-state', 'delayed-open');
      act(() => void fireEvent.click(triggerA));
      expect(vi.getTimerCount()).toBe(1);

      act(() => void fireEvent.pointerMove(triggerB));
      expect(triggerB).toHaveAttribute('data-state', 'instant-open');
      act(() => void fireEvent.click(triggerB));
      expect(vi.getTimerCount()).toBe(1);

      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3873
  it('does not skip the delay when skipDelayDuration is 0', () => {
    vi.useFakeTimers();
    try {
      render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={0}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );

      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      act(() => void fireEvent.pointerMove(triggerA));
      act(() => void vi.advanceTimersByTime(100));
      expect(triggerA).toHaveAttribute('data-state', 'delayed-open');
      act(() => void fireEvent.click(triggerA));

      // Moving to the second trigger must NOT open it instantly
      act(() => void fireEvent.pointerMove(triggerB));
      expect(triggerB).toHaveAttribute('data-state', 'closed');

      act(() => void vi.advanceTimersByTime(100));
      expect(triggerB).toHaveAttribute('data-state', 'delayed-open');
    } finally {
      vi.useRealTimers();
    }
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4299
  it('keeps the delay of other tooltips when a controlled tooltip refuses to open', () => {
    vi.useFakeTimers();
    try {
      const onOpenChange = vi.fn();
      render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          <Tooltip.Root open={false} onOpenChange={onOpenChange}>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );
      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      act(() => void fireEvent.pointerMove(triggerA));
      act(() => void vi.advanceTimersByTime(100));
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(triggerA).toHaveAttribute('data-state', 'closed');

      act(() => void fireEvent.pointerMove(triggerB));
      expect(triggerB).toHaveAttribute('data-state', 'closed');
      act(() => void vi.advanceTimersByTime(100));
      expect(triggerB).toHaveAttribute('data-state', 'delayed-open');
    } finally {
      vi.useRealTimers();
    }
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4299
  it('keeps another tooltip open when a controlled tooltip refuses to open', () => {
    vi.useFakeTimers();
    try {
      const onOpenChange = vi.fn();
      render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root open={false} onOpenChange={onOpenChange}>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );
      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      act(() => triggerA.focus());
      expect(triggerA).toHaveAttribute('data-state', 'instant-open');

      act(() => void fireEvent.pointerMove(triggerB));
      act(() => void vi.advanceTimersByTime(100));
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(triggerA).toHaveAttribute('data-state', 'instant-open');
    } finally {
      vi.useRealTimers();
    }
  });

  it('closes the open tooltip when a controlled tooltip accepts the request to open', () => {
    vi.useFakeTimers();
    try {
      function ControlledTooltip() {
        const [open, setOpen] = React.useState(false);
        return (
          <Tooltip.Root open={open} onOpenChange={setOpen}>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        );
      }

      render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <ControlledTooltip />
        </Tooltip.Provider>,
      );
      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      act(() => triggerA.focus());
      expect(triggerA).toHaveAttribute('data-state', 'instant-open');

      act(() => void fireEvent.pointerMove(triggerB));
      act(() => void vi.advanceTimersByTime(100));
      expect(triggerB).toHaveAttribute('data-state', 'instant-open');
      expect(triggerA).toHaveAttribute('data-state', 'closed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not close other tooltips when `open` is set without a request', () => {
    vi.useFakeTimers();
    try {
      const onOpenChange = vi.fn();
      const renderTooltips = (open: boolean) => (
        <Tooltip.Provider>
          <Tooltip.Root open onOpenChange={onOpenChange}>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root open={open}>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      );
      const { rerender } = render(renderTooltips(false));
      rerender(renderTooltips(true));

      expect(screen.getByText('Trigger B')).toHaveAttribute('data-state', 'instant-open');
      expect(onOpenChange).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ['hover', 'pointerMove', 'pointerLeave'],
    ['focus', 'focus', 'blur'],
  ] as const)(
    'does not close other tooltips when `open` is set after a refused %s ends',
    (_, startEvent, endEvent) => {
      vi.useFakeTimers();
      try {
        const onOpenChangeA = vi.fn();
        const onOpenChangeB = vi.fn();
        const renderTooltips = (open: boolean) => (
          <Tooltip.Provider delayDuration={100}>
            <Tooltip.Root open onOpenChange={onOpenChangeA}>
              <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content>Content A</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
            <Tooltip.Root open={open} onOpenChange={onOpenChangeB}>
              <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content>Content B</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        );
        const { rerender } = render(renderTooltips(false));
        const triggerB = screen.getByText('Trigger B');

        act(() => void fireEvent[startEvent](triggerB));
        act(() => void vi.advanceTimersByTime(100));
        expect(onOpenChangeB).toHaveBeenCalledWith(true);
        act(() => void fireEvent[endEvent](triggerB));
        act(() => void vi.advanceTimersByTime(100));

        rerender(renderTooltips(true));
        expect(triggerB).not.toHaveAttribute('data-state', 'closed');
        expect(onOpenChangeA).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('restores the delay after an open tooltip unmounts', () => {
    vi.useFakeTimers();
    try {
      const renderTooltips = (showA: boolean) => (
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          {showA ? (
            <Tooltip.Root>
              <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content>Content A</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          ) : null}
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      );
      const { rerender } = render(renderTooltips(true));
      act(() => void fireEvent.pointerMove(screen.getByText('Trigger A')));
      act(() => void vi.advanceTimersByTime(100));
      expect(screen.getByText('Trigger A')).toHaveAttribute('data-state', 'delayed-open');

      rerender(renderTooltips(false));
      act(() => void vi.advanceTimersByTime(300));

      act(() => void fireEvent.pointerMove(screen.getByText('Trigger B')));
      expect(screen.getByText('Trigger B')).toHaveAttribute('data-state', 'closed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps skipping the delay when one tooltip closes as an earlier one opens', () => {
    vi.useFakeTimers();
    try {
      render(
        <Tooltip.Provider delayDuration={100} skipDelayDuration={300}>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger A</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content A</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
          <Tooltip.Root>
            <Tooltip.Trigger>Trigger B</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Content B</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>,
      );
      const triggerA = screen.getByText('Trigger A');
      const triggerB = screen.getByText('Trigger B');

      act(() => void fireEvent.pointerMove(triggerB));
      act(() => void vi.advanceTimersByTime(100));
      expect(triggerB).toHaveAttribute('data-state', 'delayed-open');

      act(() => {
        fireEvent.pointerMove(triggerA);
        fireEvent.blur(triggerB);
      });
      expect(triggerA).toHaveAttribute('data-state', 'instant-open');
      expect(triggerB).toHaveAttribute('data-state', 'closed');

      act(() => void vi.advanceTimersByTime(400));
      act(() => void fireEvent.pointerMove(triggerB));
      expect(triggerB).toHaveAttribute('data-state', 'instant-open');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Tooltip focus handling', () => {
  afterEach(cleanup);

  it('opens when the trigger is focused and there was no earlier pointer interaction', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    act(() => screen.getByText('Tooltip Trigger').focus());

    await waitFor(() => expect(screen.getAllByText('Tooltip Content').length).toBeGreaterThan(0));
  });

  it('does not open when focus is moved to the trigger by script after a pointer interaction', async () => {
    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    act(() => screen.getByText('Tooltip Trigger').focus());

    expect(screen.getByText('Tooltip Trigger')).toHaveFocus();
    expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();
  });

  it('does not open when a provider mounted after the pointer interaction gets script focus', () => {
    const { rerender } = render(<Tooltip.Provider>{null}</Tooltip.Provider>);

    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    rerender(
      <Tooltip.Provider>
        <Tooltip.Provider>
          <Tooltip.Root>
            <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content>Tooltip Content</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </Tooltip.Provider>
      </Tooltip.Provider>,
    );
    act(() => screen.getByText('Tooltip Trigger').focus());

    expect(screen.getByText('Tooltip Trigger')).toHaveFocus();
    expect(screen.queryByText('Tooltip Content')).not.toBeInTheDocument();
  });

  it('opens when the trigger is reached with the keyboard after a pointer interaction', async () => {
    const user = userEvent.setup();
    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger>Tooltip Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>Tooltip Content</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    await user.tab();

    expect(screen.getByText('Tooltip Trigger')).toHaveFocus();
    await waitFor(() => expect(screen.getAllByText('Tooltip Content').length).toBeGreaterThan(0));
  });
});

describe('Tooltip.Trigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger
            ref={ref}
            data-testid="trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Trigger
          </Tooltip.Trigger>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    // Composed with the trigger's own click handler rather than replaced by it.
    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger
            asChild
            ref={ref}
            data-testid="trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <button type="button">Trigger</button>
          </Tooltip.Trigger>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('data-state', 'closed');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Tooltip.Content', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Tooltip.Provider>
        <Tooltip.Root open>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              ref={ref}
              data-testid="content"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Content
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Tooltip.Provider>
        <Tooltip.Root open>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              asChild
              ref={ref}
              data-testid="content"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Content</article>
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'tooltip');
    expect(content).toHaveAttribute('data-state', 'instant-open');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Tooltip.Arrow', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();

    render(
      <Tooltip.Provider>
        <Tooltip.Root open>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>
              Content
              <Tooltip.Arrow
                ref={ref}
                data-testid="arrow"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const arrow = screen.getByTestId('arrow');
    expect(arrow).toHaveClass('custom-class');
    expect(arrow.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(arrow);

    fireEvent.click(arrow);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();

    render(
      <Tooltip.Provider>
        <Tooltip.Root open>
          <Tooltip.Trigger>Trigger</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>
              Content
              <Tooltip.Arrow
                asChild
                ref={ref}
                data-testid="arrow"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <svg />
              </Tooltip.Arrow>
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    const arrow = screen.getByTestId('arrow');
    // SVG elements report their tag name in lower case.
    expect(arrow.tagName).toBe('svg');
    expect(arrow).toHaveAttribute('viewBox', '0 0 30 10');
    expect(arrow).toHaveClass('custom-class');
    expect(arrow.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(arrow);

    fireEvent.click(arrow);
    expect(onClick).toHaveBeenCalled();
  });
});
