import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { act, render, fireEvent, cleanup, screen } from '@testing-library/react';
import {
  DismissableLayer,
  Provider as DismissableLayerProvider,
} from '@radix-ui/react-dismissable-layer';
import { useFocusScopeBranch } from '@radix-ui/react-focus-scope';
import * as Portal from '@radix-ui/react-portal';
import * as Dialog from './dialog';
import type { MockInstance } from 'vitest';
import { describe, it, afterEach, beforeEach, vi, expect } from 'vitest';

const OPEN_TEXT = 'Open';
const CLOSE_TEXT = 'Close';
const TITLE_TEXT = 'Title';

const DialogTest = (props: React.ComponentProps<typeof Dialog.Root>) => (
  <Dialog.Root {...props}>
    <Dialog.Trigger>{OPEN_TEXT}</Dialog.Trigger>
    <Dialog.Overlay />
    <Dialog.Content>
      <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
      <Dialog.Close>{CLOSE_TEXT}</Dialog.Close>
    </Dialog.Content>
  </Dialog.Root>
);

describe('given a default Dialog', () => {
  let rendered: RenderResult;
  let trigger: HTMLElement;
  let closeButton: HTMLElement;

  beforeEach(() => {
    rendered = render(<DialogTest />);
    trigger = rendered.getByText(OPEN_TEXT);
  });

  afterEach(() => {
    cleanup();
  });

  it('should have no accessibility violations in default state', async () => {
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  describe('after clicking the trigger', () => {
    beforeEach(() => {
      fireEvent.click(trigger);
      closeButton = rendered.getByText(CLOSE_TEXT);
    });

    it('should open the content', () => {
      expect(closeButton).toBeVisible();
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should focus the close button', () => {
      expect(closeButton).toHaveFocus();
    });

    describe('when pressing escape', () => {
      beforeEach(() => {
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      });

      it('should close the content', () => {
        expect(closeButton).not.toBeInTheDocument();
      });
    });
  });
});

describe('aria-controls', () => {
  let consoleWarnMock: MockInstance;

  beforeEach(() => {
    consoleWarnMock = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    consoleWarnMock.mockRestore();
  });

  it('should not reference a non-existent element while closed', () => {
    const rendered = render(<DialogTest />);
    const trigger = rendered.getByText(OPEN_TEXT);

    expect(rendered.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the rendered content while open', () => {
    const rendered = render(<DialogTest />);
    const trigger = rendered.getByText(OPEN_TEXT);
    fireEvent.click(trigger);
    const content = rendered.getByRole('dialog');
    expect(content.id).toBeTruthy();
    expect(trigger).toHaveAttribute('aria-controls', content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });

  it('should reference content with a custom id while open', () => {
    const rendered = render(
      <Dialog.Root>
        <Dialog.Trigger>{OPEN_TEXT}</Dialog.Trigger>
        <Dialog.Content id="custom-content">
          <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const trigger = rendered.getByText(OPEN_TEXT);
    fireEvent.click(trigger);
    const content = rendered.getByRole('dialog');
    expect(content).toHaveAttribute('id', 'custom-content');
    expect(trigger).toHaveAttribute('aria-controls', 'custom-content');
  });
});

describe('aria-labelledby / aria-describedby references', () => {
  afterEach(() => {
    cleanup();
  });

  // A referenced `aria-labelledby`/`aria-describedby` id must resolve to an
  // element in the document, otherwise it is a broken ARIA reference.
  // https://github.com/radix-ui/primitives/issues/2836
  it('should reference `Title` and `Description` when they are rendered', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description>Description</Dialog.Description>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    const labelledBy = content.getAttribute('aria-labelledby');
    const describedBy = content.getAttribute('aria-describedby');
    expect(labelledBy).toBeTruthy();
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)).toHaveTextContent('Title');
    expect(document.getElementById(describedBy!)).toHaveTextContent('Description');
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2598
  it('should normalize existing aria-describedby ids and append the Description id', () => {
    const rendered = render(
      <>
        <span id="existing-description">Existing description</span>
        <span id="shared-description">Shared description</span>
        <Dialog.Root defaultOpen>
          <Dialog.Content
            aria-describedby={' existing-description\texisting-description shared-description '}
          >
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description>Description</Dialog.Description>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );

    const content = rendered.getByRole('dialog');
    const description = rendered.getByText('Description');
    expect(content).toHaveAttribute(
      'aria-describedby',
      `existing-description shared-description ${description.id}`,
    );
  });

  it('should not set `aria-labelledby` when no `Title` is rendered', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content aria-label="Custom label">
          <Dialog.Description>Description</Dialog.Description>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    expect(content).not.toHaveAttribute('aria-labelledby');
  });

  it('should not set `aria-describedby` when no `Description` is rendered', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Title</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    expect(content).not.toHaveAttribute('aria-describedby');
  });

  it('should update references when `Title`/`Description` mount and unmount', () => {
    const Test = ({ showText }: { showText: boolean }) => (
      <Dialog.Root defaultOpen>
        <Dialog.Content aria-label="Custom label">
          {showText ? <Dialog.Title>Title</Dialog.Title> : null}
          {showText ? <Dialog.Description>Description</Dialog.Description> : null}
        </Dialog.Content>
      </Dialog.Root>
    );

    const rendered = render(<Test showText={false} />);
    const content = rendered.getByRole('dialog');
    expect(content).not.toHaveAttribute('aria-labelledby');
    expect(content).not.toHaveAttribute('aria-describedby');

    rendered.rerender(<Test showText={true} />);
    expect(content).toHaveAttribute('aria-labelledby');
    expect(content).toHaveAttribute('aria-describedby');

    rendered.rerender(<Test showText={false} />);
    expect(content).not.toHaveAttribute('aria-labelledby');
    expect(content).not.toHaveAttribute('aria-describedby');
  });

  it('should reference a `Title` with a custom id', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title id="custom-title">Title</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    const title = rendered.getByText('Title');
    expect(title).toHaveAttribute('id', 'custom-title');
    expect(content).toHaveAttribute('aria-labelledby', 'custom-title');
  });

  it('should update the `Title` reference when its custom id changes or is removed', () => {
    const Test = ({ titleId }: { titleId?: string }) => (
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title id={titleId}>Title</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>
    );

    const rendered = render(<Test titleId="first-title" />);
    const content = rendered.getByRole('dialog');
    const title = rendered.getByText('Title');
    expect(title).toHaveAttribute('id', 'first-title');
    expect(content).toHaveAttribute('aria-labelledby', 'first-title');

    rendered.rerender(<Test titleId="second-title" />);
    expect(title).toHaveAttribute('id', 'second-title');
    expect(content).toHaveAttribute('aria-labelledby', 'second-title');

    rendered.rerender(<Test titleId={undefined} />);
    expect(title.id).toBeTruthy();
    expect(title.id).not.toBe('second-title');
    expect(content).toHaveAttribute('aria-labelledby', title.id);
  });

  it('should fall back to a generated id for a `Title` with an empty id', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title id="">Title</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    const title = rendered.getByText('Title');
    expect(title.id).toBeTruthy();
    expect(content).toHaveAttribute('aria-labelledby', title.id);
  });

  it('should reference a `Description` with a custom id', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description id="custom-description">Description</Dialog.Description>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    const description = rendered.getByText('Description');
    expect(description).toHaveAttribute('id', 'custom-description');
    expect(content).toHaveAttribute('aria-describedby', 'custom-description');
  });

  it('should reference every rendered `Description` with unique ids', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description>First description</Dialog.Description>
          <Dialog.Description id="custom-description">Second description</Dialog.Description>
          <Dialog.Description>Third description</Dialog.Description>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    const firstDescription = rendered.getByText('First description');
    const secondDescription = rendered.getByText('Second description');
    const thirdDescription = rendered.getByText('Third description');
    expect(firstDescription.id).toBeTruthy();
    expect(thirdDescription.id).toBeTruthy();
    expect(firstDescription.id).not.toBe(thirdDescription.id);
    expect(secondDescription).toHaveAttribute('id', 'custom-description');
    expect(content).toHaveAttribute(
      'aria-describedby',
      `${firstDescription.id} custom-description ${thirdDescription.id}`,
    );
  });

  it('should merge `aria-describedby` on `Content` with custom `Description` ids', () => {
    const rendered = render(
      <>
        <span id="existing-description">Existing description</span>
        <Dialog.Root defaultOpen>
          <Dialog.Content aria-describedby="existing-description">
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description id="first-description">First description</Dialog.Description>
            <Dialog.Description id="second-description">Second description</Dialog.Description>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    const content = rendered.getByRole('dialog');
    expect(content).toHaveAttribute(
      'aria-describedby',
      'existing-description first-description second-description',
    );
  });

  it('should update the `Description` reference when its custom id changes or is removed', () => {
    const Test = ({ descriptionId }: { descriptionId?: string }) => (
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description id={descriptionId}>Description</Dialog.Description>
        </Dialog.Content>
      </Dialog.Root>
    );

    const rendered = render(<Test descriptionId="first-description" />);
    const content = rendered.getByRole('dialog');
    const description = rendered.getByText('Description');
    expect(description).toHaveAttribute('id', 'first-description');
    expect(content).toHaveAttribute('aria-describedby', 'first-description');

    rendered.rerender(<Test descriptionId="second-description" />);
    expect(description).toHaveAttribute('id', 'second-description');
    expect(content).toHaveAttribute('aria-describedby', 'second-description');

    rendered.rerender(<Test descriptionId={undefined} />);
    expect(description.id).toBeTruthy();
    expect(description.id).not.toBe('second-description');
    expect(content).toHaveAttribute('aria-describedby', description.id);
  });

  it('should remove only the unmounted `Description` from `aria-describedby`', () => {
    const Test = ({ showSecond }: { showSecond: boolean }) => (
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description id="first-description">First description</Dialog.Description>
          {showSecond ? (
            <Dialog.Description id="second-description">Second description</Dialog.Description>
          ) : null}
        </Dialog.Content>
      </Dialog.Root>
    );

    const rendered = render(<Test showSecond={true} />);
    const content = rendered.getByRole('dialog');
    expect(content).toHaveAttribute('aria-describedby', 'first-description second-description');

    rendered.rerender(<Test showSecond={false} />);
    expect(content).toHaveAttribute('aria-describedby', 'first-description');
  });

  it('should reference the ids of `Title` and `Description` children when `asChild` is set', () => {
    const rendered = render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title asChild>
            <h3 id="child-title">Title</h3>
          </Dialog.Title>
          <Dialog.Description asChild>
            <div id="child-description">Description</div>
          </Dialog.Description>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const content = rendered.getByRole('dialog');
    expect(rendered.getByText('Title')).toHaveAttribute('id', 'child-title');
    expect(content).toHaveAttribute('aria-labelledby', 'child-title');
    expect(rendered.getByText('Description')).toHaveAttribute('id', 'child-description');
    expect(content).toHaveAttribute('aria-describedby', 'child-description');
  });

  it('should reference a rendered `Title` while one replaces another', () => {
    const consoleWarnMock = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Test = ({ titleIds }: { titleIds: string[] }) => (
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          {titleIds.map((titleId) => (
            <Dialog.Title key={titleId} id={titleId}>
              {titleId}
            </Dialog.Title>
          ))}
        </Dialog.Content>
      </Dialog.Root>
    );

    const rendered = render(<Test titleIds={['first']} />);
    const content = rendered.getByRole('dialog');

    rendered.rerender(<Test titleIds={['first', 'second']} />);
    expect(rendered.getByText('first')).toHaveAttribute('id', 'first');
    expect(rendered.getByText('second')).toHaveAttribute('id', 'second');
    expect(content).toHaveAttribute('aria-labelledby', 'second');

    // The second title is removed again before the first one is
    rendered.rerender(<Test titleIds={['first']} />);
    expect(content).toHaveAttribute('aria-labelledby', 'first');

    rendered.rerender(<Test titleIds={['first', 'second']} />);
    rendered.rerender(<Test titleIds={['second']} />);
    expect(rendered.getByText('second')).toHaveAttribute('id', 'second');
    expect(content).toHaveAttribute('aria-labelledby', 'second');
    consoleWarnMock.mockRestore();
  });

  it('should keep custom id references across React strict mode remounts', () => {
    const rendered = render(
      <React.StrictMode>
        <Dialog.Root defaultOpen>
          <Dialog.Content>
            <Dialog.Title id="custom-title">Title</Dialog.Title>
            <Dialog.Description id="custom-description">Description</Dialog.Description>
          </Dialog.Content>
        </Dialog.Root>
      </React.StrictMode>,
    );
    const content = rendered.getByRole('dialog');
    expect(content).toHaveAttribute('aria-labelledby', 'custom-title');
    expect(content).toHaveAttribute('aria-describedby', 'custom-description');
  });
});

