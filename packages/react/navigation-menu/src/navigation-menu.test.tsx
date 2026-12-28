import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';
import {
  Portal as RadixPortal,
  unstable_PortalRegistryProvider as PortalRegistryProvider,
  unstable_usePortalRegistry as usePortalRegistry,
} from '@radix-ui/react-portal';
import type { unstable_PortalRegistry as PortalRegistry } from '@radix-ui/react-portal';
import * as NavigationMenu from './navigation-menu';

const TRIGGER_TEXT = 'Item One';
const CONTENT_TEXT = 'Content One';

const NavigationMenuTest = (props: React.ComponentProps<typeof NavigationMenu.Root>) => (
  <NavigationMenu.Root {...props}>
    <NavigationMenu.List>
      <NavigationMenu.Item value="one">
        <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Viewport />
  </NavigationMenu.Root>
);

describe('aria-controls', () => {
  afterEach(cleanup);

  it('should not reference a non-existent element while closed', () => {
    render(<NavigationMenuTest />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the rendered content while open', async () => {
    render(<NavigationMenuTest defaultValue="one" />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const contentId = trigger.getAttribute('aria-controls');
    expect(contentId).toBeTruthy();
    const content = document.getElementById(contentId!);
    expect(content).not.toBeNull();
    expect(content).toContainElement(screen.getByText(CONTENT_TEXT));
  });
});

describe('NavigationMenu activationMode', () => {
  afterEach(cleanup);

  describe('"automatic" activationMode', () => {
    it('opens the item on pointer enter', async () => {
      render(<NavigationMenuTest activationMode="automatic" />);
      const trigger = screen.getByText(TRIGGER_TEXT);
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('toggles item on click', async () => {
      render(<NavigationMenuTest defaultValue="one" />);
      const trigger = screen.getByText(TRIGGER_TEXT);
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

      fireEvent.click(trigger);
      await waitFor(() => expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('"manual" activationMode', () => {
    it('does not open on pointer enter', async () => {
      render(<NavigationMenuTest activationMode="manual" />);
      const trigger = screen.getByText(TRIGGER_TEXT);

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });

      // Wait past the default open delay to catch a hover-open regression.
      await new Promise((resolve) => setTimeout(resolve, 250));
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('toggles item on click', async () => {
      render(<NavigationMenuTest activationMode="manual" />);
      const trigger = screen.getByText(TRIGGER_TEXT);
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.click(trigger);
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      fireEvent.click(trigger);
      await waitFor(() => expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });
});

const NavigationMenuTwoItemsTest = (props: React.ComponentProps<typeof NavigationMenu.Root>) => (
  <NavigationMenu.Root {...props}>
    <NavigationMenu.List>
      <NavigationMenu.Item value="one">
        <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#">Content One</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="two">
        <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#">Content Two</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Viewport />
  </NavigationMenu.Root>
);

describe('NavigationMenu open delay', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('opens the first hovered item only after delayDuration', () => {
    vi.useFakeTimers();
    render(<NavigationMenuTwoItemsTest delayDuration={200} skipDelayDuration={300} />);
    const triggerOne = screen.getByText('Trigger One');

    fireEvent.pointerEnter(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(199));
    expect(triggerOne).toHaveAttribute('data-state', 'closed');

    act(() => void vi.advanceTimersByTime(1));
    expect(triggerOne).toHaveAttribute('data-state', 'open');
  });

  it('skips the delay when moving directly to another trigger', () => {
    vi.useFakeTimers();
    render(<NavigationMenuTwoItemsTest delayDuration={200} skipDelayDuration={300} />);
    const triggerOne = screen.getByText('Trigger One');
    const triggerTwo = screen.getByText('Trigger Two');

    fireEvent.pointerEnter(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(200));
    expect(triggerOne).toHaveAttribute('data-state', 'open');

    fireEvent.pointerLeave(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerEnter(triggerTwo, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerTwo, { pointerType: 'mouse' });
    expect(triggerOne).toHaveAttribute('data-state', 'closed');
    expect(triggerTwo).toHaveAttribute('data-state', 'open');
  });

  it('skips the delay when hovering another trigger within skipDelayDuration of closing', () => {
    vi.useFakeTimers();
    render(<NavigationMenuTwoItemsTest delayDuration={200} skipDelayDuration={300} />);
    const triggerOne = screen.getByText('Trigger One');
    const triggerTwo = screen.getByText('Trigger Two');

    fireEvent.pointerEnter(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(200));
    fireEvent.pointerLeave(triggerOne, { pointerType: 'mouse' });

    // Wait out the close delay so the menu is fully closed before hovering again.
    act(() => void vi.advanceTimersByTime(150));
    expect(triggerOne).toHaveAttribute('data-state', 'closed');

    act(() => void vi.advanceTimersByTime(299));
    fireEvent.pointerEnter(triggerTwo, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerTwo, { pointerType: 'mouse' });
    expect(triggerTwo).toHaveAttribute('data-state', 'open');
  });

  it('restores the delay once skipDelayDuration has elapsed after closing', () => {
    vi.useFakeTimers();
    render(<NavigationMenuTwoItemsTest delayDuration={200} skipDelayDuration={300} />);
    const triggerOne = screen.getByText('Trigger One');
    const triggerTwo = screen.getByText('Trigger Two');

    fireEvent.pointerEnter(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(200));
    fireEvent.pointerLeave(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(150));
    expect(triggerOne).toHaveAttribute('data-state', 'closed');

    act(() => void vi.advanceTimersByTime(300));
    fireEvent.pointerEnter(triggerTwo, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerTwo, { pointerType: 'mouse' });
    expect(triggerTwo).toHaveAttribute('data-state', 'closed');

    act(() => void vi.advanceTimersByTime(200));
    expect(triggerTwo).toHaveAttribute('data-state', 'open');
  });

  it('does not skip the delay when skipDelayDuration is 0', () => {
    vi.useFakeTimers();
    render(<NavigationMenuTwoItemsTest delayDuration={200} skipDelayDuration={0} />);
    const triggerOne = screen.getByText('Trigger One');
    const triggerTwo = screen.getByText('Trigger Two');

    fireEvent.pointerEnter(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(200));
    expect(triggerOne).toHaveAttribute('data-state', 'open');

    fireEvent.pointerLeave(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerEnter(triggerTwo, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerTwo, { pointerType: 'mouse' });
    expect(triggerTwo).toHaveAttribute('data-state', 'closed');

    act(() => void vi.advanceTimersByTime(200));
    expect(triggerTwo).toHaveAttribute('data-state', 'open');
  });

  it('does not re-render when the skip delay window expires', () => {
    vi.useFakeTimers();
    let commitCount = 0;
    render(
      <React.Profiler id="navigation-menu" onRender={() => void commitCount++}>
        <NavigationMenuTwoItemsTest delayDuration={200} skipDelayDuration={300} />
      </React.Profiler>,
    );
    const triggerOne = screen.getByText('Trigger One');
    const triggerTwo = screen.getByText('Trigger Two');

    fireEvent.pointerEnter(triggerOne, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(200));
    fireEvent.pointerLeave(triggerOne, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(150));
    expect(triggerOne).toHaveAttribute('data-state', 'closed');

    const commitCountAfterClose = commitCount;
    act(() => void vi.advanceTimersByTime(300));
    expect(commitCount).toBe(commitCountAfterClose);

    // Sanity check: the window did expire, so the next hover is delayed again.
    fireEvent.pointerEnter(triggerTwo, { pointerType: 'mouse' });
    fireEvent.pointerMove(triggerTwo, { pointerType: 'mouse' });
    expect(triggerTwo).toHaveAttribute('data-state', 'closed');
  });
});

const NavigationMenuSubTest = (props: React.ComponentProps<typeof NavigationMenu.Sub>) => (
  <NavigationMenu.Sub defaultValue="one" {...props}>
    <NavigationMenu.List>
      <NavigationMenu.Item value="one">
        <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
  </NavigationMenu.Sub>
);

describe('NavigationMenuSub activationMode', () => {
  afterEach(cleanup);

  describe('"automatic" activationMode', () => {
    it('opens the item on pointer enter', async () => {
      render(
        <NavigationMenu.Root>
          <NavigationMenuSubTest activationMode="automatic" defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
  });

  describe('"manual" activationMode', () => {
    it('does not open on pointer enter', async () => {
      render(
        <NavigationMenu.Root>
          <NavigationMenuSubTest activationMode="manual" defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('opens the item on click', async () => {
      render(
        <NavigationMenu.Root>
          <NavigationMenuSubTest activationMode="manual" defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.click(trigger);
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
  });

  // `activationMode` governs pointer/focus activation, so inheritance is asserted
  // via hover behavior (open on pointer enter) rather than click.
  describe('inheritance', () => {
    it('inherits "manual" from the parent NavigationMenu', async () => {
      render(
        <NavigationMenu.Root activationMode="manual">
          <NavigationMenuSubTest defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('inherits "automatic" from the parent NavigationMenu', async () => {
      render(
        <NavigationMenu.Root activationMode="automatic">
          <NavigationMenuSubTest defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('overrides inherited "manual" with activationMode="automatic"', async () => {
      render(
        <NavigationMenu.Root activationMode="manual">
          <NavigationMenuSubTest activationMode="automatic" defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();

      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });
      await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('overrides inherited "automatic" with activationMode="manual"', async () => {
      render(
        <NavigationMenu.Root activationMode="automatic">
          <NavigationMenuSubTest activationMode="manual" defaultValue="" />
        </NavigationMenu.Root>,
      );
      const trigger = screen.getByText(TRIGGER_TEXT);

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.pointerMove(trigger, { pointerType: 'mouse' });

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  });
});

describe('NavigationMenuSub disableToggle', () => {
  afterEach(cleanup);

  it('does not close an open item when clicking its trigger by default', async () => {
    render(
      <NavigationMenu.Root>
        <NavigationMenuSubTest defaultValue="one" />
      </NavigationMenu.Root>,
    );
    const trigger = screen.getByText(TRIGGER_TEXT);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    fireEvent.click(trigger);
    expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps an open item open on click in manual mode by default', async () => {
    render(
      <NavigationMenu.Root activationMode="manual">
        <NavigationMenuSubTest defaultValue="one" />
      </NavigationMenu.Root>,
    );
    const trigger = screen.getByText(TRIGGER_TEXT);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    fireEvent.click(trigger);
    expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes an open item when clicking its trigger with disableToggle={false}', async () => {
    render(
      <NavigationMenu.Root>
        <NavigationMenuSubTest defaultValue="one" disableToggle={false} />
      </NavigationMenu.Root>,
    );
    const trigger = screen.getByText(TRIGGER_TEXT);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    fireEvent.click(trigger);
    await waitFor(() => expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes an open item on click with disableToggle={false} in manual mode', async () => {
    render(
      <NavigationMenu.Root activationMode="manual">
        <NavigationMenuSubTest defaultValue="one" disableToggle={false} />
      </NavigationMenu.Root>,
    );
    const trigger = screen.getByText(TRIGGER_TEXT);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    fireEvent.click(trigger);
    await waitFor(() => expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3963
describe('NavigationMenu ref stability', () => {
  afterEach(cleanup);

  it('keeps a stable composed ref on the root', () => {
    assertStableComposedRef((ref) => (
      <NavigationMenu.Root ref={ref}>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport />
      </NavigationMenu.Root>
    ));
  });

  // Exercises the viewport content item composed ref (`NavigationMenuViewportItem`).
  it('keeps a stable composed ref on viewport content', () => {
    assertStableComposedRef((ref) => (
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content ref={ref}>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport />
      </NavigationMenu.Root>
    ));
  });
});
// See: https://github.com/radix-ui/primitives/issues/3473
describe('focus outside', () => {
  afterEach(cleanup);

  it('should not dismiss an open menu when focus moves between elements outside the menu', async () => {
    const onValueChange = vi.fn();
    render(
      <div>
        <NavigationMenuTest defaultValue="one" onValueChange={onValueChange} />
        <button type="button" data-testid="outside">
          Outside
        </button>
      </div>,
    );
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    // Mimics an external layer (e.g. a Dialog) auto-focusing an element on open.
    // Focus never originated from within the menu, so it should stay open.
    const outside = screen.getByTestId('outside');
    outside.focus();
    fireEvent.focusIn(outside);

    expect(onValueChange).not.toHaveBeenCalledWith('');
    expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument();
  });

  it('should dismiss an open menu when focus actually leaves the menu', async () => {
    const onValueChange = vi.fn();
    render(
      <div>
        <NavigationMenuTest defaultValue="one" onValueChange={onValueChange} />
        <button type="button" data-testid="outside">
          Outside
        </button>
      </div>,
    );
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    // Focus leaving the menu content for an outside element should dismiss it.
    const link = screen.getByText(CONTENT_TEXT);
    const outside = screen.getByTestId('outside');
    fireEvent.focusIn(outside, { relatedTarget: link });

    expect(onValueChange).toHaveBeenCalledWith('');
  });
});

// See: https://github.com/radix-ui/primitives/issues/3085
describe('focus proxy', () => {
  afterEach(cleanup);

  it('should not be a tab stop when the content has nothing tabbable', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>{CONTENT_TEXT}</NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport />
      </NavigationMenu.Root>,
    );
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
    const trigger = screen.getByText(TRIGGER_TEXT);
    const nextLink = screen.getByText('Item Two');

    trigger.focus();
    await userEvent.tab();
    expect(nextLink).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(trigger).toHaveFocus();
  });

  it('should not be a tab stop when the content has nothing tabbable without a viewport', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>{CONTENT_TEXT}</NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
    const trigger = screen.getByText(TRIGGER_TEXT);
    const nextLink = screen.getByText('Item Two');

    trigger.focus();
    await userEvent.tab();
    expect(nextLink).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(trigger).toHaveFocus();
  });

  it('should move focus between the trigger and tabbable content', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport />
      </NavigationMenu.Root>,
    );
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());
    const trigger = screen.getByText(TRIGGER_TEXT);
    const contentLink = screen.getByText(CONTENT_TEXT);

    trigger.focus();
    await userEvent.tab();
    expect(contentLink).toHaveFocus();

    // Leaving the content removes its links from the tab order until it is
    // entered again through the proxy
    trigger.focus();
    await userEvent.tab();
    expect(contentLink).toHaveFocus();
  });

  it('should become a tab stop when tabbable content is added', async () => {
    const MenuWithLateLink = ({ hasLink }: { hasLink: boolean }) => (
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              {hasLink ? <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link> : null}
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport />
      </NavigationMenu.Root>
    );
    const rendered = render(<MenuWithLateLink hasLink={false} />);
    rendered.rerender(<MenuWithLateLink hasLink />);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    screen.getByText(TRIGGER_TEXT).focus();
    await userEvent.tab();
    expect(screen.getByText(CONTENT_TEXT)).toHaveFocus();
  });

  it('should become a tab stop when the content element is replaced with tabbable content', async () => {
    const MenuWithLoadingContent = ({ isLoading }: { isLoading: boolean }) => (
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content asChild>
              {isLoading ? (
                <div>Loading</div>
              ) : (
                <ul>
                  <li>
                    <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
                  </li>
                </ul>
              )}
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport />
      </NavigationMenu.Root>
    );
    const rendered = render(<MenuWithLoadingContent isLoading />);
    await waitFor(() => expect(screen.getByText('Loading')).toBeInTheDocument());
    rendered.rerender(<MenuWithLoadingContent isLoading={false} />);
    await waitFor(() => expect(screen.getByText(CONTENT_TEXT)).toBeInTheDocument());

    screen.getByText(TRIGGER_TEXT).focus();
    await userEvent.tab();
    expect(screen.getByText(CONTENT_TEXT)).toHaveFocus();
  });
});

describe('native radio groups in the content', () => {
  afterEach(cleanup);

  it('should treat a group with a checked radio as one tab stop', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <button type="button">First</button>
              <input type="radio" name="size" aria-label="a" />
              <input type="radio" name="size" aria-label="b" defaultChecked />
              <input type="radio" name="size" aria-label="c" />
              <button type="button">Last</button>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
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

  it('should leave a group with nothing checked on tab', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <button type="button">First</button>
              <input type="radio" name="size" aria-label="a" />
              <input type="radio" name="size" aria-label="b" />
              <button type="button">Last</button>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    screen.getByText('First').focus();
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'a' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByText('Last')).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('radio', { name: 'b' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByText('First')).toHaveFocus();
  });

  it('should move on from a focused radio that is not the checked one', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <button type="button">First</button>
              <input type="radio" name="size" aria-label="a" defaultChecked />
              <input type="radio" name="size" aria-label="b" />
              <button type="button">Middle</button>
              <button type="button">Last</button>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    screen.getByRole('radio', { name: 'b' }).focus();
    await userEvent.tab();
    expect(screen.getByText('Middle')).toHaveFocus();

    screen.getByRole('radio', { name: 'b' }).focus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('radio', { name: 'a' })).toHaveFocus();
  });

  it('should take unchecked radios out of the tab order once focus leaves the content', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <input type="radio" name="size" aria-label="a" />
              <input type="radio" name="size" aria-label="b" defaultChecked />
              <button type="button">Last</button>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Link href="#">Item Two</NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    screen.getByText('Last').focus();
    await userEvent.tab();

    expect(screen.getByText('Item Two')).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'a' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('radio', { name: 'b' })).toHaveAttribute('tabindex', '-1');
  });
});

describe('NavigationMenu.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <NavigationMenu.List />
      </NavigationMenu.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <NavigationMenu.List />
        </article>
      </NavigationMenu.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveAttribute('aria-label', 'Main');
    expect(root).toHaveAttribute('data-orientation', 'horizontal');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.Sub', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.Sub
          ref={ref}
          data-testid="sub"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <NavigationMenu.List />
        </NavigationMenu.Sub>
      </NavigationMenu.Root>,
    );

    const sub = screen.getByTestId('sub');
    expect(sub).toHaveClass('custom-class');
    expect(sub.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(sub);

    fireEvent.click(sub);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.Sub
          asChild
          ref={ref}
          data-testid="sub"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <NavigationMenu.List />
          </article>
        </NavigationMenu.Sub>
      </NavigationMenu.Root>,
    );

    const sub = screen.getByTestId('sub');
    expect(sub.tagName).toBe('ARTICLE');
    expect(sub).toHaveAttribute('data-orientation', 'horizontal');
    expect(sub).toHaveClass('custom-class');
    expect(sub.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(sub);

    fireEvent.click(sub);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.List', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLUListElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List
          ref={ref}
          data-testid="list"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <NavigationMenu.Item value="one" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    // The list renders an indicator track around the element it spreads onto,
    // so the props have to land on the inner `ul` rather than on the track.
    const list = screen.getByTestId('list');
    expect(list.tagName).toBe('UL');
    expect(list).toHaveClass('custom-class');
    expect(list.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(list);

    fireEvent.click(list);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLUListElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List
          asChild
          ref={ref}
          data-testid="list"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <NavigationMenu.Item value="one" />
          </article>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    expect(list.tagName).toBe('ARTICLE');
    expect(list).toHaveAttribute('data-orientation', 'horizontal');
    expect(list).toHaveClass('custom-class');
    expect(list.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(list);

    fireEvent.click(list);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.Item', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLLIElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item
            value="one"
            ref={ref}
            data-testid="item"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item.tagName).toBe('LI');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLLIElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item
            value="one"
            asChild
            ref={ref}
            data-testid="item"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <li>
              <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            </li>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item.tagName).toBe('LI');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.Trigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger
              ref={ref}
              data-testid="trigger"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Trigger
            </NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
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
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger
              asChild
              ref={ref}
              data-testid="trigger"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <button type="button">Trigger</button>
            </NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('data-state', 'closed');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.Link', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLAnchorElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Link
              href="/"
              active
              ref={ref}
              data-testid="link"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Link
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const link = screen.getByTestId('link');
    expect(link).toHaveClass('custom-class');
    expect(link.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(link);

    fireEvent.click(link);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLAnchorElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Link
              active
              asChild
              ref={ref}
              data-testid="link"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <a href="/">Link</a>
            </NavigationMenu.Link>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const link = screen.getByTestId('link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveAttribute('data-active', '');
    expect(link).toHaveClass('custom-class');
    expect(link.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(link);

    fireEvent.click(link);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.Content', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    // Open, since the content only mounts while its item is the active one. No
    // `Viewport` is rendered, so the content renders in place rather than being
    // proxied into one.
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content
              ref={ref}
              data-testid="content"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <NavigationMenu.Link href="/">Link</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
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
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content
              asChild
              ref={ref}
              data-testid="content"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>
                <NavigationMenu.Link href="/">Link</NavigationMenu.Link>
              </article>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveAttribute('data-orientation', 'horizontal');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('NavigationMenu.Indicator', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('spreads props it does not consume onto the element it renders', async () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    // The indicator portals into the track the list renders, and only mounts
    // once it has measured the trigger of the active item, hence the open root
    // and the `waitFor`.
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator
            ref={ref}
            data-testid="indicator"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator).toHaveClass('custom-class');
    // Merged with the positioning styles the indicator sets itself.
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(indicator.style.position).toBe('absolute');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', async () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator
            asChild
            ref={ref}
            data-testid="indicator"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </NavigationMenu.Indicator>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.tagName).toBe('ARTICLE');
    expect(indicator).toHaveAttribute('data-state', 'visible');
    expect(indicator).toHaveAttribute('data-orientation', 'horizontal');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('adjusts horizontal indicator position when the list scrolls', async () => {
    render(
      <NavigationMenu.Root defaultValue="two">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const triggerTwo = screen.getByText('Trigger Two');
    Object.defineProperties(triggerTwo, {
      offsetWidth: { configurable: true, value: 120 },
      offsetLeft: { configurable: true, value: 240 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('120px');
    expect(indicator.style.transform).toBe('translateX(240px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-x')).toBe(
      '240px',
    );

    list.scrollLeft = 80;
    fireEvent.scroll(list);

    expect(indicator.style.transform).toBe('translateX(160px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-x')).toBe(
      '160px',
    );

    list.scrollLeft = 140;
    fireEvent.scroll(list);

    expect(indicator.style.transform).toBe('translateX(100px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-x')).toBe(
      '100px',
    );
  });

  it('accounts for existing list scroll offset when activating a trigger', async () => {
    render(
      <NavigationMenu.Root activationMode="manual">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const triggerTwo = screen.getByText('Trigger Two');
    Object.defineProperties(triggerTwo, {
      offsetWidth: { configurable: true, value: 100 },
      offsetLeft: { configurable: true, value: 300 },
    });

    list.scrollLeft = 120;
    fireEvent.click(triggerTwo);

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.transform).toBe('translateX(180px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-x')).toBe(
      '180px',
    );
  });

  it('adjusts vertical indicator position when the list scrolls', async () => {
    render(
      <NavigationMenu.Root defaultValue="two" orientation="vertical">
        <NavigationMenu.List data-testid="list" style={{ overflowY: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const triggerTwo = screen.getByText('Trigger Two');
    Object.defineProperties(triggerTwo, {
      offsetHeight: { configurable: true, value: 48 },
      offsetTop: { configurable: true, value: 180 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.height).toBe('48px');
    expect(indicator.style.transform).toBe('translateY(180px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-y')).toBe(
      '180px',
    );

    list.scrollTop = 60;
    fireEvent.scroll(list);

    expect(indicator.style.transform).toBe('translateY(120px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-y')).toBe(
      '120px',
    );
  });

  it('adjusts horizontal indicator position when scrolling in RTL', async () => {
    render(
      <NavigationMenu.Root defaultValue="two" dir="rtl">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const triggerTwo = screen.getByText('Trigger Two');
    Object.defineProperties(triggerTwo, {
      offsetWidth: { configurable: true, value: 150 },
      offsetLeft: { configurable: true, value: -100 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.transform).toBe('translateX(-100px)');

    // In standard CSSOM RTL scrolling, scrolling left produces negative scrollLeft values.
    list.scrollLeft = -150;
    fireEvent.scroll(list);

    expect(indicator.style.transform).toBe('translateX(50px)');
    expect(indicator.style.getPropertyValue('--radix-navigation-menu-indicator-translate-x')).toBe(
      '50px',
    );
  });

  it('accounts for positioned intermediate ancestors and scroll offset', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List data-testid="list" style={{ position: 'relative', overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const indicatorTrack = list.parentElement!;
    const triggerOne = screen.getByText('Trigger One');

    Object.defineProperties(list, {
      offsetParent: { configurable: true, value: indicatorTrack },
      offsetLeft: { configurable: true, value: 20 },
      clientLeft: { configurable: true, value: 4 },
    });
    Object.defineProperties(triggerOne, {
      offsetParent: { configurable: true, value: list },
      offsetWidth: { configurable: true, value: 100 },
      offsetLeft: { configurable: true, value: 110 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.transform).toBe('translateX(134px)');

    list.scrollLeft = 34;
    fireEvent.scroll(list);

    expect(indicator.style.transform).toBe('translateX(100px)');
  });

  it('ignores scroll events from elements that do not contain the active trigger', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content" style={{ overflowY: 'auto' }}>
              <NavigationMenu.Link href="#">Content Link</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const triggerOne = screen.getByText('Trigger One');
    const content = screen.getByTestId('content');
    Object.defineProperties(triggerOne, {
      offsetWidth: { configurable: true, value: 100 },
      offsetLeft: { configurable: true, value: 80 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.transform).toBe('translateX(80px)');

    content.scrollLeft = 40;
    fireEvent.scroll(content);

    expect(indicator.style.transform).toBe('translateX(80px)');
  });

  it('removes the scroll listener when the indicator unmounts', async () => {
    const rendered = render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const indicatorTrack = list.parentElement!;
    const removeSpy = vi.spyOn(indicatorTrack, 'removeEventListener');

    await waitFor(() => expect(screen.getByTestId('indicator')).toBeInTheDocument());

    rendered.unmount();

    expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function), { capture: true });
  });

  it('clamps and hides the indicator when a nested horizontal scroller clips the active trigger', async () => {
    render(
      <NavigationMenu.Root defaultValue="products">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    // Overview occupies [0, 120]; nested scroller viewport occupies [120, 320].
    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 200 },
      scrollWidth: { configurable: true, value: 360 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 120 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('120px');
    expect(indicator.style.transform).toBe('translateX(120px)');

    // Partially clipped on the left: clamp to the visible portion [120, 180] instead of bleeding over Overview.
    scroller.scrollLeft = 60;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.width).toBe('60px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(120px)');

    // Fully scrolled past the left edge of the nested scroller: hide the indicator.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    expect(screen.queryByTestId('indicator')).not.toBeInTheDocument();

    // Scroll back into view: indicator reappears at the visible span.
    scroller.scrollLeft = 20;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.width).toBe('100px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(120px)');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.width).toBe('120px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(120px)');
  });

  it('clamps and hides the indicator when a nested vertical scroller clips the active trigger', async () => {
    render(
      <NavigationMenu.Root defaultValue="products" orientation="vertical">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowY: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    // Overview occupies [0, 48]; nested vertical scroller viewport occupies [48, 168].
    Object.defineProperties(scroller, {
      offsetTop: { configurable: true, value: 48 },
      clientTop: { configurable: true, value: 0 },
      clientHeight: { configurable: true, value: 120 },
      scrollHeight: { configurable: true, value: 240 },
    });
    Object.defineProperties(products, {
      offsetTop: { configurable: true, value: 48 },
      offsetHeight: { configurable: true, value: 48 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.height).toBe('48px');
    expect(indicator.style.transform).toBe('translateY(48px)');

    // Partially clipped on the top edge: visible span is [48, 76].
    scroller.scrollTop = 20;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.height).toBe('28px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateY(48px)');

    // Fully clipped above the nested scroller: hide indicator.
    scroller.scrollTop = 60;
    fireEvent.scroll(scroller);
    expect(screen.queryByTestId('indicator')).not.toBeInTheDocument();

    // Scrolled back into view.
    scroller.scrollTop = 0;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.height).toBe('48px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateY(48px)');
  });

  it('clamps and hides the indicator when a nested RTL scroller clips the active trigger', async () => {
    render(
      <NavigationMenu.Root defaultValue="products" dir="rtl">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    // In RTL: Overview occupies [200, 320]; nested scroller viewport occupies [0, 200].
    // Products starts at the right end of the scroller: [80, 200].
    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 0 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 200 },
      scrollWidth: { configurable: true, value: 360 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 80 },
      offsetWidth: { configurable: true, value: 120 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('120px');
    expect(indicator.style.transform).toBe('translateX(80px)');

    // Scrolling left in RTL uses negative scrollLeft, shifting Products right toward [140, 260].
    // Clamp to scroller viewport [0, 200] => [140, 200] (never overlaps Overview).
    scroller.scrollLeft = -60;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.width).toBe('60px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(140px)');

    // Fully clipped past the right edge of the scroller ([223, 343] vs [0, 200]).
    scroller.scrollLeft = -143;
    fireEvent.scroll(scroller);
    expect(screen.queryByTestId('indicator')).not.toBeInTheDocument();

    // Scrolled back into view.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    expect(screen.getByTestId('indicator').style.width).toBe('120px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(80px)');
  });

  it('does not clip the indicator for non-clipping overflow: visible ancestors', async () => {
    render(
      <NavigationMenu.Root defaultValue="two">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'visible' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const triggerTwo = screen.getByText('Trigger Two');

    Object.defineProperties(list, {
      offsetLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 150 },
      scrollWidth: { configurable: true, value: 300 },
    });
    Object.defineProperties(triggerTwo, {
      offsetLeft: { configurable: true, value: 180 },
      offsetWidth: { configurable: true, value: 120 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('120px');
    expect(indicator.style.transform).toBe('translateX(180px)');
  });

  it('clamps, hides, and restores the indicator when a nested horizontal scroller resizes without scrolling', async () => {
    class TrackingResizeObserver {
      static instances: TrackingResizeObserver[] = [];

      callback: ResizeObserverCallback;
      observed = new Set<Element>();

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        TrackingResizeObserver.instances.push(this);
      }

      observe(target: Element) {
        this.observed.add(target);
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }

      unobserve(target: Element) {
        this.observed.delete(target);
      }

      disconnect() {
        this.observed.clear();
      }

      static triggerResize(target: Element) {
        for (const instance of TrackingResizeObserver.instances) {
          if (instance.observed.has(target)) {
            instance.callback(
              [{ target } as ResizeObserverEntry],
              instance as unknown as ResizeObserver,
            );
          }
        }
      }
    }

    vi.stubGlobal('ResizeObserver', TrackingResizeObserver);

    render(
      <NavigationMenu.Root defaultValue="company">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Item value="support">
            <NavigationMenu.Trigger>Support</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const company = screen.getByText('Company');

    // Overview occupies [0, 120]; inner scroller starts at 120 with width 330 ([120, 450]);
    // Company occupies [234, 366] (width 132), followed by Support outside the scroller.
    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 330 },
      scrollWidth: { configurable: true, value: 420 },
    });
    Object.defineProperties(company, {
      offsetLeft: { configurable: true, value: 234 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('132px');
    expect(indicator.style.transform).toBe('translateX(234px)');

    // Shrink only the inner scroller from 330px to 180px ([120, 300]) without scrolling:
    // only [234, 300] (66px) of Company remains visible, so the indicator must clamp immediately.
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 180 });
    act(() => {
      TrackingResizeObserver.triggerResize(scroller);
    });
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.width).toBe('66px');
    });
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(234px)');

    // Shrink the inner scroller to 0px without scrolling: Company is fully clipped so indicator hides.
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 0 });
    act(() => {
      TrackingResizeObserver.triggerResize(scroller);
    });
    await waitFor(() => {
      expect(screen.queryByTestId('indicator')).not.toBeInTheDocument();
    });

    // Expand the inner scroller back to 330px without scrolling: indicator reappears at full width.
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 330 });
    act(() => {
      TrackingResizeObserver.triggerResize(scroller);
    });
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.width).toBe('132px');
    });
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(234px)');
  });

  it('clamps, hides, and restores the indicator when a nested vertical scroller resizes without scrolling', async () => {
    class TrackingResizeObserver {
      static instances: TrackingResizeObserver[] = [];

      callback: ResizeObserverCallback;
      observed = new Set<Element>();

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        TrackingResizeObserver.instances.push(this);
      }

      observe(target: Element) {
        this.observed.add(target);
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }

      unobserve(target: Element) {
        this.observed.delete(target);
      }

      disconnect() {
        this.observed.clear();
      }

      static triggerResize(target: Element) {
        for (const instance of TrackingResizeObserver.instances) {
          if (instance.observed.has(target)) {
            instance.callback(
              [{ target } as ResizeObserverEntry],
              instance as unknown as ResizeObserver,
            );
          }
        }
      }
    }

    vi.stubGlobal('ResizeObserver', TrackingResizeObserver);

    render(
      <NavigationMenu.Root defaultValue="company" orientation="vertical">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowY: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const company = screen.getByText('Company');

    // Overview occupies [0, 48]; vertical scroller starts at 48 with height 160 ([48, 208]);
    // Company occupies [96, 144] (height 48).
    Object.defineProperties(scroller, {
      offsetTop: { configurable: true, value: 48 },
      clientTop: { configurable: true, value: 0 },
      clientHeight: { configurable: true, value: 160 },
      scrollHeight: { configurable: true, value: 240 },
    });
    Object.defineProperties(company, {
      offsetTop: { configurable: true, value: 96 },
      offsetHeight: { configurable: true, value: 48 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.height).toBe('48px');
    expect(indicator.style.transform).toBe('translateY(96px)');

    // Shrink scroller height from 160px to 72px ([48, 120]): visible span is [96, 120] (24px).
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 72 });
    act(() => {
      TrackingResizeObserver.triggerResize(scroller);
    });
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.height).toBe('24px');
    });
    expect(screen.getByTestId('indicator').style.transform).toBe('translateY(96px)');

    // Shrink scroller height to 0px: fully clipped so indicator hides.
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 0 });
    act(() => {
      TrackingResizeObserver.triggerResize(scroller);
    });
    await waitFor(() => {
      expect(screen.queryByTestId('indicator')).not.toBeInTheDocument();
    });

    // Expand back to 160px: indicator reappears at full height.
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 160 });
    act(() => {
      TrackingResizeObserver.triggerResize(scroller);
    });
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.height).toBe('48px');
    });
    expect(screen.getByTestId('indicator').style.transform).toBe('translateY(96px)');
  });

  it('disconnects ancestor resize observers when switching active triggers and unmounting', async () => {
    class TrackingResizeObserver {
      static instances: TrackingResizeObserver[] = [];

      callback: ResizeObserverCallback;
      observed = new Set<Element>();
      disconnected = false;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        TrackingResizeObserver.instances.push(this);
      }

      observe(target: Element) {
        this.observed.add(target);
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }

      unobserve(target: Element) {
        this.observed.delete(target);
      }

      disconnect() {
        this.disconnected = true;
        this.observed.clear();
      }
    }

    vi.stubGlobal('ResizeObserver', TrackingResizeObserver);

    const rendered = render(
      <NavigationMenu.Root defaultValue="company" activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller-group">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="company">
                <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
          </div>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const overview = screen.getByText('Overview');
    const company = screen.getByText('Company');

    Object.defineProperties(overview, {
      offsetLeft: { configurable: true, value: 0 },
      offsetWidth: { configurable: true, value: 120 },
    });
    Object.defineProperties(company, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    await waitFor(() => expect(screen.getByTestId('indicator')).toBeInTheDocument());

    const scrollerObservers = TrackingResizeObserver.instances.filter((observer) =>
      observer.observed.has(scroller),
    );
    expect(scrollerObservers.length).toBeGreaterThan(0);

    // Switching to a trigger outside the nested scroller disconnects the previous observer.
    fireEvent.click(overview);
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.transform).toBe('translateX(0px)');
    });

    for (const observer of scrollerObservers) {
      expect(observer.disconnected).toBe(true);
    }
    expect(
      TrackingResizeObserver.instances.some((observer) => observer.observed.has(scroller)),
    ).toBe(false);

    // Unmounting disconnects all remaining resize observers.
    rendered.unmount();
    for (const observer of TrackingResizeObserver.instances) {
      expect(observer.disconnected).toBe(true);
      expect(observer.observed.size).toBe(0);
    }
  });

  it('positions the indicator without throwing when ResizeObserver is unavailable', async () => {
    vi.stubGlobal('ResizeObserver', undefined);

    render(
      <NavigationMenu.Root activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const triggerOne = screen.getByText('Trigger One');
    Object.defineProperties(triggerOne, {
      offsetLeft: { configurable: true, value: 50 },
      offsetWidth: { configurable: true, value: 100 },
    });

    fireEvent.click(triggerOne);

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('100px');
    expect(indicator.style.transform).toBe('translateX(50px)');
  });

  it('keeps a forceMount indicator mounted with its ref and child state when fully clipped by a nested scroller', async () => {
    const indicatorRef = React.createRef<HTMLDivElement>();
    let childMountCount = 0;

    function StatefulMarker() {
      const [count, setCount] = React.useState(0);
      React.useEffect(() => {
        childMountCount += 1;
      }, []);
      return (
        <button type="button" data-testid="stateful-marker" onClick={() => setCount((c) => c + 1)}>
          {count}
        </button>
      );
    }

    render(
      <NavigationMenu.Root defaultValue="products" activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator forceMount ref={indicatorRef} data-testid="indicator">
            <StatefulMarker />
          </NavigationMenu.Indicator>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    // Overview occupies [0, 120]; nested scroller starts at 120 with width 260 ([120, 380]);
    // Products occupies [120, 252] (width 132).
    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const initialIndicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicatorRef.current).toBe(initialIndicator);
    expect(initialIndicator).not.toHaveAttribute('forceMount');
    expect(initialIndicator.style.width).toBe('132px');
    expect(initialIndicator.style.transform).toBe('translateX(120px)');
    expect(initialIndicator.style.visibility).toBe('');
    expect(childMountCount).toBe(1);

    // Mutate child state so we can prove it is preserved across full clipping.
    fireEvent.click(screen.getByTestId('stateful-marker'));
    expect(screen.getByTestId('stateful-marker')).toHaveTextContent('1');

    // Scroll inner scroller 143px so Products (width 132) is completely clipped out of [120, 380].
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);

    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.visibility).toBe('hidden');
    });
    const clippedIndicator = screen.getByTestId('indicator');
    expect(clippedIndicator).toBe(initialIndicator);
    expect(indicatorRef.current).toBe(initialIndicator);
    expect(clippedIndicator.style.pointerEvents).toBe('none');
    expect(clippedIndicator.style.width).toBe('0px');
    expect(screen.getByTestId('stateful-marker')).toHaveTextContent('1');
    expect(childMountCount).toBe(1);

    // Scroll back into view: same DOM node, ref, and child state survive and visibility restores.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);

    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.visibility).toBe('');
    });
    const restoredIndicator = screen.getByTestId('indicator');
    expect(restoredIndicator).toBe(initialIndicator);
    expect(indicatorRef.current).toBe(initialIndicator);
    expect(restoredIndicator.style.pointerEvents).toBe('');
    expect(restoredIndicator.style.width).toBe('132px');
    expect(restoredIndicator.style.transform).toBe('translateX(120px)');
    expect(screen.getByTestId('stateful-marker')).toHaveTextContent('1');
    expect(childMountCount).toBe(1);
  });

  it('hides a forceMount asChild indicator even when the child sets inline visibility and minWidth, and restores styles when unclipped', async () => {
    const indicatorRef = React.createRef<HTMLDivElement>();
    const childRef = React.createRef<HTMLDivElement>();
    let childMountCount = 0;

    function StatefulMarker() {
      const [count, setCount] = React.useState(0);
      React.useEffect(() => {
        childMountCount += 1;
      }, []);
      return (
        <button type="button" data-testid="stateful-marker" onClick={() => setCount((c) => c + 1)}>
          {count}
        </button>
      );
    }

    render(
      <NavigationMenu.Root defaultValue="products" activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="overview">
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="company">
              <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator forceMount asChild ref={indicatorRef} data-testid="indicator">
            <div
              ref={childRef}
              style={{ visibility: 'visible', pointerEvents: 'auto', minWidth: 24 }}
            >
              <StatefulMarker />
            </div>
          </NavigationMenu.Indicator>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const initialIndicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicatorRef.current).toBe(initialIndicator);
    expect(childRef.current).toBe(initialIndicator);
    expect(initialIndicator.style.visibility).toBe('visible');
    expect(initialIndicator.style.pointerEvents).toBe('auto');
    expect(initialIndicator.style.minWidth).toBe('24px');
    expect(initialIndicator.style.width).toBe('132px');
    expect(initialIndicator.style.transform).toBe('translateX(120px)');
    expect(childMountCount).toBe(1);

    fireEvent.click(screen.getByTestId('stateful-marker'));
    expect(screen.getByTestId('stateful-marker')).toHaveTextContent('1');

    // Fully clipped: child's inline visibility/pointerEvents must not override the hidden state.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);

    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.visibility).toBe('hidden');
    });
    const clippedIndicator = screen.getByTestId('indicator');
    expect(clippedIndicator).toBe(initialIndicator);
    expect(indicatorRef.current).toBe(initialIndicator);
    expect(childRef.current).toBe(initialIndicator);
    expect(clippedIndicator.style.pointerEvents).toBe('none');
    expect(clippedIndicator.style.width).toBe('0px');
    expect(clippedIndicator.style.minWidth).toBe('24px');
    expect(screen.getByTestId('stateful-marker')).toHaveTextContent('1');
    expect(childMountCount).toBe(1);

    // Scrolled back into view: original child inline styles are restored.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);

    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.visibility).toBe('visible');
    });
    const restoredIndicator = screen.getByTestId('indicator');
    expect(restoredIndicator).toBe(initialIndicator);
    expect(indicatorRef.current).toBe(initialIndicator);
    expect(childRef.current).toBe(initialIndicator);
    expect(restoredIndicator.style.pointerEvents).toBe('auto');
    expect(restoredIndicator.style.minWidth).toBe('24px');
    expect(restoredIndicator.style.width).toBe('132px');
    expect(restoredIndicator.style.transform).toBe('translateX(120px)');
    expect(screen.getByTestId('stateful-marker')).toHaveTextContent('1');
    expect(childMountCount).toBe(1);
  });

  it('tracks dynamic child inline style updates while a forceMount asChild indicator is clipped', async () => {
    const CustomIndicator = React.forwardRef<
      HTMLDivElement,
      React.ComponentPropsWithoutRef<'div'> & {
        childVisibility?: React.CSSProperties['visibility'];
      }
    >(({ childVisibility, style, ...props }, ref) => (
      <div ref={ref} {...props} style={{ ...style, visibility: childVisibility, minWidth: 24 }} />
    ));

    function Harness({ childVisibility }: { childVisibility?: React.CSSProperties['visibility'] }) {
      return (
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <NavigationMenu.Item value="overview">
              <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
              <NavigationMenu.Item value="company">
                <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
              <CustomIndicator childVisibility={childVisibility} />
            </NavigationMenu.Indicator>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Harness childVisibility="visible" />);

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('visible');

    // Clip fully.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
    });

    // While clipped, remove child's inline visibility prop: must stay hidden now,
    // and restore to '' (not stale 'visible') when scrolled back into view.
    rerender(<Harness childVisibility={undefined} />);
    expect(indicator.style.visibility).toBe('hidden');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('');
    });

    // Clip again while child has no inline visibility, then add visibility: 'visible' while clipped.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
    });

    rerender(<Harness childVisibility="visible" />);
    expect(indicator.style.visibility).toBe('hidden');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('visible');
    });
  });

  it('hides a forceMount asChild indicator immediately when activated while already clipped', async () => {
    render(
      <NavigationMenu.Root activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
            <div style={{ visibility: 'visible', minWidth: 24 }} />
          </NavigationMenu.Indicator>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 143 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    fireEvent.click(products);

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);

    await waitFor(() => {
      expect(indicator.style.visibility).toBe('visible');
    });
    expect(indicator.style.pointerEvents).toBe('');
  });

  it('avoids calling getComputedStyle during simple horizontal scroll events', async () => {
    render(
      <NavigationMenu.Root defaultValue="two">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'auto' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two" data-testid="item-two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const itemTwo = screen.getByTestId('item-two');
    const triggerTwo = screen.getByText('Trigger Two');

    // Provide realistic layout metrics on both the list and item so neither is
    // skipped for having zero layout dimensions in jsdom.
    Object.defineProperties(list, {
      offsetLeft: { configurable: true, value: 0 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 300 },
      scrollWidth: { configurable: true, value: 600 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(itemTwo, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 120 },
      scrollWidth: { configurable: true, value: 120 },
    });
    Object.defineProperties(triggerTwo, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 120 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('120px');
    expect(indicator.style.transform).toBe('translateX(120px)');

    const getComputedStyleSpy = vi.spyOn(window, 'getComputedStyle');

    // Unclipped scroll
    list.scrollLeft = 40;
    fireEvent.scroll(list);
    expect(screen.getByTestId('indicator').style.width).toBe('120px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(80px)');

    // Partially clipped on the left edge
    list.scrollLeft = 180;
    fireEvent.scroll(list);
    expect(screen.getByTestId('indicator').style.width).toBe('60px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(0px)');

    // Zero getComputedStyle calls across scroll events while mounted.
    expect(getComputedStyleSpy).not.toHaveBeenCalled();

    // Fully clipped
    list.scrollLeft = 260;
    fireEvent.scroll(list);
    expect(screen.queryByTestId('indicator')).not.toBeInTheDocument();

    // Scrolled back into view (including scrollLeft = 0)
    list.scrollLeft = 0;
    fireEvent.scroll(list);
    expect(screen.getByTestId('indicator').style.width).toBe('120px');
    expect(screen.getByTestId('indicator').style.transform).toBe('translateX(120px)');

    // Only the remount after unhiding may call Presence's getComputedStyle(indicator),
    // never getComputedStyle on scroll ancestors (list/item).
    const ancestorStyleCalls = getComputedStyleSpy.mock.calls.filter(
      ([element]) => element === list || element === itemTwo,
    );
    expect(ancestorStyleCalls).toHaveLength(0);
  });

  it('still clips overflow: hidden ancestors when scrollLeft is 0', async () => {
    render(
      <NavigationMenu.Root defaultValue="two">
        <NavigationMenu.List data-testid="list" style={{ overflowX: 'hidden' }}>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two" data-testid="item-two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Indicator data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const itemTwo = screen.getByTestId('item-two');
    const triggerTwo = screen.getByText('Trigger Two');

    Object.defineProperties(list, {
      offsetLeft: { configurable: true, value: 0 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 180 },
      scrollWidth: { configurable: true, value: 300 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(itemTwo, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 120 },
      scrollWidth: { configurable: true, value: 120 },
    });
    Object.defineProperties(triggerTwo, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 120 },
    });

    // Trigger Two occupies [120, 240] inside overflow: hidden [0, 180] => clamped to [120, 180] (60px).
    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('60px');
    expect(indicator.style.transform).toBe('translateX(120px)');
  });

  it('preserves and restores forceMount asChild inline styles cleanly under StrictMode', async () => {
    render(
      <React.StrictMode>
        <NavigationMenu.Root activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
              <div style={{ visibility: 'visible', pointerEvents: 'auto', minWidth: 24 }} />
            </NavigationMenu.Indicator>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      </React.StrictMode>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 143 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    fireEvent.click(products);

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);

    await waitFor(() => {
      expect(indicator.style.visibility).toBe('visible');
    });
    expect(indicator.style.pointerEvents).toBe('auto');
    expect(indicator.style.minWidth).toBe('24px');
  });

  it('realigns the indicator when an inactive sibling item resizes inside a fixed-width track', async () => {
    class TrackingResizeObserver {
      static instances: TrackingResizeObserver[] = [];

      callback: ResizeObserverCallback;
      observed = new Set<Element>();

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        TrackingResizeObserver.instances.push(this);
      }

      observe(target: Element) {
        this.observed.add(target);
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }

      unobserve(target: Element) {
        this.observed.delete(target);
      }

      disconnect() {
        this.observed.clear();
      }

      static triggerResize(target: Element) {
        for (const instance of TrackingResizeObserver.instances) {
          if (instance.observed.has(target)) {
            instance.callback(
              [{ target } as ResizeObserverEntry],
              instance as unknown as ResizeObserver,
            );
          }
        }
      }
    }

    vi.stubGlobal('ResizeObserver', TrackingResizeObserver);

    function Harness({ showExtra }: { showExtra: boolean }) {
      return (
        <NavigationMenu.Root defaultValue="products">
          <NavigationMenu.List data-testid="list">
            {showExtra ? (
              <NavigationMenu.Item data-testid="extra-item" value="extra">
                <NavigationMenu.Link href="#extra">Extra</NavigationMenu.Link>
              </NavigationMenu.Item>
            ) : null}
            <NavigationMenu.Item data-testid="help-item" value="help">
              <NavigationMenu.Link href="#help">Help</NavigationMenu.Link>
            </NavigationMenu.Item>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
            <NavigationMenu.Indicator data-testid="indicator" />
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Harness showExtra={false} />);

    const helpItem = screen.getByTestId('help-item');
    const products = screen.getByText('Products');

    let productsOffsetLeft = 40;
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, get: () => productsOffsetLeft },
      offsetWidth: { configurable: true, value: 120 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('120px');
    expect(indicator.style.transform).toBe('translateX(40px)');

    // Resize only the inactive sibling item (Help) inside a fixed-width track.
    productsOffsetLeft = 100;
    act(() => {
      TrackingResizeObserver.triggerResize(helpItem);
    });
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.transform).toBe('translateX(100px)');
    });

    // Dynamically inserting a new sibling item updates observation via MutationObserver.
    rerender(<Harness showExtra={true} />);
    const extraItem = screen.getByTestId('extra-item');
    await waitFor(() => {
      expect(
        TrackingResizeObserver.instances.some((observer) => observer.observed.has(extraItem)),
      ).toBe(true);
    });

    productsOffsetLeft = 160;
    act(() => {
      TrackingResizeObserver.triggerResize(extraItem);
    });
    await waitFor(() => {
      expect(screen.getByTestId('indicator').style.transform).toBe('translateX(160px)');
    });
  });

  it('preserves caller visibility and pointerEvents props updated to clipping values while a forceMount indicator is clipped', async () => {
    function Harness({ style }: { style?: React.CSSProperties }) {
      return (
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            <NavigationMenu.Indicator forceMount data-testid="indicator" style={style} />
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Harness />);

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    // Scroll trigger fully out of view.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    // While clipped, caller explicitly sets visibility: 'hidden' and pointerEvents: 'none'.
    rerender(<Harness style={{ visibility: 'hidden', pointerEvents: 'none' }} />);
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    // Scroll back into view: caller's styles must NOT be stripped.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');

    // Clearing caller styles while unclipped removes them cleanly.
    rerender(<Harness style={undefined} />);
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    // Also verify caller style={{ visibility: 'visible', pointerEvents: 'auto' }} is hidden while clipped and restored.
    rerender(<Harness style={{ visibility: 'visible', pointerEvents: 'auto' }} />);
    expect(indicator.style.visibility).toBe('visible');
    expect(indicator.style.pointerEvents).toBe('auto');

    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('visible');
      expect(indicator.style.pointerEvents).toBe('auto');
    });
  });

  it('preserves caller visibility and pointerEvents updated to clipping values while a forceMount asChild indicator is clipped', async () => {
    function Harness({
      indicatorStyle,
      childStyle,
    }: {
      indicatorStyle?: React.CSSProperties;
      childStyle?: React.CSSProperties;
    }) {
      return (
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            <NavigationMenu.Indicator
              forceMount
              asChild
              data-testid="indicator"
              style={indicatorStyle}
            >
              <div style={{ minWidth: 24, ...childStyle }} />
            </NavigationMenu.Indicator>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Harness />);

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    // Scroll trigger out of view, then set visibility: 'hidden' and pointerEvents: 'none' on indicator prop.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    rerender(<Harness indicatorStyle={{ visibility: 'hidden', pointerEvents: 'none' }} />);

    // Scroll back: indicator's own caller styles must persist with normal priority.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');

    // Now test clearing them while clipped: must restore to '' when unclipped.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('0px');
    });
    rerender(<Harness indicatorStyle={undefined} />);

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    // Now test setting visibility: 'hidden' and pointerEvents: 'none' on the slotted child while clipped.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    rerender(<Harness childStyle={{ visibility: 'hidden', pointerEvents: 'none' }} />);

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');
  });

  it('keeps a forceMount asChild indicator hidden across child-only internal state style updates while clipped', async () => {
    let setChildStyle!: React.Dispatch<
      React.SetStateAction<{
        visibility?: React.CSSProperties['visibility'];
        pointerEvents?: React.CSSProperties['pointerEvents'];
      }>
    >;

    const StatefulAsChildIndicator = React.forwardRef<
      HTMLDivElement,
      React.ComponentPropsWithoutRef<'div'>
    >(({ style, ...props }, ref) => {
      const [childStyle, setStyle] = React.useState<{
        visibility?: React.CSSProperties['visibility'];
        pointerEvents?: React.CSSProperties['pointerEvents'];
      }>({ visibility: 'visible', pointerEvents: 'auto' });
      setChildStyle = setStyle;
      return (
        <div
          ref={ref}
          {...props}
          style={{
            ...style,
            visibility: childStyle.visibility,
            pointerEvents: childStyle.pointerEvents,
            minWidth: 24,
          }}
        />
      );
    });

    render(
      <NavigationMenu.Root defaultValue="products" activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
            <StatefulAsChildIndicator />
          </NavigationMenu.Indicator>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('visible');
    expect(indicator.style.pointerEvents).toBe('auto');

    // Clip fully.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    // Child-only re-render changes visibility from 'visible' to 'inherit' (parent does NOT re-render).
    act(() => {
      setChildStyle({ visibility: 'inherit', pointerEvents: 'auto' });
    });
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    // Scroll back: must restore child's latest 'inherit', not stale 'visible'.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('inherit');
    });
    expect(indicator.style.pointerEvents).toBe('auto');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');

    // Clip again, then perform a CSSOM-compliant normal-priority write of 'hidden'/'none'
    // (in real browsers, React's `el.style.visibility = 'hidden'` resets priority to ''
    // and notifies MutationObserver; jsdom's cssstyle only resets priority via setProperty).
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
      expect(indicator.style.getPropertyPriority('visibility')).toBe('important');
    });

    act(() => {
      indicator.style.setProperty('visibility', 'hidden');
      indicator.style.setProperty('pointer-events', 'none');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    // Scroll back: the updated normal-priority 'hidden'/'none' must be preserved instead of stale 'inherit'/'auto'.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');

    // Clip again, then child-only internal state clears visibility/pointerEvents to undefined.
    act(() => {
      setChildStyle({ visibility: 'visible', pointerEvents: 'auto' });
    });
    expect(indicator.style.visibility).toBe('visible');

    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    act(() => {
      setChildStyle({ visibility: undefined, pointerEvents: undefined });
    });
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');
  });

  it('preserves visibility and pointerEvents updates while clipped on a custom asChild component that forwards style', async () => {
    let setChildStyle!: React.Dispatch<React.SetStateAction<React.CSSProperties | undefined>>;

    const ForwardingAsChildIndicator = React.forwardRef<
      HTMLDivElement,
      React.ComponentPropsWithoutRef<'div'>
    >(({ style, ...props }, ref) => {
      const [childStyle, setStyle] = React.useState<React.CSSProperties | undefined>(undefined);
      setChildStyle = setStyle;
      return <div ref={ref} {...props} style={{ ...style, ...childStyle }} />;
    });

    function Harness({ indicatorStyle }: { indicatorStyle?: React.CSSProperties }) {
      return (
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            <NavigationMenu.Indicator
              forceMount
              asChild
              data-testid="indicator"
              style={indicatorStyle}
            >
              <ForwardingAsChildIndicator />
            </NavigationMenu.Indicator>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Harness />);

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    // Clip, then update indicator style prop to visibility: 'visible' and pointerEvents: 'auto'.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    rerender(<Harness indicatorStyle={{ visibility: 'visible', pointerEvents: 'auto' }} />);
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('visible');
    expect(indicator.style.pointerEvents).toBe('auto');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');

    // Clear indicator style, set child-only hidden/none before clipping, then clear child style
    // while clipped: unclipping must restore '' rather than stale 'hidden'/'none'.
    rerender(<Harness indicatorStyle={undefined} />);
    act(() => {
      setChildStyle({ visibility: 'hidden', pointerEvents: 'none' });
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('0px');
    });

    act(() => {
      setChildStyle(undefined);
    });
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
    });

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    // Clip again, then perform a CSSOM-compliant normal-priority write of 'hidden'/'none'
    // (in real browsers, React's `el.style.visibility = 'hidden'` resets priority to ''
    // and notifies MutationObserver; jsdom's cssstyle only resets priority via setProperty).
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
      expect(indicator.style.getPropertyPriority('visibility')).toBe('important');
    });

    act(() => {
      indicator.style.setProperty('visibility', 'hidden');
      indicator.style.setProperty('pointer-events', 'none');
    });

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');
  });

  it('handles asChild toggling, missing MutationObserver, and pre-existing !important styles safely while clipped', async () => {
    const CustomIndicator = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<'div'>>(
      ({ style, ...props }, ref) => (
        <div ref={ref} {...props} style={{ ...style, visibility: 'visible', minWidth: 24 }} />
      ),
    );

    function Harness({ useAsChild }: { useAsChild: boolean }) {
      return (
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            {useAsChild ? (
              <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
                <CustomIndicator />
              </NavigationMenu.Indicator>
            ) : (
              <NavigationMenu.Indicator
                forceMount
                data-testid="indicator"
                style={{ visibility: 'hidden' }}
              />
            )}
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    vi.stubGlobal('MutationObserver', undefined);

    const { rerender } = render(<Harness useAsChild={true} />);

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    // Let the initial ResizeObserver rAF flush without using waitFor (which relies on MutationObserver).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    const customNode = screen.getByTestId('indicator');
    // Set an explicit pre-existing !important inline style before clipping.
    customNode.style.setProperty('visibility', 'visible', 'important');
    expect(customNode.style.getPropertyPriority('visibility')).toBe('important');

    // Clip while MutationObserver is unavailable.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    expect(customNode.style.visibility).toBe('hidden');
    expect(customNode.style.pointerEvents).toBe('none');

    // Unclip: pre-existing 'visible !important' must be restored intact.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    expect(customNode.style.visibility).toBe('visible');
    expect(customNode.style.getPropertyPriority('visibility')).toBe('important');

    // Clip again, then toggle from asChild -> default indicator with caller visibility: 'hidden'.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    expect(customNode.style.visibility).toBe('hidden');

    rerender(<Harness useAsChild={false} />);
    const defaultNode = screen.getByTestId('indicator');
    expect(defaultNode.style.visibility).toBe('hidden');
    expect(defaultNode.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    expect(defaultNode.style.width).toBe('132px');
    expect(defaultNode.style.visibility).toBe('hidden');
    expect(defaultNode.style.pointerEvents).toBe('');
  });

  it('preserves ref-applied visibility and pointerEvents across clip and unclip on default, intrinsic asChild, and forwarding asChild forceMount indicators', async () => {
    const ForwardingAsChildIndicator = React.forwardRef<
      HTMLDivElement,
      React.ComponentPropsWithoutRef<'div'>
    >(({ style, ...props }, ref) => <div ref={ref} {...props} style={{ ...style }} />);

    for (const variant of ['default', 'intrinsic-asChild', 'forwarding-asChild'] as const) {
      const indicatorRef = React.createRef<HTMLDivElement>();
      const rendered = render(
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            {variant === 'default' ? (
              <NavigationMenu.Indicator forceMount ref={indicatorRef} data-testid="indicator" />
            ) : variant === 'intrinsic-asChild' ? (
              <NavigationMenu.Indicator
                forceMount
                asChild
                ref={indicatorRef}
                data-testid="indicator"
              >
                <div />
              </NavigationMenu.Indicator>
            ) : (
              <NavigationMenu.Indicator
                forceMount
                asChild
                ref={indicatorRef}
                data-testid="indicator"
              >
                <ForwardingAsChildIndicator />
              </NavigationMenu.Indicator>
            )}
          </NavigationMenu.List>
        </NavigationMenu.Root>,
      );

      const scroller = screen.getByTestId('scroller');
      const products = screen.getByText('Products');

      Object.defineProperties(scroller, {
        offsetLeft: { configurable: true, value: 120 },
        clientLeft: { configurable: true, value: 0 },
        clientWidth: { configurable: true, value: 260 },
        scrollWidth: { configurable: true, value: 420 },
        scrollLeft: { configurable: true, writable: true, value: 0 },
      });
      Object.defineProperties(products, {
        offsetLeft: { configurable: true, value: 120 },
        offsetWidth: { configurable: true, value: 132 },
      });

      const indicator = await waitFor(() => screen.getByTestId('indicator'));
      expect(indicatorRef.current).toBe(indicator);

      // Apply visibility: hidden and pointer-events: none ONLY through the ref (not via style prop).
      indicator.style.visibility = 'hidden';
      indicator.style.pointerEvents = 'none';

      // Clip fully, then unclip: ref-applied inline styles must NOT be erased.
      scroller.scrollLeft = 143;
      fireEvent.scroll(scroller);
      await waitFor(() => {
        expect(indicator.style.width).toBe('0px');
      });
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');

      scroller.scrollLeft = 0;
      fireEvent.scroll(scroller);
      await waitFor(() => {
        expect(indicator.style.width).toBe('132px');
      });
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');
      expect(indicator.style.getPropertyPriority('visibility')).toBe('');
      expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');

      // Also verify ref-applied !important values and non-hidden values ('visible'/'auto') survive clip -> unclip.
      indicator.style.setProperty('visibility', 'hidden', 'important');
      indicator.style.setProperty('pointer-events', 'auto', 'important');

      scroller.scrollLeft = 143;
      fireEvent.scroll(scroller);
      await waitFor(() => {
        expect(indicator.style.width).toBe('0px');
      });
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.pointerEvents).toBe('none');

      scroller.scrollLeft = 0;
      fireEvent.scroll(scroller);
      await waitFor(() => {
        expect(indicator.style.width).toBe('132px');
      });
      expect(indicator.style.visibility).toBe('hidden');
      expect(indicator.style.getPropertyPriority('visibility')).toBe('important');
      expect(indicator.style.pointerEvents).toBe('auto');
      expect(indicator.style.getPropertyPriority('pointer-events')).toBe('important');

      rendered.unmount();
    }
  });

  it('preserves callback-ref inline styles applied on initial mount when a forceMount indicator is already clipped', async () => {
    render(
      <NavigationMenu.Root activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator
            forceMount
            data-testid="indicator"
            ref={(node) => {
              if (node) {
                node.style.visibility = 'hidden';
                node.style.pointerEvents = 'none';
              }
            }}
          />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 143 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    fireEvent.click(products);

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(indicator.style.width).toBe('132px');
    });
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(indicator.style.getPropertyPriority('visibility')).toBe('');
    expect(indicator.style.getPropertyPriority('pointer-events')).toBe('');
  });

  it('hides and observes a replaced root DOM node under forceMount asChild while already clipped', async () => {
    let replaceNode!: React.Dispatch<React.SetStateAction<number>>;
    let setChildVisibility!: React.Dispatch<
      React.SetStateAction<React.CSSProperties['visibility']>
    >;

    const ReplaceableAsChildIndicator = React.forwardRef<
      HTMLDivElement,
      React.ComponentPropsWithoutRef<'div'>
    >(({ style, ...props }, ref) => {
      const [nodeKey, setNodeKey] = React.useState(0);
      const [visibility, setVisibility] =
        React.useState<React.CSSProperties['visibility']>('visible');
      replaceNode = setNodeKey;
      setChildVisibility = setVisibility;
      return (
        <div
          key={nodeKey}
          ref={ref}
          {...props}
          data-node-key={nodeKey}
          style={{ ...style, visibility, pointerEvents: 'auto', minWidth: 24 }}
        />
      );
    });

    render(
      <NavigationMenu.Root defaultValue="products" activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
            <ReplaceableAsChildIndicator />
          </NavigationMenu.Indicator>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const firstNode = await waitFor(() => screen.getByTestId('indicator'));
    expect(firstNode).toHaveAttribute('data-node-key', '0');
    expect(firstNode.style.visibility).toBe('visible');
    expect(firstNode.style.pointerEvents).toBe('auto');

    // Clip fully.
    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(firstNode.style.visibility).toBe('hidden');
      expect(firstNode.style.pointerEvents).toBe('none');
    });

    // Replace the root DOM node inside the custom asChild component while clipped
    // (without the parent NavigationMenu re-rendering).
    act(() => {
      replaceNode(1);
    });

    const secondNode = screen.getByTestId('indicator');
    expect(secondNode).not.toBe(firstNode);
    expect(secondNode).toHaveAttribute('data-node-key', '1');
    expect(secondNode.style.visibility).toBe('hidden');
    expect(secondNode.style.pointerEvents).toBe('none');
    // The old detached node's observer must be disconnected and its style restored.
    expect(firstNode.style.visibility).toBe('visible');
    expect(firstNode.style.pointerEvents).toBe('auto');
    firstNode.style.visibility = 'collapse';
    await Promise.resolve();
    expect(firstNode.style.visibility).toBe('collapse');

    // A style update on the replaced node while still clipped must keep it hidden and update its backup.
    act(() => {
      setChildVisibility('inherit');
    });
    await waitFor(() => {
      expect(secondNode.style.visibility).toBe('hidden');
      expect(secondNode.style.pointerEvents).toBe('none');
    });

    // Unclip: the replaced node restores its latest inline styles cleanly.
    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(secondNode.style.visibility).toBe('inherit');
    });
    expect(secondNode.style.pointerEvents).toBe('auto');
    expect(secondNode.style.minWidth).toBe('24px');
    expect(secondNode.style.getPropertyPriority('visibility')).toBe('');
    expect(secondNode.style.getPropertyPriority('pointer-events')).toBe('');
  });

  it('hides a replaced intrinsic asChild DOM node while clipped and preserves its ref-applied styles on unclip', async () => {
    function Harness({ nodeKey }: { nodeKey: number }) {
      return (
        <NavigationMenu.Root defaultValue="products" activationMode="manual">
          <NavigationMenu.List data-testid="list">
            <div data-testid="scroller" style={{ overflowX: 'auto' }}>
              <NavigationMenu.Item value="products">
                <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </div>
            <NavigationMenu.Indicator forceMount asChild data-testid="indicator">
              <div
                key={nodeKey}
                data-node-key={nodeKey}
                ref={(node) => {
                  if (node && nodeKey === 1) {
                    node.style.visibility = 'hidden';
                    node.style.pointerEvents = 'none';
                  }
                }}
                style={nodeKey === 0 ? { visibility: 'visible', pointerEvents: 'auto' } : undefined}
              />
            </NavigationMenu.Indicator>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Harness nodeKey={0} />);

    const scroller = screen.getByTestId('scroller');
    const products = screen.getByText('Products');

    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const firstNode = await waitFor(() => screen.getByTestId('indicator'));
    expect(firstNode.style.visibility).toBe('visible');

    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(firstNode.style.visibility).toBe('hidden');
      expect(firstNode.style.pointerEvents).toBe('none');
    });

    rerender(<Harness nodeKey={1} />);
    const secondNode = screen.getByTestId('indicator');
    expect(secondNode).not.toBe(firstNode);
    expect(secondNode.style.visibility).toBe('hidden');
    expect(secondNode.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => {
      expect(secondNode.style.width).toBe('132px');
    });
    expect(secondNode.style.visibility).toBe('hidden');
    expect(secondNode.style.pointerEvents).toBe('none');
  });

  it('avoids calling getComputedStyle on scroll ancestors during forceMount clip and unclip scroll cycles', async () => {
    render(
      <NavigationMenu.Root defaultValue="products" activationMode="manual">
        <NavigationMenu.List data-testid="list">
          <div data-testid="scroller" style={{ overflowX: 'auto' }}>
            <NavigationMenu.Item value="products" data-testid="item-products">
              <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </div>
          <NavigationMenu.Indicator forceMount data-testid="indicator" />
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const list = screen.getByTestId('list');
    const scroller = screen.getByTestId('scroller');
    const itemProducts = screen.getByTestId('item-products');
    const products = screen.getByText('Products');

    Object.defineProperties(list, {
      offsetLeft: { configurable: true, value: 0 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 420 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(scroller, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 260 },
      scrollWidth: { configurable: true, value: 420 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });
    Object.defineProperties(itemProducts, {
      offsetLeft: { configurable: true, value: 120 },
      clientLeft: { configurable: true, value: 0 },
      clientWidth: { configurable: true, value: 132 },
      scrollWidth: { configurable: true, value: 132 },
    });
    Object.defineProperties(products, {
      offsetLeft: { configurable: true, value: 120 },
      offsetWidth: { configurable: true, value: 132 },
    });

    const indicator = await waitFor(() => screen.getByTestId('indicator'));
    expect(indicator.style.width).toBe('132px');

    const getComputedStyleSpy = vi.spyOn(window, 'getComputedStyle');

    scroller.scrollLeft = 60;
    fireEvent.scroll(scroller);
    expect(indicator.style.width).toBe('72px');

    scroller.scrollLeft = 143;
    fireEvent.scroll(scroller);
    expect(indicator.style.visibility).toBe('hidden');
    expect(indicator.style.pointerEvents).toBe('none');

    scroller.scrollLeft = 0;
    fireEvent.scroll(scroller);
    expect(indicator.style.width).toBe('132px');
    expect(indicator.style.visibility).toBe('');
    expect(indicator.style.pointerEvents).toBe('');

    expect(getComputedStyleSpy).not.toHaveBeenCalled();
  });
});

describe('NavigationMenu.Viewport', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    // Open, since the viewport only mounts while a menu is active.
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="/">Link</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport
          ref={ref}
          data-testid="viewport"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </NavigationMenu.Root>,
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
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="/">Link</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport asChild>
          <section
            ref={ref}
            data-testid="viewport"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </NavigationMenu.Viewport>
      </NavigationMenu.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport.tagName).toBe('SECTION');
    expect(viewport).toHaveAttribute('data-state', 'open');
    expect(viewport).toHaveAttribute('data-orientation', 'horizontal');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });

  it('renders the active content inside the child element when `asChild` is set', () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="/">Link</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Viewport asChild>
          <section data-testid="viewport">
            <span data-testid="decoration" />
          </section>
        </NavigationMenu.Viewport>
      </NavigationMenu.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport).toContainElement(screen.getByTestId('decoration'));
    expect(viewport).toContainElement(screen.getByRole('link', { name: 'Link' }));
  });

  describe('trigger position', () => {
    function mockLayout(offsetLeft: number, offsetParent: Element | null = document.body) {
      vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(offsetLeft);
      vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(offsetParent);
    }

    const getLeft = () =>
      screen.getByTestId('viewport').style.getPropertyValue('--radix-navigation-menu-trigger-left');

    const Menu = (props: React.ComponentProps<typeof NavigationMenu.Root>) => (
      <NavigationMenu.Root {...props}>
        <NavigationMenu.Viewport forceMount data-testid="viewport" />
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    );

    it('is set in a menu that is open on mount', () => {
      mockLayout(40);
      render(<Menu defaultValue="one" />);
      expect(getLeft()).toBe('40px');
    });

    it('stays while the viewport is hidden, and changes when the same item opens again', () => {
      mockLayout(40);
      const { rerender } = render(<Menu value="one" />);

      mockLayout(0, null);
      rerender(<Menu value="" />);
      fireEvent.scroll(screen.getByTestId('list'));
      expect(getLeft()).toBe('40px');

      mockLayout(90);
      rerender(<Menu value="one" />);
      expect(getLeft()).toBe('90px');
    });

    it('changes with the direction', () => {
      mockLayout(40);
      const { rerender } = render(<Menu value="one" dir="ltr" />);

      mockLayout(90);
      rerender(<Menu value="one" dir="rtl" />);
      expect(getLeft()).toBe('90px');
    });

    it('exposes left, top, width, and height variables and updates when the list scrolls', () => {
      vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
      vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(40);
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(12);
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(110);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(36);

      render(<Menu value="one" />);

      const viewport = screen.getByTestId('viewport');
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-left')).toBe('40px');
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-top')).toBe('12px');
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-width')).toBe(
        '110px',
      );
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-height')).toBe(
        '36px',
      );

      const list = screen.getByTestId('list');
      Object.defineProperty(list, 'scrollLeft', { value: 15, configurable: true });
      fireEvent.scroll(list);

      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-left')).toBe('25px');
    });

    it('does not observe resizes or scroll while a forceMount viewport is closed', () => {
      const observedElements = new Set<Element>();
      const OriginalResizeObserver = globalThis.ResizeObserver;
      class TrackingResizeObserver {
        observe = vi.fn((target: Element) => {
          observedElements.add(target);
        });
        unobserve = vi.fn((target: Element) => {
          observedElements.delete(target);
        });
        disconnect = vi.fn(() => {
          observedElements.clear();
        });
      }
      vi.stubGlobal('ResizeObserver', TrackingResizeObserver);

      try {
        mockLayout(40);
        const { rerender } = render(<Menu value="" />);
        expect(observedElements.size).toBe(0);

        rerender(<Menu value="one" />);
        expect(observedElements.size).toBeGreaterThan(0);
        expect(getLeft()).toBe('40px');

        rerender(<Menu value="" />);
        expect(observedElements.size).toBe(0);

        mockLayout(120);
        fireEvent.scroll(screen.getByTestId('list'));
        expect(getLeft()).toBe('40px');
      } finally {
        vi.stubGlobal('ResizeObserver', OriginalResizeObserver);
      }
    });

    it('sets trigger position for a position: fixed viewport and updates on window scroll', async () => {
      let triggerRect = {
        left: 120,
        top: 48,
        width: 90,
        height: 32,
        right: 210,
        bottom: 80,
        x: 120,
        y: 48,
        toJSON: () => {},
      };

      render(
        <NavigationMenu.Root value="one">
          <NavigationMenu.Viewport
            forceMount
            data-testid="viewport"
            style={{ position: 'fixed' }}
          />
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>,
      );

      const trigger = screen.getByRole('button', { name: 'Trigger' });
      const viewport = screen.getByTestId('viewport');
      vi.spyOn(trigger, 'offsetParent', 'get').mockReturnValue(document.body);
      vi.spyOn(viewport, 'offsetParent', 'get').mockReturnValue(null);
      vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(() => triggerRect);

      // Re-trigger measurement after setting up mocks on the mounted nodes
      fireEvent.scroll(window);

      await waitFor(() => {
        expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-left')).toBe(
          '120px',
        );
      });
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-top')).toBe('48px');
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-width')).toBe('90px');
      expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-height')).toBe(
        '32px',
      );

      triggerRect = { ...triggerRect, top: 18, bottom: 50, y: 18 };
      fireEvent.scroll(window);

      await waitFor(() => {
        expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-top')).toBe('18px');
      });
    });

    it('computes trigger position relative to the container for a portaled viewport', async () => {
      const portalContainer = document.createElement('div');
      portalContainer.style.position = 'relative';
      document.body.appendChild(portalContainer);

      try {
        const PortaledMenu = ({ value }: { value: string }) => (
          <NavigationMenu.Root value={value}>
            <NavigationMenu.List>
              <NavigationMenu.Item value="one">
                <NavigationMenu.Trigger>Trigger</NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            {ReactDOM.createPortal(
              <NavigationMenu.Viewport
                forceMount
                data-testid="viewport"
                style={{ position: 'absolute' }}
              />,
              portalContainer,
            )}
          </NavigationMenu.Root>
        );

        const { rerender } = render(<PortaledMenu value="" />);

        const trigger = screen.getByRole('button', { name: 'Trigger' });
        const viewport = screen.getByTestId('viewport');
        vi.spyOn(trigger, 'offsetParent', 'get').mockReturnValue(document.body);
        vi.spyOn(viewport, 'offsetParent', 'get').mockReturnValue(portalContainer);
        vi.spyOn(portalContainer, 'clientLeft', 'get').mockReturnValue(2);
        vi.spyOn(portalContainer, 'clientTop', 'get').mockReturnValue(3);
        vi.spyOn(portalContainer, 'getBoundingClientRect').mockReturnValue({
          left: 20,
          top: 10,
          width: 400,
          height: 300,
          right: 420,
          bottom: 310,
          x: 20,
          y: 10,
          toJSON: () => {},
        });
        vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
          left: 100,
          top: 50,
          width: 80,
          height: 30,
          right: 180,
          bottom: 80,
          x: 100,
          y: 50,
          toJSON: () => {},
        });

        rerender(<PortaledMenu value="one" />);

        expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-left')).toBe(
          '78px',
        );
        expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-top')).toBe('37px');
        expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-width')).toBe(
          '80px',
        );
        expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-height')).toBe(
          '30px',
        );

        Object.defineProperty(portalContainer, 'scrollLeft', { value: 12, configurable: true });
        Object.defineProperty(portalContainer, 'scrollTop', { value: 25, configurable: true });
        fireEvent.scroll(portalContainer);

        await waitFor(() => {
          expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-left')).toBe(
            '90px',
          );
          expect(viewport.style.getPropertyValue('--radix-navigation-menu-trigger-top')).toBe(
            '62px',
          );
        });
      } finally {
        portalContainer.remove();
      }
    });
  });
});

