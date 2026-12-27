import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as Tabs from './tabs';

describe('tab activation', () => {
  afterEach(cleanup);

  it('does not activate an automatic tab on programmatic focus', () => {
    const onValueChange = vi.fn();
    render(
      <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">One content</Tabs.Content>
        <Tabs.Content value="two">Two content</Tabs.Content>
      </Tabs.Root>,
    );

    const inactiveTab = screen.getByRole('tab', { name: 'Two' });
    act(() => inactiveTab.focus());

    expect(inactiveTab).toHaveFocus();
    expect(inactiveTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('One content');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  describe.each(['automatic', 'manual'] as const)('in %s activation mode', (activationMode) => {
    it.each([
      { key: 'ArrowLeft', name: 'Two', value: 'two' },
      { key: 'ArrowRight', name: 'Four', value: 'four' },
      { key: 'Home', name: 'One', value: 'one' },
      { key: 'End', name: 'Five', value: 'five' },
    ])('moves focus with $key, selecting only in automatic mode', async ({ key, name, value }) => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(
        <Tabs.Root
          defaultValue="three"
          activationMode={activationMode}
          onValueChange={onValueChange}
        >
          <Tabs.List>
            <Tabs.Trigger value="one">One</Tabs.Trigger>
            <Tabs.Trigger value="two">Two</Tabs.Trigger>
            <Tabs.Trigger value="three">Three</Tabs.Trigger>
            <Tabs.Trigger value="four">Four</Tabs.Trigger>
            <Tabs.Trigger value="five">Five</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>,
      );

      await user.tab();
      expect(screen.getByRole('tab', { name: 'Three' })).toHaveFocus();
      await user.keyboard(`{${key}}`);

      const nextTab = screen.getByRole('tab', { name });
      await waitFor(() => expect(nextTab).toHaveFocus());
      if (activationMode === 'automatic') {
        expect(nextTab).toHaveAttribute('aria-selected', 'true');
        expect(onValueChange).toHaveBeenCalledExactlyOnceWith(value);
      } else {
        expect(screen.getByRole('tab', { name: 'Three' })).toHaveAttribute('aria-selected', 'true');
        expect(onValueChange).not.toHaveBeenCalled();
      }
    });
  });

  // Regression test for https://github.com/radix-ui/primitives/issues/4136
  it('activates each tab in turn when arrow keys are pressed before focus moves', async () => {
    const onValueChange = vi.fn();
    render(
      <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
          <Tabs.Trigger value="three">Three</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">One content</Tabs.Content>
        <Tabs.Content value="two">Two content</Tabs.Content>
        <Tabs.Content value="three">Three content</Tabs.Content>
      </Tabs.Root>,
    );

    const firstTab = screen.getByRole('tab', { name: 'One' });
    const lastTab = screen.getByRole('tab', { name: 'Three' });
    act(() => firstTab.focus());
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    await waitFor(() => expect(lastTab).toHaveFocus());
    expect(lastTab).toHaveAttribute('aria-selected', 'true');
    expect(lastTab).toHaveAttribute('data-state', 'active');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Three content');
    expect(onValueChange.mock.calls).toEqual([['two'], ['three']]);
  });

  it.each([
    { key: 'ArrowRight', mutation: 'removed', expectedName: 'Three', expectedValue: 'three' },
    { key: 'ArrowRight', mutation: 'disabled', expectedName: 'Three', expectedValue: 'three' },
    { key: 'ArrowLeft', mutation: 'removed', expectedName: 'One', expectedValue: 'one' },
    { key: 'ArrowLeft', mutation: 'disabled', expectedName: 'One', expectedValue: 'one' },
  ] as const)(
    'selects $expectedName when pressing $key on Two and Two is $mutation before focus moves',
    async ({ key, mutation, expectedName, expectedValue }) => {
      const onValueChange = vi.fn();

      function DynamicTabs({
        hideTwo = false,
        disableTwo = false,
      }: {
        hideTwo?: boolean;
        disableTwo?: boolean;
      }) {
        return (
          <Tabs.Root defaultValue="two" onValueChange={onValueChange}>
            <Tabs.List>
              <Tabs.Trigger value="one">One</Tabs.Trigger>
              {!hideTwo && (
                <Tabs.Trigger value="two" disabled={disableTwo}>
                  Two
                </Tabs.Trigger>
              )}
              <Tabs.Trigger value="three">Three</Tabs.Trigger>
              <Tabs.Trigger value="four">Four</Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
        );
      }

      const { rerender } = render(<DynamicTabs />);
      const tabTwo = screen.getByRole('tab', { name: 'Two' });
      act(() => tabTwo.focus());
      fireEvent.keyDown(tabTwo, { key });
      rerender(
        <DynamicTabs hideTwo={mutation === 'removed'} disableTwo={mutation === 'disabled'} />,
      );

      const expectedTab = screen.getByRole('tab', { name: expectedName });
      await waitFor(() => expect(expectedTab).toHaveFocus());
      expect(expectedTab).toHaveAttribute('aria-selected', 'true');
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith(expectedValue);
    },
  );

  it.each(['{Enter}', '[Space]'])('activates a focused manual tab with %s', async (key) => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Tabs.Root defaultValue="one" activationMode="manual" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const tab = screen.getByRole('tab', { name: 'Two' });
    act(() => tab.focus());
    await user.keyboard(key);

    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('two');
  });

  it.each(['{Enter}', '[Space]'])('requests a controlled selection once for %s', async (key) => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onClick = vi.fn();
    render(
      <Tabs.Root value="one" activationMode="manual" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two" onClick={onClick}>
            Two
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const tab = screen.getByRole('tab', { name: 'Two' });
    act(() => tab.focus());
    await user.keyboard(key);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('two');
    expect(tab).toHaveAttribute('aria-selected', 'false');
  });

  it('allows a virtual click after a keypress that did not produce a click', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Tabs.Root value="one" activationMode="manual" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two" asChild>
            <div>Two</div>
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const tab = screen.getByRole('tab', { name: 'Two' });
    act(() => tab.focus());
    await user.keyboard('[Space]');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('two');

    fireEvent.click(tab, { detail: 0 });

    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('activates a tab on a virtual click without a mousedown', () => {
    const onValueChange = vi.fn();
    const onMouseDown = vi.fn();
    render(
      <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two" onMouseDown={onMouseDown}>
            Two
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const tab = screen.getByRole('tab', { name: 'Two' });
    fireEvent.click(tab, { detail: 0 });

    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('two');
    expect(onMouseDown).not.toHaveBeenCalled();
  });

  it('activates a tab on a virtual click on its child', () => {
    const onValueChange = vi.fn();
    render(
      <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">
            <span>Two</span>
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    fireEvent.click(screen.getByText('Two'), { detail: 0 });

    expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('two');
  });

  it('activates a tab on a virtual click on its child in an iframe', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    try {
      const iframeBody = iframe.contentDocument!.body;
      const { unmount } = render(
        ReactDOM.createPortal(
          <Tabs.Root defaultValue="one">
            <Tabs.List>
              <Tabs.Trigger value="one">One</Tabs.Trigger>
              <Tabs.Trigger value="two">
                <span>Two</span>
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>,
          iframeBody,
        ),
      );

      const child = within(iframeBody).getByText('Two');
      expect(child).not.toBeInstanceOf(Node);
      fireEvent.click(child, { detail: 0 });

      expect(within(iframeBody).getByRole('tab', { name: 'Two' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      unmount();
    } finally {
      iframe.remove();
    }
  });

  it('does not activate a tab when a virtual click is prevented', () => {
    const onValueChange = vi.fn();
    render(
      <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two" onClick={(event) => event.preventDefault()}>
            Two
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Two' }), { detail: 0 });

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([
    { preventMouseDown: true, ctrlKey: false },
    { preventMouseDown: false, ctrlKey: true },
  ])(
    'does not activate from a pointer click after a prevented or control mousedown (%j)',
    ({ preventMouseDown, ctrlKey }) => {
      const onValueChange = vi.fn();
      render(
        <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Trigger value="one">One</Tabs.Trigger>
            <Tabs.Trigger
              value="two"
              onMouseDown={preventMouseDown ? (event) => event.preventDefault() : undefined}
            >
              Two
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>,
      );

      const tab = screen.getByRole('tab', { name: 'Two' });
      fireEvent.mouseDown(tab, { button: 0, ctrlKey });
      fireEvent.click(tab, { button: 0, ctrlKey, detail: 1 });

      expect(tab).toHaveAttribute('aria-selected', 'false');
      expect(onValueChange).not.toHaveBeenCalled();
    },
  );
});

// Regression test for https://github.com/radix-ui/primitives/issues/3600
describe('blur of focusable descendants when switching tabs', () => {
  afterEach(cleanup);

  const TabsWithInput = ({
    onInputBlur,
    ...props
  }: React.ComponentProps<typeof Tabs.Root> & { onInputBlur?: (() => void) | undefined }) => (
    <Tabs.Root defaultValue="one" {...props}>
      <Tabs.List>
        <Tabs.Trigger value="one">One</Tabs.Trigger>
        <Tabs.Trigger value="two">Two</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="one">
        <input data-testid="input" onBlur={onInputBlur} />
      </Tabs.Content>
      <Tabs.Content value="two">Two content</Tabs.Content>
    </Tabs.Root>
  );

  it('fires onBlur on an input inside the active tab when clicking another trigger', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(<TabsWithInput onInputBlur={onBlur} />);

    const input = screen.getByTestId('input');
    input.focus();
    expect(input).toHaveFocus();

    await user.click(screen.getByText('Two'));

    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Two content')).toBeVisible();
  });

  it('moves focus out of the active panel before selecting a tab on a virtual click', () => {
    const onBlur = vi.fn();
    render(<TabsWithInput onInputBlur={onBlur} />);

    const input = screen.getByTestId('input');
    act(() => input.focus());
    expect(input).toHaveFocus();

    const trigger = screen.getByRole('tab', { name: 'Two' });
    fireEvent.click(trigger, { detail: 0 });

    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveFocus();
    expect(screen.getByText('Two content')).toBeVisible();
  });

  it('still activates a tab on mousedown (before the click completes)', () => {
    const onValueChange = vi.fn();
    render(<TabsWithInput activationMode="manual" onValueChange={onValueChange} />);

    fireEvent.mouseDown(screen.getByText('Two'), { button: 0 });
    expect(onValueChange).toHaveBeenCalledWith('two');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4224
describe('focus and value changes after clicking a trigger', () => {
  afterEach(cleanup);

  it('focuses the active trigger when tabbing back into the list after a click', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Trigger value="one">One</Tabs.Trigger>
            <Tabs.Trigger value="two">Two</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="one">One content</Tabs.Content>
          <Tabs.Content value="two">Two content</Tabs.Content>
        </Tabs.Root>
      </>,
    );

    await user.click(screen.getByText('Two'));
    expect(screen.getByText('Two')).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByText('Before')).toHaveFocus();

    await user.tab();
    expect(screen.getByText('Two')).toHaveFocus();
  });

  it('focuses the active trigger when tabbing into the list after a right click', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Trigger value="one">One</Tabs.Trigger>
            <Tabs.Trigger value="two">Two</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="one">One content</Tabs.Content>
          <Tabs.Content value="two">Two content</Tabs.Content>
        </Tabs.Root>
      </>,
    );

    screen.getByText('Before').focus();
    await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Two') });
    expect(screen.getByText('Before')).toHaveFocus();

    await user.tab();
    expect(screen.getByText('One')).toHaveFocus();
  });

  it('calls onValueChange once when clicking an inactive trigger in a controlled Tabs', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const ControlledTabs = () => {
      const [value, setValue] = React.useState('one');
      return (
        <Tabs.Root
          value={value}
          onValueChange={(newValue) => {
            onValueChange(newValue);
            setValue(newValue);
          }}
        >
          <Tabs.List>
            <Tabs.Trigger value="one">One</Tabs.Trigger>
            <Tabs.Trigger value="two">Two</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="one">One content</Tabs.Content>
          <Tabs.Content value="two">Two content</Tabs.Content>
        </Tabs.Root>
      );
    };
    render(<ControlledTabs />);

    await user.click(screen.getByText('Two'));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('two');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3232
describe('keys from focusable descendants', () => {
  afterEach(cleanup);

  const TabsWithPortaledInput = (props: React.ComponentProps<typeof Tabs.Root>) => (
    <Tabs.Root defaultValue="one" activationMode="manual" {...props}>
      <Tabs.List>
        <Tabs.Trigger value="one">One</Tabs.Trigger>
        <Tabs.Trigger value="two">
          Two
          {ReactDOM.createPortal(<input data-testid="input" defaultValue="" />, document.body)}
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="one">One content</Tabs.Content>
      <Tabs.Content value="two">Two content</Tabs.Content>
    </Tabs.Root>
  );

  it('does not activate a tab from Space/Enter typed into a portaled focusable descendant', () => {
    const onValueChange = vi.fn();
    render(<TabsWithPortaledInput onValueChange={onValueChange} />);
    const input = screen.getByTestId('input');
    input.focus();
    fireEvent.keyDown(input, { key: ' ' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('does not activate a tab from a virtual click on a portaled focusable descendant', () => {
    const onValueChange = vi.fn();
    render(<TabsWithPortaledInput onValueChange={onValueChange} />);

    fireEvent.click(screen.getByTestId('input'), { detail: 0 });

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('still activates the tab via Space/Enter when the trigger itself is focused', () => {
    const onValueChange = vi.fn();
    render(<TabsWithPortaledInput onValueChange={onValueChange} />);
    const trigger = screen.getByText('Two');
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith('two');
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/2915
describe('keys from an editable descendant trigger', () => {
  afterEach(cleanup);

  const TabsWithEditableTriggers = (props: React.ComponentProps<typeof Tabs.Root>) => (
    <Tabs.Root defaultValue="one" activationMode="manual" {...props}>
      <Tabs.List>
        <Tabs.Trigger value="one" asChild>
          <div>
            <input data-testid="input-one" defaultValue="Foo" />
          </div>
        </Tabs.Trigger>
        <Tabs.Trigger value="two" asChild>
          <div>
            <input data-testid="input-two" defaultValue="Bar" />
          </div>
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="one">One content</Tabs.Content>
      <Tabs.Content value="two">Two content</Tabs.Content>
    </Tabs.Root>
  );

  it('does not activate a tab from Space typed into a nested editable input', () => {
    const onValueChange = vi.fn();
    render(<TabsWithEditableTriggers onValueChange={onValueChange} />);
    const inputTwo = screen.getByTestId('input-two');
    inputTwo.focus();
    fireEvent.keyDown(inputTwo, { key: ' ' });
    fireEvent.keyDown(inputTwo, { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Tabs.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Tabs.Root
        defaultValue="one"
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Tabs.List />
      </Tabs.Root>,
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
      <Tabs.Root
        defaultValue="one"
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <Tabs.List />
        </article>
      </Tabs.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveAttribute('data-orientation', 'horizontal');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Tabs.List', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List
          ref={ref}
          data-testid="list"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Tabs.Trigger value="one">Trigger</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const list = screen.getByTestId('list');
    expect(list).toHaveClass('custom-class');
    expect(list.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(list);

    fireEvent.click(list);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List
          asChild
          ref={ref}
          data-testid="list"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <Tabs.Trigger value="one">Trigger</Tabs.Trigger>
          </article>
        </Tabs.List>
      </Tabs.Root>,
    );

    const list = screen.getByTestId('list');
    expect(list.tagName).toBe('ARTICLE');
    expect(list).toHaveAttribute('role', 'tablist');
    expect(list).toHaveAttribute('aria-orientation', 'horizontal');
    expect(list).toHaveClass('custom-class');
    expect(list.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(list);

    fireEvent.click(list);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Tabs.Trigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger
            value="one"
            ref={ref}
            data-testid="trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            Trigger
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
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
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger
            value="one"
            asChild
            ref={ref}
            data-testid="trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <button type="button">Trigger</button>
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('role', 'tab');
    expect(trigger).toHaveAttribute('aria-selected', 'true');
    expect(trigger).toHaveAttribute('data-state', 'active');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Tabs.Content', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Tabs.Root defaultValue="one">
        <Tabs.Content
          value="one"
          ref={ref}
          data-testid="content"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Content
        </Tabs.Content>
      </Tabs.Root>,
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
      <Tabs.Root defaultValue="one">
        <Tabs.Content
          value="one"
          asChild
          ref={ref}
          data-testid="content"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>Content</article>
        </Tabs.Content>
      </Tabs.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'tabpanel');
    expect(content).toHaveAttribute('data-state', 'active');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not replay its animation after an `<Activity>` hide and show', async () => {
    function Test({ mode }: { mode: 'visible' | 'hidden' }) {
      return (
        <React.Activity mode={mode}>
          <Tabs.Root defaultValue="one">
            <Tabs.List>
              <Tabs.Trigger value="one">One</Tabs.Trigger>
              <Tabs.Trigger value="two">Two</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="one">Content one</Tabs.Content>
            <Tabs.Content value="two">Content two</Tabs.Content>
          </Tabs.Root>
        </React.Activity>
      );
    }

    const rendered = render(<Test mode="visible" />);
    // Animations are allowed again one frame after the mount.
    await new Promise((resolve) => requestAnimationFrame(resolve));

    rendered.rerender(<Test mode="hidden" />);
    rendered.rerender(<Test mode="visible" />);

    expect(screen.getByText('Content one').style.animationDuration).toBe('0s');
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/4197
describe('handlers with a narrower parameter type than the prop', () => {
  afterEach(cleanup);

  type TabValue = 'one' | 'two';

  it('accepts an `onValueChange` handler typed with the tab values', () => {
    const handleValueChange = vi.fn((value: TabValue) => value);

    render(
      <Tabs.Root defaultValue="one" onValueChange={handleValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );
    fireEvent.mouseDown(screen.getByText('Two'), { button: 0 });

    expect(handleValueChange).toHaveBeenCalledWith('two');
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/4262
describe('focus-visible on mouse click', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('focuses the trigger on mousedown without forcing a visible focus indicator', () => {
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger value="one">One</Tabs.Trigger>
          <Tabs.Trigger value="two">Two</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );

    const trigger = screen.getByText('Two');
    fireEvent.mouseDown(trigger, { button: 0 });

    expect(trigger).toHaveFocus();
    expect(focusSpy).toHaveBeenCalledWith(expect.objectContaining({ focusVisible: false }));
  });
});
