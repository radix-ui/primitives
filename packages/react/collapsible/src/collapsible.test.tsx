import * as React from 'react';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { act, cleanup, render, fireEvent, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import * as Collapsible from './collapsible';
import { Slottable } from '../../slot/src/index';
import { afterEach, describe, it, beforeEach, vi, expect } from 'vitest';

const TRIGGER_TEXT = 'Trigger';
const CONTENT_TEXT = 'Content';

function dimensions(node: HTMLElement) {
  const style = getComputedStyle(node);
  return ['width', 'height'].map((axis) => {
    const value = style.getPropertyValue(`--radix-collapsible-content-${axis}`);
    // jsdom does not resolve custom property references.
    const reference = /^var\((--[^)]+)\)$/.exec(value)?.[1];
    return reference ? style.getPropertyValue(reference) : value;
  });
}

describe('content dimensions', () => {
  const stylesheet = (
    <style>{`.panel {
      --radix-collapsible-content-height: 36px;
      --radix-collapsible-content-width: 56px;
    }`}</style>
  );

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(['plain', 'direct', 'wrapped'])('respects cleared inline dimensions (%s)', (mode) => {
    const asChild = mode !== 'plain';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 80, 40),
    );
    const style = {
      display: 'block',
      '--radix-collapsible-content-height': null,
      '--radix-collapsible-content-width': '',
    };
    const target = <div style={style}>{CONTENT_TEXT}</div>;
    const child = mode === 'wrapped' ? <Slottable>{target}</Slottable> : target;
    const panel = (open: boolean) => (
      <>
        {stylesheet}
        <Collapsible.Root open={open}>
          <Collapsible.Content
            className="panel"
            asChild={asChild}
            style={asChild ? undefined : style}
          >
            {asChild ? child : CONTENT_TEXT}
          </Collapsible.Content>
        </Collapsible.Root>
      </>
    );
    const { rerender } = render(panel(true));
    expect(dimensions(screen.getByText(CONTENT_TEXT))).toEqual(['56px', '36px']);
    rerender(panel(false));
    rerender(panel(true));
    expect(dimensions(screen.getByText(CONTENT_TEXT))).toEqual(['56px', '36px']);
  });

  it('publishes zero dimensions after measuring empty content', () => {
    const panel = (open: boolean) => (
      <>
        {stylesheet}
        <Collapsible.Root open={open}>
          <Collapsible.Content forceMount className="panel" data-testid="panel" />
        </Collapsible.Root>
      </>
    );
    const { rerender } = render(panel(true));
    const content = screen.getByTestId('panel');
    expect(dimensions(content)).toEqual(['0px', '0px']);

    vi.spyOn(content, 'getBoundingClientRect').mockReturnValueOnce(new DOMRect(0, 0, 80, 40));
    rerender(panel(false));
    expect(dimensions(content)).toEqual(['80px', '40px']);
    rerender(panel(true));
    expect(dimensions(content)).toEqual(['0px', '0px']);
  });

  it('keeps the measured dimensions when an open slotted node is replaced', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 80, 40),
    );
    const panel = (key: string) => (
      <Collapsible.Root open>
        <Collapsible.Content asChild>
          <div key={key}>{CONTENT_TEXT}</div>
        </Collapsible.Content>
      </Collapsible.Root>
    );
    const { rerender } = render(panel('first'));
    const previous = screen.getByText(CONTENT_TEXT);
    rerender(panel('second'));
    const current = screen.getByText(CONTENT_TEXT);
    expect(current).not.toBe(previous);
    expect(dimensions(current)).toEqual(['80px', '40px']);
  });

  it('makes the measured dimensions available in the first commit', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 80, 40),
    );
    const ref = React.createRef<HTMLDivElement>();
    let initialDimensions: string[] | undefined;
    render(
      <React.Profiler
        id="collapsible"
        onRender={(_, phase) => {
          if (phase === 'mount' && ref.current) {
            initialDimensions = dimensions(ref.current);
          }
        }}
      >
        <Collapsible.Root defaultOpen>
          <Collapsible.Content ref={ref}>{CONTENT_TEXT}</Collapsible.Content>
        </Collapsible.Root>
      </React.Profiler>,
    );
    expect(initialDimensions).toEqual(['80px', '40px']);
  });

  it.each([false, true])(
    'preserves inline overrides as the panel grows (Slottable=%s)',
    (wrapped) => {
      const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
      rect.mockReturnValue(new DOMRect(0, 0, 60, 80));
      const style = {
        display: 'block',
        '--radix-collapsible-content-height': '120px',
        '--radix-collapsible-content-width': '60px',
      };
      const child = <div style={style}>{CONTENT_TEXT}</div>;
      const panel = (open: boolean) => (
        <Collapsible.Root open={open}>
          <Collapsible.Content asChild forceMount>
            {wrapped ? <Slottable>{child}</Slottable> : child}
          </Collapsible.Content>
        </Collapsible.Root>
      );
      const { rerender } = render(panel(true));
      expect(dimensions(screen.getByText(CONTENT_TEXT))).toEqual(['60px', '120px']);
      rect.mockReturnValue(new DOMRect(0, 0, 90, 100));
      rerender(panel(false));
      expect(dimensions(screen.getByText(CONTENT_TEXT))).toEqual(['60px', '120px']);
    },
  );
});

