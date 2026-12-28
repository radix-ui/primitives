import * as React from 'react';
import userEvent from '@testing-library/user-event';
import type { RenderResult } from '@testing-library/react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import * as Popover from './popover';

const TRIGGER_TEXT = 'Open';
const CONTENT_TEXT = 'Content';

const PopoverTest = (props: React.ComponentProps<typeof Popover.Root>) => (
  <Popover.Root {...props}>
    <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Content>{CONTENT_TEXT}</Popover.Content>
    </Popover.Portal>
  </Popover.Root>
);

describe('aria-controls', () => {
  let rendered: RenderResult;

  afterEach(cleanup);

  it('should not reference a non-existent element while closed', () => {
    rendered = render(<PopoverTest />);
    const trigger = rendered.getByText(TRIGGER_TEXT);
    // Content is unmounted while closed, so the trigger must not point at it.
    expect(rendered.queryByText(CONTENT_TEXT)).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the rendered content while open', () => {
    rendered = render(<PopoverTest />);
    const trigger = rendered.getByText(TRIGGER_TEXT);
    fireEvent.click(trigger);
    const content = rendered.getByText(CONTENT_TEXT);
    expect(content.id).toBeTruthy();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });

  it('should not reference the content before it is open', () => {
    rendered = render(<PopoverTest />);
    const trigger = rendered.getByText(TRIGGER_TEXT);
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the content when it is open', () => {
    rendered = render(<PopoverTest />);
    const trigger = rendered.getByText(TRIGGER_TEXT);

    fireEvent.click(trigger);

    const contentId = rendered.getByText(CONTENT_TEXT).id;
    expect(trigger).toHaveAttribute('aria-controls', contentId);
  });

  it('should stop referencing the content once it closes', () => {
    rendered = render(<PopoverTest defaultOpen />);
    const trigger = rendered.getByText(TRIGGER_TEXT);

    fireEvent.click(trigger);

    expect(trigger).not.toHaveAttribute('aria-controls');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4246
describe('reopening while animating out', () => {
  const CLOSE_TEXT = 'Close';
  const OUTSIDE_TEXT = 'Outside';

  afterEach(cleanup);

  async function waitForDocumentPointerDownListener() {
    // `DismissableLayer` registers its `pointerdown` listener in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
  }

  function firePointerMouseClick(target: Element) {
    fireEvent.pointerDown(target, { pointerType: 'mouse' });
    fireEvent.mouseDown(target);
    fireEvent.pointerUp(target, { pointerType: 'mouse' });
    fireEvent.mouseUp(target);
    fireEvent.click(target);
  }

  // `forceMount` keeps the content mounted after it closes, as an exit animation does.
  const AnimatingPopover = ({ animatingOut }: { animatingOut: boolean }) => (
    <>
      <Popover.Root defaultOpen>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal forceMount={animatingOut ? true : undefined}>
          <Popover.Content forceMount={animatingOut ? true : undefined}>
            <Popover.Close>{CLOSE_TEXT}</Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <button type="button">{OUTSIDE_TEXT}</button>
    </>
  );

  it('should focus the trigger on close after the trigger reopened it', async () => {
    const { rerender } = render(<AnimatingPopover animatingOut />);
    await waitForDocumentPointerDownListener();
    const trigger = screen.getByText(TRIGGER_TEXT);

    fireEvent.click(screen.getByText(CLOSE_TEXT));
    firePointerMouseClick(trigger);
    await waitForDocumentPointerDownListener();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByText(CLOSE_TEXT));
    rerender(<AnimatingPopover animatingOut={false} />);
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(trigger).toHaveFocus();
  });

  it('should focus the trigger on close after an outside click closed it before it reopened', async () => {
    const { rerender } = render(<AnimatingPopover animatingOut />);
    await waitForDocumentPointerDownListener();
    const trigger = screen.getByText(TRIGGER_TEXT);

    firePointerMouseClick(screen.getByText(OUTSIDE_TEXT));
    await waitForDocumentPointerDownListener();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    await waitForDocumentPointerDownListener();

    fireEvent.click(screen.getByText(CLOSE_TEXT));
    rerender(<AnimatingPopover animatingOut={false} />);
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(trigger).toHaveFocus();
  });

  it('should leave focus where the outside click moved it', async () => {
    render(<AnimatingPopover animatingOut={false} />);
    await waitForDocumentPointerDownListener();
    const trigger = screen.getByText(TRIGGER_TEXT);
    const outside = screen.getByText(OUTSIDE_TEXT);

    firePointerMouseClick(outside);
    act(() => outside.focus());
    await waitForDocumentPointerDownListener();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(outside).toHaveFocus();
  });

  it('should close when focus moves outside after an outside click closed it before it reopened', async () => {
    const { rerender } = render(<AnimatingPopover animatingOut />);
    await waitForDocumentPointerDownListener();
    const trigger = screen.getByText(TRIGGER_TEXT);
    const outside = screen.getByText(OUTSIDE_TEXT);

    firePointerMouseClick(outside);
    await waitForDocumentPointerDownListener();
    fireEvent.click(trigger);
    await waitForDocumentPointerDownListener();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    act(() => outside.focus());

    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    rerender(<AnimatingPopover animatingOut={false} />);
    // `FocusScope` moves focus on unmount in a `setTimeout`.
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(outside).toHaveFocus();
  });
});

describe('Title and Description', () => {
  afterEach(cleanup);

  const TITLE_TEXT = 'Title';
  const DESCRIPTION_TEXT = 'Description';

  const openContent = (rendered: RenderResult) => {
    fireEvent.click(rendered.getByText(TRIGGER_TEXT));
    return rendered.getByRole('dialog');
  };

  it('should not reference a title or description when none are rendered', () => {
    const rendered = render(<PopoverTest />);
    const content = openContent(rendered);
    expect(content).not.toHaveAttribute('aria-labelledby');
    expect(content).not.toHaveAttribute('aria-describedby');
  });

  it('should label the content via aria-labelledby when a Title is rendered', () => {
    const rendered = render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>{TITLE_TEXT}</Popover.Title>
            {CONTENT_TEXT}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const content = openContent(rendered);
    const title = rendered.getByText(TITLE_TEXT);
    expect(title.id).toBeTruthy();
    expect(content).toHaveAttribute('aria-labelledby', title.id);
    expect(content).not.toHaveAttribute('aria-describedby');
  });

  it('should describe the content via aria-describedby when a Description is rendered', () => {
    const rendered = render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Description>{DESCRIPTION_TEXT}</Popover.Description>
            {CONTENT_TEXT}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const content = openContent(rendered);
    const description = rendered.getByText(DESCRIPTION_TEXT);
    expect(description.id).toBeTruthy();
    expect(content).toHaveAttribute('aria-describedby', description.id);
    expect(content).not.toHaveAttribute('aria-labelledby');
  });

  it('should reference both Title and Description when rendered together', () => {
    const rendered = render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>{TITLE_TEXT}</Popover.Title>
            <Popover.Description>{DESCRIPTION_TEXT}</Popover.Description>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const content = openContent(rendered);
    expect(content).toHaveAttribute('aria-labelledby', rendered.getByText(TITLE_TEXT).id);
    expect(content).toHaveAttribute('aria-describedby', rendered.getByText(DESCRIPTION_TEXT).id);
  });

  it('should reference a Title and Description with custom ids', () => {
    const rendered = render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title id="custom-title">{TITLE_TEXT}</Popover.Title>
            <Popover.Description id="custom-description">{DESCRIPTION_TEXT}</Popover.Description>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const content = openContent(rendered);
    expect(rendered.getByText(TITLE_TEXT)).toHaveAttribute('id', 'custom-title');
    expect(content).toHaveAttribute('aria-labelledby', 'custom-title');
    expect(rendered.getByText(DESCRIPTION_TEXT)).toHaveAttribute('id', 'custom-description');
    expect(content).toHaveAttribute('aria-describedby', 'custom-description');
  });

  it('should reference the ids of Title and Description children when `asChild` is set', () => {
    const rendered = render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title asChild>
              <h3 id="child-title">{TITLE_TEXT}</h3>
            </Popover.Title>
            <Popover.Description asChild>
              <div id="child-description">{DESCRIPTION_TEXT}</div>
            </Popover.Description>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const content = openContent(rendered);
    expect(rendered.getByText(TITLE_TEXT)).toHaveAttribute('id', 'child-title');
    expect(content).toHaveAttribute('aria-labelledby', 'child-title');
    expect(rendered.getByText(DESCRIPTION_TEXT)).toHaveAttribute('id', 'child-description');
    expect(content).toHaveAttribute('aria-describedby', 'child-description');
  });

  it('should reference every rendered Description with unique ids', () => {
    const rendered = render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Description>First description</Popover.Description>
            <Popover.Description>Second description</Popover.Description>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const content = openContent(rendered);
    const firstDescription = rendered.getByText('First description');
    const secondDescription = rendered.getByText('Second description');
    expect(firstDescription.id).not.toBe(secondDescription.id);
    expect(content).toHaveAttribute(
      'aria-describedby',
      `${firstDescription.id} ${secondDescription.id}`,
    );
  });

  it('should stop referencing a Title and Description once they unmount', () => {
    const Test = ({ showText }: { showText: boolean }) => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            {showText ? <Popover.Title>{TITLE_TEXT}</Popover.Title> : null}
            {showText ? <Popover.Description>{DESCRIPTION_TEXT}</Popover.Description> : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
    const rendered = render(<Test showText />);
    const content = rendered.getByRole('dialog');
    expect(content).toHaveAttribute('aria-labelledby');
    expect(content).toHaveAttribute('aria-describedby');

    rendered.rerender(<Test showText={false} />);
    expect(content).not.toHaveAttribute('aria-labelledby');
    expect(content).not.toHaveAttribute('aria-describedby');
  });
});

describe('given a Popover with `asChild` on the Content', () => {
  afterEach(cleanupModal);

  // Regression test for https://github.com/radix-ui/primitives/issues/4077
  it.each([{ modal: true }, { modal: false }])(
    'forwards content props and the ref to the child (modal: $modal)',
    ({ modal }) => {
      const contentRef = React.createRef<HTMLDivElement>();
      const onClick = vi.fn();

      render(
        <Popover.Root defaultOpen modal={modal}>
          <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content asChild className="content" onClick={onClick} ref={contentRef}>
              <article data-testid="content">{CONTENT_TEXT}</article>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>,
      );

      const content = screen.getByTestId('content');
      expect(content.tagName).toBe('ARTICLE');
      expect(content).toHaveAttribute('role', 'dialog');
      expect(content).toHaveAttribute('data-state', 'open');
      expect(content).toHaveClass('content');
      expect(contentRef.current).toBe(content);

      fireEvent.click(content);
      expect(onClick).toHaveBeenCalledTimes(1);
    },
  );
});

describe('given a closed Popover', () => {
  afterEach(cleanupModal);

  it('positions the content against the trigger once it opens', async () => {
    render(<PopoverTest />);
    await act(async () => {});
    const trigger = screen.getByText(TRIGGER_TEXT);
    const getBoundingClientRect = vi.spyOn(trigger, 'getBoundingClientRect');

    fireEvent.click(trigger);
    await act(async () => {});

    expect(screen.getByText(CONTENT_TEXT)).toBeVisible();
    expect(getBoundingClientRect).toHaveBeenCalled();
  });

  it('positions the content against a custom anchor once it opens', async () => {
    render(
      <Popover.Root>
        <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Anchor>Anchor</Popover.Anchor>
        <Popover.Portal>
          <Popover.Content>{CONTENT_TEXT}</Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});
    const getBoundingClientRect = vi.spyOn(screen.getByText('Anchor'), 'getBoundingClientRect');

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    await act(async () => {});

    expect(screen.getByText(CONTENT_TEXT)).toBeVisible();
    expect(getBoundingClientRect).toHaveBeenCalled();
  });
});

describe('given a modal Popover containing a nested Popover', () => {
  afterEach(cleanupModal);

  // Regression test for https://github.com/radix-ui/primitives/issues/4380
  it('does not hide the nested Popover when both open in the same update', async () => {
    render(
      <Popover.Root defaultOpen modal>
        <Popover.Trigger>outer trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content data-testid="outer-content">
            <Popover.Root open>
              <Popover.Anchor>inner anchor</Popover.Anchor>
              <Popover.Portal>
                <Popover.Content data-testid="inner-content">inner</Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});

    expect(screen.getByTestId('inner-content').closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByTestId('outer-content').closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByText('outer trigger').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('does not warn about a nested Popover rendered into another document', async () => {
    const consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {});
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;

    const { unmount } = render(
      <Popover.Root defaultOpen modal>
        <Popover.Trigger>outer trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Root open>
              <Popover.Anchor>inner anchor</Popover.Anchor>
              <Popover.Portal container={iframeBody}>
                <Popover.Content data-testid="inner-content">inner</Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});

    expect(iframeBody.querySelector('[data-testid="inner-content"]')).not.toBeNull();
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

  // Regression tests for https://github.com/radix-ui/primitives/issues/4383
  it('keeps the nested Popover open and focused when both open in the same update', async () => {
    const onInnerOpenChange = vi.fn();

    function App() {
      const [open, setOpen] = React.useState(false);
      const [innerOpen, setInnerOpen] = React.useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setInnerOpen(true);
            }}
          >
            open both
          </button>
          <Popover.Root open={open} onOpenChange={setOpen} modal>
            <Popover.Anchor>outer anchor</Popover.Anchor>
            <Popover.Portal>
              <Popover.Content>
                <button type="button">outer action</button>
                <Popover.Root
                  open={innerOpen}
                  onOpenChange={(nextOpen) => {
                    onInnerOpenChange(nextOpen);
                    setInnerOpen(nextOpen);
                  }}
                >
                  <Popover.Anchor>inner anchor</Popover.Anchor>
                  <Popover.Portal>
                    <Popover.Content>
                      <button type="button">inner action</button>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </>
      );
    }

    render(<App />);
    fireEvent.click(screen.getByText('open both'));
    await act(async () => {});

    expect(onInnerOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText('inner action')).toHaveFocus();
  });

  it('traps focus in a nested modal Popover when both open in the same update', async () => {
    render(
      <Popover.Root defaultOpen modal>
        <Popover.Anchor>outer anchor</Popover.Anchor>
        <Popover.Portal>
          <Popover.Content>
            <button type="button">outer action</button>
            <Popover.Root open modal>
              <Popover.Anchor>inner anchor</Popover.Anchor>
              <Popover.Portal>
                <Popover.Content>
                  <button type="button">inner action</button>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});

    expect(screen.getByText('inner action')).toHaveFocus();
    act(() => screen.getByText('outer action').focus());
    expect(screen.getByText('inner action')).toHaveFocus();
  });

  it('keeps focus trapped in the modal Popover when a nested modal Popover opening with it prevents auto-focus', async () => {
    render(
      <>
        <button type="button">outside</button>
        <Popover.Root defaultOpen modal>
          <Popover.Anchor>outer anchor</Popover.Anchor>
          <Popover.Portal>
            <Popover.Content>
              <button type="button">outer first</button>
              <button type="button">outer last</button>
              <Popover.Root open modal>
                <Popover.Anchor>inner anchor</Popover.Anchor>
                <Popover.Portal>
                  <Popover.Content onOpenAutoFocus={(event) => event.preventDefault()}>
                    <button type="button">inner action</button>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </>,
    );
    await act(async () => {});
    expect(screen.getByText('outer first')).toHaveFocus();

    const outerFirst = screen.getByText('outer first');
    fireEvent.keyDown(outerFirst, { key: 'Tab', shiftKey: true });

    expect(screen.getByText('outer last')).toHaveFocus();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4384
  it('exposes a nested Popover that opens later into an external container', async () => {
    const portalHost = document.createElement('div');
    document.body.append(portalHost);

    render(
      <Popover.Root defaultOpen modal>
        <Popover.Anchor>outer anchor</Popover.Anchor>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Root>
              <Popover.Trigger>inner trigger</Popover.Trigger>
              <Popover.Portal container={portalHost}>
                <Popover.Content data-testid="inner-content">inner</Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});
    expect(portalHost).toHaveAttribute('aria-hidden', 'true');

    fireEvent.click(screen.getByText('inner trigger'));
    await act(async () => {});

    expect(screen.getByTestId('inner-content').closest('[aria-hidden="true"]')).toBeNull();

    portalHost.remove();
  });
});

describe('given a Popover with a custom anchor', () => {
  afterEach(() => {
    cleanupModal();
    vi.restoreAllMocks();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3659
  it('positions the content against an anchor rendered before the trigger', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'anchor') {
          return DOMRect.fromRect({ x: 100, y: 50, width: 40, height: 20 });
        }
        if (this.dataset.testid === 'trigger') {
          return DOMRect.fromRect({ x: 300, y: 200, width: 60, height: 30 });
        }
        return DOMRect.fromRect();
      },
    );
    render(
      <Popover.Root>
        <Popover.Anchor data-testid="anchor">Anchor</Popover.Anchor>
        <Popover.Trigger data-testid="trigger">{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content avoidCollisions={false}>{CONTENT_TEXT}</Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});

    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    await act(async () => {});

    const wrapper = document.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]');
    expect(wrapper?.style.transform).toBe('translate(120px, 70px)');
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3659
  it('positions the content against an anchor rendered before the trigger when open by default', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'anchor') {
          return DOMRect.fromRect({ x: 100, y: 50, width: 40, height: 20 });
        }
        if (this.dataset.testid === 'trigger') {
          return DOMRect.fromRect({ x: 300, y: 200, width: 60, height: 30 });
        }
        return DOMRect.fromRect();
      },
    );
    render(
      <Popover.Root defaultOpen>
        <Popover.Anchor data-testid="anchor">Anchor</Popover.Anchor>
        <Popover.Trigger data-testid="trigger">{TRIGGER_TEXT}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content avoidCollisions={false}>{CONTENT_TEXT}</Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    await act(async () => {});

    const wrapper = document.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]');
    expect(wrapper?.style.transform).toBe('translate(120px, 70px)');
  });

  it('moves the content back to the trigger when the anchor unmounts', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'anchor') {
          return DOMRect.fromRect({ x: 100, y: 50, width: 40, height: 20 });
        }
        if (this.dataset.testid === 'trigger') {
          return DOMRect.fromRect({ x: 300, y: 200, width: 60, height: 30 });
        }
        return DOMRect.fromRect();
      },
    );
    function Test() {
      const [hasAnchor, setHasAnchor] = React.useState(true);
      return (
        <Popover.Root defaultOpen>
          {hasAnchor ? <Popover.Anchor data-testid="anchor">Anchor</Popover.Anchor> : null}
          <Popover.Trigger data-testid="trigger">{TRIGGER_TEXT}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content avoidCollisions={false}>
              {CONTENT_TEXT}
              <button onClick={() => setHasAnchor(false)}>remove anchor</button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      );
    }
    render(<Test />);
    await act(async () => {});
    const wrapper = document.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]');
    expect(wrapper?.style.transform).toBe('translate(120px, 70px)');

    await act(async () => {
      fireEvent.click(screen.getByText('remove anchor'));
    });
    await act(async () => {});

    expect(wrapper?.style.transform).toBe('translate(330px, 230px)');
  });
});

