import * as React from 'react';
import { flushSync } from 'react-dom';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { Presence } from './presence';

// Regression tests for https://github.com/radix-ui/primitives/issues/3664
describe('ref stability', () => {
  afterEach(cleanup);

  it('does not loop when the child has a stable ref', () => {
    let renderCount = 0;
    function App() {
      renderCount++;
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <Presence present>
          <button type="button" ref={ref} />
        </Presence>
      );
    }
    expect(() => render(<App />)).not.toThrow();
    expect(renderCount).toBeLessThan(25);
  });

  it('does not loop when the child has an unstable callback ref that triggers a render on attach', () => {
    let renderCount = 0;
    function App() {
      renderCount++;
      const [, forceRender] = React.useReducer((c) => c + 1, 0);
      return (
        <Presence present>
          <button
            type="button"
            // Inline callback ref => new identity on every render
            ref={(node) => {
              if (node) forceRender();
            }}
          />
        </Presence>
      );
    }
    expect(() => render(<App />)).not.toThrow();
    expect(renderCount).toBeLessThan(25);
  });

  it('forwards the node to the child ref', () => {
    let received: HTMLElement | null = null;
    function App() {
      return (
        <Presence present>
          <button
            type="button"
            ref={(node) => {
              received = node;
            }}
          />
        </Presence>
      );
    }
    render(<App />);
    expect(received).toBeInstanceOf(HTMLButtonElement);
  });

  it('detaches the child ref when the child is replaced by one without it', () => {
    const ref = vi.fn();
    function Test({ present }: { present: boolean }) {
      return (
        <Presence present={present}>
          {({ present }) => (present ? <div data-testid="content" ref={ref} /> : <span />)}
        </Presence>
      );
    }
    const { rerender } = render(<Test present />);
    expect(ref).toHaveBeenLastCalledWith(screen.getByTestId('content'));

    rerender(<Test present={false} />);

    expect(ref).toHaveBeenLastCalledWith(null);
  });

  it('detaches the child ref it attached when the child ref changes', () => {
    const firstRef = vi.fn();
    const secondRef = vi.fn();
    function Test({
      childRef,
      isMounted,
    }: {
      childRef: (node: HTMLElement | null) => void;
      isMounted: boolean;
    }) {
      return isMounted ? (
        <Presence present>
          <div data-testid="content" ref={childRef} />
        </Presence>
      ) : null;
    }
    const { rerender } = render(<Test childRef={firstRef} isMounted />);
    rerender(<Test childRef={secondRef} isMounted />);

    rerender(<Test childRef={secondRef} isMounted={false} />);

    expect(firstRef).toHaveBeenLastCalledWith(null);
  });
});

describe('mount/unmount behavior', () => {
  afterEach(cleanup);

  it('renders the child when present is true', () => {
    const { queryByRole } = render(
      <Presence present>
        <button type="button">Hello</button>
      </Presence>,
    );
    expect(queryByRole('button')).not.toBeNull();
  });

  it('removes the child when present is false and no exit animation', () => {
    const { queryByRole, rerender } = render(
      <Presence present>
        <button type="button">Hello</button>
      </Presence>,
    );
    rerender(
      <Presence present={false}>
        <button type="button">Hello</button>
      </Presence>,
    );
    expect(queryByRole('button')).toBeNull();
  });

  it('keeps the child mounted when toggling present back to true', () => {
    const { queryByRole, rerender } = render(
      <Presence present>
        <button type="button">Hello</button>
      </Presence>,
    );
    rerender(
      <Presence present={false}>
        <button type="button">Hello</button>
      </Presence>,
    );
    rerender(
      <Presence present>
        <button type="button">Hello</button>
      </Presence>,
    );
    expect(queryByRole('button')).not.toBeNull();
  });
});