describe('given a default Collapsible', () => {
  let rendered: RenderResult;
  let trigger: HTMLElement;
  let content: HTMLElement | null;

  afterEach(cleanup);

  beforeEach(() => {
    rendered = render(
      <Collapsible.Root>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );
    trigger = rendered.getByText(TRIGGER_TEXT);
  });

  it('should have no accessibility violations', async () => {
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  describe('when clicking the trigger', () => {
    beforeEach(async () => {
      fireEvent.click(trigger);
      content = rendered.queryByText(CONTENT_TEXT);
    });

    it('should open the content', () => {
      expect(content).toBeVisible();
    });

    describe('and clicking the trigger again', () => {
      beforeEach(() => {
        fireEvent.click(trigger);
      });

      it('should close the content', () => {
        expect(content).not.toBeVisible();
      });
    });
  });
});

describe('aria-controls', () => {
  afterEach(cleanup);

  it('should not reference a non-existent element while closed', () => {
    const rendered = render(
      <Collapsible.Root>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );
    const trigger = rendered.getByText(TRIGGER_TEXT);

    expect(rendered.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the rendered content while open', () => {
    const rendered = render(
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );
    const trigger = rendered.getByText(TRIGGER_TEXT);
    const content = rendered.getByText(CONTENT_TEXT);
    expect(content.id).toBeTruthy();
    expect(trigger).toHaveAttribute('aria-controls', content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });
});

describe('given an open uncontrolled Collapsible', () => {
  let rendered: RenderResult;
  let content: HTMLElement | null;
  const onOpenChange = vi.fn();

  afterEach(cleanup);

  beforeEach(() => {
    rendered = render(
      <Collapsible.Root defaultOpen onOpenChange={onOpenChange}>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );
  });

  describe('when clicking the trigger', () => {
    beforeEach(async () => {
      const trigger = rendered.getByText(TRIGGER_TEXT);
      content = rendered.getByText(CONTENT_TEXT);
      fireEvent.click(trigger);
    });

    it('should close the content', () => {
      expect(content).not.toBeVisible();
    });

    it('should call `onOpenChange` prop with `false` value', () => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});

describe('given an open controlled Collapsible', () => {
  let rendered: RenderResult;
  let content: HTMLElement;
  const onOpenChange = vi.fn();

  afterEach(cleanup);

  beforeEach(() => {
    rendered = render(
      <Collapsible.Root open onOpenChange={onOpenChange}>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );
    content = rendered.getByText(CONTENT_TEXT);
  });

  describe('when clicking the trigger', () => {
    beforeEach(() => {
      const trigger = rendered.getByText(TRIGGER_TEXT);
      fireEvent.click(trigger);
    });

    it('should call `onOpenChange` prop with `false` value', () => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('should not close the content', () => {
      expect(content).toBeVisible();
    });
  });
});

describe('Collapsible.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Collapsible.Root
        defaultOpen
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Collapsible.Trigger>Trigger</Collapsible.Trigger>
      </Collapsible.Root>,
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
      <Collapsible.Root
        defaultOpen
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <Collapsible.Trigger>Trigger</Collapsible.Trigger>
        </article>
      </Collapsible.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveAttribute('data-state', 'open');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Collapsible.Trigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Trigger
        </Collapsible.Trigger>
      </Collapsible.Root>,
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
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">Trigger</button>
        </Collapsible.Trigger>
      </Collapsible.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('data-state', 'open');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Collapsible.Content', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('defines the size variables when the measured content size is zero', () => {
    // An empty nested content measures 0x0 (as does everything in jsdom). The
    // variables must still be set, otherwise CSS inherits an ancestor's value.
    render(
      <Collapsible.Root>
        <Collapsible.Trigger>Trigger</Collapsible.Trigger>
        <Collapsible.Content data-testid="content" />
      </Collapsible.Root>,
    );

    fireEvent.click(screen.getByText('Trigger'));

    const content = screen.getByTestId('content');
    expect(dimensions(content)).toEqual(['0px', '0px']);
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Collapsible.Root defaultOpen>
        <Collapsible.Content
          ref={ref}
          data-testid="content"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Content
        </Collapsible.Content>
      </Collapsible.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveClass('custom-class');
    // Merged with the content's own `--radix-collapsible-content-*` custom properties.
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Collapsible.Root defaultOpen>
        <Collapsible.Content
          asChild
          ref={ref}
          data-testid="content"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>Content</article>
        </Collapsible.Content>
      </Collapsible.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('suppresses transitions on a slotted panel until it first closes', () => {
    render(
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content asChild forceMount>
          <article style={{ transitionDuration: '1s' }}>{CONTENT_TEXT}</article>
        </Collapsible.Content>
      </Collapsible.Root>,
    );

    const content = screen.getByText(CONTENT_TEXT);
    expect(content.style.transitionDuration).toBe('0s');

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(content).toHaveAttribute('data-state', 'closed');
    expect(content.style.transitionDuration).toBe('1s');
  });

  it.each([undefined, 'fade'])(
    'respects slotted animation styles when an open panel reappears (animationName: %s)',
    async (animationName) => {
      const ui = (mode: 'visible' | 'hidden') => (
        <React.Activity mode={mode}>
          <Collapsible.Root>
            <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
            <Collapsible.Content asChild forceMount>
              <article style={{ animationName }}>{CONTENT_TEXT}</article>
            </Collapsible.Content>
          </Collapsible.Root>
        </React.Activity>
      );

      const rendered = render(ui('visible'));
      fireEvent.click(screen.getByText(TRIGGER_TEXT));
      expect(screen.getByText(CONTENT_TEXT).style.animationName).toBe(animationName ?? '');
      await new Promise((resolve) => requestAnimationFrame(resolve));

      rendered.rerender(ui('hidden'));
      rendered.rerender(ui('visible'));
      expect(screen.getByText(CONTENT_TEXT).style.animationName).toBe(animationName ?? 'none');

      fireEvent.click(screen.getByText(TRIGGER_TEXT));
      expect(screen.getByText(CONTENT_TEXT)).toHaveAttribute('data-state', 'closed');
      expect(screen.getByText(CONTENT_TEXT).style.animationName).toBe(animationName ?? '');

      fireEvent.click(screen.getByText(TRIGGER_TEXT));
      expect(screen.getByText(CONTENT_TEXT).style.animationName).toBe(animationName ?? '');
    },
  );

  // Regression test for https://github.com/radix-ui/primitives/issues/3778
  it('does not replay the open animation after an `<Activity>` hide and show', async () => {
    function Test({ mode }: { mode: 'visible' | 'hidden' }) {
      return (
        <React.Activity mode={mode}>
          <Collapsible.Root defaultOpen>
            <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
          </Collapsible.Root>
        </React.Activity>
      );
    }

    const rendered = render(<Test mode="visible" />);
    // Animations are allowed again one frame after the mount.
    await new Promise((resolve) => requestAnimationFrame(resolve));

    rendered.rerender(<Test mode="hidden" />);
    rendered.rerender(<Test mode="visible" />);

    expect(screen.getByText(CONTENT_TEXT).style.animationName).toBe('none');
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2832
  it.each([
    {
      name: 'skips the close animation that restarts when the close ends',
      currentTime: 100,
      skipped: 1,
    },
    { name: 'keeps a close animation that has not started yet', currentTime: null, skipped: 0 },
  ])('$name', async ({ currentTime, skipped }) => {
    // jsdom returns a snapshot, but `Presence` relies on the live styles that browsers return.
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) =>
        ({
          display: 'flex',
          get animationName() {
            return element.getAttribute('data-state') === 'open' ? 'slide-down' : 'slide-up';
          },
        }) as CSSStyleDeclaration,
    );
    const createAnimation = (props: object, endTime = 300) => ({
      playState: 'running',
      currentTime: 100,
      effect: { getComputedTiming: () => ({ endTime }) },
      finish: vi.fn(),
      ...props,
    });
    const exit = createAnimation({ animationName: 'slide-up', currentTime });
    const infinite = createAnimation({ animationName: 'pulse' }, Infinity);
    const paused = createAnimation({ animationName: 'fade', playState: 'paused' });
    const transition = createAnimation({ transitionProperty: 'color' });

    render(
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content data-testid="content">{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );
    // Animations are allowed again one frame after the mount.
    await new Promise((resolve) => requestAnimationFrame(resolve));

    const content = screen.getByTestId('content');
    // jsdom has no `getAnimations`.
    Object.assign(content, { getAnimations: () => [exit, infinite, paused, transition] });
    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(content).toHaveTextContent(CONTENT_TEXT);
    expect(exit.finish).not.toHaveBeenCalled();

    // The content grew while it was closing.
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 50, 80));
    act(() => {
      content.dispatchEvent(
        Object.assign(new Event('animationend'), { animationName: 'slide-up' }),
      );
    });
    expect(content).toBeEmptyDOMElement();
    expect(content.style.getPropertyValue('--radix-collapsible-measured-height')).toBe('80px');
    expect(exit.finish).toHaveBeenCalledTimes(skipped);

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(exit.finish).toHaveBeenCalledTimes(skipped);
    for (const other of [infinite, paused, transition]) {
      expect(other.finish).not.toHaveBeenCalled();
    }
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/2891
describe('given a server-rendered Collapsible', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    cleanup();
    container.remove();
    vi.restoreAllMocks();
  });

  it('prevents the open animation before hydration', () => {
    container.innerHTML = renderToString(
      <Collapsible.Root defaultOpen>
        <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
    );

    expect(screen.getByText(CONTENT_TEXT).style.animationName).toBe('none');
  });

  it.each([false, true])('commits once on mount (hydrate: %s)', (hydrate) => {
    const onRender = vi.fn();
    const ui = (
      <React.StrictMode>
        <React.Profiler id="collapsible" onRender={onRender}>
          <Collapsible.Root defaultOpen>
            <Collapsible.Content>{CONTENT_TEXT}</Collapsible.Content>
          </Collapsible.Root>
        </React.Profiler>
      </React.StrictMode>
    );
    if (hydrate) {
      container.innerHTML = renderToString(ui);
    }

    render(ui, { hydrate, container });
    expect(onRender.mock.calls.map(([, phase]) => phase)).toEqual(['mount']);
  });

  it.each([undefined, true] as const)(
    'does not touch the animation of closed content (forceMount: %s)',
    (forceMount) => {
      container.innerHTML = renderToString(
        <Collapsible.Root>
          <Collapsible.Content data-testid="content" forceMount={forceMount}>
            {CONTENT_TEXT}
          </Collapsible.Content>
        </Collapsible.Root>,
      );

      expect(screen.getByTestId('content').style.animationName).toBe('');
    },
  );

  it('animates again when toggled after hydration', async () => {
    const consoleError = vi.spyOn(console, 'error');
    const ui = () => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content data-testid="content">{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>
    );
    container.innerHTML = renderToString(ui());
    const rendered = render(ui(), { hydrate: true, container });
    // Animations are allowed again one frame after the mount.
    await new Promise((resolve) => requestAnimationFrame(resolve));

    // Re-rendering without toggling must not start the open animation.
    rendered.rerender(ui());
    expect(screen.getByTestId('content').style.animationName).toBe('none');

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(screen.getByTestId('content').style.animationName).toBe('');

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(screen.getByTestId('content').style.animationName).toBe('');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each(['client', 'server'])(
    'plays the first close when both states share an animation (%s-rendered)',
    async (mode) => {
      // Browsers keep the declaration returned by `getComputedStyle` live, unlike jsdom.
      const { getComputedStyle } = window;
      vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (node) =>
          new Proxy({} as CSSStyleDeclaration, {
            get: (_, property) => Reflect.get(getComputedStyle(node), property),
          }),
      );
      const ui = (
        <>
          <style>{`.shared { animation-name: fade; }`}</style>
          <Collapsible.Root defaultOpen>
            <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
            <Collapsible.Content className="shared">{CONTENT_TEXT}</Collapsible.Content>
          </Collapsible.Root>
        </>
      );
      if (mode === 'server') {
        container.innerHTML = renderToString(ui);
      }
      render(ui, { hydrate: mode === 'server', container });
      await new Promise((resolve) => requestAnimationFrame(resolve));

      fireEvent.click(screen.getByText(TRIGGER_TEXT));
      const content = screen.getByText(CONTENT_TEXT);
      expect(content).toBeVisible();
      act(() => {
        content.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'fade' }));
      });
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.click(screen.getByText(TRIGGER_TEXT));
      expect(screen.getByText(CONTENT_TEXT)).toBeVisible();
      fireEvent.click(screen.getByText(TRIGGER_TEXT));
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
    },
  );

  it('does not conflict with an inline `animation` shorthand when toggled', async () => {
    const consoleError = vi.spyOn(console, 'error');
    render(
      <Collapsible.Root>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content style={{ animation: 'fade 1s' }}>{CONTENT_TEXT}</Collapsible.Content>
      </Collapsible.Root>,
      { container },
    );
    await new Promise((resolve) => requestAnimationFrame(resolve));

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(screen.getByText(CONTENT_TEXT)).toBeVisible();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'does not conflict with an inline `animation` shorthand when it is removed (open: %s)',
    (defaultOpen) => {
      const consoleError = vi.spyOn(console, 'error');
      const ui = (style?: React.CSSProperties) => (
        <Collapsible.Root defaultOpen={defaultOpen}>
          <Collapsible.Content style={style}>{CONTENT_TEXT}</Collapsible.Content>
        </Collapsible.Root>
      );
      const rendered = render(ui({ animation: 'fade 1s' }), { container });
      rendered.rerender(ui());
      expect(consoleError).not.toHaveBeenCalled();
    },
  );

  it('keeps an inline `animation-name` set by the consumer', async () => {
    const ui = (
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>{TRIGGER_TEXT}</Collapsible.Trigger>
        <Collapsible.Content data-testid="content" style={{ animationName: 'none' }}>
          {CONTENT_TEXT}
        </Collapsible.Content>
      </Collapsible.Root>
    );
    container.innerHTML = renderToString(ui);
    render(ui, { hydrate: true, container });
    await new Promise((resolve) => requestAnimationFrame(resolve));

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(screen.getByTestId('content').style.animationName).toBe('none');
  });

  it.each([
    ['animationName', 'fade-in', 'fade-out'],
    ['animation', 'fade-in 1s', 'fade-out 2s'],
  ] as const)('keeps the latest inline %s through measurement', (property, initial, next) => {
    const ui = (open: boolean, style?: React.CSSProperties) => (
      <Collapsible.Root open={open}>
        <Collapsible.Content style={style} data-testid="content">
          {CONTENT_TEXT}
        </Collapsible.Content>
      </Collapsible.Root>
    );
    const consoleError = vi.spyOn(console, 'error');
    const rendered = render(ui(true), { container });
    const content = screen.getByTestId('content');

    rendered.rerender(ui(true, { [property]: initial }));
    expect(content.style[property]).toBe(initial);
    rendered.rerender(ui(true, { [property]: next }));
    expect(content.style[property]).toBe(next);
    rendered.rerender(ui(false, { [property]: next }));
    expect(content.style[property]).toBe(next);
    rendered.rerender(ui(true));
    expect(content.style[property]).toBe('');
    expect(consoleError).not.toHaveBeenCalled();
  });
});