describe('Popover.Anchor', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root>
        <Popover.Anchor
          ref={ref}
          data-testid="anchor"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Popover.Root>,
    );

    const anchor = screen.getByTestId('anchor');
    expect(anchor).toHaveClass('custom-class');
    expect(anchor.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(anchor);

    fireEvent.click(anchor);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root>
        <Popover.Anchor
          asChild
          ref={ref}
          data-testid="anchor"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </Popover.Anchor>
      </Popover.Root>,
    );

    const anchor = screen.getByTestId('anchor');
    expect(anchor.tagName).toBe('ARTICLE');
    expect(anchor).toHaveClass('custom-class');
    expect(anchor.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(anchor);

    fireEvent.click(anchor);
    expect(onClick).toHaveBeenCalled();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4331
  it('keeps a `virtualRef` anchor after an `<Activity>` hide and show', async () => {
    const virtualAnchor = {
      getBoundingClientRect: () => DOMRect.fromRect({ x: 280, y: 200, width: 160, height: 40 }),
    };

    function Test({ mode }: { mode: 'visible' | 'hidden' }) {
      const virtualRef = React.useRef(virtualAnchor);
      return (
        <React.Activity mode={mode}>
          <Popover.Root>
            <Popover.Trigger>{TRIGGER_TEXT}</Popover.Trigger>
            <Popover.Anchor virtualRef={virtualRef} />
            <Popover.Portal>
              <Popover.Content>{CONTENT_TEXT}</Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </React.Activity>
      );
    }

    const rendered = render(<Test mode="visible" />);
    rendered.rerender(<Test mode="hidden" />);
    rendered.rerender(<Test mode="visible" />);

    fireEvent.click(screen.getByText(TRIGGER_TEXT));

    await waitFor(() =>
      expect(
        document.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]')?.style.transform,
      ).toBe('translate(280px, 200px)'),
    );
  });
});