describe('NavigationMenu.Portal', () => {
  afterEach(cleanup);

  it('portals Content into document.body by default only when open', async () => {
    render(
      <div data-testid="wrapper">
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
              <NavigationMenu.Portal>
                <NavigationMenu.Content data-testid="content">
                  <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Portal>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      </div>,
    );

    expect(screen.queryByTestId('content')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    const content = await screen.findByTestId('content');
    expect(content.parentElement).toBe(document.body);
    expect(screen.getByTestId('wrapper')).not.toContainElement(content);
    expect(content).toContainElement(screen.getByText(CONTENT_TEXT));
  });

  it('portals Content into a custom container', () => {
    const portalContainer = document.createElement('div');
    document.body.appendChild(portalContainer);

    try {
      render(
        <NavigationMenu.Root defaultValue="one">
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
              <NavigationMenu.Portal container={portalContainer}>
                <NavigationMenu.Content data-testid="content">
                  <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Portal>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>,
      );

      const content = screen.getByTestId('content');
      expect(portalContainer).toContainElement(content);
      expect(content.parentElement).toBe(portalContainer);
    } finally {
      portalContainer.remove();
    }
  });

  it('only portals the active item Content when multiple items use Portal', () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content data-testid="content-one">
                <NavigationMenu.Link href="#">Content One</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content data-testid="content-two">
                <NavigationMenu.Link href="#">Content Two</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    expect(screen.getByTestId('content-one')).toBeInTheDocument();
    expect(screen.queryByTestId('content-two')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Trigger Two'));
    expect(screen.queryByTestId('content-one')).not.toBeInTheDocument();
    expect(screen.getByTestId('content-two')).toBeInTheDocument();
  });

  it('keeps Content mounted when forceMount is set on Portal', () => {
    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Portal forceMount>
              <NavigationMenu.Content data-testid="content">
                <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toBeInTheDocument();
    expect(content).toHaveAttribute('data-state', 'closed');
    expect(content.parentElement).toBe(document.body);
  });

  it('portals Viewport into a custom container and switches between items', async () => {
    const portalContainer = document.createElement('div');
    document.body.appendChild(portalContainer);

    try {
      render(
        <div data-testid="wrapper">
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item value="one">
                <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#">Content One</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
              <NavigationMenu.Item value="two">
                <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#">Content Two</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal container={portalContainer}>
              <div data-testid="viewport-position">
                <NavigationMenu.Viewport data-testid="viewport" />
              </div>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        </div>,
      );

      expect(screen.queryByTestId('viewport-position')).not.toBeInTheDocument();

      fireEvent.click(screen.getByText('Trigger One'));
      const viewport = await screen.findByTestId('viewport');
      expect(portalContainer).toContainElement(viewport);
      expect(screen.getByTestId('wrapper')).not.toContainElement(viewport);
      await waitFor(() => expect(viewport).toContainElement(screen.getByText('Content One')));

      fireEvent.click(screen.getByText('Trigger Two'));
      await waitFor(() => expect(viewport).toContainElement(screen.getByText('Content Two')));
      expect(screen.queryByText('Content One')).not.toBeInTheDocument();
    } finally {
      portalContainer.remove();
    }
  });

  it('keeps Viewport mounted when forceMount is set on Portal', () => {
    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal forceMount>
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Portal>
      </NavigationMenu.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport).toBeInTheDocument();
    expect(viewport).toHaveAttribute('data-state', 'closed');
    expect(viewport.parentElement).toBe(document.body);
  });

  it('renders aria-owns referencing portaled Content when open without Viewport', () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content data-testid="content">
                <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const content = screen.getByTestId('content');
    const owner = document.querySelector(`[aria-owns="${content.id}"]`);
    expect(owner).not.toBeNull();
  });

  it('dismisses when focus leaves portaled Content to outside, and stays open for internal or unrelated focus', async () => {
    const onValueChange = vi.fn();
    render(
      <div>
        <NavigationMenu.Root defaultValue="one" onValueChange={onValueChange}>
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
              <NavigationMenu.Portal>
                <NavigationMenu.Content data-testid="content">
                  <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Portal>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
        <button type="button" data-testid="outside">
          Outside
        </button>
      </div>,
    );

    const trigger = screen.getByText(TRIGGER_TEXT);
    const link = screen.getByText(CONTENT_TEXT);
    const outside = screen.getByTestId('outside');

    // Focus originating outside the menu should not dismiss it (#3473)
    outside.focus();
    fireEvent.focusIn(outside);
    expect(screen.getByTestId('content')).toBeInTheDocument();

    // Moving focus between portaled content and trigger should keep the menu open
    link.focus();
    fireEvent.focusIn(trigger, { relatedTarget: link });
    expect(screen.getByTestId('content')).toBeInTheDocument();

    // Moving focus from portaled content to outside should dismiss the menu
    link.focus();
    outside.focus();
    fireEvent.focusIn(outside, { relatedTarget: link });
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith(''));
    expect(screen.queryByTestId('content')).not.toBeInTheDocument();
  });

  it('dismisses on Escape and returns focus to trigger from portaled Content', async () => {
    const user = userEvent.setup();
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content data-testid="content">
                <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const trigger = screen.getByText(TRIGGER_TEXT);
    const link = screen.getByText(CONTENT_TEXT);
    link.focus();
    expect(link).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('content')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('supports Tab navigation between trigger and portaled Content', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <NavigationMenu.Root defaultValue="one">
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
              <NavigationMenu.Portal>
                <NavigationMenu.Content data-testid="content">
                  <NavigationMenu.Link href="#first">First Link</NavigationMenu.Link>
                  <NavigationMenu.Link href="#second">Second Link</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Portal>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
        <button type="button">After</button>
      </div>,
    );

    const trigger = screen.getByText(TRIGGER_TEXT);
    trigger.focus();

    await user.tab();
    expect(screen.getByText('First Link')).toHaveFocus();

    await user.tab();
    expect(screen.getByText('Second Link')).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByText('First Link')).toHaveFocus();

    // Tabbing past the last link moves focus to the focus proxy so the browser
    // can continue tabbing to elements after the trigger
    await user.tab();
    expect(screen.getByText('Second Link')).toHaveFocus();
    fireEvent.keyDown(screen.getByText('Second Link'), { key: 'Tab' });
    const proxy = trigger.nextElementSibling as HTMLElement;
    expect(proxy).toHaveFocus();
  });

  it('dismisses root menu when clicking a Link inside a portaled Sub Content', async () => {
    render(
      <NavigationMenu.Root defaultValue="root">
        <NavigationMenu.List>
          <NavigationMenu.Item value="root">
            <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Portal>
                        <NavigationMenu.Content data-testid="sub-content">
                          <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                        </NavigationMenu.Content>
                      </NavigationMenu.Portal>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const subLink = screen.getByText('Sub Link');
    expect(screen.getByTestId('sub-content')).toBeInTheDocument();

    fireEvent.click(subLink);
    await waitFor(() => expect(screen.queryByTestId('root-content')).not.toBeInTheDocument());
    expect(screen.queryByTestId('sub-content')).not.toBeInTheDocument();
  });

  it('focuses the active root trigger when dismissing from a portaled Sub Content alongside an inactive forceMounted root Content', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>Trigger One</NavigationMenu.Trigger>
            <NavigationMenu.Portal forceMount>
              <NavigationMenu.Content data-testid="root-content-one">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Portal>
                        <NavigationMenu.Content data-testid="sub-content">
                          <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                        </NavigationMenu.Content>
                      </NavigationMenu.Portal>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="two">
            <NavigationMenu.Trigger>Trigger Two</NavigationMenu.Trigger>
            <NavigationMenu.Portal forceMount>
              <NavigationMenu.Content data-testid="root-content-two">
                <NavigationMenu.Link href="#two">Link Two</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const subLink = screen.getByText('Sub Link');
    subLink.focus();
    fireEvent.click(subLink);

    await waitFor(() =>
      expect(screen.getByTestId('root-content-one')).toHaveAttribute('data-state', 'closed'),
    );
    expect(screen.queryByTestId('sub-content')).not.toBeInTheDocument();
    expect(screen.getByText('Trigger One')).toHaveFocus();
  });

  it('continues dismissing root menu after a portaled Sub Content replaces its asChild element', async () => {
    function Example({ elementType }: { elementType: 'div' | 'section' }) {
      const Element = elementType;
      return (
        <NavigationMenu.Root defaultValue="root">
          <NavigationMenu.List>
            <NavigationMenu.Item value="root">
              <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Portal>
                        <NavigationMenu.Content asChild>
                          <Element data-testid="sub-content">
                            <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                          </Element>
                        </NavigationMenu.Content>
                      </NavigationMenu.Portal>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      );
    }

    const { rerender } = render(<Example elementType="div" />);
    expect(screen.getByTestId('sub-content').tagName).toBe('DIV');

    rerender(<Example elementType="section" />);
    expect(screen.getByTestId('sub-content').tagName).toBe('SECTION');

    fireEvent.click(screen.getByText('Sub Link'));
    await waitFor(() => expect(screen.queryByTestId('root-content')).not.toBeInTheDocument());
  });

  it('does not leak parent Portal forceMount into nested Sub Content panels', () => {
    render(
      <NavigationMenu.Root defaultValue="root">
        <NavigationMenu.List>
          <NavigationMenu.Item value="root">
            <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Portal forceMount>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub-one">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub-one">
                      <NavigationMenu.Trigger>Sub One</NavigationMenu.Trigger>
                      <NavigationMenu.Content data-testid="sub-content-one">
                        <NavigationMenu.Link href="#sub-one">Sub Link One</NavigationMenu.Link>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                    <NavigationMenu.Item value="sub-two">
                      <NavigationMenu.Trigger>Sub Two</NavigationMenu.Trigger>
                      <NavigationMenu.Content data-testid="sub-content-two">
                        <NavigationMenu.Link href="#sub-two">Sub Link Two</NavigationMenu.Link>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    expect(screen.getByTestId('root-content')).toBeInTheDocument();
    expect(screen.getByTestId('sub-content-one')).toBeInTheDocument();
    expect(screen.queryByTestId('sub-content-two')).not.toBeInTheDocument();
  });

  it('preserves exit animation when Viewport is wrapped in a positioning container inside Portal', async () => {
    const originalGetComputedStyle = window.getComputedStyle;
    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((element: Element, pseudoElement?: string | null) => {
        const styles = originalGetComputedStyle(element, pseudoElement);
        if (element.getAttribute('data-testid') === 'viewport') {
          return new Proxy(styles, {
            get(target, prop) {
              if (prop === 'animationName') {
                return element.getAttribute('data-state') === 'closed' ? 'scaleOut' : 'scaleIn';
              }
              const value = Reflect.get(target, prop, target);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
        }
        return styles;
      });

    try {
      render(
        <NavigationMenu.Root defaultValue="one">
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <div data-testid="wrapper">
              <NavigationMenu.Viewport data-testid="viewport" />
            </div>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>,
      );

      const viewport = await screen.findByTestId('viewport');
      expect(screen.getByTestId('wrapper')).toBeInTheDocument();
      expect(viewport).toHaveAttribute('data-state', 'open');

      fireEvent.keyDown(document.body, { key: 'Escape' });

      // Wrapper and viewport must stay mounted while viewport exit animation runs
      await waitFor(() => expect(viewport).toHaveAttribute('data-state', 'closed'));
      expect(screen.getByTestId('wrapper')).toBeInTheDocument();
      expect(viewport).toBeInTheDocument();

      // Unmount both once viewport exit animation finishes
      const animationEndEvent = new Event('animationend', { bubbles: true });
      Object.defineProperty(animationEndEvent, 'animationName', { value: 'scaleOut' });
      fireEvent(viewport, animationEndEvent);

      await waitFor(() => expect(screen.queryByTestId('viewport')).not.toBeInTheDocument());
      expect(screen.queryByTestId('wrapper')).not.toBeInTheDocument();
    } finally {
      getComputedStyleSpy.mockRestore();
    }
  });

  it('unmounts an un-forceMounted Portal after dismissal even when Content or Viewport sets forceMount', async () => {
    const { unmount } = render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content forceMount data-testid="content">
                <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    expect(screen.queryByTestId('content')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(await screen.findByTestId('content')).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('content')).not.toBeInTheDocument());

    unmount();

    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content forceMount>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <div data-testid="wrapper">
            <NavigationMenu.Viewport forceMount data-testid="viewport" />
          </div>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>,
    );

    expect(screen.queryByTestId('viewport')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(await screen.findByTestId('viewport')).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('viewport')).not.toBeInTheDocument());
    expect(screen.queryByTestId('wrapper')).not.toBeInTheDocument();
  });

  it('hides a portaled Sub Content when a forceMounted root Content is closed', async () => {
    render(
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="root">
            <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Portal forceMount>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Portal>
                        <NavigationMenu.Content data-testid="sub-content">
                          <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                        </NavigationMenu.Content>
                      </NavigationMenu.Portal>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    expect(screen.getByTestId('root-content')).toHaveAttribute('data-state', 'closed');
    expect(screen.queryByTestId('sub-content')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Root Trigger'));
    expect(await screen.findByTestId('sub-content')).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('sub-content')).not.toBeInTheDocument());
  });

  it('closes a portaled Sub Content when its parent root Content is animating out', async () => {
    const originalGetComputedStyle = window.getComputedStyle;
    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((element: Element, pseudoElement?: string | null) => {
        const styles = originalGetComputedStyle(element, pseudoElement);
        if (element.getAttribute('data-testid') === 'root-content') {
          return new Proxy(styles, {
            get(target, prop) {
              if (prop === 'animationName') {
                return element.getAttribute('data-state') === 'closed' ? 'fadeOut' : 'fadeIn';
              }
              const value = Reflect.get(target, prop, target);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
        }
        return styles;
      });

    try {
      render(
        <NavigationMenu.Root defaultValue="root">
          <NavigationMenu.List>
            <NavigationMenu.Item value="root">
              <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Portal>
                        <NavigationMenu.Content data-testid="sub-content">
                          <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                        </NavigationMenu.Content>
                      </NavigationMenu.Portal>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>,
      );

      const rootContent = screen.getByTestId('root-content');
      expect(screen.getByTestId('sub-content')).toBeInTheDocument();

      fireEvent.keyDown(document.body, { key: 'Escape' });

      // Root stays mounted while animating out, but the portaled submenu unmounts immediately
      await waitFor(() => expect(rootContent).toHaveAttribute('data-state', 'closed'));
      expect(rootContent).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByTestId('sub-content')).not.toBeInTheDocument());
    } finally {
      getComputedStyleSpy.mockRestore();
    }
  });

  it('keeps portaled Content mounted in Viewport while Viewport exit animation runs', async () => {
    const originalGetComputedStyle = window.getComputedStyle;
    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((element: Element, pseudoElement?: string | null) => {
        const styles = originalGetComputedStyle(element, pseudoElement);
        if (element.getAttribute('data-testid') === 'viewport') {
          return new Proxy(styles, {
            get(target, prop) {
              if (prop === 'animationName') {
                return element.getAttribute('data-state') === 'closed' ? 'scaleOut' : 'scaleIn';
              }
              const value = Reflect.get(target, prop, target);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
        }
        return styles;
      });

    try {
      render(
        <NavigationMenu.Root defaultValue="one">
          <NavigationMenu.List>
            <NavigationMenu.Item value="one">
              <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
              <NavigationMenu.Portal>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Portal>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Root>,
      );

      const viewport = await screen.findByTestId('viewport');
      await waitFor(() => expect(viewport).toContainElement(screen.getByText(CONTENT_TEXT)));

      fireEvent.keyDown(document.body, { key: 'Escape' });

      await waitFor(() => expect(viewport).toHaveAttribute('data-state', 'closed'));
      expect(viewport).toContainElement(screen.getByText(CONTENT_TEXT));

      const animationEndEvent = new Event('animationend', { bubbles: true });
      Object.defineProperty(animationEndEvent, 'animationName', { value: 'scaleOut' });
      fireEvent(viewport, animationEndEvent);

      await waitFor(() => expect(screen.queryByTestId('viewport')).not.toBeInTheDocument());
    } finally {
      getComputedStyleSpy.mockRestore();
    }
  });

  it('calls onValueChange once when dismissing from an inline Sub nested inside a portaled Sub', () => {
    const onValueChange = vi.fn();

    render(
      <NavigationMenu.Root value="root" onValueChange={onValueChange}>
        <NavigationMenu.List>
          <NavigationMenu.Item value="root">
            <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Sub defaultValue="outer-sub">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="outer-sub">
                    <NavigationMenu.Trigger>Outer Sub</NavigationMenu.Trigger>
                    <NavigationMenu.Portal>
                      <NavigationMenu.Content>
                        <NavigationMenu.Sub defaultValue="inner-sub">
                          <NavigationMenu.List>
                            <NavigationMenu.Item value="inner-sub">
                              <NavigationMenu.Trigger>Inner Sub</NavigationMenu.Trigger>
                              <NavigationMenu.Content>
                                <NavigationMenu.Link href="#deep">Deep Link</NavigationMenu.Link>
                              </NavigationMenu.Content>
                            </NavigationMenu.Item>
                          </NavigationMenu.List>
                        </NavigationMenu.Sub>
                      </NavigationMenu.Content>
                    </NavigationMenu.Portal>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
              </NavigationMenu.Sub>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    fireEvent.click(screen.getByText('Deep Link'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('');
  });

  it('preserves dir="rtl" on a portaled Viewport', async () => {
    render(
      <NavigationMenu.Root defaultValue="one" dir="rtl">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Portal>
      </NavigationMenu.Root>,
    );

    const viewport = await screen.findByTestId('viewport');
    expect(viewport).toHaveAttribute('dir', 'rtl');
  });

  it('sets pointer-events: none on exiting portaled Sub Content and Viewport when parent closes', async () => {
    const originalGetComputedStyle = window.getComputedStyle;
    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((element: Element, pseudoElement?: string | null) => {
        const styles = originalGetComputedStyle(element, pseudoElement);
        const testId = element.getAttribute('data-testid');
        if (testId === 'root-content' || testId === 'sub-content' || testId === 'sub-viewport') {
          return new Proxy(styles, {
            get(target, prop) {
              if (prop === 'animationName') {
                return element.getAttribute('data-state') === 'closed' ? 'fadeOut' : 'fadeIn';
              }
              const value = Reflect.get(target, prop, target);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
        }
        return styles;
      });

    try {
      const { unmount } = render(
        <NavigationMenu.Root defaultValue="root">
          <NavigationMenu.List>
            <NavigationMenu.Item value="root">
              <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Portal>
                        <NavigationMenu.Content data-testid="sub-content">
                          <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                        </NavigationMenu.Content>
                      </NavigationMenu.Portal>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>,
      );

      const subContent = screen.getByTestId('sub-content');
      expect(subContent).toHaveAttribute('data-state', 'open');
      expect(subContent.style.pointerEvents).toBe('');

      fireEvent.keyDown(document.body, { key: 'Escape' });

      await waitFor(() => expect(subContent).toHaveAttribute('data-state', 'closed'));
      expect(subContent.style.pointerEvents).toBe('none');

      unmount();

      render(
        <NavigationMenu.Root defaultValue="root">
          <NavigationMenu.List>
            <NavigationMenu.Item value="root">
              <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
              <NavigationMenu.Content data-testid="root-content">
                <NavigationMenu.Sub defaultValue="sub">
                  <NavigationMenu.List>
                    <NavigationMenu.Item value="sub">
                      <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                      <NavigationMenu.Content>
                        <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                      </NavigationMenu.Content>
                    </NavigationMenu.Item>
                  </NavigationMenu.List>
                  <NavigationMenu.Portal>
                    <NavigationMenu.Viewport data-testid="sub-viewport" />
                  </NavigationMenu.Portal>
                </NavigationMenu.Sub>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>,
      );

      const subViewport = await screen.findByTestId('sub-viewport');
      expect(subViewport).toHaveAttribute('data-state', 'open');
      expect(subViewport.style.pointerEvents).toBe('');

      fireEvent.keyDown(document.body, { key: 'Escape' });

      await waitFor(() => expect(subViewport).toHaveAttribute('data-state', 'closed'));
      expect(subViewport.style.pointerEvents).toBe('none');
    } finally {
      getComputedStyleSpy.mockRestore();
    }
  });

  it('closes an open panel when an unrelated Radix portal inside the same nav takes focus', async () => {
    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#one">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <RadixPortal>
          <button type="button">Popover Action</button>
        </RadixPortal>
      </NavigationMenu.Root>,
    );

    const contentLink = screen.getByText(CONTENT_TEXT);
    const popoverButton = screen.getByText('Popover Action');

    act(() => {
      contentLink.focus();
    });
    expect(contentLink).toHaveFocus();

    act(() => {
      popoverButton.focus();
    });
    expect(popoverButton).toHaveFocus();

    await waitFor(() => expect(screen.queryByText(CONTENT_TEXT)).not.toBeInTheDocument());
  });

  it('registers portaled Content with an intervening PortalRegistryProvider (e.g. modal Dialog)', () => {
    let interveningRegistry: PortalRegistry | undefined;

    function InterveningLayer({ children }: { children: React.ReactNode }) {
      const registry = usePortalRegistry();
      interveningRegistry = registry;
      return <PortalRegistryProvider registry={registry}>{children}</PortalRegistryProvider>;
    }

    render(
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <InterveningLayer>
              <NavigationMenu.Portal>
                <NavigationMenu.Content data-testid="portaled-content">
                  <NavigationMenu.Link href="#one">{CONTENT_TEXT}</NavigationMenu.Link>
                </NavigationMenu.Content>
              </NavigationMenu.Portal>
            </InterveningLayer>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const portaledContent = screen.getByTestId('portaled-content');
    expect(interveningRegistry?.elements.has(portaledContent)).toBe(true);
  });

  it('portals a Sub Viewport using the Sub value rather than the parent Item value', async () => {
    render(
      <NavigationMenu.Root defaultValue="root">
        <NavigationMenu.List>
          <NavigationMenu.Item value="root">
            <NavigationMenu.Trigger>Root Trigger</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Sub defaultValue="sub">
                <NavigationMenu.List>
                  <NavigationMenu.Item value="sub">
                    <NavigationMenu.Trigger>Sub Trigger</NavigationMenu.Trigger>
                    <NavigationMenu.Content>
                      <NavigationMenu.Link href="#sub">Sub Link</NavigationMenu.Link>
                    </NavigationMenu.Content>
                  </NavigationMenu.Item>
                </NavigationMenu.List>
                <NavigationMenu.Portal>
                  <NavigationMenu.Viewport data-testid="sub-viewport" />
                </NavigationMenu.Portal>
              </NavigationMenu.Sub>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>,
    );

    const subViewport = await screen.findByTestId('sub-viewport');
    expect(subViewport.parentElement).toBe(document.body);
    await waitFor(() => expect(subViewport).toContainElement(screen.getByText('Sub Link')));
  });

  it('maintains a stable composed ref on portaled Content and Viewport', () => {
    assertStableComposedRef((ref) => (
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Portal>
              <NavigationMenu.Content ref={ref}>
                <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Portal>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    ));

    assertStableComposedRef((ref) => (
      <NavigationMenu.Root defaultValue="one">
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger>{TRIGGER_TEXT}</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">{CONTENT_TEXT}</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Viewport ref={ref} />
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ));
  });
});
