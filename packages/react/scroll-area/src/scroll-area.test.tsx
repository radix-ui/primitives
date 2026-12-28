import * as React from 'react';
import { afterEach, beforeEach, describe, it, vi, expect } from 'vitest';
import { cleanup, fireEvent, screen, render } from '@testing-library/react';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';
import * as ScrollArea from './scroll-area';

// Regression tests for https://github.com/radix-ui/primitives/issues/3963
describe('ScrollArea ref stability', () => {
  afterEach(cleanup);

  it('keeps a stable composed ref on the root', () => {
    assertStableComposedRef((ref) => (
      <ScrollArea.Root ref={ref}>
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>content</ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>
    ));
  });

  it('keeps a stable composed ref on the scrollbar', () => {
    assertStableComposedRef((ref) => (
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" ref={ref}>
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    ));
  });
});

/**
 * jsdom gives every element zero layout, so `ScrollArea.Corner` measures itself
 * as 0x0 and renders nothing. Give the scrollbars a size before the stubbed
 * `ResizeObserver` delivers its deferred callback, which is what the corner
 * measures from.
 */
function assignScrollbarsSizes() {
  for (const scrollbar of document.querySelectorAll('[data-orientation]')) {
    Object.defineProperty(scrollbar, 'offsetWidth', { configurable: true, get: () => 16 });
    Object.defineProperty(scrollbar, 'offsetHeight', { configurable: true, get: () => 16 });
  }
}