describe('Popover.Trigger', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root>
        <Popover.Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Open
        </Popover.Trigger>
      </Popover.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    // Composed with the trigger's own click handler rather than replaced by it.
    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });

  // With no custom anchor the trigger is also wrapped in a slotted `Popper.Anchor`, so the props
  // have to survive two nested `Slot`s.
  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root>
        <Popover.Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">Open</button>
        </Popover.Trigger>
      </Popover.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('data-state', 'closed');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Popover.Content', () => {
  afterEach(cleanupModal);

  it('loops focus in a non-modal popover by default', async () => {
    render(
      <div>
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Content>
            <button>First</button>
            <button>Last</button>
          </Popover.Content>
        </Popover.Root>
        <button>After</button>
      </div>,
    );

    screen.getByRole('button', { name: 'Last' }).focus();
    await userEvent.tab();

    await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toHaveFocus());
  });

  it('allows focus to leave a non-modal popover when `loopFocus` is false', async () => {
    render(
      <div>
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Content loopFocus={false}>
            <button>First</button>
            <button>Last</button>
          </Popover.Content>
        </Popover.Root>
        <button>After</button>
      </div>,
    );

    screen.getByRole('button', { name: 'Last' }).focus();
    await userEvent.tab();

    await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
  });

  it('keeps looping focus in a modal popover when `loopFocus` is false', async () => {
    render(
      <div>
        <Popover.Root defaultOpen modal>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Content loopFocus={false}>
            <button>First</button>
            <button>Last</button>
          </Popover.Content>
        </Popover.Root>
        <button>After</button>
      </div>,
    );

    screen.getByRole('button', { name: 'Last' }).focus();
    await userEvent.tab();

    await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toHaveFocus());
  });

  it('does not add a focus proxy after the trigger when `loopFocus` is not false', () => {
    render(
      <div>
        <Popover.Root defaultOpen>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content>
              <button>First</button>
              <button>Last</button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <button>After</button>
      </div>,
    );

    expect(screen.getByRole('button', { name: 'Open' }).nextElementSibling).toBe(
      screen.getByRole('button', { name: 'After' }),
    );
  });

  it('keeps treating focus on the trigger as an outside interaction when `loopFocus` is not false', async () => {
    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <button>First</button>
            <button>Last</button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );
    const trigger = screen.getByRole('button', { name: 'Open' });

    act(() => trigger.focus());
    act(() => screen.getByRole('button', { name: 'First' }).focus());
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).not.toHaveFocus();
  });

  describe('given a portalled non-modal popover with `loopFocus` set to false', () => {
    it('moves focus to the element after the trigger when tabbing out of the last item', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const last = screen.getByRole('button', { name: 'Last' });

      last.focus();
      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('moves focus past the popover when tabbing out of the last item and nothing follows the trigger', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>,
      );
      const last = screen.getByRole('button', { name: 'Last' });

      last.focus();
      await userEvent.tab();

      expect(document.body).toHaveFocus();
    });

    it('moves focus to the trigger when shift-tabbing out of the first item', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const first = screen.getByRole('button', { name: 'First' });

      first.focus();
      await userEvent.tab({ shift: true });

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('closes when the trigger is clicked', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toHaveFocus());

      await userEvent.click(trigger);

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('moves focus from the trigger into a popover that opened without focusing its content', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                loopFocus={false}
                onOpenAutoFocus={(event) => event.preventDefault()}
              >
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });

      await userEvent.click(trigger);
      expect(trigger).toHaveFocus();
      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toHaveFocus());
    });

    it('moves focus back into the popover when tabbing from the trigger after shift-tabbing out of the first item', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const first = screen.getByRole('button', { name: 'First' });

      first.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(trigger).toHaveFocus());

      await userEvent.tab();

      await waitFor(() => expect(first).toHaveFocus());
    });

    it('returns focus to the trigger on close after shift-tabbing to the trigger and tabbing back in', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const first = screen.getByRole('button', { name: 'First' });

      first.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(trigger).toHaveFocus());
      await userEvent.tab();
      await waitFor(() => expect(first).toHaveFocus());

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(trigger).toHaveFocus());
    });

    it('skips the popover when tabbing on from the element after the trigger while it stays open', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                loopFocus={false}
                onInteractOutside={(event) => event.preventDefault()}
              >
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const last = screen.getByRole('button', { name: 'Last' });

      last.focus();
      await userEvent.tab();
      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());

      await userEvent.tab();

      expect(document.body).toHaveFocus();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves focus into the last item when shift-tabbing back from the element after the trigger', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                loopFocus={false}
                onInteractOutside={(event) => event.preventDefault()}
              >
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const last = screen.getByRole('button', { name: 'Last' });

      last.focus();
      await userEvent.tab();
      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());

      await userEvent.tab({ shift: true });
      await waitFor(() => expect(last).toHaveFocus());
      await userEvent.tab({ shift: true });

      expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
    });

    it('puts the popover back in the tab order when it is clicked into after tabbing out of it', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                loopFocus={false}
                onInteractOutside={(event) => event.preventDefault()}
              >
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const last = screen.getByRole('button', { name: 'Last' });

      last.focus();
      await userEvent.tab();
      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());

      await userEvent.click(screen.getByRole('button', { name: 'First' }));
      await userEvent.tab();

      expect(last).toHaveFocus();
    });

    it('skips the popover when tabbing on from the element after the trigger after it opens without focusing its content', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                loopFocus={false}
                onOpenAutoFocus={(event) => event.preventDefault()}
                onInteractOutside={(event) => event.preventDefault()}
              >
                <button>First</button>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );

      await userEvent.click(screen.getByRole('button', { name: 'Open' }));
      await userEvent.click(screen.getByRole('button', { name: 'After' }));
      await userEvent.tab();

      expect(document.body).toHaveFocus();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('restores the tab order of content that stays mounted once closed', async () => {
      render(
        <div>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal forceMount>
              <Popover.Content loopFocus={false} forceMount>
                <button>First</button>
                <button tabIndex={0}>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const first = screen.getByRole('button', { name: 'First' });
      const last = screen.getByRole('button', { name: 'Last' });

      last.focus();
      await userEvent.tab();
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute(
          'aria-expanded',
          'false',
        ),
      );

      expect(first).not.toHaveAttribute('tabindex');
      expect(last).toHaveAttribute('tabindex', '0');
    });

    it('moves focus to the element after the trigger when tabbing out of a checked radio in a group at the end', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <label>
                  <input type="radio" name="size" value="medium" defaultChecked /> medium
                </label>
                <label>
                  <input type="radio" name="size" value="large" /> large
                </label>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const medium = screen.getByRole('radio', { name: 'medium' });

      medium.focus();
      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
    });

    it('moves focus to the element after the trigger when tabbing out of an unchecked trailing radio', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <label>
                  <input type="radio" name="size" value="medium" defaultChecked /> medium
                </label>
                <label>
                  <input type="radio" name="size" value="large" /> large
                </label>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const large = screen.getByRole('radio', { name: 'large' });

      large.focus();
      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
    });

    it('does not leave the popover when tabbing from an unchecked radio toward a button in the same group', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <button>Middle</button>
                <label>
                  <input type="radio" name="size" value="large" /> large
                </label>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const small = screen.getByRole('radio', { name: 'small' });

      small.focus();
      await userEvent.tab();

      expect(screen.getByRole('button', { name: 'Middle' })).toHaveFocus();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves focus to the element after the trigger when tabbing out of a radio group with nothing checked', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <label>
                  <input type="radio" name="size" value="medium" /> medium
                </label>
                <label>
                  <input type="radio" name="size" value="large" /> large
                </label>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const small = screen.getByRole('radio', { name: 'small' });

      small.focus();
      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
    });

    it('moves focus to the checked radio when the proxy is entered from after the trigger', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                loopFocus={false}
                onInteractOutside={(event) => event.preventDefault()}
              >
                <button>First</button>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <label>
                  <input type="radio" name="size" value="medium" defaultChecked /> medium
                </label>
                <label>
                  <input type="radio" name="size" value="large" /> large
                </label>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const after = screen.getByRole('button', { name: 'After' });
      const medium = screen.getByRole('radio', { name: 'medium' });

      medium.focus();
      await userEvent.tab();
      await waitFor(() => expect(after).toHaveFocus());

      fireEvent.focus(trigger.nextElementSibling!, { relatedTarget: after });

      expect(medium).toHaveFocus();
    });

    it('moves focus to the trigger when shift-tabbing out of a radio group at the start', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <div role="radiogroup" tabIndex={0} data-radix-roving-focus-group="">
                  <button role="radio" aria-checked={false} tabIndex={-1}>
                    small
                  </button>
                  <button role="radio" aria-checked tabIndex={0}>
                    medium
                  </button>
                  <button role="radio" aria-checked={false} tabIndex={-1}>
                    large
                  </button>
                </div>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const medium = screen.getByRole('radio', { name: 'medium' });

      medium.focus();
      await userEvent.tab({ shift: true });

      // The mock group is itself tabbable, so Shift+Tab from the checked radio
      // lands on the group before leaving the popover.
      await waitFor(() => expect(medium.parentElement).toHaveFocus());
      await userEvent.tab({ shift: true });

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('does not leave the popover when shift-tabbing from a button inside a tabbable wrapper', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <div tabIndex={0}>
                  <button>Inner</button>
                </div>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const inner = screen.getByRole('button', { name: 'Inner' });

      inner.focus();
      await userEvent.tab({ shift: true });

      expect(inner.parentElement).toHaveFocus();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves focus to the trigger when shift-tabbing out of a checked radio in a group at the start', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <label>
                  <input type="radio" name="size" value="medium" defaultChecked /> medium
                </label>
                <label>
                  <input type="radio" name="size" value="large" /> large
                </label>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const medium = screen.getByRole('radio', { name: 'medium' });

      medium.focus();
      await userEvent.tab({ shift: true });

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves focus to the trigger when shift-tabbing from the checked radio focused on open', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <label>
                  <input type="radio" name="size" value="small" /> small
                </label>
                <label>
                  <input type="radio" name="size" value="medium" defaultChecked /> medium
                </label>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const trigger = screen.getByRole('button', { name: 'Open' });
      const medium = screen.getByRole('radio', { name: 'medium' });

      await waitFor(() => expect(medium).toHaveFocus());
      await userEvent.tab({ shift: true });

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('moves focus to the element after the nested trigger when tabbing out of a nested popover', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <Popover.Root>
                  <Popover.Trigger>Open nested</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content loopFocus={false}>
                      <button>Nested</button>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Open nested' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Nested' })).toHaveFocus());

      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus());
      await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    });

    it('moves focus to the element after the outer trigger when the nested trigger is last', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>First</button>
                <Popover.Root>
                  <Popover.Trigger>Open nested</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content loopFocus={false}>
                      <button>Nested</button>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Open nested' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Nested' })).toHaveFocus());

      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'After' })).toHaveFocus());
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('wraps to the start of an outer popover that loops focus when the nested trigger is last', async () => {
      render(
        <div>
          <button>Before</button>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content>
                <button>First</button>
                <Popover.Root>
                  <Popover.Trigger>Open nested</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content loopFocus={false}>
                      <button>Nested</button>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Open nested' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Nested' })).toHaveFocus());

      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'First' })).toHaveFocus());
    });

    it('keeps focus in an enclosing modal popover when tabbing out in either direction', async () => {
      render(
        <div>
          <Popover.Root defaultOpen modal>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content>
                <Popover.Root>
                  <Popover.Trigger>Open nested</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content loopFocus={false}>
                      <button>Nested</button>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const nestedTrigger = screen.getByRole('button', { name: 'Open nested' });
      await userEvent.click(nestedTrigger);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Nested' })).toHaveFocus());

      await userEvent.tab({ shift: true });
      expect(nestedTrigger).toHaveFocus();
      await userEvent.tab({ shift: true });
      expect(nestedTrigger).toHaveFocus();

      await userEvent.tab();
      await waitFor(() => expect(screen.getByRole('button', { name: 'Nested' })).toHaveFocus());
      await userEvent.tab();
      await waitFor(() => expect(nestedTrigger).toHaveFocus());
    });

    it('moves focus past controls that refuse focus when tabbing from the trigger', async () => {
      render(
        <div>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <fieldset disabled>
                  <button>Disabled</button>
                </fieldset>
                <button>First</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <button>After</button>
        </div>,
      );
      const first = screen.getByRole('button', { name: 'First' });

      act(() => first.focus());
      act(() => screen.getByRole('button', { name: 'Open' }).focus());
      await userEvent.tab();

      expect(first).toHaveFocus();
    });

    it('does not render focus guards around content that stays mounted once closed', () => {
      render(
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal forceMount>
            <Popover.Content loopFocus={false} forceMount>
              <button>First</button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>,
      );

      expect(document.querySelector('[data-radix-popover-focus-sentinel]')).toBeNull();
    });

    it('moves focus into a group after the trigger that hands focus over to its item', async () => {
      render(
        <div>
          <Popover.Root defaultOpen>
            <Popover.Trigger>Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content loopFocus={false}>
                <button>Last</button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <div
            tabIndex={0}
            onFocus={(event) => {
              if (event.target === event.currentTarget) {
                event.currentTarget.querySelector('button')?.focus();
              }
            }}
          >
            <button tabIndex={-1}>Item</button>
          </div>
          <button>After</button>
        </div>,
      );

      act(() => screen.getByRole('button', { name: 'Last' }).focus());
      await userEvent.tab();

      await waitFor(() => expect(screen.getByRole('button', { name: 'Item' })).toHaveFocus());
    });
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <Popover.Title>Title</Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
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
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <Popover.Title>Title</Popover.Title>
            </article>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'dialog');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveAttribute('aria-labelledby', screen.getByText('Title').id);
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('spreads props it does not consume onto the element it renders on a modal popover', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen modal>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <Popover.Title>Title</Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set on a modal popover', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen modal>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <Popover.Title>Title</Popover.Title>
            </article>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'dialog');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveAttribute('aria-labelledby', screen.getByText('Title').id);
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Popover.Title', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLHeadingElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title
              ref={ref}
              data-testid="title"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Title
            </Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const title = screen.getByTestId('title');
    expect(title).toHaveClass('custom-class');
    expect(title.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(title);

    fireEvent.click(title);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLHeadingElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title
              asChild
              ref={ref}
              data-testid="title"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Title</article>
            </Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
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

describe('Popover.Description', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLParagraphElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Title</Popover.Title>
            <Popover.Description
              ref={ref}
              data-testid="description"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Description
            </Popover.Description>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const description = screen.getByTestId('description');
    expect(description).toHaveClass('custom-class');
    expect(description.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(description);

    fireEvent.click(description);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLParagraphElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Title</Popover.Title>
            <Popover.Description
              asChild
              ref={ref}
              data-testid="description"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Description</article>
            </Popover.Description>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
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

describe('Popover.Close', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Title</Popover.Title>
            <Popover.Close
              ref={ref}
              data-testid="close"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Close
            </Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const close = screen.getByTestId('close');
    expect(close).toHaveClass('custom-class');
    expect(close.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(close);

    // Composed with the close behaviour rather than replaced by it.
    fireEvent.click(close);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Title</Popover.Title>
            <Popover.Close
              asChild
              ref={ref}
              data-testid="close"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <button type="button">Close</button>
            </Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
    );

    const close = screen.getByTestId('close');
    expect(close.tagName).toBe('BUTTON');
    expect(close).toHaveClass('custom-class');
    expect(close.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(close);

    fireEvent.click(close);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Popover.Arrow', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();

    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Title</Popover.Title>
            <Popover.Arrow
              ref={ref}
              data-testid="arrow"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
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
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Title</Popover.Title>
            <Popover.Arrow
              asChild
              ref={ref}
              data-testid="arrow"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <svg />
            </Popover.Arrow>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>,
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

function cleanupModal() {
  cleanup();
  // A modal popover sets this on the `body` and only restores it on close.
  document.body.style.pointerEvents = '';
}

// Regression test for https://github.com/radix-ui/primitives/issues/4197
describe('handlers with a narrower parameter type than the prop', () => {
  afterEach(cleanup);

  it('accepts an `onOpenChange` handler typed with a narrower parameter', () => {
    const handleOpenChange = vi.fn((open: true) => open);

    render(<PopoverTest onOpenChange={handleOpenChange} />);
    fireEvent.click(screen.getByText(TRIGGER_TEXT));

    expect(handleOpenChange).toHaveBeenCalledWith(true);
  });
});

describe('focus guards', () => {
  afterEach(cleanupModal);

  it('does not mount focus guards when non-modal', () => {
    render(<PopoverTest />);
    fireEvent.click(screen.getByText(TRIGGER_TEXT));
    expect(document.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(0);
  });

  it('mounts focus guards when modal and removes them on close', () => {
    render(<PopoverTest modal />);
    const trigger = screen.getByText(TRIGGER_TEXT);
    fireEvent.click(trigger);
    expect(document.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(2);

    fireEvent.click(trigger);
    expect(document.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(0);
  });
});