describe('exit animation', () => {
  beforeEach(() => {
    // Browsers keep the declaration returned by `getComputedStyle` live, and
    // `Presence` relies on that. jsdom returns a snapshot.
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) => (element as HTMLElement).style,
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('finishes exit when Activity reveals a child removed while hidden', async () => {
    const Content = React.forwardRef<HTMLDivElement, { removed: boolean; present: boolean }>(
      function Content({ removed, present }, ref) {
        return (
          <section data-testid="wrapper">
            {!removed && <div ref={ref} style={{ animationName: present ? 'enter' : 'exit' }} />}
          </section>
        );
      },
    );
    const app = (present: boolean, hidden: boolean, removed: boolean) => (
      <React.Activity mode={hidden ? 'hidden' : 'visible'}>
        <Presence present={present}>
          <Content removed={removed} present={present} />
        </Presence>
      </React.Activity>
    );
    const { rerender } = render(app(true, false, false));
    rerender(app(false, false, false));
    rerender(app(false, true, false));
    await act(async () => rerender(app(false, true, true)));
    await act(async () => rerender(app(false, false, true)));
    expect(screen.queryByTestId('wrapper')).toBeNull();
  });

  it('keeps the child mounted until its exit animation ends', () => {
    function Test({ present }: { present: boolean }) {
      return (
        <Presence present={present}>
          <div data-testid="content" style={{ animationName: present ? 'enter' : 'exit' }} />
        </Presence>
      );
    }
    const { rerender } = render(<Test present />);
    rerender(<Test present={false} />);
    const content = screen.getByTestId('content');

    act(() => {
      content.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'exit' }));
    });

    expect(screen.queryByTestId('content')).toBeNull();
  });

  it('stays mounted when present again before its exit animation ends', () => {
    function Test({ present }: { present: boolean }) {
      return (
        <Presence present={present}>
          <div data-testid="content" style={{ animationName: present ? 'enter' : 'exit' }} />
        </Presence>
      );
    }
    const { rerender } = render(<Test present />);
    rerender(<Test present={false} />);
    rerender(<Test present />);
    const content = screen.getByTestId('content');

    act(() => {
      content.dispatchEvent(Object.assign(new Event('animationcancel'), { animationName: 'exit' }));
      content.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'enter' }));
    });

    expect(screen.getByTestId('content')).toBe(content);
  });

  it('only responds to the current node when the child changes during exit', async () => {
    function Test({ present, contentKey }: { present: boolean; contentKey: string }) {
      return (
        <Presence present={present}>
          <div
            key={contentKey}
            data-testid="content"
            style={{ animationName: present ? 'enter' : 'exit' }}
          />
        </Presence>
      );
    }

    const { rerender } = render(<Test present contentKey="first" />);
    const previous = screen.getByTestId('content');
    rerender(<Test present={false} contentKey="first" />);
    await act(async () => rerender(<Test present={false} contentKey="second" />));
    const current = screen.getByTestId('content');
    expect(current).not.toBe(previous);

    act(() => {
      previous.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'exit' }));
    });
    expect(screen.getByTestId('content')).toBe(current);

    act(() => {
      current.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'exit' }));
    });
    expect(screen.queryByTestId('content')).toBeNull();
  });

  it('restores the original fill mode when the same node is reattached during animationend', async () => {
    const Content = React.forwardRef<HTMLDivElement, { present: boolean }>(function Content(
      { present },
      forwardedRef,
    ) {
      const [, rerender] = React.useReducer((count) => count + 1, 0);
      return (
        <div
          data-testid="content"
          style={{ animationName: present ? 'enter' : 'exit', animationFillMode: 'backwards' }}
          onAnimationEnd={() => flushSync(rerender)}
          ref={(node) => {
            if (typeof forwardedRef === 'function') {
              forwardedRef(node);
            } else if (forwardedRef) {
              forwardedRef.current = node;
            }
          }}
        />
      );
    });

    function Test({ present }: { present: boolean }) {
      return <Presence present={present}>{() => <Content present={present} />}</Presence>;
    }

    const { rerender } = render(<Test present />);
    rerender(<Test present={false} />);
    const content = screen.getByTestId('content');
    await act(async () => {
      content.dispatchEvent(
        Object.assign(new Event('animationend', { bubbles: true }), { animationName: 'exit' }),
      );
    });

    expect(screen.getByTestId('content')).toBe(content);
    expect(content.style.animationFillMode).toBe('backwards');
  });
});

describe('render function children', () => {
  afterEach(cleanup);

  it('mounts a closed render-function child in a single commit', () => {
    let commits = 0;
    render(
      <React.Profiler id="presence" onRender={() => commits++}>
        <Presence present={false}>{() => <div />}</Presence>
      </React.Profiler>,
    );
    expect(commits).toBe(1);
  });

  it('always renders the child when using a render function', () => {
    const { queryByRole, rerender } = render(
      <Presence present>
        {({ present }) => <button type="button">{present ? 'visible' : 'hidden'}</button>}
      </Presence>,
    );
    expect(queryByRole('button')).not.toBeNull();
    expect(queryByRole('button')!.textContent).toBe('visible');

    rerender(
      <Presence present={false}>
        {({ present }) => <button type="button">{present ? 'visible' : 'hidden'}</button>}
      </Presence>,
    );
    // render function variant force-mounts: element stays in DOM
    expect(queryByRole('button')).not.toBeNull();
    expect(queryByRole('button')!.textContent).toBe('hidden');
  });

  it('passes present=true to the render function when present prop is true', () => {
    let receivedPresent: boolean | undefined;
    render(
      <Presence present>
        {({ present }) => {
          receivedPresent = present;
          return <div />;
        }}
      </Presence>,
    );
    expect(receivedPresent).toBe(true);
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4339
describe('mounting when not present', () => {
  afterEach(cleanup);

  it('mounts in a single commit', () => {
    let commitCount = 0;
    render(
      <React.Profiler
        id="presence"
        onRender={() => {
          commitCount++;
        }}
      >
        <Presence present={false}>
          <div />
        </Presence>
      </React.Profiler>,
    );
    expect(commitCount).toBe(1);
  });

  it('does not exceed the update depth limit in a list that grows from an effect', () => {
    function Item() {
      return (
        <div role="listitem">
          <Presence present={false}>
            <div />
          </Presence>
        </div>
      );
    }
    function List({ total }: { total: number }) {
      const [count, setCount] = React.useState(1);
      React.useEffect(() => {
        if (count < total) {
          setCount(count + 1);
        }
      }, [count, total]);
      return (
        <div role="list">
          {Array.from({ length: count }, (_, index) => (
            <Item key={index} />
          ))}
        </div>
      );
    }
    render(<List total={100} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
  });
});
