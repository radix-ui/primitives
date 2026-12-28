import * as React from 'react';
import ReactDOM from 'react-dom';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';
import * as DropdownMenu from './dropdown-menu';

const TRIGGER_TEXT = 'Open';
const ITEM_TEXT = 'Item';
const SUB_TRIGGER_TEXT = 'Sub';
const SUB_ITEM_TEXT = 'Sub Item';

const DropdownMenuTest = (props: React.ComponentProps<typeof DropdownMenu.Root>) => (
  <DropdownMenu.Root {...props}>
    <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content>
        <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
);

const DropdownMenuWithSubTest = (props: React.ComponentProps<typeof DropdownMenu.Root>) => (
  <DropdownMenu.Root {...props}>
    <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content>
        <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger>{SUB_TRIGGER_TEXT}</DropdownMenu.SubTrigger>
          <DropdownMenu.Portal>
            <DropdownMenu.SubContent>
              <DropdownMenu.Item>{SUB_ITEM_TEXT}</DropdownMenu.Item>
            </DropdownMenu.SubContent>
          </DropdownMenu.Portal>
        </DropdownMenu.Sub>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
);

describe('aria-controls', () => {
  afterEach(cleanup);

  it('should not reference a non-existent element while closed', () => {
    render(<DropdownMenuTest />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the rendered content while open', async () => {
    render(<DropdownMenuTest />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    fireEvent.keyDown(trigger, { key: 'Enter' });

    const content = await waitFor(() => screen.getByRole('menu'));
    expect(content.id).toBeTruthy();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });
});

describe('closing on window blur', () => {
  afterEach(cleanup);

  it('should close the menu and any open submenus when the window loses focus', async () => {
    render(<DropdownMenuWithSubTest />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    fireEvent.keyDown(trigger, { key: 'Enter' });

    const subTrigger = await waitFor(() => screen.getByText(SUB_TRIGGER_TEXT));
    fireEvent.keyDown(subTrigger, { key: 'ArrowRight' });

    await waitFor(() => expect(screen.getByText(SUB_ITEM_TEXT)).toBeInTheDocument());

    act(() => {
      window.dispatchEvent(new FocusEvent('blur'));
    });

    await waitFor(() => expect(screen.queryByText(SUB_ITEM_TEXT)).not.toBeInTheDocument());
    expect(screen.queryByText(ITEM_TEXT)).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/4411
describe('pointer grace timer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    cleanup();
  });

  it('should clear the pointer grace timer when the sub trigger unmounts', () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Sub defaultOpen>
              <DropdownMenu.SubTrigger>{SUB_TRIGGER_TEXT}</DropdownMenu.SubTrigger>
              <DropdownMenu.Portal>
                <DropdownMenu.SubContent>
                  <DropdownMenu.Item>{SUB_ITEM_TEXT}</DropdownMenu.Item>
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');

    fireEvent.pointerLeave(screen.getByText(SUB_TRIGGER_TEXT), { pointerType: 'mouse' });
    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 300);
    const pointerGraceTimer = setTimeoutSpy.mock.results.at(-1)?.value;

    unmount();

    expect(clearTimeoutSpy).toHaveBeenCalledWith(pointerGraceTimer);
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3232
describe('keys from focusable descendants', () => {
  afterEach(cleanup);

  const MenuWithPortaledInput = () => (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <DropdownMenu.Item onSelect={(event) => event.preventDefault()}>
            {ITEM_TEXT}
            {ReactDOM.createPortal(<input data-testid="input" defaultValue="" />, document.body)}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  it('does not intercept Space/Enter typed into a portaled focusable descendant', async () => {
    render(<MenuWithPortaledInput />);
    const input = await waitFor(() => screen.getByTestId('input'));
    input.focus();
    // `fireEvent` returns `false` when `preventDefault` was called on the event.
    expect(fireEvent.keyDown(input, { key: ' ' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(true);
  });

  it('still selects the item via Space/Enter when the item itself is focused', async () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item onSelect={onSelect}>{ITEM_TEXT}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );
    const item = await waitFor(() => screen.getByText(ITEM_TEXT));
    item.focus();
    fireEvent.keyDown(item, { key: 'Enter' });
    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4195
describe('pointer movement while closing', () => {
  afterEach(cleanupModal);

  // `forceMount` keeps the content mounted after it closes, as an exit animation does.
  const ClosingMenu = ({ open }: { open: boolean }) => (
    <>
      <DropdownMenu.Root open={open}>
        <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
        <DropdownMenu.Portal forceMount>
          <DropdownMenu.Content forceMount>
            <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <input data-testid="input" />
    </>
  );

  async function renderClosed() {
    const { rerender } = render(<ClosingMenu open />);
    const item = await waitFor(() => screen.getByText(ITEM_TEXT));
    rerender(<ClosingMenu open={false} />);
    const input = screen.getByTestId('input');
    input.focus();
    return { item, input };
  }

  it('does not take focus when the pointer leaves an item', async () => {
    const { item, input } = await renderClosed();
    fireEvent.pointerLeave(item, { pointerType: 'mouse' });
    expect(input).toHaveFocus();
  });

  it('does not focus an item the pointer moves over', async () => {
    const { item, input } = await renderClosed();
    fireEvent.pointerMove(item, { pointerType: 'mouse' });
    expect(input).toHaveFocus();
  });

  const MenuWithClosingSub = ({ subOpen }: { subOpen: boolean }) => (
    <DropdownMenu.Root open>
      <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
          <DropdownMenu.Sub open={subOpen}>
            <DropdownMenu.SubTrigger>{SUB_TRIGGER_TEXT}</DropdownMenu.SubTrigger>
            <DropdownMenu.Portal forceMount>
              <DropdownMenu.SubContent forceMount>
                <DropdownMenu.Item>{SUB_ITEM_TEXT}</DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  async function renderClosedSub() {
    const { rerender } = render(<MenuWithClosingSub subOpen />);
    const subItem = await waitFor(() => screen.getByText(SUB_ITEM_TEXT));
    rerender(<MenuWithClosingSub subOpen={false} />);
    const item = screen.getByText(ITEM_TEXT);
    item.focus();
    return { item, subItem };
  }

  it('does not take focus when the pointer leaves an item in a closed submenu', async () => {
    const { item, subItem } = await renderClosedSub();
    fireEvent.pointerLeave(subItem, { pointerType: 'mouse' });
    expect(item).toHaveFocus();
  });

  it('does not focus an item the pointer moves over in a closed submenu', async () => {
    const { item, subItem } = await renderClosedSub();
    fireEvent.pointerMove(subItem, { pointerType: 'mouse' });
    expect(item).toHaveFocus();
  });
});

describe('focus moved while animating out', () => {
  afterEach(cleanupModal);

  // `forceMount` keeps the content mounted after it closes, as an exit animation does, and
  // `animationEnded` unmounts it.
  const AnimatingMenu = ({ open, animationEnded }: { open: boolean; animationEnded: boolean }) => (
    <>
      <DropdownMenu.Root open={open}>
        <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
        {animationEnded ? null : (
          <DropdownMenu.Portal forceMount>
            <DropdownMenu.Content forceMount>
              <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        )}
      </DropdownMenu.Root>
      <input data-testid="input" />
    </>
  );

  async function renderOpen() {
    const { rerender } = render(<AnimatingMenu open animationEnded={false} />);
    const item = await waitFor(() => screen.getByText(ITEM_TEXT));
    item.focus();
    return { rerender, item };
  }

  async function endAnimation(rerender: (ui: React.ReactElement) => void) {
    rerender(<AnimatingMenu open={false} animationEnded />);
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
  }

  // `DismissableLayer` registers its `pointerdown` listener in a `setTimeout`.
  async function waitForPointerDownListener() {
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
  }

  it('keeps the focus moved outside the modal menu while it animated out', async () => {
    const { rerender } = await renderOpen();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);
    const input = screen.getByTestId('input');
    input.focus();

    await endAnimation(rerender);
    expect(input).toHaveFocus();
  });

  it('focuses the trigger when focus stayed in the menu while it animated out', async () => {
    const { rerender } = await renderOpen();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);

    await endAnimation(rerender);
    expect(screen.getByText(TRIGGER_TEXT)).toHaveFocus();
  });

  it('focuses the trigger when it was pressed while the menu animated out', async () => {
    const { rerender } = await renderOpen();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);
    await waitForPointerDownListener();
    fireEvent.pointerDown(screen.getByText(TRIGGER_TEXT), { button: 0, pointerType: 'mouse' });

    await endAnimation(rerender);
    expect(screen.getByText(TRIGGER_TEXT)).toHaveFocus();
  });

  it('focuses the trigger when nothing focusable was pressed while the menu animated out', async () => {
    const { rerender, item } = await renderOpen();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);
    await waitForPointerDownListener();
    fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
    // A press on nothing focusable moves focus to the body.
    item.blur();

    await endAnimation(rerender);
    expect(screen.getByText(TRIGGER_TEXT)).toHaveFocus();
  });

  it('keeps the focus moved to an input in another document while the menu animated out', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const frameInput = iframe.contentDocument!.createElement('input');
    iframe.contentDocument!.body.append(frameInput);
    const { rerender } = await renderOpen();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);
    frameInput.focus();

    await endAnimation(rerender);
    expect(document.activeElement).toBe(iframe);
    expect(frameInput).toHaveFocus();

    iframe.remove();
  });

  it('focuses the trigger when the menu reopened after focus moved outside while it animated out', async () => {
    const { rerender, item } = await renderOpen();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);
    screen.getByTestId('input').focus();
    rerender(<AnimatingMenu open animationEnded={false} />);
    item.focus();
    rerender(<AnimatingMenu open={false} animationEnded={false} />);

    await endAnimation(rerender);
    expect(screen.getByText(TRIGGER_TEXT)).toHaveFocus();
  });

  it('calls `onOpenChange` once when focus moves outside while the menu animates out', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <DropdownMenu.Root defaultOpen onOpenChange={onOpenChange}>
          <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
          <DropdownMenu.Portal forceMount>
            <DropdownMenu.Content forceMount>
              <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <input data-testid="input" />
      </>,
    );
    const item = await waitFor(() => screen.getByText(ITEM_TEXT));
    item.focus();
    fireEvent.keyDown(item, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.getByText(TRIGGER_TEXT)).toHaveAttribute('data-state', 'closed'),
    );
    screen.getByTestId('input').focus();

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('given a closed DropdownMenu', () => {
  afterEach(cleanupModal);

  it('positions the content against the trigger once it opens', async () => {
    render(<DropdownMenuTest />);
    await act(async () => {});
    const trigger = screen.getByText(TRIGGER_TEXT);
    const getBoundingClientRect = vi.spyOn(trigger, 'getBoundingClientRect');

    fireEvent.keyDown(trigger, { key: 'Enter' });
    await act(async () => {});

    expect(screen.getByRole('menu')).toBeVisible();
    expect(getBoundingClientRect).toHaveBeenCalled();
  });

  it('positions the sub content against the sub trigger once it opens', async () => {
    render(<DropdownMenuWithSubTest />);
    fireEvent.keyDown(screen.getByText(TRIGGER_TEXT), { key: 'Enter' });
    const subTrigger = await waitFor(() => screen.getByText(SUB_TRIGGER_TEXT));
    await act(async () => {});
    const getBoundingClientRect = vi.spyOn(subTrigger, 'getBoundingClientRect');

    fireEvent.keyDown(subTrigger, { key: 'ArrowRight' });
    await act(async () => {});

    expect(screen.getByText(SUB_ITEM_TEXT)).toBeVisible();
    expect(getBoundingClientRect).toHaveBeenCalled();
  });
});

describe('given a DropdownMenu with a sub menu rendered into another document', () => {
  afterEach(cleanupModal);

  const MenuWithSubInFrame = ({ container }: { container: HTMLElement }) => (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <DropdownMenu.Sub open>
            <DropdownMenu.SubTrigger>{SUB_TRIGGER_TEXT}</DropdownMenu.SubTrigger>
            <DropdownMenu.Portal container={container}>
              <DropdownMenu.SubContent data-testid="sub-content">
                <DropdownMenu.Item>{SUB_ITEM_TEXT}</DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  it('does not warn about the sub menu', async () => {
    const consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {});
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;

    const { unmount } = render(<MenuWithSubInFrame container={iframeBody} />);
    await act(async () => {});

    expect(iframeBody.querySelector('[data-testid="sub-content"]')).not.toBeNull();
    expect(consoleErrorMock).not.toHaveBeenCalledWith(
      'aria-hidden',
      expect.anything(),
      'in not contained inside',
      expect.anything(),
      '. Doing nothing',
    );

    unmount();

    consoleErrorMock.mockRestore();
    iframe.remove();
  });

  it('focuses the trigger when an item of the sub menu is selected', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;
    render(<MenuWithSubInFrame container={iframeBody} />);
    const subItem = await waitFor(() => within(iframeBody).getByText(SUB_ITEM_TEXT));
    subItem.focus();

    fireEvent.keyDown(subItem, { key: 'Enter' });
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
    expect(screen.getByText(TRIGGER_TEXT)).toHaveFocus();

    iframe.remove();
  });
});

describe('given a DropdownMenu with `asChild` on the Content', () => {
  afterEach(cleanupModal);

  it.each([{ modal: true }, { modal: false }])(
    'forwards content props and the ref to the child (modal: $modal)',
    async ({ modal }) => {
      const contentRef = React.createRef<HTMLDivElement>();

      render(
        <DropdownMenu.Root defaultOpen modal={modal}>
          <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content asChild className="content" ref={contentRef}>
              <section data-testid="content">
                <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
              </section>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      );

      const content = await waitFor(() => screen.getByTestId('content'));
      expect(content.tagName).toBe('SECTION');
      expect(content).toHaveAttribute('role', 'menu');
      expect(content).toHaveAttribute('data-state', 'open');
      expect(content).toHaveAttribute('data-radix-menu-content', '');
      expect(content).toHaveClass('content');
      expect(contentRef.current).toBe(content);
    },
  );
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3963
describe('ref stability', () => {
  afterEach(cleanup);

  it('keeps a stable composed ref on the Trigger', () => {
    assertStableComposedRef((ref) => (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger ref={ref}>{TRIGGER_TEXT}</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    ));
  });

  // Exercises the underlying `@radix-ui/react-menu` `MenuSubTrigger` fix.
  it('keeps a stable composed ref on the SubTrigger', () => {
    assertStableComposedRef((ref) => (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger ref={ref}>{SUB_TRIGGER_TEXT}</DropdownMenu.SubTrigger>
              <DropdownMenu.Portal>
                <DropdownMenu.SubContent>
                  <DropdownMenu.Item>{SUB_ITEM_TEXT}</DropdownMenu.Item>
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    ));
  });
});

describe('DropdownMenu.Trigger', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Open
        </DropdownMenu.Trigger>
      </DropdownMenu.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">Open</button>
        </DropdownMenu.Trigger>
      </DropdownMenu.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('data-state', 'closed');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.Content', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <DropdownMenu.Item>Item</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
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
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <DropdownMenu.Item>Item</DropdownMenu.Item>
            </article>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'menu');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  // A non-modal menu renders a different tree: no scroll lock and an untrapped focus scope, so it
  // needs covering separately.
  it('forwards props to the child element when `asChild` is set on a non-modal menu', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen modal={false}>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <DropdownMenu.Item>Item</DropdownMenu.Item>
            </article>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'menu');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.Group', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Group
              ref={ref}
              data-testid="group"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <DropdownMenu.Item>Item</DropdownMenu.Item>
            </DropdownMenu.Group>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const group = screen.getByTestId('group');
    expect(group).toHaveClass('custom-class');
    expect(group.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(group);

    fireEvent.click(group);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Group
              asChild
              ref={ref}
              data-testid="group"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>
                <DropdownMenu.Item>Item</DropdownMenu.Item>
              </article>
            </DropdownMenu.Group>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const group = screen.getByTestId('group');
    expect(group.tagName).toBe('ARTICLE');
    expect(group).toHaveAttribute('role', 'group');
    expect(group).toHaveClass('custom-class');
    expect(group.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(group);

    fireEvent.click(group);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.Label', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Label
              ref={ref}
              data-testid="label"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Label
            </DropdownMenu.Label>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const label = screen.getByTestId('label');
    expect(label).toHaveClass('custom-class');
    expect(label.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(label);

    fireEvent.click(label);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Label
              asChild
              ref={ref}
              data-testid="label"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Label</article>
            </DropdownMenu.Label>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const label = screen.getByTestId('label');
    expect(label.tagName).toBe('ARTICLE');
    expect(label).toHaveClass('custom-class');
    expect(label.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(label);

    fireEvent.click(label);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.Item', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item
              ref={ref}
              data-testid="item"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Item
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    // Composed with the item's own handler rather than replaced
    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item
              asChild
              ref={ref}
              data-testid="item"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Item</article>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item.tagName).toBe('ARTICLE');
    expect(item).toHaveAttribute('role', 'menuitem');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.CheckboxItem', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem
              checked
              ref={ref}
              data-testid="checkbox-item"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Checkbox item
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const checkboxItem = screen.getByTestId('checkbox-item');
    expect(checkboxItem).toHaveClass('custom-class');
    expect(checkboxItem.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(checkboxItem);

    fireEvent.click(checkboxItem);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem
              checked
              asChild
              ref={ref}
              data-testid="checkbox-item"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Checkbox item</article>
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const checkboxItem = screen.getByTestId('checkbox-item');
    expect(checkboxItem.tagName).toBe('ARTICLE');
    expect(checkboxItem).toHaveAttribute('role', 'menuitemcheckbox');
    expect(checkboxItem).toHaveAttribute('aria-checked', 'true');
    expect(checkboxItem).toHaveAttribute('data-state', 'checked');
    expect(checkboxItem).toHaveClass('custom-class');
    expect(checkboxItem.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(checkboxItem);

    fireEvent.click(checkboxItem);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.RadioGroup', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.RadioGroup
              value="one"
              ref={ref}
              data-testid="radio-group"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <DropdownMenu.RadioItem value="one">Radio item</DropdownMenu.RadioItem>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const radioGroup = screen.getByTestId('radio-group');
    expect(radioGroup).toHaveClass('custom-class');
    expect(radioGroup.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(radioGroup);

    fireEvent.click(radioGroup);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.RadioGroup
              value="one"
              asChild
              ref={ref}
              data-testid="radio-group"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>
                <DropdownMenu.RadioItem value="one">Radio item</DropdownMenu.RadioItem>
              </article>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const radioGroup = screen.getByTestId('radio-group');
    expect(radioGroup.tagName).toBe('ARTICLE');
    expect(radioGroup).toHaveAttribute('role', 'group');
    expect(radioGroup).toHaveClass('custom-class');
    expect(radioGroup.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(radioGroup);

    fireEvent.click(radioGroup);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.RadioItem', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.RadioGroup value="one">
              <DropdownMenu.RadioItem
                value="one"
                ref={ref}
                data-testid="radio-item"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                Radio item
              </DropdownMenu.RadioItem>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const radioItem = screen.getByTestId('radio-item');
    expect(radioItem).toHaveClass('custom-class');
    expect(radioItem.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(radioItem);

    fireEvent.click(radioItem);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.RadioGroup value="one">
              <DropdownMenu.RadioItem
                value="one"
                asChild
                ref={ref}
                data-testid="radio-item"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <article>Radio item</article>
              </DropdownMenu.RadioItem>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const radioItem = screen.getByTestId('radio-item');
    expect(radioItem.tagName).toBe('ARTICLE');
    expect(radioItem).toHaveAttribute('role', 'menuitemradio');
    expect(radioItem).toHaveAttribute('aria-checked', 'true');
    expect(radioItem).toHaveClass('custom-class');
    expect(radioItem.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(radioItem);

    fireEvent.click(radioItem);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.ItemIndicator', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem checked>
              <DropdownMenu.ItemIndicator
                ref={ref}
                data-testid="item-indicator"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                Indicator
              </DropdownMenu.ItemIndicator>
              Checkbox item
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const itemIndicator = screen.getByTestId('item-indicator');
    expect(itemIndicator).toHaveClass('custom-class');
    expect(itemIndicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(itemIndicator);

    fireEvent.click(itemIndicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.CheckboxItem checked>
              <DropdownMenu.ItemIndicator
                asChild
                ref={ref}
                data-testid="item-indicator"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <article>Indicator</article>
              </DropdownMenu.ItemIndicator>
              Checkbox item
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const itemIndicator = screen.getByTestId('item-indicator');
    expect(itemIndicator.tagName).toBe('ARTICLE');
    expect(itemIndicator).toHaveAttribute('data-state', 'checked');
    expect(itemIndicator).toHaveClass('custom-class');
    expect(itemIndicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(itemIndicator);

    fireEvent.click(itemIndicator);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.Separator', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Separator
              ref={ref}
              data-testid="separator"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            />
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const separator = screen.getByTestId('separator');
    expect(separator).toHaveClass('custom-class');
    expect(separator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(separator);

    fireEvent.click(separator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Separator
              asChild
              ref={ref}
              data-testid="separator"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article />
            </DropdownMenu.Separator>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const separator = screen.getByTestId('separator');
    expect(separator.tagName).toBe('ARTICLE');
    expect(separator).toHaveAttribute('role', 'separator');
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal');
    expect(separator).toHaveClass('custom-class');
    expect(separator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(separator);

    fireEvent.click(separator);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('DropdownMenu.Arrow', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Item</DropdownMenu.Item>
            <DropdownMenu.Arrow
              ref={ref}
              data-testid="arrow"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            />
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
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
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Item</DropdownMenu.Item>
            <DropdownMenu.Arrow
              asChild
              ref={ref}
              data-testid="arrow"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <svg />
            </DropdownMenu.Arrow>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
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

describe('DropdownMenu.SubTrigger', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger
                ref={ref}
                data-testid="sub-trigger"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                Sub trigger
              </DropdownMenu.SubTrigger>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const subTrigger = screen.getByTestId('sub-trigger');
    expect(subTrigger).toHaveClass('custom-class');
    expect(subTrigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(subTrigger);

    fireEvent.click(subTrigger);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger
                asChild
                ref={ref}
                data-testid="sub-trigger"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <article>Sub trigger</article>
              </DropdownMenu.SubTrigger>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const subTrigger = screen.getByTestId('sub-trigger');
    expect(subTrigger.tagName).toBe('ARTICLE');
    expect(subTrigger).toHaveAttribute('role', 'menuitem');
    expect(subTrigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(subTrigger).toHaveClass('custom-class');
    expect(subTrigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(subTrigger);

    fireEvent.click(subTrigger);
    expect(onClick).toHaveBeenCalled();
  });

  describe('when moving across sibling submenus with a mouse', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function renderSiblingSubmenus() {
      const rendered = render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger data-testid="sub-trigger-1">Sub 1</DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.SubContent data-testid="sub-content-1">
                    <DropdownMenu.Item data-testid="sub-item-1">Sub item 1</DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger data-testid="sub-trigger-2">Sub 2</DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.SubContent data-testid="sub-content-2">
                    <DropdownMenu.Item data-testid="sub-item-2">Sub item 2</DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      );

      const subTrigger1 = rendered.getByTestId('sub-trigger-1');
      const subTrigger2 = rendered.getByTestId('sub-trigger-2');

      // Open Sub 1 by moving right onto SubTrigger 1 and waiting past the 100ms open delay.
      fireEvent.pointerMove(subTrigger1, { pointerType: 'mouse', clientX: 100, clientY: 20 });
      fireEvent.pointerMove(subTrigger1, { pointerType: 'mouse', clientX: 160, clientY: 20 });
      act(() => {
        vi.advanceTimersByTime(100);
      });

      const subContent1 = rendered.getByTestId('sub-content-1');
      // Let the submenu's dismissable layer finish mounting after the open timer commits.
      act(() => {
        vi.advanceTimersByTime(1);
      });
      subContent1.dataset.side = 'right';
      vi.spyOn(subContent1, 'getBoundingClientRect').mockReturnValue({
        x: 200,
        y: 10,
        left: 200,
        right: 350,
        top: 10,
        bottom: 200,
        width: 150,
        height: 190,
        toJSON: () => ({}),
      });

      return { ...rendered, subTrigger1, subTrigger2, subContent1 };
    }

    it('closes the previous submenu and highlights the lower trigger when moving straight down', () => {
      const { subTrigger1, subTrigger2 } = renderSiblingSubmenus();
      expect(subTrigger1).toHaveAttribute('data-state', 'open');
      expect(subTrigger1).toHaveFocus();

      fireEvent.pointerLeave(subTrigger1, { pointerType: 'mouse', clientX: 160, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 160, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 160, clientY: 50 });

      expect(subTrigger2).toHaveFocus();
      expect(subTrigger2).toHaveAttribute('data-highlighted', '');
      expect(subTrigger1).not.toHaveAttribute('data-highlighted');
      expect(subTrigger1).toHaveAttribute('data-state', 'closed');
      expect(screen.queryByTestId('sub-content-1')).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(subTrigger2).toHaveAttribute('data-state', 'open');
      expect(screen.getByTestId('sub-content-2')).toBeInTheDocument();
    });

    it('closes the previous submenu immediately when moving down and slightly away from it', () => {
      const { subTrigger1, subTrigger2 } = renderSiblingSubmenus();

      fireEvent.pointerLeave(subTrigger1, { pointerType: 'mouse', clientX: 158, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 158, clientY: 50 });

      expect(subTrigger2).toHaveFocus();
      expect(subTrigger2).toHaveAttribute('data-highlighted', '');
      expect(subTrigger1).not.toHaveAttribute('data-highlighted');
      expect(subTrigger1).toHaveAttribute('data-state', 'closed');
      expect(screen.queryByTestId('sub-content-1')).not.toBeInTheDocument();
    });

    it('activates a hovered lower SubTrigger once the pointer grace window expires without extra movement', () => {
      const { subTrigger1, subTrigger2 } = renderSiblingSubmenus();

      // Move diagonally down-right into SubTrigger 2 (inside the grace polygon) and stop.
      fireEvent.pointerLeave(subTrigger1, { pointerType: 'mouse', clientX: 162, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 162, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 165, clientY: 50 });

      // Grace window preserves the open submenu briefly.
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(screen.getByTestId('sub-content-1')).toBeInTheDocument();
      expect(subTrigger1).toHaveAttribute('data-state', 'open');

      // Once the 300ms grace window elapses while still hovered, SubTrigger 2 takes focus and closes Sub 1.
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(subTrigger2).toHaveFocus();
      expect(subTrigger2).toHaveAttribute('data-highlighted', '');
      expect(subTrigger1).not.toHaveAttribute('data-highlighted');
      expect(subTrigger1).toHaveAttribute('data-state', 'closed');
      expect(screen.queryByTestId('sub-content-1')).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(subTrigger2).toHaveAttribute('data-state', 'open');
      expect(screen.getByTestId('sub-content-2')).toBeInTheDocument();
    });

    it('keeps the open submenu when crossing a lower SubTrigger into SubContent before grace expires', () => {
      const { subTrigger1, subTrigger2 } = renderSiblingSubmenus();

      fireEvent.pointerLeave(subTrigger1, { pointerType: 'mouse', clientX: 162, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 162, clientY: 42 });
      fireEvent.pointerLeave(subTrigger2, { pointerType: 'mouse', clientX: 190, clientY: 48 });

      const subItem1 = screen.getByTestId('sub-item-1');
      fireEvent.pointerMove(subItem1, { pointerType: 'mouse', clientX: 220, clientY: 48 });

      act(() => {
        vi.advanceTimersByTime(400);
      });

      expect(subTrigger1).toHaveAttribute('data-state', 'open');
      expect(subItem1).toHaveFocus();
      expect(subTrigger2).not.toHaveFocus();
      expect(subTrigger2).toHaveAttribute('data-state', 'closed');
    });

    it('cancels deferred hover activation when keyboard navigation enters the open submenu', () => {
      const { subTrigger1, subTrigger2 } = renderSiblingSubmenus();

      // Move diagonally down-right onto SubTrigger 2 inside the grace polygon while Sub 1 stays open.
      fireEvent.pointerLeave(subTrigger1, { pointerType: 'mouse', clientX: 162, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 162, clientY: 42 });
      fireEvent.pointerMove(subTrigger2, { pointerType: 'mouse', clientX: 165, clientY: 50 });

      // Press ArrowRight before grace expires to navigate into Sub 1's content via keyboard.
      fireEvent.keyDown(subTrigger1, { key: 'ArrowRight' });
      const subItem1 = screen.getByTestId('sub-item-1');
      act(() => {
        subItem1.focus();
      });
      expect(subItem1).toHaveFocus();

      // Advancing past the 300ms grace window must not steal focus onto SubTrigger 2 or open Sub 2.
      act(() => {
        vi.advanceTimersByTime(450);
      });
      expect(subItem1).toHaveFocus();
      expect(subTrigger1).toHaveAttribute('data-state', 'open');
      expect(subTrigger2).not.toHaveFocus();
      expect(subTrigger2).toHaveAttribute('data-state', 'closed');
      expect(screen.queryByTestId('sub-content-2')).not.toBeInTheDocument();
    });

    it('keeps a keyboard-opened submenu open on the first rightward pointer leave toward SubContent', () => {
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger data-testid="sub-trigger-1">Sub 1</DropdownMenu.SubTrigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.SubContent data-testid="sub-content-1">
                    <DropdownMenu.Item data-testid="sub-item-1">Sub item 1</DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Portal>
              </DropdownMenu.Sub>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      );

      const subTrigger1 = screen.getByTestId('sub-trigger-1');
      act(() => {
        subTrigger1.focus();
      });
      fireEvent.keyDown(subTrigger1, { key: 'ArrowRight' });

      const subContent1 = screen.getByTestId('sub-content-1');
      subContent1.dataset.side = 'right';
      vi.spyOn(subTrigger1, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: 10,
        left: 0,
        right: 190,
        top: 10,
        bottom: 42,
        width: 190,
        height: 32,
        toJSON: () => ({}),
      });
      vi.spyOn(subContent1, 'getBoundingClientRect').mockReturnValue({
        x: 200,
        y: 10,
        left: 200,
        right: 350,
        top: 10,
        bottom: 200,
        width: 150,
        height: 190,
        toJSON: () => ({}),
      });

      const subItem1 = screen.getByTestId('sub-item-1');
      act(() => {
        subItem1.focus();
      });

      // Exit off the trigger's right edge without any preceding pointermove event on the parent menu.
      fireEvent.pointerLeave(subTrigger1, { pointerType: 'mouse', clientX: 195, clientY: 24 });
      expect(subItem1).toHaveFocus();
      expect(screen.getByTestId('sub-content-1')).toBeInTheDocument();
    });
  });
});

// A submenu closes itself as soon as the parent content takes focus on mount, and the portal's
// `Presence` gates on the submenu's open state too, so `forceMount` on the portal is what keeps the
// sub content rendered.
describe('DropdownMenu.SubContent', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger>Sub trigger</DropdownMenu.SubTrigger>
              <DropdownMenu.Portal forceMount>
                <DropdownMenu.SubContent
                  ref={ref}
                  data-testid="sub-content"
                  className="custom-class"
                  style={{ outlineColor: 'rgb(1, 2, 3)' }}
                  onClick={onClick}
                >
                  <DropdownMenu.Item>Sub item</DropdownMenu.Item>
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const subContent = screen.getByTestId('sub-content');
    expect(subContent).toHaveClass('custom-class');
    expect(subContent.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(subContent);

    fireEvent.click(subContent);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger>Sub trigger</DropdownMenu.SubTrigger>
              <DropdownMenu.Portal forceMount>
                <DropdownMenu.SubContent
                  asChild
                  ref={ref}
                  data-testid="sub-content"
                  className="custom-class"
                  style={{ outlineColor: 'rgb(1, 2, 3)' }}
                  onClick={onClick}
                >
                  <article>
                    <DropdownMenu.Item>Sub item</DropdownMenu.Item>
                  </article>
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    );

    const subContent = screen.getByTestId('sub-content');
    expect(subContent.tagName).toBe('ARTICLE');
    expect(subContent).toHaveAttribute('role', 'menu');
    expect(subContent).toHaveClass('custom-class');
    expect(subContent.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(subContent);

    fireEvent.click(subContent);
    expect(onClick).toHaveBeenCalled();
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4371
describe('reopening while content is still mounted', () => {
  afterEach(cleanupModal);

  // `forceMount` keeps the content mounted after it closes, as an exit animation does.
  // Unmounting it through `contentMounted` stands in for the animation ending.
  const ReopeningMenu = (props: { modal?: boolean; contentMounted?: boolean }) => (
    <DropdownMenu.Root modal={props.modal}>
      <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
      {props.contentMounted === false ? null : (
        <DropdownMenu.Portal forceMount>
          <DropdownMenu.Content forceMount>
            <DropdownMenu.Item>First</DropdownMenu.Item>
            <DropdownMenu.Item>Second</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      )}
    </DropdownMenu.Root>
  );

  // `DismissableLayer` registers its document `pointerdown` listener in a
  // `setTimeout`, and re-registers it when the menu closes. A real exit
  // animation outlasts that tick, so wait for it before pressing again.
  async function waitForPointerDownListener() {
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
  }

  it('focuses the first item when reopened from the keyboard', async () => {
    render(<ReopeningMenu />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    const first = await waitFor(() => screen.getByText('First'));
    await waitFor(() => expect(first).toHaveFocus());

    fireEvent.keyDown(first, { key: 'ArrowDown' });
    const second = screen.getByText('Second');
    await waitFor(() => expect(second).toHaveFocus());

    fireEvent.keyDown(second, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));

    // Reopen before the content unmounts, as happens during an exit animation.
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(first).toHaveFocus());
  });

  it('focuses the first item when a non-modal menu is reopened from the keyboard', async () => {
    render(<ReopeningMenu modal={false} />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    const first = await waitFor(() => screen.getByText('First'));
    await waitFor(() => expect(first).toHaveFocus());

    fireEvent.keyDown(first, { key: 'ArrowDown' });
    const second = screen.getByText('Second');
    await waitFor(() => expect(second).toHaveFocus());

    fireEvent.keyDown(second, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));

    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    await waitFor(() => expect(first).toHaveFocus());
  });

  it('focuses the content, not an item, when reopened with the pointer', async () => {
    render(<ReopeningMenu />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    const first = await waitFor(() => screen.getByText('First'));
    const content = screen.getByRole('menu');
    await waitFor(() => expect(content).toHaveFocus());

    fireEvent.keyDown(content, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
    await waitForPointerDownListener();

    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(content).toHaveFocus());
    expect(first).not.toHaveFocus();
  });

  it('focuses the content when a non-modal menu is reopened with the pointer', async () => {
    render(<ReopeningMenu modal={false} />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    const content = await waitFor(() => screen.getByRole('menu'));
    await waitFor(() => expect(content).toHaveFocus());

    fireEvent.keyDown(content, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
    await waitForPointerDownListener();

    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(content).toHaveFocus());
  });

  it('returns focus to the trigger when the reopened menu closes after an outside interaction during the exit', async () => {
    const { rerender } = render(<ReopeningMenu modal={false} />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    const content = await waitFor(() => screen.getByRole('menu'));
    await waitFor(() => expect(content).toHaveFocus());

    fireEvent.keyDown(content, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
    await waitForPointerDownListener();

    // Interacting outside while the content is still mounted counts as an
    // outside interaction for the closing menu. Reopening has to clear
    // that, or closing the reopened menu leaves focus where it was.
    fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await waitFor(() => expect(content).toHaveFocus());

    fireEvent.keyDown(content, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
    rerender(<ReopeningMenu modal={false} contentMounted={false} />);
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await waitForPointerDownListener();
    expect(trigger).toHaveFocus();
  });
});

describe('given a DropdownMenu rendered in another window', () => {
  afterEach(cleanupModal);

  it('focuses the first item on initial keyboard open and clears keyboard mode on mouse reopen', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;

    try {
      const { unmount } = render(
        ReactDOM.createPortal(
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>{TRIGGER_TEXT}</DropdownMenu.Trigger>
            <DropdownMenu.Portal container={iframeDocument.body}>
              <DropdownMenu.Content>
                <DropdownMenu.Item>{ITEM_TEXT}</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>,
          iframeDocument.body,
        ),
      );

      const trigger = iframeDocument.querySelector('button')!;
      act(() => trigger.focus());

      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      const item = await waitFor(() => iframeDocument.querySelector('[role="menuitem"]')!);
      await waitFor(() => expect(iframeDocument.activeElement).toBe(item));

      fireEvent.keyDown(item, { key: 'Escape' });
      await waitFor(() => expect(iframeDocument.querySelector('[role="menu"]')).toBeNull());

      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
      const menu = await waitFor(() => iframeDocument.querySelector('[role="menu"]')!);
      await waitFor(() => expect(iframeDocument.activeElement).toBe(menu));

      unmount();
    } finally {
      iframe.remove();
    }
  });
});

describe('DropdownMenu inside Shadow DOM', () => {
  afterEach(cleanupModal);

  it('navigates items with ArrowDown, ArrowUp, and typeahead inside a shadow root', async () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal container={portalContainer}>
            <DropdownMenu.Content>
              <DropdownMenu.Item>Apple</DropdownMenu.Item>
              <DropdownMenu.Item>Apricot</DropdownMenu.Item>
              <DropdownMenu.Item>Banana</DropdownMenu.Item>
              <DropdownMenu.Item>Cherry</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
        { container: appRoot },
      );

      const trigger = shadowRoot.querySelector('button') as HTMLButtonElement;
      trigger.focus();

      // Opening with ArrowDown focuses the first item rather than jumping to the last
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      const items = await waitFor(() => {
        const nodes = Array.from(shadowRoot.querySelectorAll('[role="menuitem"]')) as HTMLElement[];
        expect(nodes).toHaveLength(4);
        return nodes;
      });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(items[0]));

      // ArrowDown moves to the next item
      fireEvent.keyDown(items[0]!, { key: 'ArrowDown' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(items[1]));

      // ArrowUp moves back to the first item
      fireEvent.keyDown(items[1]!, { key: 'ArrowUp' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(items[0]));

      // Typeahead cycles to the next matching item inside the shadow root
      fireEvent.keyDown(items[0]!, { key: 'a' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(items[1]));

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });
});

function cleanupModal() {
  cleanup();
  // Modal menus set this on the `body` and only restore it on close.
  document.body.style.pointerEvents = '';
}
