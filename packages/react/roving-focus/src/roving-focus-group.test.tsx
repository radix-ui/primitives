import * as React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import * as FocusScope from '@radix-ui/react-focus-scope';
import * as RovingFocusGroup from './roving-focus-group';
import type { FocusIntent, RovingFocusItemProps } from './index';

const ITEMS = ['A', 'B', 'C'];

function TestGroup({
  onRovingFocus,
  ...props
}: React.ComponentProps<typeof RovingFocusGroup.Root> & {
  onRovingFocus: (item: string, intent: FocusIntent) => void;
}) {
  return (
    <RovingFocusGroup.Root data-testid="group" {...props}>
      {ITEMS.map((item) => (
        <RovingFocusGroup.Item
          key={item}
          asChild
          onRovingFocus={(intent) => onRovingFocus(item, intent)}
        >
          <button type="button">{item}</button>
        </RovingFocusGroup.Item>
      ))}
    </RovingFocusGroup.Root>
  );
}

function getItem(name: string) {
  return screen.getByRole('button', { name });
}

describe('RovingFocusGroup.Item', () => {
  afterEach(cleanup);

  describe('onRovingFocus', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('is called with `next` on the item focused by ArrowRight', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('B'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('B', 'next');
    });

    it('is called with `next` on the item focused by ArrowDown', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowDown' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('B'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('B', 'next');
    });

    it('is called with `prev` on the item focused by ArrowLeft', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('B').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('B'), { key: 'ArrowLeft' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('A', 'prev');
    });

    it('is called with `prev` on the item focused by ArrowUp', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('B').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('B'), { key: 'ArrowUp' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('A', 'prev');
    });

    it('is called with `first` and `last` on the items focused by Home and End', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('B').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('B'), { key: 'Home' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenLastCalledWith('A', 'first');

      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'End' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('C'));
      expect(onRovingFocus).toHaveBeenCalledTimes(2);
      expect(onRovingFocus).toHaveBeenLastCalledWith('C', 'last');
    });

    it('is called with `first` and `last` on the items focused by PageUp and PageDown', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('B').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('B'), { key: 'PageUp' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenLastCalledWith('A', 'first');

      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'PageDown' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('C'));
      expect(onRovingFocus).toHaveBeenCalledTimes(2);
      expect(onRovingFocus).toHaveBeenLastCalledWith('C', 'last');
    });

    it('is called when the key is released before the deferred focus runs', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
        fireEvent.keyUp(getItem('A'), { key: 'ArrowRight' });
      });

      expect(onRovingFocus).not.toHaveBeenCalled();

      act(() => {
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('B'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('B', 'next');
    });

    it('is called with each intent when keys are pressed before the deferred focus runs', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
        fireEvent.keyDown(getItem('A'), { key: 'End' });
      });
      act(() => {
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('C'));
      expect(onRovingFocus).toHaveBeenCalledTimes(2);
      expect(onRovingFocus).toHaveBeenNthCalledWith(1, 'B', 'next');
      expect(onRovingFocus).toHaveBeenNthCalledWith(2, 'C', 'last');
    });

    it('is not called when an item is focused directly', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('B').focus();
      });
      act(() => {
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('B'));
      expect(onRovingFocus).not.toHaveBeenCalled();
    });

    it('is not called when focus enters the group', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        screen.getByTestId('group').focus();
      });
      act(() => {
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).not.toHaveBeenCalled();
    });

    it('is not called when an arrow key is pressed with a modifier key', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight', ctrlKey: true });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).not.toHaveBeenCalled();
    });

    it('is not called for arrow keys across the orientation of the group', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup orientation="horizontal" onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowDown' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).not.toHaveBeenCalled();
    });

    it('is called with `next` on the item focused by ArrowLeft in a right-to-left group', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup dir="rtl" onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowLeft' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('B'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('B', 'next');
    });

    it('is called on the first item when navigation loops past the last item', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup loop onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('C').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('C'), { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('A', 'next');
    });

    it('is not called at the boundary of a non-looping group or on a later direct focus', () => {
      const onRovingFocus = vi.fn();
      render(<TestGroup onRovingFocus={onRovingFocus} />);

      act(() => {
        getItem('C').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('C'), { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('C'));
      expect(onRovingFocus).not.toHaveBeenCalled();

      act(() => {
        getItem('A').focus();
      });

      expect(document.activeElement).toBe(getItem('A'));
      expect(onRovingFocus).not.toHaveBeenCalled();
    });

    it('skips items that are not focusable', () => {
      const onRovingFocus = vi.fn();
      render(
        <RovingFocusGroup.Root>
          <RovingFocusGroup.Item asChild onRovingFocus={(intent) => onRovingFocus('A', intent)}>
            <button type="button">A</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item
            asChild
            focusable={false}
            onRovingFocus={(intent) => onRovingFocus('B', intent)}
          >
            <button type="button">B</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild onRovingFocus={(intent) => onRovingFocus('C', intent)}>
            <button type="button">C</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('C'));
      expect(onRovingFocus).toHaveBeenCalledTimes(1);
      expect(onRovingFocus).toHaveBeenCalledWith('C', 'next');
    });

    it('is not called when a consumer `onFocus` prevents default', () => {
      const onRovingFocus = vi.fn();
      render(
        <RovingFocusGroup.Root>
          <RovingFocusGroup.Item asChild onRovingFocus={(intent) => onRovingFocus('A', intent)}>
            <button type="button">A</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item
            asChild
            onFocus={(event) => event.preventDefault()}
            onRovingFocus={(intent) => onRovingFocus('B', intent)}
          >
            <button type="button">B</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('B'));
      expect(onRovingFocus).not.toHaveBeenCalled();
    });

    it('is not called on an item that a consumer `onFocus` moves focus to', () => {
      const onRovingFocus = vi.fn();
      const itemCRef = React.createRef<HTMLButtonElement>();
      render(
        <RovingFocusGroup.Root>
          <RovingFocusGroup.Item asChild onRovingFocus={(intent) => onRovingFocus('A', intent)}>
            <button type="button">A</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item
            asChild
            onFocus={() => itemCRef.current?.focus()}
            onRovingFocus={(intent) => onRovingFocus('B', intent)}
          >
            <button type="button">B</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild onRovingFocus={(intent) => onRovingFocus('C', intent)}>
            <button ref={itemCRef} type="button">
              C
            </button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );

      act(() => {
        getItem('A').focus();
      });
      act(() => {
        fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(document.activeElement).toBe(getItem('C'));
      expect(onRovingFocus).not.toHaveBeenCalledWith('C', expect.anything());
    });

    it('is called once on the focused item inside an open shadow root', () => {
      const onRovingFocus = vi.fn();
      const host = document.createElement('div');
      document.body.appendChild(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadowRoot.appendChild(container);

      try {
        render(<TestGroup onRovingFocus={onRovingFocus} />, { container });
        const items = Array.from(shadowRoot.querySelectorAll('button'));
        expect(items).toHaveLength(3);

        act(() => {
          items[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(items[0]!, { key: 'ArrowRight' });
          vi.runAllTimers();
        });

        expect(shadowRoot.activeElement).toBe(items[1]);
        expect(onRovingFocus).toHaveBeenCalledTimes(1);
        expect(onRovingFocus).toHaveBeenCalledWith('B', 'next');
      } finally {
        cleanup();
        host.remove();
      }
    });

    it('accepts a callback that takes the exported `FocusIntent` type', () => {
      expectTypeOf<FocusIntent>().toEqualTypeOf<'first' | 'last' | 'prev' | 'next'>();
      expectTypeOf<RovingFocusItemProps['onRovingFocus']>().toEqualTypeOf<
        ((intent: FocusIntent) => void) | undefined
      >();
    });
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4136
describe('keys pressed before a deferred focus move runs', () => {
  function KeyGroup(props: React.ComponentProps<typeof RovingFocusGroup.Root>) {
    return (
      <RovingFocusGroup.Root {...props}>
        <RovingFocusGroup.Item asChild>
          <button type="button">One</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">Two</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild focusable={false}>
          <button type="button" disabled>
            Three
          </button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">Four</button>
        </RovingFocusGroup.Item>
      </RovingFocusGroup.Root>
    );
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each([
    { from: 'One', keys: ['ArrowRight', 'ArrowRight'], to: 'Four' },
    { from: 'Four', keys: ['ArrowLeft', 'ArrowLeft'], to: 'One' },
    { from: 'One', keys: ['ArrowDown', 'ArrowDown'], to: 'Four' },
    { from: 'Four', keys: ['ArrowUp', 'ArrowUp'], to: 'One' },
    { from: 'Two', keys: ['ArrowRight', 'ArrowLeft'], to: 'Two' },
    { from: 'One', keys: ['End', 'ArrowLeft'], to: 'Two' },
    { from: 'Four', keys: ['Home', 'ArrowRight'], to: 'Two' },
    { from: 'One', keys: ['ArrowDown', 'End'], to: 'Four' },
    { from: 'One', keys: ['ArrowRight', 'ArrowRight', 'ArrowRight'], to: 'Four' },
    { from: 'One', keys: ['ArrowRight', 'ArrowRight', 'ArrowRight'], to: 'One', loop: true },
    { from: 'One', keys: ['ArrowLeft', 'ArrowLeft'], to: 'Two', loop: true },
    { from: 'One', keys: ['ArrowLeft', 'ArrowLeft'], to: 'Four', dir: 'rtl' as const },
  ])('should apply $keys in order from $from (loop: $loop, dir: $dir)', (testCase) => {
    render(<KeyGroup loop={testCase.loop} dir={testCase.dir} />);
    const origin = getItem(testCase.from);

    act(() => origin.focus());
    act(() => {
      for (const key of testCase.keys) {
        fireEvent.keyDown(origin, { key });
      }
      vi.runAllTimers();
    });

    expect(getItem(testCase.to)).toHaveFocus();
  });

  it('should apply consecutive keys when the tab stop is controlled and does not change', () => {
    render(<KeyGroup currentTabStopId="fixed" />);

    act(() => getItem('One').focus());
    act(() => {
      fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
      fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
      vi.runAllTimers();
    });

    expect(getItem('Four')).toHaveFocus();
  });

  it('should apply consecutive keys inside an open shadow root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.appendChild(container);

    try {
      render(<KeyGroup />, { container });
      const items = Array.from(shadowRoot.querySelectorAll('button'));

      act(() => items[0]!.focus());
      act(() => {
        fireEvent.keyDown(items[0]!, { key: 'ArrowRight' });
        fireEvent.keyDown(items[0]!, { key: 'ArrowRight' });
        vi.runAllTimers();
      });

      expect(shadowRoot.activeElement).toBe(items[3]);
    } finally {
      cleanup();
      host.remove();
    }
  });

  it('should reach an item that refused focus on an earlier key press', () => {
    render(<KeyGroup />);
    const four = getItem('Four');
    // jsdom allows `.focus()` on `display: none` and `disabled` elements with `tabindex`,
    // so simulate a browser refusing focus on the first attempt.
    const focusSpy = vi.spyOn(four, 'focus').mockImplementationOnce(() => {});

    act(() => getItem('Two').focus());
    act(() => {
      fireEvent.keyDown(getItem('Two'), { key: 'ArrowRight' });
      vi.runAllTimers();
    });
    expect(focusSpy).toHaveBeenCalledTimes(1);
    expect(getItem('Two')).toHaveFocus();

    act(() => {
      fireEvent.keyDown(getItem('Two'), { key: 'ArrowRight' });
      vi.runAllTimers();
    });
    expect(four).toHaveFocus();
  });

  it('should apply a key pressed in a microtask between two deferred moves (looping)', async () => {
    vi.useRealTimers();
    render(<KeyGroup orientation="vertical" loop />);
    const one = getItem('One');
    const two = getItem('Two');
    const four = getItem('Four');
    const focused: string[] = [];

    act(() => one.focus());
    two.addEventListener(
      'focus',
      () => queueMicrotask(() => fireEvent.keyDown(two, { key: 'ArrowDown' })),
      { once: true },
    );
    for (const item of [one, two, four]) {
      item.addEventListener('focus', () => focused.push(item.textContent!));
    }

    await act(async () => {
      fireEvent.keyDown(one, { key: 'ArrowDown' });
      fireEvent.keyDown(one, { key: 'ArrowDown' });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(focused).toEqual(['Two', 'Four', 'One']);
    expect(one).toHaveFocus();
  });

  it('should apply a key pressed in a microtask between two deferred moves (non-looping)', async () => {
    vi.useRealTimers();
    render(<KeyGroup orientation="vertical" />);
    const one = getItem('One');
    const two = getItem('Two');
    const four = getItem('Four');
    const focused: string[] = [];

    act(() => one.focus());
    two.addEventListener(
      'focus',
      () => queueMicrotask(() => fireEvent.keyDown(two, { key: 'ArrowDown' })),
      { once: true },
    );
    for (const item of [one, two, four]) {
      item.addEventListener('focus', () => focused.push(item.textContent!));
    }

    await act(async () => {
      fireEvent.keyDown(one, { key: 'ArrowDown' });
      fireEvent.keyDown(one, { key: 'ArrowDown' });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(focused).toEqual(['Two', 'Four']);
    expect(four).toHaveFocus();
  });

  it('should move from the pressed item when focus moves externally before the deferred move', () => {
    render(<KeyGroup />);

    act(() => getItem('One').focus());
    act(() => {
      fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
      getItem('Four').focus();
      vi.runAllTimers();
    });

    expect(getItem('Two')).toHaveFocus();
  });

  it('should move from the externally focused item on the next key press', () => {
    render(<KeyGroup />);

    act(() => getItem('One').focus());
    act(() => {
      fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
      vi.runAllTimers();
    });
    act(() => getItem('Four').focus());
    act(() => {
      fireEvent.keyDown(getItem('Four'), { key: 'ArrowLeft' });
      fireEvent.keyDown(getItem('Four'), { key: 'ArrowLeft' });
      vi.runAllTimers();
    });

    expect(getItem('One')).toHaveFocus();
  });

  it('should continue from the item a consumer `onFocus` redirects to', () => {
    render(
      <RovingFocusGroup.Root>
        <RovingFocusGroup.Item asChild>
          <button type="button">One</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild onFocus={() => getItem('Three').focus()}>
          <button type="button">Two</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">Three</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">Four</button>
        </RovingFocusGroup.Item>
      </RovingFocusGroup.Root>,
    );

    act(() => getItem('One').focus());
    act(() => {
      fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
      fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
      vi.runAllTimers();
    });

    expect(getItem('Four')).toHaveFocus();
  });

  it('should cancel pending deferred moves when Shift+Tab wraps out inside a FocusScope', () => {
    render(
      <FocusScope.Root asChild loop trapped>
        <div>
          <KeyGroup orientation="vertical" />
          <button type="button">Submit</button>
        </div>
      </FocusScope.Root>,
    );

    const one = getItem('One');
    const submit = getItem('Submit');

    act(() => one.focus());
    act(() => {
      fireEvent.keyDown(one, { key: 'ArrowDown' });
      fireEvent.keyDown(one, { key: 'Tab', shiftKey: true, keyCode: 9 });
      vi.runAllTimers();
    });

    expect(submit).toHaveFocus();
  });

  it('should cancel pending deferred moves when the group unmounts', () => {
    const { rerender } = render(
      <>
        <button type="button">Outside</button>
        <KeyGroup />
      </>,
    );
    const twoFocusSpy = vi.spyOn(getItem('Two'), 'focus');

    act(() => getItem('One').focus());
    fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
    fireEvent.keyDown(getItem('One'), { key: 'ArrowRight' });
    rerender(<button type="button">Outside</button>);
    act(() => getItem('Outside').focus());

    expect(() => vi.runAllTimers()).not.toThrow();
    expect(twoFocusSpy).not.toHaveBeenCalled();
    expect(getItem('Outside')).toHaveFocus();
  });

  it.each([
    { key: 'ArrowRight', mutation: 'removed', expected: 'C' },
    { key: 'ArrowRight', mutation: 'disabled', expected: 'C' },
    { key: 'ArrowLeft', mutation: 'removed', expected: 'A' },
    { key: 'ArrowLeft', mutation: 'disabled', expected: 'A' },
  ] as const)(
    'should move to $expected when pressing $key on B and B is $mutation before the timer runs',
    ({ key, mutation, expected }) => {
      function FourItemGroup({
        hideB = false,
        disableB = false,
      }: {
        hideB?: boolean;
        disableB?: boolean;
      }) {
        return (
          <RovingFocusGroup.Root>
            <RovingFocusGroup.Item asChild>
              <button type="button">A</button>
            </RovingFocusGroup.Item>
            {!hideB && (
              <RovingFocusGroup.Item asChild focusable={!disableB}>
                <button type="button" disabled={disableB}>
                  B
                </button>
              </RovingFocusGroup.Item>
            )}
            <RovingFocusGroup.Item asChild>
              <button type="button">C</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button type="button">D</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        );
      }

      const { rerender } = render(<FourItemGroup />);

      act(() => getItem('B').focus());
      act(() => {
        fireEvent.keyDown(getItem('B'), { key });
      });
      rerender(<FourItemGroup hideB={mutation === 'removed'} disableB={mutation === 'disabled'} />);
      act(() => {
        vi.runAllTimers();
      });

      expect(getItem(expected)).toHaveFocus();
    },
  );

  it.each([
    { key: 'ArrowRight', expected: 'A' },
    { key: 'ArrowLeft', expected: 'D' },
  ] as const)(
    'should move to $expected when pressing $key on an item that is already non-focusable at keydown',
    ({ key, expected }) => {
      render(
        <RovingFocusGroup.Root>
          <RovingFocusGroup.Item asChild>
            <button type="button">A</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild focusable={false}>
            <button type="button">B</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild>
            <button type="button">D</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );

      act(() => getItem('B').focus());
      act(() => {
        fireEvent.keyDown(getItem('B'), { key });
        vi.runAllTimers();
      });

      expect(getItem(expected)).toHaveFocus();
    },
  );

  it('should skip candidates that become non-focusable before the timer runs when origin is already non-focusable', () => {
    function Group({ disableD = false }: { disableD?: boolean }) {
      return (
        <RovingFocusGroup.Root>
          <RovingFocusGroup.Item asChild>
            <button type="button">A</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild focusable={false}>
            <button type="button">B</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild focusable={!disableD}>
            <button type="button" disabled={disableD}>
              D
            </button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>
      );
    }

    const { rerender } = render(<Group />);

    act(() => getItem('B').focus());
    act(() => {
      fireEvent.keyDown(getItem('B'), { key: 'ArrowLeft' });
    });
    rerender(<Group disableD />);
    act(() => {
      vi.runAllTimers();
    });

    expect(getItem('A')).toHaveFocus();
  });

  it('should not use an uncommitted concurrent transition `loop` value before commit', async () => {
    vi.useRealTimers();
    let resolveSuspense!: () => void;
    let isPending = false;
    const suspensePromise = new Promise<void>((resolve) => {
      resolveSuspense = () => {
        isPending = false;
        resolve();
      };
    });

    function Suspendable({ suspend }: { suspend: boolean }) {
      if (suspend && isPending) {
        throw suspensePromise;
      }
      return <span>Ready</span>;
    }

    function TransitionGroup() {
      const [loop, setLoop] = React.useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              isPending = true;
              React.startTransition(() => {
                setLoop(true);
              });
            }}
          >
            Enable loop
          </button>
          <RovingFocusGroup.Root loop={loop}>
            <RovingFocusGroup.Item asChild>
              <button type="button">A</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button type="button">B</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button type="button">C</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button type="button">D</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
          <React.Suspense fallback={<span>Loading</span>}>
            <Suspendable suspend={loop} />
          </React.Suspense>
        </>
      );
    }

    render(<TransitionGroup />);
    const itemD = getItem('D');

    act(() => itemD.focus());
    // Start a concurrent transition to `loop={true}` that suspends before committing.
    act(() => {
      fireEvent.click(getItem('Enable loop'));
    });

    await act(async () => {
      fireEvent.keyDown(itemD, { key: 'ArrowRight' });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(itemD).toHaveFocus();

    // Once the transition commits, `loop={true}` takes effect.
    await act(async () => {
      resolveSuspense();
      await suspensePromise;
    });
    await act(async () => {
      fireEvent.keyDown(itemD, { key: 'ArrowRight' });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(getItem('A')).toHaveFocus();
  });

  it('should cancel remaining deferred moves when a pointer clicks another item between timers', async () => {
    vi.useRealTimers();
    render(
      <RovingFocusGroup.Root loop>
        <RovingFocusGroup.Item asChild>
          <button type="button">A</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">B</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">C</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">D</button>
        </RovingFocusGroup.Item>
      </RovingFocusGroup.Root>,
    );

    const itemB = getItem('B');
    const itemC = getItem('C');
    const itemD = getItem('D');

    act(() => itemB.focus());
    itemC.addEventListener(
      'focus',
      () =>
        queueMicrotask(() => {
          fireEvent.mouseDown(itemD, { button: 0 });
          itemD.focus();
        }),
      { once: true },
    );

    await act(async () => {
      fireEvent.keyDown(itemB, { key: 'ArrowRight' });
      fireEvent.keyDown(itemB, { key: 'ArrowRight' });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(itemD).toHaveFocus();
  });

  it('should not cancel pending deferred moves on right-click or prevented mousedown', () => {
    render(
      <RovingFocusGroup.Root>
        <RovingFocusGroup.Item asChild>
          <button type="button">A</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild>
          <button type="button">B</button>
        </RovingFocusGroup.Item>
        <RovingFocusGroup.Item asChild onMouseDown={(event) => event.preventDefault()}>
          <button type="button">C</button>
        </RovingFocusGroup.Item>
      </RovingFocusGroup.Root>,
    );

    act(() => getItem('A').focus());
    act(() => {
      fireEvent.keyDown(getItem('A'), { key: 'ArrowRight' });
      fireEvent.mouseDown(getItem('B'), { button: 2 });
      vi.runAllTimers();
    });
    expect(getItem('B')).toHaveFocus();

    act(() => {
      fireEvent.keyDown(getItem('B'), { key: 'ArrowRight' });
      fireEvent.mouseDown(getItem('C'), { button: 0 });
      vi.runAllTimers();
    });
    expect(getItem('C')).toHaveFocus();
  });
});

describe('RovingFocusGroup', () => {
  afterEach(cleanup);

  describe('entry focus', () => {
    it('should focus the first item when tabbing into the group', async () => {
      const user = userEvent.setup();
      render(
        <>
          <input aria-label="before" />
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item asChild>
              <button>One</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>Two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </>,
      );

      act(() => screen.getByLabelText('before').focus());
      await user.tab();

      expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    });

    it('should focus the first item when shift+tabbing into the group', async () => {
      const user = userEvent.setup();
      render(
        <>
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item asChild>
              <button>One</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>Two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
          <input aria-label="after" />
        </>,
      );

      act(() => screen.getByLabelText('after').focus());
      await user.tab({ shift: true });

      expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    });

    it('should focus the active item when tabbing into the group', async () => {
      const user = userEvent.setup();
      render(
        <>
          <input aria-label="before" />
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item asChild>
              <button>One</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild active>
              <button>Two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </>,
      );

      act(() => screen.getByLabelText('before').focus());
      await user.tab();

      expect(screen.getByRole('button', { name: 'Two' })).toHaveFocus();
    });

    it('should focus the first item when the group is focused programmatically', () => {
      render(
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item asChild>
            <button>One</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild>
            <button>Two</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );

      act(() => screen.getByTestId('group').focus());

      expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    });

    it('should keep focus on the group when its background is clicked', async () => {
      const user = userEvent.setup();
      render(
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item asChild>
            <button>One</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild>
            <button>Two</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );
      const group = screen.getByTestId('group');

      await user.click(group);

      expect(group).toHaveFocus();
    });
  });

  describe('when the document regains focus after the group background was clicked', () => {
    it('should keep focus on the group', async () => {
      const user = userEvent.setup();
      render(
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item asChild>
            <button>One</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild>
            <button>Two</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );
      const group = screen.getByTestId('group');

      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group);

      expect(group).toHaveFocus();
    });

    it('should keep focus on the group across repeated document blur and focus after clicking twice', async () => {
      const user = userEvent.setup();
      render(
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item asChild>
            <button>One</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild>
            <button>Two</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
      );
      const group = screen.getByTestId('group');

      await user.click(group);
      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group);
      expect(group).toHaveFocus();

      fireEvent.blur(group);
      fireEvent.focus(group);
      expect(group).toHaveFocus();
    });

    it('should focus the first item when tabbing into the group afterwards', async () => {
      const user = userEvent.setup();
      render(
        <>
          <input aria-label="before" />
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item asChild>
              <button>One</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>Two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </>,
      );
      const group = screen.getByTestId('group');

      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group);
      act(() => screen.getByLabelText('before').focus());
      await user.tab();

      expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    });

    it('should focus the first item when focus enters the group from another element', async () => {
      const user = userEvent.setup();
      render(
        <>
          <input aria-label="before" />
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item asChild>
              <button>One</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>Two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </>,
      );
      const group = screen.getByTestId('group');

      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group, { relatedTarget: screen.getByLabelText('before') });

      expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    });

    it('should focus the first item when focus returns to the group after focus moved elsewhere while the document was blurred', async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>Dialog</button>
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item asChild>
              <button>One</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>Two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </>,
      );
      const group = screen.getByTestId('group');
      const stopEvent = (event: Event) => event.stopImmediatePropagation();

      await user.click(group);
      fireEvent.blur(group);
      window.addEventListener('focusout', stopEvent, true);
      window.addEventListener('focusin', stopEvent, true);
      act(() => screen.getByRole('button', { name: 'Dialog' }).focus());
      window.removeEventListener('focusout', stopEvent, true);
      window.removeEventListener('focusin', stopEvent, true);
      fireEvent.focus(window);
      fireEvent.focus(group);

      expect(screen.getByRole('button', { name: 'One' })).toHaveFocus();
    });

    it('should keep focus on the group when it is rendered in a shadow root', async () => {
      const user = userEvent.setup();
      const host = document.createElement('div');
      document.body.appendChild(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadowRoot.appendChild(container);
      render(
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item asChild>
            <button>One</button>
          </RovingFocusGroup.Item>
          <RovingFocusGroup.Item asChild>
            <button>Two</button>
          </RovingFocusGroup.Item>
        </RovingFocusGroup.Root>,
        { container },
      );
      const group = shadowRoot.querySelector<HTMLElement>('[data-testid="group"]')!;

      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group);

      expect(shadowRoot.activeElement).toBe(group);
      host.remove();
    });
  });
});

describe('RovingFocusGroup', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/4313
  describe('given a RovingFocusGroup as the first tabbable inside a looping, trapped FocusScope', () => {
    let first: HTMLElement;
    let second: HTMLElement;
    let last: HTMLElement;

    beforeEach(() => {
      const rendered = render(
        <div>
          <button>outside before</button>
          <FocusScope.Root asChild loop trapped>
            <div>
              <RovingFocusGroup.Root aria-label="options" orientation="vertical">
                <RovingFocusGroup.Item asChild>
                  <button>one</button>
                </RovingFocusGroup.Item>
                <RovingFocusGroup.Item asChild>
                  <button>two</button>
                </RovingFocusGroup.Item>
                <RovingFocusGroup.Item asChild>
                  <button>three</button>
                </RovingFocusGroup.Item>
              </RovingFocusGroup.Root>
              <textarea aria-label="note" />
              <button>submit</button>
            </div>
          </FocusScope.Root>
          <button>outside after</button>
        </div>,
      );
      first = rendered.getByText('one');
      second = rendered.getByText('two');
      last = rendered.getByText('submit');
    });

    it('should wrap to the last element on a plain shift+tab keydown from the first item', () => {
      act(() => first.focus());
      const notCancelled = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true, keyCode: 9 });
      expect(notCancelled).toBe(false);
      expect(last).toHaveFocus();
    });

    it('should wrap to the last element on shift+tab from the first item', async () => {
      act(() => first.focus());
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(last).toHaveFocus());
    });

    it('should wrap to the last element on shift+tab after moving with the arrow keys', async () => {
      act(() => first.focus());
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(second).toHaveFocus());
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(last).toHaveFocus());
    });

    it('should return to the group on tab from the last element', async () => {
      act(() => last.focus());
      await userEvent.tab();
      await waitFor(() => expect(first).toHaveFocus());
    });
  });

  describe('given a RovingFocusGroup outside any FocusScope', () => {
    it('should leave the group on shift+tab from the first item', async () => {
      const rendered = render(
        <div>
          <button>before</button>
          <RovingFocusGroup.Root aria-label="options">
            <RovingFocusGroup.Item asChild>
              <button>one</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </div>,
      );
      act(() => rendered.getByText('one').focus());
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(rendered.getByText('before')).toHaveFocus());
    });
  });
});