describe('ScrollArea.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root
        type="always"
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root
        type="always"
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <ScrollArea.Viewport disableImplicitContentElement>
            <ScrollArea.Content>Content</ScrollArea.Content>
          </ScrollArea.Viewport>
        </article>
      </ScrollArea.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root.style.position).toBe('relative');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ScrollArea.Scrollbar', () => {
  afterEach(cleanup);

  it('allows horizontal wheel events to scroll a parent only at the edges in RTL', async () => {
    render(
      <ScrollArea.Root type="always" dir="rtl">
        <ScrollArea.Viewport data-testid="viewport" disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="horizontal" data-testid="scrollbar">
          <ScrollArea.Thumb data-testid="thumb" />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    Object.defineProperties(viewport, {
      offsetWidth: { value: 100 },
      scrollWidth: { value: 300 },
    });
    // The thumb appears once the scrollbar has measured the viewport.
    await screen.findByTestId('thumb');

    const scrollbar = screen.getByTestId('scrollbar');
    const wheelAllowed = fireEvent.wheel(scrollbar, { deltaX: -50 });
    expect(viewport.scrollLeft).toBe(-50);
    expect(wheelAllowed).toBe(false);

    expect(fireEvent.wheel(scrollbar, { deltaY: 50 })).toBe(true);
    expect(viewport.scrollLeft).toBe(-50);

    viewport.scrollLeft = 0;
    expect(fireEvent.wheel(scrollbar, { deltaX: 25 })).toBe(true);
    viewport.scrollLeft = -200;
    expect(fireEvent.wheel(scrollbar, { deltaX: -25 })).toBe(true);
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          orientation="vertical"
          ref={ref}
          data-testid="scrollbar"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </ScrollArea.Root>,
    );

    const scrollbar = screen.getByTestId('scrollbar');
    expect(scrollbar).toHaveClass('custom-class');
    expect(scrollbar.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scrollbar);

    fireEvent.click(scrollbar);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar
          orientation="vertical"
          asChild
          ref={ref}
          data-testid="scrollbar"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    );

    const scrollbar = screen.getByTestId('scrollbar');
    expect(scrollbar.tagName).toBe('ARTICLE');
    expect(scrollbar).toHaveAttribute('data-orientation', 'vertical');
    expect(scrollbar).toHaveAttribute('data-state', 'visible');
    expect(scrollbar).toHaveClass('custom-class');
    expect(scrollbar.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scrollbar);

    fireEvent.click(scrollbar);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ScrollArea.Thumb', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical">
          <ScrollArea.Thumb
            // `forceMount` because the thumb otherwise waits for a measured overflow
            forceMount
            ref={ref}
            data-testid="thumb"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    );

    const thumb = screen.getByTestId('thumb');
    expect(thumb).toHaveClass('custom-class');
    expect(thumb.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(thumb);

    fireEvent.click(thumb);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical">
          <ScrollArea.Thumb
            forceMount
            asChild
            ref={ref}
            data-testid="thumb"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </ScrollArea.Thumb>
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    );

    const thumb = screen.getByTestId('thumb');
    expect(thumb.tagName).toBe('ARTICLE');
    expect(thumb).toHaveAttribute('data-state', 'hidden');
    expect(thumb).toHaveClass('custom-class');
    expect(thumb.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(thumb);

    fireEvent.click(thumb);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ScrollArea.Corner', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', async () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="horizontal" />
        <ScrollArea.Scrollbar orientation="vertical" />
        <ScrollArea.Corner
          ref={ref}
          data-testid="corner"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </ScrollArea.Root>,
    );
    assignScrollbarsSizes();

    const corner = await screen.findByTestId('corner');
    expect(corner).toHaveClass('custom-class');
    expect(corner.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(corner);

    fireEvent.click(corner);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', async () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="horizontal" />
        <ScrollArea.Scrollbar orientation="vertical" />
        <ScrollArea.Corner
          asChild
          ref={ref}
          data-testid="corner"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </ScrollArea.Corner>
      </ScrollArea.Root>,
    );
    assignScrollbarsSizes();

    const corner = await screen.findByTestId('corner');
    expect(corner.tagName).toBe('ARTICLE');
    expect(corner.style.position).toBe('absolute');
    expect(corner.style.width).toBe('16px');
    expect(corner).toHaveClass('custom-class');
    expect(corner.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(corner);

    fireEvent.click(corner);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ScrollArea.Viewport', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport
          ref={ref}
          data-testid="viewport"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Content
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport
          asChild
          ref={ref}
          data-testid="viewport"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>Content</article>
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport.tagName).toBe('ARTICLE');
    expect(viewport).toHaveAttribute('data-radix-scroll-area-viewport', '');
    expect(viewport.style.overflowX).toBe('hidden');
    expect(viewport.style.overflowY).toBe('hidden');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);
    expect(viewport.firstElementChild).toHaveStyle({ display: 'table', minWidth: '100%' });
    expect(viewport).toHaveTextContent('Content');

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });

  // Regression for the Slottable fallback when `asChild` can't redirect onto a
  // single element child. This avoids a breaking change for users who are
  // misusing the asChild API. We should expect this test to fail when we remove
  // the fallback branch ahead of the next major release.
  it('falls back to the content wrapper when `asChild` children are not a single element', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const condition = false;

    expect(() => {
      render(
        <ScrollArea.Root type="always">
          <ScrollArea.Viewport asChild data-testid="viewport" className="custom-class">
            {condition && <article />}
          </ScrollArea.Viewport>
        </ScrollArea.Root>,
      );
    }).not.toThrow();

    // Props land on the implicit content wrapper rather than throwing because
    // there is no element for Slot to target
    const viewport = screen.getByTestId('viewport');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport).toHaveStyle({ display: 'table', minWidth: '100%' });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('`asChild` expects a single React element child'),
    );

    warn.mockRestore();
  });

  it('renders an implicit content element around its children by default', () => {
    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport data-testid="viewport">Content</ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    const content = viewport.firstElementChild;
    expect(content).toBeInstanceOf(HTMLDivElement);
    expect(content).toHaveStyle({ display: 'table', minWidth: '100%' });
    expect(content).toHaveTextContent('Content');
  });

  it('skips the implicit content element when `disableImplicitContentElement` is set', () => {
    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement data-testid="viewport">
          <span data-testid="child">Content</span>
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    const child = screen.getByTestId('child');
    expect(viewport.firstElementChild).toBe(child);
    expect(child).not.toHaveStyle({ display: 'table' });
  });

  it('forwards props to the child when `asChild` is set with `disableImplicitContentElement`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport
          asChild
          disableImplicitContentElement
          ref={ref}
          data-testid="viewport"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <ScrollArea.Content>Content</ScrollArea.Content>
          </article>
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport.tagName).toBe('ARTICLE');
    expect(viewport).toHaveAttribute('data-radix-scroll-area-viewport', '');
    expect(viewport.style.overflowX).toBe('hidden');
    expect(viewport.style.overflowY).toBe('hidden');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);
    expect(viewport.firstElementChild).toHaveStyle({ display: 'table', minWidth: '100%' });
    expect(viewport).toHaveTextContent('Content');

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ScrollArea.Content', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Content
          </ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveStyle({ display: 'table', minWidth: '100%' });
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
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>Content</article>
          </ScrollArea.Content>
        </ScrollArea.Viewport>
      </ScrollArea.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveStyle({ display: 'table', minWidth: '100%' });
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);
    expect(content).toHaveTextContent('Content');

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('ScrollArea.Thumb scroll loop cleanup', () => {
  let pendingFrames: Map<number, FrameRequestCallback>;

  beforeEach(() => {
    vi.useFakeTimers();
    pendingFrames = new Map();
    let nextFrameId = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      const id = nextFrameId++;
      pendingFrames.set(id, callback);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      pendingFrames.delete(id);
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function flushFrames(count: number) {
    for (let i = 0; i < count; i++) {
      const callbacks = [...pendingFrames.values()];
      pendingFrames.clear();
      for (const callback of callbacks) {
        callback(performance.now());
      }
    }
  }

  function renderScrollArea(thumbMounted = true) {
    return (
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement data-testid="viewport">
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical">
          {thumbMounted && <ScrollArea.Thumb forceMount />}
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    );
  }

  function scrollViewport(viewport: HTMLElement) {
    viewport.scrollTop = 50;
    fireEvent.scroll(viewport);
    flushFrames(3);
  }

  it('stops the requestAnimationFrame loop when unmounted while scrolling', () => {
    const { getByTestId, unmount } = render(renderScrollArea());
    flushFrames(2);
    scrollViewport(getByTestId('viewport'));
    expect(pendingFrames.size).toBe(1);

    // Unmount before the debounced scroll end (100ms) can stop the loop
    unmount();
    flushFrames(10);

    expect(pendingFrames.size).toBe(0);
  });

  it('stops the requestAnimationFrame loop when the thumb unmounts while scrolling', () => {
    const { getByTestId, rerender } = render(renderScrollArea());
    flushFrames(2);
    scrollViewport(getByTestId('viewport'));
    expect(pendingFrames.size).toBe(1);

    rerender(renderScrollArea(false));
    flushFrames(10);

    expect(pendingFrames.size).toBe(0);
  });

  it('still stops the requestAnimationFrame loop after scrolling ends while mounted', () => {
    const { getByTestId } = render(renderScrollArea());
    flushFrames(2);
    scrollViewport(getByTestId('viewport'));
    expect(pendingFrames.size).toBe(1);

    vi.advanceTimersByTime(100);
    flushFrames(10);

    expect(pendingFrames.size).toBe(0);
  });

  it('restarts the requestAnimationFrame loop when scrolling resumes after it ended', () => {
    const { getByTestId } = render(renderScrollArea());
    flushFrames(2);
    const viewport = getByTestId('viewport');
    scrollViewport(viewport);
    vi.advanceTimersByTime(100);
    flushFrames(10);
    expect(pendingFrames.size).toBe(0);

    viewport.scrollTop = 100;
    fireEvent.scroll(viewport);
    flushFrames(3);

    expect(pendingFrames.size).toBe(1);
  });
});

describe('ScrollArea.Scrollbar drag', () => {
  const pointerCapturePrototypes = {
    setPointerCapture: Element.prototype.setPointerCapture,
    releasePointerCapture: Element.prototype.releasePointerCapture,
    hasPointerCapture: Element.prototype.hasPointerCapture,
  };

  beforeEach(() => {
    // jsdom does not implement pointer capture
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
    Element.prototype.hasPointerCapture = vi.fn(() => false);
  });

  afterEach(() => {
    cleanup();
    // a failed assertion can leave the drag half-finished (pointerup never
    // fires), so always restore the baseline before the next attempt
    document.body.style.webkitUserSelect = '';
    for (const [name, value] of Object.entries(pointerCapturePrototypes)) {
      if (value) {
        Object.assign(Element.prototype, { [name]: value });
      } else {
        delete (Element.prototype as any)[name];
      }
    }
  });

  function renderDraggableScrollArea() {
    return render(
      <ScrollArea.Root type="always">
        <ScrollArea.Viewport disableImplicitContentElement>
          <ScrollArea.Content>Content</ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" data-testid="scrollbar">
          <ScrollArea.Thumb />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>,
    );
  }

  it('does not mutate document.body.style while dragging', () => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');
    const initialBodyWebkitUserSelect = document.body.style.webkitUserSelect;

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });

    // Mutating an inherited style on <body> invalidates style for the entire
    // document and forces a full style recalculation on large DOMs.
    expect(document.body.style.webkitUserSelect).toBe(initialBodyWebkitUserSelect);

    fireEvent.pointerUp(scrollbar, { pointerId: 1 });

    expect(document.body.style.webkitUserSelect).toBe(initialBodyWebkitUserSelect);
  });

  it('prevents selectstart while dragging and stops preventing after pointerup', () => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });

    const duringDrag = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(duringDrag);
    expect(duringDrag.defaultPrevented).toBe(true);

    fireEvent.pointerUp(scrollbar, { pointerId: 1 });

    const afterDrag = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(afterDrag);
    expect(afterDrag.defaultPrevented).toBe(false);
  });

  it('removes the selection guard when unmounted mid-drag', () => {
    const { unmount } = renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });
    unmount();

    const afterUnmount = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(afterUnmount);
    expect(afterUnmount.defaultPrevented).toBe(false);
  });

  it.each([
    ['pointercancel', () => fireEvent.pointerCancel],
    ['lostpointercapture', () => fireEvent.lostPointerCapture],
  ])('removes the selection guard on %s', (_name, getFire) => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');
    const viewport = document.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });

    const duringDrag = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(duringDrag);
    expect(duringDrag.defaultPrevented).toBe(true);
    expect(viewport.style.scrollBehavior).toBe('auto');

    getFire()(scrollbar, { pointerId: 1 });

    const afterAbort = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(afterAbort);
    expect(afterAbort.defaultPrevented).toBe(false);
    expect(viewport.style.scrollBehavior).toBe('');
  });

  it('ignores a second pointer while a drag is active', () => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });
    // second touch pointer: must not overwrite the first pointer's state
    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 2 });

    const duringDrag = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(duringDrag);
    expect(duringDrag.defaultPrevented).toBe(true);

    fireEvent.pointerUp(scrollbar, { pointerId: 1 });

    const afterRelease = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(afterRelease);
    expect(afterRelease.defaultPrevented).toBe(false);

    // releasing the ignored pointer must not resurrect or leak anything
    fireEvent.pointerUp(scrollbar, { pointerId: 2 });
    const afterSecondRelease = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(afterSecondRelease);
    expect(afterSecondRelease.defaultPrevented).toBe(false);
  });

  it('ignores moves from a second pointer while a drag is active', () => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');
    const viewport = document.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;

    // jsdom has no layout, so watch writes to `scrollTop` instead of reading it
    const scrollTopWrites: number[] = [];
    Object.defineProperty(viewport, 'scrollTop', {
      configurable: true,
      get: () => 0,
      set: (value: number) => {
        scrollTopWrites.push(value);
      },
    });

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });
    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 2 });
    // the drag started by the first pointer already scrolled once on pointerdown
    scrollTopWrites.length = 0;

    fireEvent.pointerMove(scrollbar, { pointerId: 2, clientX: 0, clientY: 40 });
    expect(scrollTopWrites).toEqual([]);

    fireEvent.pointerMove(scrollbar, { pointerId: 1, clientX: 0, clientY: 20 });
    expect(scrollTopWrites).toHaveLength(1);

    fireEvent.pointerUp(scrollbar, { pointerId: 1 });
    fireEvent.pointerUp(scrollbar, { pointerId: 2 });
  });

  it('ends the drag when pointer events bypass the scrollbar', () => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });

    const duringDrag = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(duringDrag);
    expect(duringDrag.defaultPrevented).toBe(true);

    // the captured thumb was removed mid-drag, so the release events target
    // the document directly and never bubble through the scrollbar
    fireEvent.pointerUp(document, { pointerId: 1 });

    const afterRelease = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(afterRelease);
    expect(afterRelease.defaultPrevented).toBe(false);

    // the drag state was cleared, so a new drag can start and guard again
    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 2 });
    const secondDrag = new Event('selectstart', { bubbles: true, cancelable: true });
    document.dispatchEvent(secondDrag);
    expect(secondDrag.defaultPrevented).toBe(true);

    fireEvent.pointerUp(scrollbar, { pointerId: 2 });
  });

  it('restores the viewport scrollBehavior when unmounted mid-drag', () => {
    const { unmount } = renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');
    const viewport = document.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });
    expect(viewport.style.scrollBehavior).toBe('auto');

    unmount();

    expect(viewport.style.scrollBehavior).toBe('');
  });

  it('restores the previous viewport scrollBehavior after a drag', () => {
    renderDraggableScrollArea();
    const scrollbar = screen.getByTestId('scrollbar');
    const viewport = document.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;
    viewport.style.scrollBehavior = 'smooth';

    fireEvent.pointerDown(scrollbar, { button: 0, pointerId: 1 });
    expect(viewport.style.scrollBehavior).toBe('auto');

    fireEvent.pointerUp(scrollbar, { pointerId: 1 });
    expect(viewport.style.scrollBehavior).toBe('smooth');
  });

  it('leaves the viewport scrollBehavior untouched when unmounted without dragging', () => {
    const { unmount } = renderDraggableScrollArea();
    const viewport = document.querySelector('[data-radix-scroll-area-viewport]') as HTMLElement;
    viewport.style.scrollBehavior = 'smooth';

    unmount();

    expect(viewport.style.scrollBehavior).toBe('smooth');
  });
});
