import * as React from 'react';
import userEvent from '@testing-library/user-event';
import { cleanup, render, waitFor, fireEvent, screen } from '@testing-library/react';
import * as FocusScope from './focus-scope';
import type { RenderResult } from '@testing-library/react';
import { afterEach, describe, it, beforeEach, vi, expect } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';

const INNER_NAME_INPUT_LABEL = 'Name';
const INNER_EMAIL_INPUT_LABEL = 'Email';
const INNER_SUBMIT_LABEL = 'Submit';

describe('FocusScope', () => {
  afterEach(cleanup);

  describe('given a default FocusScope', () => {
    let rendered: RenderResult;
    let tabbableFirst: HTMLInputElement;
    let tabbableSecond: HTMLInputElement;
    let tabbableLast: HTMLButtonElement;

    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <TestField label={INNER_EMAIL_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          <TestField label="other" />
          <button>some outer button</button>
        </div>,
      );
      tabbableFirst = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      tabbableSecond = rendered.getByLabelText(INNER_EMAIL_INPUT_LABEL) as HTMLInputElement;
      tabbableLast = rendered.getByText(INNER_SUBMIT_LABEL) as HTMLButtonElement;
    });

    it('should move focus back into the scope when it moves to an outside element', async () => {
      const outerInput = rendered.getByLabelText('other') as HTMLInputElement;
      tabbableSecond.focus();
      outerInput.focus();
      await waitFor(() => expect(tabbableSecond).toHaveFocus());
    });

    it('should focus the next element in the scope on tab', async () => {
      tabbableFirst.focus();
      await userEvent.tab();
      await waitFor(() => expect(tabbableSecond).toHaveFocus());
    });

    it('should focus the last element in the scope on shift+tab from the first element in scope', async () => {
      tabbableFirst.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(tabbableLast).toHaveFocus());
    });

    it('should focus the first element in scope on tab from the last element in scope', async () => {
      tabbableLast.focus();
      await userEvent.tab();
      await waitFor(() => expect(tabbableFirst).toHaveFocus());
    });

    it('should wrap focus on a plain shift+tab keydown from the first element in scope', () => {
      tabbableFirst.focus();
      const notCancelled = fireEvent.keyDown(tabbableFirst, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 9,
      });
      expect(notCancelled).toBe(false);
      expect(tabbableLast).toHaveFocus();
    });

    it('should leave a tab that belongs to an IME composition to the input method', () => {
      tabbableFirst.focus();
      const notCancelled = fireEvent.keyDown(tabbableFirst, {
        key: 'Tab',
        shiftKey: true,
        isComposing: true,
      });
      expect(notCancelled).toBe(true);
      expect(tabbableFirst).toHaveFocus();
    });

    it('should leave a tab the IME processed (keyCode 229) to the input method', () => {
      tabbableFirst.focus();
      const notCancelled = fireEvent.keyDown(tabbableFirst, {
        key: 'Tab',
        shiftKey: true,
        keyCode: 229,
      });
      expect(notCancelled).toBe(true);
      expect(tabbableFirst).toHaveFocus();
    });
  });

  describe('given a FocusScope where the first focusable has a negative tabindex', () => {
    let rendered: RenderResult;
    let tabbableSecond: HTMLInputElement;
    let tabbableLast: HTMLButtonElement;

    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} tabIndex={-1} />
              <TestField label={INNER_EMAIL_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          <TestField label="other" />
          <button>some outer button</button>
        </div>,
      );
      tabbableSecond = rendered.getByLabelText(INNER_EMAIL_INPUT_LABEL) as HTMLInputElement;
      tabbableLast = rendered.getByText(INNER_SUBMIT_LABEL) as HTMLButtonElement;
    });

    it('should skip the element with a negative tabindex on tab', async () => {
      tabbableLast.focus();
      await userEvent.tab();
      await waitFor(() => expect(tabbableSecond).toHaveFocus());
    });

    it('should skip the element with a negative tabindex on shift+tab', async () => {
      tabbableSecond.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(tabbableLast).toHaveFocus());
    });
  });

  describe('given a trapped FocusScope with branches', () => {
    function BranchHarness({ withBranch }: { withBranch: boolean }) {
      const [branch, setBranch] = React.useState<HTMLElement | null>(null);
      return (
        <div>
          <FocusScope.Root asChild loop trapped branches={withBranch && branch ? [branch] : []}>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
          {/* Simulates portalled content of a nested layer living outside the scope's subtree */}
          <div ref={setBranch}>
            <input aria-label="branch-input" />
          </div>
        </div>
      );
    }

    it('reclaims focus moved into an unregistered outside node', async () => {
      const rendered = render(<BranchHarness withBranch={false} />);
      const inner = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      const branchInput = rendered.getByLabelText('branch-input') as HTMLInputElement;
      inner.focus();
      branchInput.focus();
      await waitFor(() => expect(inner).toHaveFocus());
      expect(branchInput).not.toHaveFocus();
    });

    it('keeps focus when it moves into a registered branch', async () => {
      const rendered = render(<BranchHarness withBranch />);
      const inner = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      const branchInput = rendered.getByLabelText('branch-input') as HTMLInputElement;
      inner.focus();
      branchInput.focus();
      await waitFor(() => expect(branchInput).toHaveFocus());
    });
  });

  describe('given a trapped FocusScope whose content gets removed', () => {
    function RemovableContentHarness() {
      const [hasHint, setHasHint] = React.useState(true);
      const [hasRemovableButton, setHasRemovableButton] = React.useState(true);
      return (
        <FocusScope.Root trapped data-testid="scope">
          <TestField label={INNER_NAME_INPUT_LABEL} />
          {hasHint && <p>hint</p>}
          <button type="button" onClick={() => setHasHint(false)}>
            remove hint
          </button>
          {hasRemovableButton && (
            <button type="button" onClick={() => setHasRemovableButton(false)}>
              remove me
            </button>
          )}
        </FocusScope.Root>
      );
    }

    it('moves focus to the container when the focused element is removed', async () => {
      const rendered = render(<RemovableContentHarness />);
      const scope = rendered.getByTestId('scope');
      const removableButton = rendered.getByText('remove me');
      removableButton.focus();
      fireEvent.click(removableButton);
      await waitFor(() => expect(scope).toHaveFocus());
    });

    // Regression test for https://github.com/radix-ui/primitives/issues/2436
    it('does not move focus to the container when another element is removed while focus is on the body', async () => {
      const rendered = render(<RemovableContentHarness />);
      const scope = rendered.getByTestId('scope');
      const input = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      input.focus();
      // Browsers report the body as the active element while focus moves between two elements.
      input.blur();
      fireEvent.click(rendered.getByText('remove hint'));
      await waitFor(() => expect(rendered.queryByText('hint')).not.toBeInTheDocument());
      // Let the mutation observer callback run.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(scope).not.toHaveFocus();
      expect(document.body).toHaveFocus();
    });
  });

  describe('given a FocusScope with internal focus handlers', () => {
    const handleLastFocusableElementBlur = vi.fn();
    let rendered: RenderResult;
    let tabbableFirst: HTMLInputElement;
    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <button onBlur={handleLastFocusableElementBlur}>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
        </div>,
      );
      tabbableFirst = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
    });

    it('should properly blur the last element in the scope before cycling back', async () => {
      // Tab back and then tab forward to cycle through the scope
      tabbableFirst.focus();
      await userEvent.tab({ shift: true });
      await userEvent.tab();
      await waitFor(() => expect(handleLastFocusableElementBlur).toHaveBeenCalledTimes(1));
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/3963
  describe('ref stability', () => {
    it('keeps a stable composed ref (no infinite render loop)', () => {
      assertStableComposedRef((ref) => (
        <FocusScope.Root asChild ref={ref}>
          <button type="button">Click me</button>
        </FocusScope.Root>
      ));
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4148
  describe('unmount timer', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });

    it('does not read realm globals after the environment has been torn down', () => {
      vi.useFakeTimers();
      const onUnmountAutoFocus = vi.fn();
      const rendered = render(
        <FocusScope.Root trapped onUnmountAutoFocus={onUnmountAutoFocus}>
          <TestField label={INNER_NAME_INPUT_LABEL} />
        </FocusScope.Root>,
      );
      const body = document.body;

      rendered.unmount();

      // Simulate a test runner restoring Node's globals once the test file has finished (vitest +
      // jsdom): the container's document still exists, but the globals no longer belong to it.
      // Node's `CustomEvent` isn't a jsdom `Event`, so dispatching one would throw.
      class NodeCustomEvent {
        constructor(public type: string) {}
      }
      vi.stubGlobal('CustomEvent', NodeCustomEvent);
      vi.stubGlobal('HTMLInputElement', undefined);
      vi.stubGlobal('document', undefined);

      expect(() => vi.runAllTimers()).not.toThrow();
      expect(onUnmountAutoFocus).toHaveBeenCalledTimes(1);
      expect(body.ownerDocument.activeElement).toBe(body);
    });

    it('still restores focus and honours `preventDefault` after unmount', () => {
      vi.useFakeTimers();
      const outer = document.createElement('input');
      document.body.appendChild(outer);
      outer.focus();

      const rendered = render(
        <FocusScope.Root trapped>
          <TestField label={INNER_NAME_INPUT_LABEL} />
        </FocusScope.Root>,
      );
      expect(rendered.getByLabelText(INNER_NAME_INPUT_LABEL)).toHaveFocus();
      rendered.unmount();
      vi.runAllTimers();
      expect(outer).toHaveFocus();

      const prevented = render(
        <FocusScope.Root trapped onUnmountAutoFocus={(event) => event.preventDefault()}>
          <TestField label={INNER_EMAIL_INPUT_LABEL} />
        </FocusScope.Root>,
      );
      const inner = prevented.getByLabelText(INNER_EMAIL_INPUT_LABEL);
      expect(inner).toHaveFocus();
      prevented.unmount();
      vi.runAllTimers();
      expect(outer).not.toHaveFocus();

      outer.remove();
    });
  });

  describe('given a FocusScope with hidden elements', () => {
    let rendered: RenderResult;
    let visibleFirst: HTMLInputElement;
    let visibleLast: HTMLButtonElement;

    beforeEach(() => {
      rendered = render(
        <div>
          <FocusScope.Root asChild loop trapped>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <TestField label="hidden-display" style={{ display: 'none' }} />
              <TestField label="hidden-visibility" style={{ visibility: 'hidden' }} />
              <button>{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>
        </div>,
      );
      visibleFirst = rendered.getByLabelText(INNER_NAME_INPUT_LABEL) as HTMLInputElement;
      visibleLast = rendered.getByText(INNER_SUBMIT_LABEL) as HTMLButtonElement;
    });

    it('should skip elements with display: none when looping backward', async () => {
      visibleFirst.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(visibleLast).toHaveFocus());
    });

    it('should skip elements with visibility: hidden when looping forward', async () => {
      visibleLast.focus();
      await userEvent.tab();
      await waitFor(() => expect(visibleFirst).toHaveFocus());
    });
  });

  describe('given a FocusScope inside an open Shadow DOM', () => {
    let host: HTMLDivElement;
    let shadowRoot: ShadowRoot;
    let shadowMount: HTMLDivElement;
    let lightOutsideButton: HTMLButtonElement;

    beforeEach(() => {
      lightOutsideButton = document.createElement('button');
      lightOutsideButton.type = 'button';
      lightOutsideButton.textContent = 'light outside button';
      document.body.appendChild(lightOutsideButton);

      host = document.createElement('div');
      document.body.appendChild(host);
      shadowRoot = host.attachShadow({ mode: 'open' });
      shadowMount = document.createElement('div');
      shadowRoot.appendChild(shadowMount);
    });

    afterEach(() => {
      vi.useRealTimers();
      cleanup();
      host.remove();
      lightOutsideButton.remove();
    });

    it('should focus the first tabbable element on mount even when a sibling in the same shadow root was focused', () => {
      const shadowTrigger = document.createElement('button');
      shadowTrigger.type = 'button';
      shadowTrigger.textContent = 'Open';
      shadowRoot.insertBefore(shadowTrigger, shadowMount);
      shadowTrigger.focus();
      expect(shadowRoot.activeElement).toBe(shadowTrigger);

      render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <TestField label={INNER_EMAIL_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const first = shadowMount.querySelector<HTMLInputElement>('input[name="name"]')!;
      expect(shadowRoot.activeElement).toBe(first);
      expect(document.activeElement).toBe(host);
    });

    it('should wrap focus forward on Tab from the last element in shadow DOM', () => {
      render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <TestField label={INNER_EMAIL_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const first = shadowMount.querySelector<HTMLInputElement>('input[name="name"]')!;
      const last = shadowMount.querySelector<HTMLButtonElement>('button')!;
      last.focus();
      expect(shadowRoot.activeElement).toBe(last);

      const notCancelled = fireEvent.keyDown(last, { key: 'Tab', shiftKey: false });
      expect(notCancelled).toBe(false);
      expect(shadowRoot.activeElement).toBe(first);
    });

    it('should wrap focus backward on Shift+Tab from the first element in shadow DOM', () => {
      render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <TestField label={INNER_EMAIL_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const first = shadowMount.querySelector<HTMLInputElement>('input[name="name"]')!;
      const last = shadowMount.querySelector<HTMLButtonElement>('button')!;
      first.focus();
      expect(shadowRoot.activeElement).toBe(first);

      const notCancelled = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
      expect(notCancelled).toBe(false);
      expect(shadowRoot.activeElement).toBe(last);
    });

    it('should trap Tab when there are no tabbable elements inside the shadow DOM scope', () => {
      render(
        <FocusScope.Root loop trapped data-testid="empty-scope">
          <p>No tabbable children</p>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const scope = shadowMount.querySelector<HTMLDivElement>('[data-testid="empty-scope"]')!;
      expect(shadowRoot.activeElement).toBe(scope);

      const notCancelled = fireEvent.keyDown(scope, { key: 'Tab' });
      expect(notCancelled).toBe(false);
      expect(shadowRoot.activeElement).toBe(scope);
    });

    it('should pull focus back into the shadow DOM scope when focus moves to light DOM', async () => {
      render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <TestField label={INNER_EMAIL_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const second = shadowMount.querySelector<HTMLInputElement>('input[name="email"]')!;
      second.focus();
      expect(shadowRoot.activeElement).toBe(second);

      lightOutsideButton.focus();
      await waitFor(() => expect(shadowRoot.activeElement).toBe(second));
    });

    it('should pull focus back into the shadow DOM scope when focus moves to a sibling inside the same shadow root', async () => {
      const shadowOutsideButton = document.createElement('button');
      shadowOutsideButton.type = 'button';
      shadowOutsideButton.textContent = 'shadow outside button';
      shadowRoot.appendChild(shadowOutsideButton);

      render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <TestField label={INNER_EMAIL_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const second = shadowMount.querySelector<HTMLInputElement>('input[name="email"]')!;
      second.focus();
      expect(shadowRoot.activeElement).toBe(second);

      shadowOutsideButton.focus();
      await waitFor(() => expect(shadowRoot.activeElement).toBe(second));
    });

    it('should pull focus back into the shadow DOM scope when the focusable shadow host receives focus', async () => {
      host.tabIndex = 0;

      render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <TestField label={INNER_EMAIL_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const second = shadowMount.querySelector<HTMLInputElement>('input[name="email"]')!;
      second.focus();
      expect(shadowRoot.activeElement).toBe(second);

      host.focus();
      await waitFor(() => expect(shadowRoot.activeElement).toBe(second));
    });

    it('should restore focus to the previously focused shadow DOM element on unmount', () => {
      vi.useFakeTimers();
      const shadowTrigger = document.createElement('button');
      shadowTrigger.type = 'button';
      shadowTrigger.textContent = 'Open dialog';
      shadowRoot.insertBefore(shadowTrigger, shadowMount);
      shadowTrigger.focus();
      expect(shadowRoot.activeElement).toBe(shadowTrigger);

      const rendered = render(
        <FocusScope.Root loop trapped>
          <TestField label={INNER_NAME_INPUT_LABEL} />
        </FocusScope.Root>,
        { container: shadowMount },
      );

      const first = shadowMount.querySelector<HTMLInputElement>('input[name="name"]')!;
      expect(shadowRoot.activeElement).toBe(first);

      rendered.unmount();
      vi.runAllTimers();
      expect(shadowRoot.activeElement).toBe(shadowTrigger);
    });

    it('should allow moving focus between a shadow DOM scope and a light DOM branch', async () => {
      const branch = document.createElement('div');
      const branchInput = document.createElement('input');
      branchInput.setAttribute('aria-label', 'branch-input');
      branch.appendChild(branchInput);
      document.body.appendChild(branch);

      try {
        render(
          <FocusScope.Root asChild loop trapped branches={[branch]}>
            <form>
              <TestField label={INNER_NAME_INPUT_LABEL} />
              <button type="button">{INNER_SUBMIT_LABEL}</button>
            </form>
          </FocusScope.Root>,
          { container: shadowMount },
        );

        const first = shadowMount.querySelector<HTMLInputElement>('input[name="name"]')!;
        first.focus();
        expect(shadowRoot.activeElement).toBe(first);

        branchInput.focus();
        await waitFor(() => expect(document.activeElement).toBe(branchInput));

        first.focus();
        await waitFor(() => expect(shadowRoot.activeElement).toBe(first));
      } finally {
        branch.remove();
      }
    });

    it('should move focus to the container when the focused element inside shadow DOM is removed', async () => {
      function ShadowRemovableHarness() {
        const [showButton, setShowButton] = React.useState(true);
        return (
          <FocusScope.Root trapped data-testid="shadow-scope">
            <TestField label={INNER_NAME_INPUT_LABEL} />
            {showButton && (
              <button type="button" onClick={() => setShowButton(false)}>
                remove me
              </button>
            )}
          </FocusScope.Root>
        );
      }

      render(<ShadowRemovableHarness />, { container: shadowMount });

      const scope = shadowMount.querySelector<HTMLDivElement>('[data-testid="shadow-scope"]')!;
      const removableButton = shadowMount.querySelector<HTMLButtonElement>('button')!;
      removableButton.focus();
      expect(shadowRoot.activeElement).toBe(removableButton);

      fireEvent.click(removableButton);
      await waitFor(() => expect(shadowRoot.activeElement).toBe(scope));
    });

    it('should trap and restore focus inside nested open shadow roots', async () => {
      vi.useFakeTimers();
      const innerHost = document.createElement('div');
      shadowRoot.appendChild(innerHost);
      const innerShadowRoot = innerHost.attachShadow({ mode: 'open' });
      const innerMount = document.createElement('div');
      innerShadowRoot.appendChild(innerMount);

      const outerShadowTrigger = document.createElement('button');
      outerShadowTrigger.type = 'button';
      outerShadowTrigger.textContent = 'Outer shadow trigger';
      shadowRoot.insertBefore(outerShadowTrigger, innerHost);
      outerShadowTrigger.focus();
      expect(shadowRoot.activeElement).toBe(outerShadowTrigger);

      const rendered = render(
        <FocusScope.Root asChild loop trapped>
          <form>
            <TestField label={INNER_NAME_INPUT_LABEL} />
            <button type="button">{INNER_SUBMIT_LABEL}</button>
          </form>
        </FocusScope.Root>,
        { container: innerMount },
      );

      const first = innerMount.querySelector<HTMLInputElement>('input[name="name"]')!;
      const last = innerMount.querySelector<HTMLButtonElement>('button')!;
      expect(innerShadowRoot.activeElement).toBe(first);

      // Wrap backward from first to last
      const shiftTabNotCancelled = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
      expect(shiftTabNotCancelled).toBe(false);
      expect(innerShadowRoot.activeElement).toBe(last);

      // Pull focus back from the outer shadow root
      outerShadowTrigger.focus();
      expect(innerShadowRoot.activeElement).toBe(last);

      // Restore focus to the outer shadow trigger on unmount
      rendered.unmount();
      vi.runAllTimers();
      expect(shadowRoot.activeElement).toBe(outerShadowTrigger);
    });
  });
});

function TestField({ label, ...props }: { label: string } & React.ComponentProps<'input'>) {
  return (
    <label>
      <span>{label}</span>
      <input type="text" name={label.toLowerCase()} {...props} />
    </label>
  );
}

describe('FocusScope.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <FocusScope.Root
        ref={ref}
        data-testid="scope"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        Scope
      </FocusScope.Root>,
    );

    const scope = screen.getByTestId('scope');
    expect(scope.tagName).toBe('DIV');
    expect(scope).toHaveClass('custom-class');
    expect(scope.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scope);

    fireEvent.click(scope);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <FocusScope.Root
        asChild
        ref={ref}
        data-testid="scope"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>Scope</article>
      </FocusScope.Root>,
    );

    const scope = screen.getByTestId('scope');
    expect(scope.tagName).toBe('ARTICLE');
    // The scope's own `tabIndex` has to land on the slotted element too, since it is what makes the
    // container focusable when it holds no tabbable candidates.
    expect(scope).toHaveAttribute('tabindex', '-1');
    expect(scope).toHaveClass('custom-class');
    expect(scope.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scope);

    fireEvent.click(scope);
    expect(onClick).toHaveBeenCalled();
  });

  // A trapped scope adds focus listeners and a mutation observer around the same element, so it is
  // worth checking that the props still reach it.
  it('forwards props to the child element when `asChild` is set on a trapped, looping scope', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <FocusScope.Root
        trapped
        loop
        asChild
        ref={ref}
        data-testid="scope"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <button type="button">Inside</button>
        </article>
      </FocusScope.Root>,
    );

    const scope = screen.getByTestId('scope');
    expect(scope.tagName).toBe('ARTICLE');
    expect(scope).toHaveClass('custom-class');
    expect(scope.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scope);

    fireEvent.click(scope);
    expect(onClick).toHaveBeenCalled();
  });
});