describe('the tab stop of a RovingFocusGroup', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/4477
  it('should mount in a single commit', () => {
    let commitCount = 0;
    render(
      <React.Profiler
        id="roving-focus-group"
        onRender={() => {
          commitCount++;
        }}
      >
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item>A</RovingFocusGroup.Item>
          <RovingFocusGroup.Item>B</RovingFocusGroup.Item>
        </RovingFocusGroup.Root>
      </React.Profiler>,
    );
    expect(commitCount).toBe(1);
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');
  });

  it('should mount in a single commit in strict mode', () => {
    let commitCount = 0;
    render(
      <React.StrictMode>
        <React.Profiler
          id="roving-focus-group"
          onRender={() => {
            commitCount++;
          }}
        >
          <RovingFocusGroup.Root data-testid="group">
            <RovingFocusGroup.Item>A</RovingFocusGroup.Item>
            <RovingFocusGroup.Item>B</RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </React.Profiler>
      </React.StrictMode>,
    );
    expect(commitCount).toBe(1);
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');
  });

  it('should not receive focus from a FocusScope that mounts with it while it has no focusable items', async () => {
    render(
      <FocusScope.Root>
        <RovingFocusGroup.Root data-testid="group">
          <RovingFocusGroup.Item focusable={false}>A</RovingFocusGroup.Item>
        </RovingFocusGroup.Root>
        <button type="button">after</button>
      </FocusScope.Root>,
    );
    await waitFor(() => expect(screen.getByText('after')).toHaveFocus());
  });

  it('should not be tabbable without items', () => {
    render(<RovingFocusGroup.Root data-testid="group" />);
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '-1');
  });

  it('should not be tabbable while none of its items are focusable', () => {
    const { rerender } = render(
      <RovingFocusGroup.Root data-testid="group">
        <RovingFocusGroup.Item focusable={false}>A</RovingFocusGroup.Item>
        <RovingFocusGroup.Item focusable={false}>B</RovingFocusGroup.Item>
      </RovingFocusGroup.Root>,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '-1');

    rerender(
      <RovingFocusGroup.Root data-testid="group">
        <RovingFocusGroup.Item focusable={false}>A</RovingFocusGroup.Item>
        <RovingFocusGroup.Item focusable>B</RovingFocusGroup.Item>
      </RovingFocusGroup.Root>,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');

    rerender(
      <RovingFocusGroup.Root data-testid="group">
        <RovingFocusGroup.Item focusable={false}>A</RovingFocusGroup.Item>
        <RovingFocusGroup.Item focusable={false}>B</RovingFocusGroup.Item>
      </RovingFocusGroup.Root>,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '-1');
  });

  it('should update when items change without the group rerendering', () => {
    function Items() {
      const [items, setItems] = React.useState(['A']);
      return (
        <>
          <button type="button" onClick={() => setItems([])}>
            clear
          </button>
          <button type="button" onClick={() => setItems(['B'])}>
            replace
          </button>
          {items.map((item) => (
            <RovingFocusGroup.Item key={item}>{item}</RovingFocusGroup.Item>
          ))}
        </>
      );
    }
    render(
      <RovingFocusGroup.Root data-testid="group">
        <Items />
      </RovingFocusGroup.Root>,
    );
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');

    fireEvent.click(screen.getByText('replace'));
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');

    fireEvent.click(screen.getByText('clear'));
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '-1');

    fireEvent.click(screen.getByText('replace'));
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');
  });

  it('should not be tabbable in server-rendered markup until it hydrates', () => {
    const ui = (
      <RovingFocusGroup.Root data-testid="group">
        <RovingFocusGroup.Item>A</RovingFocusGroup.Item>
      </RovingFocusGroup.Root>
    );
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(ui);
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '-1');

    render(ui, { container, hydrate: true });
    expect(screen.getByTestId('group')).toHaveAttribute('tabindex', '0');
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