describe('given a modal Dialog', () => {
  afterEach(cleanupModal);

  it('should restore `body` pointer-events after closing', () => {
    const { getByText } = render(<DialogTest />);
    expect(document.body.style.pointerEvents).toBe('');
    fireEvent.click(getByText(OPEN_TEXT));
    expect(document.body.style.pointerEvents).toBe('none');
    fireEvent.click(getByText(CLOSE_TEXT));
    expect(document.body.style.pointerEvents).toBe('');
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/2860
  // Ctrl + mouse wheel is the browser zoom gesture on Windows (and pinch-zoom on
  // macOS trackpads emits a `wheel` event with `ctrlKey`).
  it('should not prevent ctrl + wheel (page zoom) while open', async () => {
    render(<DialogTest />);
    fireEvent.click(screen.getByText(OPEN_TEXT));

    // `RemoveScroll` attaches its document `wheel` listener from an
    // asynchronously loaded sidecar. Poll until a plain wheel over the isolated
    // `body` is prevented, which confirms the scroll lock is active. If this
    // never happens the test fails loudly rather than passing spuriously.
    async function waitForScrollLock() {
      for (let i = 0; i < 50; i++) {
        const notPrevented = fireEvent.wheel(document.body, { deltaY: 10 });
        if (!notPrevented) {
          return;
        }
        await act(async () => {
          await new Promise((resolve) => window.setTimeout(resolve, 10));
        });
      }
      throw new Error('RemoveScroll did not attach its `wheel` listener');
    }

    await waitForScrollLock();

    // The ctrl + wheel zoom gesture over the dialog must NOT be prevented.
    const content = screen.getByRole('dialog');
    const zoomWheelPrevented = !fireEvent.wheel(content, { ctrlKey: true, deltaY: 10 });
    expect(zoomWheelPrevented).toBe(false);
  });
});

describe('given a Dialog with `asChild` on the Content', () => {
  afterEach(cleanupModal);

  // Regression test for https://github.com/radix-ui/primitives/issues/4077
  it.each([{ modal: true }, { modal: false }])(
    'forwards content props and the ref to the child (modal: $modal)',
    ({ modal }) => {
      const contentRef = React.createRef<HTMLDivElement>();
      const onClick = vi.fn();

      render(
        <Dialog.Root defaultOpen modal={modal}>
          <Dialog.Portal>
            <Dialog.Content asChild className="content" onClick={onClick} ref={contentRef}>
              <article data-testid="content">
                <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
                <Dialog.Close>{CLOSE_TEXT}</Dialog.Close>
              </article>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
      );

      const content = screen.getByTestId('content');
      expect(content.tagName).toBe('ARTICLE');
      expect(content).toHaveAttribute('role', 'dialog');
      expect(content).toHaveAttribute('data-state', 'open');
      expect(content).toHaveAttribute('aria-labelledby', screen.getByText(TITLE_TEXT).id);
      expect(content).toHaveClass('content');
      expect(contentRef.current).toBe(content);

      fireEvent.click(content);
      expect(onClick).toHaveBeenCalledTimes(1);
    },
  );

  it('registers portalled descendants as focus scope branches', () => {
    function PortalledBranch() {
      const [node, setNode] = React.useState<HTMLElement | null>(null);
      useFocusScopeBranch(node);
      return ReactDOM.createPortal(
        <div ref={setNode}>
          <button type="button">branch</button>
        </div>,
        document.body,
      );
    }

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content asChild>
            <article>
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
              <Dialog.Close>{CLOSE_TEXT}</Dialog.Close>
              <PortalledBranch />
            </article>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    // The branch lives outside the dialog's DOM subtree, so a trapped focus
    // scope would normally reclaim focus from it.
    const branch = screen.getByText('branch');
    act(() => branch.focus());
    expect(branch).toHaveFocus();
  });

  it('still dismisses on escape when slotted', () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Content asChild>
            <article>
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            </article>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('given a force-mounted Dialog', () => {
  const ForceMountedDialog = ({ open, modal = true }: { open: boolean; modal?: boolean }) => (
    <>
      <main>Page content</main>
      <Dialog.Root open={open} modal={modal}>
        <Dialog.Trigger>{OPEN_TEXT}</Dialog.Trigger>
        <Dialog.Portal forceMount>
          <Dialog.Content hidden={!open}>
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            <Dialog.Description>Description</Dialog.Description>
            <Dialog.Close>{CLOSE_TEXT}</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );

  afterEach(cleanupModal);

  it.each([false, true])(
    'should hide the page only while open (initialOpen: %s)',
    (initialOpen) => {
      const rendered = render(<ForceMountedDialog open={initialOpen} />);
      const page = screen.getByText('Page content');
      const content = screen.getByText(TITLE_TEXT).closest('[role="dialog"]');

      expect(page.closest('[aria-hidden="true"]') !== null).toBe(initialOpen);

      rendered.rerender(<ForceMountedDialog open={false} />);
      expect(screen.getByRole('main')).toBe(page);
      expect(content).toBeInTheDocument();

      rendered.rerender(<ForceMountedDialog open={true} />);
      expect(screen.queryByRole('main')).not.toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBe(content);

      rendered.rerender(<ForceMountedDialog open={false} />);
      expect(screen.getByRole('main')).toBe(page);
      expect(content).toBeInTheDocument();
    },
  );

  it('should not hide the page for a non-modal dialog', () => {
    const rendered = render(<ForceMountedDialog open={false} modal={false} />);
    const page = screen.getByRole('main');

    rendered.rerender(<ForceMountedDialog open={true} modal={false} />);
    expect(screen.getByRole('main')).toBe(page);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    rendered.rerender(<ForceMountedDialog open={false} modal={false} />);
    expect(screen.getByRole('main')).toBe(page);
  });

  it('should keep the page hidden after a nested dialog closes until the parent closes', () => {
    const Test = ({ open, nestedOpen }: { open: boolean; nestedOpen: boolean }) => (
      <>
        <main>Page content</main>
        <Dialog.Root open={open}>
          <Dialog.Portal forceMount>
            <Dialog.Content hidden={!open}>
              <Dialog.Title>Parent</Dialog.Title>
              <Dialog.Description>Parent description</Dialog.Description>
              <Dialog.Root open={nestedOpen}>
                <Dialog.Trigger>Open nested dialog</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Content>
                    <Dialog.Title>Nested</Dialog.Title>
                    <Dialog.Description>Nested description</Dialog.Description>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    );
    const rendered = render(<Test open={true} nestedOpen={false} />);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();

    rendered.rerender(<Test open={true} nestedOpen={true} />);
    expect(screen.getByRole('dialog', { name: 'Nested' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Parent' })).not.toBeInTheDocument();

    rendered.rerender(<Test open={true} nestedOpen={false} />);
    expect(screen.getByRole('dialog', { name: 'Parent' })).toBeInTheDocument();
    expect(screen.queryByRole('main')).not.toBeInTheDocument();

    rendered.rerender(<Test open={false} nestedOpen={false} />);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});

describe('given an open modal Dialog with a drag interaction', () => {
  // Regression test for https://github.com/radix-ui/primitives/issues/3222
  //
  // A modal Dialog sets `pointer-events: none` on the `body`, which is inherited
  // by elements appended to it afterwards. Charting/drag libraries (eg. Plotly)
  // append a full-viewport "cover" to the `body` on pointer down and track the
  // drag via listeners on that cover; if it inherits `pointer-events: none` the
  // drag silently breaks. Wrapping the tree in a `DismissableLayerProvider` lets
  // a consumer opt those elements back into pointer interactions.
  afterEach(() => {
    cleanup();
    document.body.style.pointerEvents = '';
  });

  async function flushMutationObserver() {
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  it('reports a drag cover appended to the body so a consumer can re-enable it', async () => {
    const handleInertElementsAdded = vi.fn((nodes: Set<Element>) => {
      for (const node of nodes) {
        (node as HTMLElement).style.pointerEvents = 'auto';
      }
    });

    render(
      <DismissableLayerProvider onInertElementsAdded={handleInertElementsAdded}>
        <DialogTest />
      </DismissableLayerProvider>,
    );
    fireEvent.click(screen.getByText(OPEN_TEXT));
    expect(document.body.style.pointerEvents).toBe('none');

    // Mimic what a drag library does when a drag starts inside the dialog.
    const dragCover = document.createElement('div');
    document.body.appendChild(dragCover);
    await flushMutationObserver();

    expect(handleInertElementsAdded).toHaveBeenCalledTimes(1);
    const nodes = handleInertElementsAdded.mock.calls[0]![0];
    expect(nodes.has(dragCover)).toBe(true);
    // The consumer opted the cover back into interactions.
    expect(dragCover.style.pointerEvents).toBe('auto');

    dragCover.remove();
  });
});

describe('given two overlapping modal Dialogs (forceMount)', () => {
  // Forcing mount keeps the content (and its `DismissableLayer`) mounted while
  // `open` toggles, which mirrors what happens during exit animations or when
  // controlling presence with an animation library. This is the scenario that
  // leaks `pointer-events: none` on the `body` when multiple layers overlap.
  // https://github.com/radix-ui/primitives/issues/3645
  const TwoDialogsTest = () => {
    const [openA, setOpenA] = React.useState(true);
    const [openB, setOpenB] = React.useState(true);
    return (
      <>
        <Dialog.Root open={openA} onOpenChange={setOpenA}>
          <Dialog.Portal forceMount>
            <Dialog.Overlay />
            <Dialog.Content forceMount>
              <Dialog.Title>A</Dialog.Title>
              <Dialog.Description>A</Dialog.Description>
              <button onClick={() => setOpenA(false)}>close-a</button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Dialog.Root open={openB} onOpenChange={setOpenB}>
          <Dialog.Portal forceMount>
            <Dialog.Overlay />
            <Dialog.Content forceMount>
              <Dialog.Title>B</Dialog.Title>
              <Dialog.Description>B</Dialog.Description>
              <button onClick={() => setOpenB(false)}>close-b</button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    );
  };

  afterEach(cleanupModal);

  it('should restore `body` pointer-events after both close', () => {
    render(<TwoDialogsTest />);
    expect(document.body.style.pointerEvents).toBe('none');
    fireEvent.click(screen.getByText('close-a'));
    fireEvent.click(screen.getByText('close-b'));
    expect(document.body.style.pointerEvents).toBe('');
  });
});

describe('given a modal Dialog containing a nested modal layer (eg. a DropdownMenu)', () => {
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

  afterEach(cleanupModal);

  // Regression test for https://github.com/radix-ui/primitives/issues/4035
  it('does not call `onOpenChange(false)` on a controlled dialog when the nested layer is dismissed by an outside interaction', async () => {
    const onOpenChange = vi.fn();
    const onNestedLayerDismiss = vi.fn();

    function ControlledDialog() {
      const [open, setOpen] = React.useState(true);
      const [menuOpen, setMenuOpen] = React.useState(false);
      return (
        <>
          <Dialog.Root
            open={open}
            onOpenChange={(nextOpen) => {
              onOpenChange(nextOpen);
              setOpen(nextOpen);
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay />
              <Dialog.Content>
                <Dialog.Title>Title</Dialog.Title>
                <button type="button" onClick={() => setMenuOpen(true)}>
                  open menu
                </button>
                {menuOpen ? (
                  <DismissableLayer disableOutsidePointerEvents onDismiss={onNestedLayerDismiss}>
                    <button type="button">menu item</button>
                  </DismissableLayer>
                ) : null}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <button type="button">outside</button>
        </>
      );
    }

    render(<ControlledDialog />);
    await waitForDocumentPointerDownListener();

    // Open the nested layer so it becomes the top-most layer.
    fireEvent.click(screen.getByText('open menu'));
    await waitForDocumentPointerDownListener();

    // An outside interaction dismisses the (higher) nested layer but must leave
    // the dialog open, since the dialog is not the top-most layer.
    firePointerMouseClick(screen.getByText('outside'));
    await waitForDocumentPointerDownListener();

    expect(onNestedLayerDismiss).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText('open menu')).toBeInTheDocument();
  });
});

describe('given a modal Dialog with an Overlay', () => {
  async function waitForDocumentPointerDownListener() {
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
  }

  afterEach(() => {
    cleanupModal();
    vi.restoreAllMocks();
  });

  it.each([{ asChild: false }, { asChild: true }])(
    'gives the overlay a click listener of its own so iOS Safari dispatches click for taps on it (asChild: $asChild)',
    ({ asChild }) => {
      const addEventListener = vi.spyOn(EventTarget.prototype, 'addEventListener');

      render(
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Overlay asChild={asChild} data-testid="overlay">
              {asChild ? <article /> : null}
            </Dialog.Overlay>
            <Dialog.Content>
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
      );

      const overlay = screen.getByTestId('overlay');
      const clickListenerTargets = addEventListener.mock.contexts.filter(
        (_target, index) => addEventListener.mock.calls[index]?.[0] === 'click',
      );
      expect(overlay.tagName).toBe(asChild ? 'ARTICLE' : 'DIV');
      expect(clickListenerTargets).toContain(overlay);
    },
  );

  it('waits for the click that follows a pointer down on the overlay, then closes and calls the consumer handlers once', async () => {
    const onOpenChange = vi.fn();
    const onOverlayClick = vi.fn();
    const onPointerDownOutside = vi.fn();
    const onInteractOutside = vi.fn();

    render(
      <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay data-testid="overlay" onClick={onOverlayClick} />
          <Dialog.Content
            onPointerDownOutside={onPointerDownOutside}
            onInteractOutside={onInteractOutside}
          >
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );
    await waitForDocumentPointerDownListener();

    const overlay = screen.getByTestId('overlay');
    fireEvent.pointerDown(overlay);
    await waitForDocumentPointerDownListener();

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onPointerDownOutside).not.toHaveBeenCalled();

    fireEvent.click(overlay);
    await waitForDocumentPointerDownListener();

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onOverlayClick).toHaveBeenCalledTimes(1);
    expect(onPointerDownOutside).toHaveBeenCalledTimes(1);
    expect(onInteractOutside).toHaveBeenCalledTimes(1);
  });

  it.each([{ handler: 'onPointerDownOutside' }, { handler: 'onInteractOutside' }] as const)(
    'stays open when `$handler` is prevented',
    async ({ handler }) => {
      const onOpenChange = vi.fn();
      const contentProps = { [handler]: (event: Event) => event.preventDefault() };

      render(
        <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
          <Dialog.Portal>
            <Dialog.Overlay data-testid="overlay" />
            <Dialog.Content {...contentProps}>
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
      );
      await waitForDocumentPointerDownListener();

      const overlay = screen.getByTestId('overlay');
      fireEvent.pointerDown(overlay);
      fireEvent.click(overlay);
      await waitForDocumentPointerDownListener();

      expect(onOpenChange).not.toHaveBeenCalled();
    },
  );
});

describe('given a Dialog inside a `Portal.Provider`', () => {
  afterEach(cleanupModal);

  it('portals the overlay and content into the provided `container`', () => {
    const container = document.createElement('section');
    document.body.append(container);

    render(
      <Portal.Provider container={container}>
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Overlay data-testid="overlay" />
            <Dialog.Content data-testid="content">
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
              <Dialog.Close>{CLOSE_TEXT}</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Portal.Provider>,
    );

    expect(container).toContainElement(screen.getByTestId('overlay'));
    expect(container).toContainElement(screen.getByTestId('content'));

    container.remove();
  });

  it('prefers the `container` prop of `Dialog.Portal` over the provided `container`', () => {
    const providerContainer = document.createElement('section');
    const portalContainer = document.createElement('section');
    document.body.append(providerContainer, portalContainer);

    render(
      <Portal.Provider container={providerContainer}>
        <Dialog.Root defaultOpen>
          <Dialog.Portal container={portalContainer}>
            <Dialog.Content data-testid="content">
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
              <Dialog.Close>{CLOSE_TEXT}</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Portal.Provider>,
    );

    expect(portalContainer).toContainElement(screen.getByTestId('content'));
    expect(providerContainer).toBeEmptyDOMElement();

    providerContainer.remove();
    portalContainer.remove();
  });
});

describe('given a modal Dialog containing a nested Portal', () => {
  afterEach(cleanupModal);

  // Regression test for https://github.com/radix-ui/primitives/issues/4380
  it('does not hide the nested Portal when both open in the same update', () => {
    function DialogWithNestedPortal() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            {OPEN_TEXT}
          </button>
          <Dialog.Root open={open}>
            <Dialog.Portal>
              <Dialog.Content data-testid="content">
                <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
                {open ? (
                  <Portal.Root data-testid="nested-portal">
                    <button type="button">nested</button>
                  </Portal.Root>
                ) : null}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    render(<DialogWithNestedPortal />);
    fireEvent.click(screen.getByText(OPEN_TEXT));

    expect(screen.getByTestId('nested-portal').closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByTestId('content').closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByText(OPEN_TEXT).closest('[aria-hidden="true"]')).not.toBeNull();
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4382
  it('enables pointer events on a layer in the nested Portal when both open in the same update', () => {
    function DialogWithNestedLayer() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            {OPEN_TEXT}
          </button>
          <Dialog.Root open={open}>
            <Dialog.Portal>
              <Dialog.Content>
                <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
                {open ? (
                  <Portal.Root>
                    <DismissableLayer data-testid="nested-layer">
                      <button type="button">nested</button>
                    </DismissableLayer>
                  </Portal.Root>
                ) : null}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    render(<DialogWithNestedLayer />);
    fireEvent.click(screen.getByText(OPEN_TEXT));

    expect(document.body.style.pointerEvents).toBe('none');
    expect(screen.getByTestId('nested-layer').style.pointerEvents).toBe('auto');
  });

  it('does not hide a Portal nested inside another nested Portal', () => {
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            <Portal.Root>
              <Portal.Root data-testid="deeply-nested-portal" />
            </Portal.Root>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    expect(screen.getByTestId('deeply-nested-portal').closest('[aria-hidden="true"]')).toBeNull();
  });

  it('does not warn about a nested Portal rendered into another document', () => {
    const consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {});
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;

    const { unmount } = render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            <Portal.Root container={iframeBody} data-testid="iframe-portal" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    expect(iframeBody.querySelector('[data-testid="iframe-portal"]')).not.toBeNull();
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

  it('hides a Portal outside of the Dialog that opens in the same update', () => {
    render(
      <>
        <Portal.Root data-testid="outside-portal" />
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Content>
              <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
              <Portal.Root data-testid="nested-portal" />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </>,
    );

    expect(screen.getByTestId('outside-portal')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('nested-portal').closest('[aria-hidden="true"]')).toBeNull();
  });

  it('hides the Dialog content behind a nested modal Dialog that opens in the same update', () => {
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content data-testid="outer-content">
            <Dialog.Title>outer</Dialog.Title>
            <Dialog.Root defaultOpen>
              <Dialog.Portal>
                <Dialog.Content data-testid="inner-content">
                  <Dialog.Title>inner</Dialog.Title>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    expect(screen.getByTestId('inner-content').closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByTestId('outer-content').closest('[aria-hidden="true"]')).not.toBeNull();
  });
});

// See https://github.com/radix-ui/primitives/issues/4384
describe('given a modal Dialog containing a nested Portal into an external container', () => {
  let portalHost: HTMLElement;

  beforeEach(() => {
    portalHost = document.createElement('div');
    portalHost.append(document.createElement('p'));
    document.body.append(portalHost);
  });

  afterEach(() => {
    cleanupModal();
    portalHost.remove();
  });

  function DialogWithNestedPortal({ defaultNestedOpen = false }) {
    const [nestedOpen, setNestedOpen] = React.useState(defaultNestedOpen);
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            <button type="button" onClick={() => setNestedOpen((open) => !open)}>
              toggle nested
            </button>
            {nestedOpen ? <Portal.Root container={portalHost} data-testid="nested-portal" /> : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  // Regression tests for https://github.com/radix-ui/primitives/issues/4384
  it('exposes the nested Portal when it opens after the Dialog', () => {
    render(<DialogWithNestedPortal />);
    expect(portalHost).toHaveAttribute('aria-hidden', 'true');

    fireEvent.click(screen.getByText('toggle nested'));

    expect(screen.getByTestId('nested-portal').closest('[aria-hidden="true"]')).toBeNull();
    expect(portalHost.querySelector('p')).toHaveAttribute('aria-hidden', 'true');
  });

  it('hides the external container again once the nested Portal closes', async () => {
    render(<DialogWithNestedPortal />);
    fireEvent.click(screen.getByText('toggle nested'));
    fireEvent.click(screen.getByText('toggle nested'));
    await act(async () => {});

    expect(portalHost).toHaveAttribute('aria-hidden', 'true');
  });

  it('hides the external container once a nested Portal that opened with the Dialog closes', async () => {
    render(<DialogWithNestedPortal defaultNestedOpen />);
    expect(screen.getByTestId('nested-portal').closest('[aria-hidden="true"]')).toBeNull();

    fireEvent.click(screen.getByText('toggle nested'));
    await act(async () => {});

    expect(portalHost).toHaveAttribute('aria-hidden', 'true');
  });

  it('restores the external container once the Dialog closes', () => {
    const { unmount } = render(<DialogWithNestedPortal />);
    fireEvent.click(screen.getByText('toggle nested'));

    unmount();

    expect(portalHost).not.toHaveAttribute('aria-hidden');
    expect(portalHost.querySelector('p')).not.toHaveAttribute('aria-hidden');
  });
});

describe('given a modal Dialog containing a nested Portal into a shadow root container', () => {
  let shadowHost: HTMLElement;
  let shadowContent: HTMLElement;
  let portalHost: HTMLElement;

  beforeEach(() => {
    shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    shadowContent = document.createElement('div');
    portalHost = document.createElement('div');
    shadowHost.attachShadow({ mode: 'open' }).append(shadowContent, portalHost);
  });

  afterEach(() => {
    cleanupModal();
    shadowHost.remove();
  });

  function DialogWithNestedPortal({ defaultNestedOpen = false }) {
    const [nestedOpen, setNestedOpen] = React.useState(defaultNestedOpen);
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            <button type="button" onClick={() => setNestedOpen((open) => !open)}>
              toggle nested
            </button>
            {nestedOpen ? <Portal.Root container={portalHost} data-testid="nested-portal" /> : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  // Regression tests for https://github.com/radix-ui/primitives/issues/4390
  it('exposes the nested Portal when it opens after the Dialog', () => {
    render(<DialogWithNestedPortal />);
    expect(shadowHost).toHaveAttribute('aria-hidden', 'true');

    fireEvent.click(screen.getByText('toggle nested'));

    expect(portalHost.querySelector('[data-testid="nested-portal"]')).not.toBeNull();
    expect(shadowHost).not.toHaveAttribute('aria-hidden');
    expect(portalHost).not.toHaveAttribute('aria-hidden');
  });

  it('keeps hiding other content inside the shadow root when the nested Portal opens', () => {
    render(<DialogWithNestedPortal />);

    fireEvent.click(screen.getByText('toggle nested'));

    expect(shadowContent).toHaveAttribute('aria-hidden', 'true');
  });

  it('hides the shadow host again once the nested Portal closes', async () => {
    render(<DialogWithNestedPortal />);
    fireEvent.click(screen.getByText('toggle nested'));
    fireEvent.click(screen.getByText('toggle nested'));
    await act(async () => {});

    expect(shadowHost).toHaveAttribute('aria-hidden', 'true');
    expect(shadowContent).not.toHaveAttribute('aria-hidden');
  });

  it('hides the shadow host once a nested Portal that opened with the Dialog closes', async () => {
    render(<DialogWithNestedPortal defaultNestedOpen />);
    expect(shadowHost).not.toHaveAttribute('aria-hidden');

    fireEvent.click(screen.getByText('toggle nested'));
    await act(async () => {});

    expect(shadowHost).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps a live region inside the shadow root exposed once a nested Portal that opened with the Dialog closes', async () => {
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    shadowHost.shadowRoot!.append(liveRegion);
    render(<DialogWithNestedPortal defaultNestedOpen />);
    expect(shadowContent).toHaveAttribute('aria-hidden', 'true');
    expect(liveRegion).not.toHaveAttribute('aria-hidden');

    fireEvent.click(screen.getByText('toggle nested'));
    await act(async () => {});

    expect(shadowHost).not.toHaveAttribute('aria-hidden');
    expect(liveRegion).not.toHaveAttribute('aria-hidden');
    expect(shadowContent).toHaveAttribute('aria-hidden', 'true');
  });

  it('restores the shadow host once the Dialog closes', () => {
    const { unmount } = render(<DialogWithNestedPortal />);
    fireEvent.click(screen.getByText('toggle nested'));

    unmount();

    expect(shadowHost).not.toHaveAttribute('aria-hidden');
    expect(shadowHost).not.toHaveAttribute('data-aria-hidden');
    expect(shadowContent).not.toHaveAttribute('aria-hidden');
    expect(shadowContent).not.toHaveAttribute('data-aria-hidden');
  });
});

describe('given a modal Dialog containing a shadow host with a nested Portal inside its shadow root', () => {
  let shadowHost: HTMLElement;
  let saveButton: HTMLButtonElement;
  let portalHost: HTMLElement;

  beforeEach(() => {
    shadowHost = document.createElement('div');
    saveButton = document.createElement('button');
    portalHost = document.createElement('div');
    shadowHost.attachShadow({ mode: 'open' }).append(saveButton, portalHost);
  });

  afterEach(cleanupModal);

  function DialogWithShadowHost() {
    const [nestedOpen, setNestedOpen] = React.useState(true);
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>{TITLE_TEXT}</Dialog.Title>
            <button type="button" onClick={() => setNestedOpen((open) => !open)}>
              toggle nested
            </button>
            <div ref={(node) => node?.append(shadowHost)} />
            {nestedOpen ? <Portal.Root container={portalHost} data-testid="nested-portal" /> : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  // Regression tests for https://github.com/radix-ui/primitives/issues/4390
  it('does not hide content inside the shadow root while the nested Portal is open', () => {
    render(<DialogWithShadowHost />);

    expect(portalHost.querySelector('[data-testid="nested-portal"]')).not.toBeNull();
    expect(saveButton).not.toHaveAttribute('aria-hidden');
    expect(portalHost).not.toHaveAttribute('aria-hidden');
  });

  it('does not hide content inside the shadow root once the nested Portal closes', async () => {
    render(<DialogWithShadowHost />);

    fireEvent.click(screen.getByText('toggle nested'));
    await act(async () => {});

    expect(saveButton).not.toHaveAttribute('aria-hidden');
    expect(portalHost).not.toHaveAttribute('aria-hidden');
    expect(shadowHost).not.toHaveAttribute('aria-hidden');
  });
});

describe('Dialog.Trigger', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root>
        <Dialog.Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Open
        </Dialog.Trigger>
      </Dialog.Root>,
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
      <Dialog.Root>
        <Dialog.Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">Open</button>
        </Dialog.Trigger>
      </Dialog.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Dialog.Overlay', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Overlay
            ref={ref}
            data-testid="overlay"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </Dialog.Portal>
      </Dialog.Root>,
    );

    const overlay = screen.getByTestId('overlay');
    expect(overlay).toHaveClass('custom-class');
    expect(overlay.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(overlay);

    fireEvent.click(overlay);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Overlay
            asChild
            ref={ref}
            data-testid="overlay"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </Dialog.Overlay>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    const overlay = screen.getByTestId('overlay');
    expect(overlay.tagName).toBe('ARTICLE');
    expect(overlay).toHaveAttribute('data-state', 'open');
    expect(overlay).toHaveClass('custom-class');
    expect(overlay.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(overlay);

    fireEvent.click(overlay);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Dialog.Content', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <Dialog.Title>Title</Dialog.Title>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <Dialog.Title>Title</Dialog.Title>
            </article>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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

  // A non-modal dialog renders a different tree: no overlay, no scroll lock,
  // and an untrapped focus scope, so it needs covering separately.
  it('forwards props to the child element when `asChild` is set on a non-modal dialog', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Content
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <Dialog.Title>Title</Dialog.Title>
            </article>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'dialog');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Dialog.Title', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLHeadingElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title
              ref={ref}
              data-testid="title"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Title
            </Dialog.Title>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title
              asChild
              ref={ref}
              data-testid="title"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Title</article>
            </Dialog.Title>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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

describe('Dialog.Description', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLParagraphElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description
              ref={ref}
              data-testid="description"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Description
            </Dialog.Description>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description
              asChild
              ref={ref}
              data-testid="description"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>Description</article>
            </Dialog.Description>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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

describe('Dialog.Close', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Close
              ref={ref}
              data-testid="close"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              Close
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
    );

    const close = screen.getByTestId('close');
    expect(close).toHaveClass('custom-class');
    expect(close.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(close);

    fireEvent.click(close);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Close
              asChild
              ref={ref}
              data-testid="close"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <button type="button">Close</button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>,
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

describe('given a Dialog rendered in another window', () => {
  afterEach(cleanupModal);

  it('inserts focus guards into the iframe document instead of the main document', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;

    try {
      const { unmount } = render(
        <Dialog.Root defaultOpen>
          <Dialog.Portal container={iframeDocument.body}>
            <Dialog.Content>
              <Dialog.Title>Title</Dialog.Title>
              <button type="button">Action</button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
      );

      expect(iframeDocument.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(2);
      expect(document.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(0);

      unmount();
      expect(iframeDocument.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(0);
    } finally {
      iframe.remove();
    }
  });
});

describe('given a modal Dialog rendered inside a Shadow DOM', () => {
  afterEach(cleanupModal);

  it('allows scrolling inside sibling Dialog.Content while keeping background scroll locked', async () => {
    const shadowHost = document.createElement('div');
    const outsideContent = document.createElement('div');
    document.body.append(outsideContent, shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const shadowSibling = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(shadowSibling, appRoot, portalContainer);

    try {
      const rendered = render(
        <Dialog.Root defaultOpen>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal container={portalContainer}>
            <Dialog.Overlay data-testid="overlay" />
            <Dialog.Content data-testid="content" style={{ overflowY: 'auto' }}>
              <Dialog.Title>Shadow Dialog</Dialog.Title>
              <div data-testid="scrollable-inner">Scrollable body</div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
        { container: appRoot },
      );

      const content = shadowRoot.querySelector('[data-testid="content"]') as HTMLElement;
      const inner = shadowRoot.querySelector('[data-testid="scrollable-inner"]') as HTMLElement;
      expect(content).not.toBeNull();

      // Accessibility hiding applies both outside the host and to siblings inside the shadow root
      expect(outsideContent).toHaveAttribute('aria-hidden', 'true');
      expect(shadowSibling).toHaveAttribute('aria-hidden', 'true');
      expect(shadowHost).not.toHaveAttribute('aria-hidden');
      expect(content).not.toHaveAttribute('aria-hidden');

      // Wait for RemoveScroll's asynchronous sidecar to attach its document wheel listener
      await vi.waitFor(() => {
        const bodyWheelAllowed = fireEvent.wheel(document.body, { deltaY: 10 });
        expect(bodyWheelAllowed).toBe(false);
      });

      // Mock scrollable dimensions on Dialog.Content
      Object.defineProperty(content, 'scrollHeight', { value: 600, configurable: true });
      Object.defineProperty(content, 'clientHeight', { value: 200, configurable: true });
      content.scrollTop = 100;

      // Wheel down inside scrollable Dialog.Content should NOT be prevented
      const wheelDownAllowed = fireEvent.wheel(inner, { deltaY: 50 });
      expect(wheelDownAllowed).toBe(true);

      // Wheel up when scrolled down should NOT be prevented
      const wheelUpAllowed = fireEvent.wheel(inner, { deltaY: -50 });
      expect(wheelUpAllowed).toBe(true);

      // Wheel down at the bottom boundary SHOULD be prevented so background doesn't overscroll
      content.scrollTop = 400;
      const wheelAtBottomAllowed = fireEvent.wheel(inner, { deltaY: 50 });
      expect(wheelAtBottomAllowed).toBe(false);

      rendered.unmount();

      expect(outsideContent).not.toHaveAttribute('aria-hidden');
      expect(shadowSibling).not.toHaveAttribute('aria-hidden');
    } finally {
      outsideContent.remove();
      shadowHost.remove();
    }
  });

  it('keeps newer shadow-root Dialog scrollable when an older Dialog branch list changes', async () => {
    const outerHost = document.createElement('div');
    const innerHost = document.createElement('div');
    document.body.append(outerHost, innerHost);
    const outerShadow = outerHost.attachShadow({ mode: 'open' });
    const innerShadow = innerHost.attachShadow({ mode: 'open' });
    const outerPortal = document.createElement('div');
    const innerPortal = document.createElement('div');
    const appRoot = document.createElement('div');
    outerShadow.append(appRoot, outerPortal);
    innerShadow.append(innerPortal);

    function OuterBranch() {
      const [node, setNode] = React.useState<HTMLElement | null>(null);
      useFocusScopeBranch(node);
      return <div ref={setNode}>Outer branch</div>;
    }

    function StackedShadowDialogs() {
      const [showOuterBranch, setShowOuterBranch] = React.useState(false);
      return (
        <>
          <Dialog.Root defaultOpen>
            <Dialog.Portal container={outerPortal}>
              <Dialog.Overlay />
              <Dialog.Content data-testid="outer-content" style={{ overflowY: 'auto' }}>
                <Dialog.Title>Outer</Dialog.Title>
                <button type="button" onClick={() => setShowOuterBranch((prev) => !prev)}>
                  Toggle branch
                </button>
                {showOuterBranch ? <OuterBranch /> : null}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <Dialog.Root defaultOpen>
            <Dialog.Portal container={innerPortal}>
              <Dialog.Overlay />
              <Dialog.Content data-testid="inner-content" style={{ overflowY: 'auto' }}>
                <Dialog.Title>Inner</Dialog.Title>
                <div data-testid="inner-scrollable">Inner body</div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    try {
      const rendered = render(<StackedShadowDialogs />, { container: appRoot });
      const innerContent = innerShadow.querySelector(
        '[data-testid="inner-content"]',
      ) as HTMLElement;
      const innerScrollable = innerShadow.querySelector(
        '[data-testid="inner-scrollable"]',
      ) as HTMLElement;

      await vi.waitFor(() => {
        expect(fireEvent.wheel(document.body, { deltaY: 10 })).toBe(false);
      });

      Object.defineProperty(innerContent, 'scrollHeight', { value: 600, configurable: true });
      Object.defineProperty(innerContent, 'clientHeight', { value: 200, configurable: true });
      innerContent.scrollTop = 100;

      // Newer dialog scrolls before older dialog updates its branch list
      expect(fireEvent.wheel(innerScrollable, { deltaY: 50 })).toBe(true);

      // Registering and unregistering a branch in the older dialog must not promote it above the newer dialog
      const toggleButton = outerShadow.querySelector('button') as HTMLButtonElement;
      fireEvent.click(toggleButton);
      expect(fireEvent.wheel(innerScrollable, { deltaY: 50 })).toBe(true);

      fireEvent.click(toggleButton);
      expect(fireEvent.wheel(innerScrollable, { deltaY: 50 })).toBe(true);

      rendered.unmount();
    } finally {
      outerHost.remove();
      innerHost.remove();
    }
  });

  it('allows scrolling when sibling Dialog.Content mounts after Dialog.Overlay in a Shadow DOM', async () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    function LateMountedContentDialog() {
      const [showContent, setShowContent] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setShowContent(true)}>
            Mount content
          </button>
          <Dialog.Root defaultOpen>
            <Dialog.Portal container={portalContainer}>
              <Dialog.Overlay />
              {showContent ? (
                <Dialog.Content data-testid="late-content" style={{ overflowY: 'auto' }}>
                  <Dialog.Title>Late Content</Dialog.Title>
                  <div data-testid="late-inner">Scrollable</div>
                </Dialog.Content>
              ) : null}
            </Dialog.Portal>
          </Dialog.Root>
        </>
      );
    }

    try {
      const rendered = render(<LateMountedContentDialog />, { container: appRoot });

      await vi.waitFor(() => {
        expect(fireEvent.wheel(document.body, { deltaY: 10 })).toBe(false);
      });

      fireEvent.click(shadowRoot.querySelector('button') as HTMLButtonElement);

      const content = shadowRoot.querySelector('[data-testid="late-content"]') as HTMLElement;
      const inner = shadowRoot.querySelector('[data-testid="late-inner"]') as HTMLElement;
      Object.defineProperty(content, 'scrollHeight', { value: 600, configurable: true });
      Object.defineProperty(content, 'clientHeight', { value: 200, configurable: true });
      content.scrollTop = 100;

      expect(fireEvent.wheel(inner, { deltaY: 50 })).toBe(true);

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });

  it('allows RTL horizontal wheel scrolling inside a Shadow DOM Dialog.Content', async () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <Dialog.Root defaultOpen>
          <Dialog.Portal container={portalContainer}>
            <Dialog.Overlay />
            <Dialog.Content
              data-testid="rtl-content"
              style={{ direction: 'rtl', overflowX: 'auto' }}
            >
              <Dialog.Title>RTL Shadow Dialog</Dialog.Title>
              <div data-testid="rtl-inner">Wide RTL content</div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>,
        { container: appRoot },
      );

      const content = shadowRoot.querySelector('[data-testid="rtl-content"]') as HTMLElement;
      const inner = shadowRoot.querySelector('[data-testid="rtl-inner"]') as HTMLElement;

      await vi.waitFor(() => {
        expect(fireEvent.wheel(document.body, { deltaX: -10 })).toBe(false);
      });

      Object.defineProperty(content, 'scrollWidth', { value: 600, configurable: true });
      Object.defineProperty(content, 'clientWidth', { value: 200, configurable: true });

      // At right edge (scrollLeft = 0): scrolling left (deltaX < 0) is allowed, right (deltaX > 0) is blocked
      content.scrollLeft = 0;
      expect(fireEvent.wheel(inner, { deltaX: -50 })).toBe(true);
      expect(fireEvent.wheel(inner, { deltaX: 50 })).toBe(false);

      // In the middle (scrollLeft = -100): both directions are allowed
      content.scrollLeft = -100;
      expect(fireEvent.wheel(inner, { deltaX: -50 })).toBe(true);
      expect(fireEvent.wheel(inner, { deltaX: 50 })).toBe(true);

      // At left edge (scrollLeft = -400): scrolling left is blocked, right is allowed
      content.scrollLeft = -400;
      expect(fireEvent.wheel(inner, { deltaX: -50 })).toBe(false);
      expect(fireEvent.wheel(inner, { deltaX: 50 })).toBe(true);

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });
});

function cleanupModal() {
  cleanup();
  // Modal dialogs set this on the `body` and only restore it on close.
  document.body.style.pointerEvents = '';
}
