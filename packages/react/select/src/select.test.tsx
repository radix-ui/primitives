import * as React from 'react';
import * as ReactDOM from 'react-dom';
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { assertStableComposedRef } from '@repo/test-utils/ref-stability';
import {
  unstable_PortalRegistryProvider as PortalRegistryProvider,
  unstable_usePortalRegistry as usePortalRegistry,
  type unstable_PortalRegistry as PortalRegistry,
} from '@radix-ui/react-portal';
import * as Select from './select';

const PLACEHOLDER_TEXT = 'Pick one';
const CLEAR_TEXT = 'None';

const SelectTest = (props: React.ComponentProps<typeof Select.Root>) => (
  <Select.Root {...props}>
    <Select.Trigger aria-label="Choice">
      <Select.Value placeholder={PLACEHOLDER_TEXT} />
    </Select.Trigger>
    <Select.Portal>
      <Select.Content position="popper">
        <Select.Viewport>
          <Select.Item value="apple">
            <Select.ItemText>Apple</Select.ItemText>
          </Select.Item>
          <Select.Item value="banana">
            <Select.ItemText>Banana</Select.ItemText>
          </Select.Item>
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
);

const SelectClearableTest = (props: React.ComponentProps<typeof Select.Root>) => (
  <Select.Root {...props}>
    <Select.Trigger aria-label="Choice">
      <Select.Value placeholder={PLACEHOLDER_TEXT} />
    </Select.Trigger>
    <Select.Portal>
      <Select.Content position="popper">
        <Select.Viewport>
          <Select.Item value="">
            <Select.ItemText>{CLEAR_TEXT}</Select.ItemText>
          </Select.Item>
          <Select.Item value="apple">
            <Select.ItemText>Apple</Select.ItemText>
          </Select.Item>
          <Select.Item value="banana">
            <Select.ItemText>Banana</Select.ItemText>
          </Select.Item>
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
);

describe('aria-controls', () => {
  afterEach(cleanup);

  it('should not reference a non-existent element while closed', () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
  });

  it('should reference the rendered content while open', async () => {
    render(<SelectTest defaultOpen />);
    const trigger = screen.getByRole('combobox', { hidden: true });
    const content = await waitFor(() => screen.getByRole('listbox'));

    expect(content.id).toBeTruthy();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });
});

describe('given a closed Select with popper positioning', () => {
  afterEach(cleanup);

  it('positions the content against the trigger once it opens', async () => {
    const { rerender } = render(<SelectTest open={false} />);
    await act(async () => {});
    const getBoundingClientRect = vi.spyOn(
      screen.getByRole('combobox', { name: 'Choice' }),
      'getBoundingClientRect',
    );

    rerender(<SelectTest open />);
    await act(async () => {});

    expect(screen.getByRole('listbox')).toBeVisible();
    expect(getBoundingClientRect).toHaveBeenCalled();
  });
});

describe('clearing an optional value (#2706)', () => {
  afterEach(cleanup);

  it('allows a `Select.Item` with an empty string value to be rendered', async () => {
    expect(() => render(<SelectClearableTest defaultOpen />)).not.toThrow();
    const clearItem = await waitFor(() => screen.getByText(CLEAR_TEXT));
    expect(clearItem).toBeInTheDocument();
  });

  it('marks the empty value item as selected when the value is empty', async () => {
    render(<SelectClearableTest defaultOpen value="" />);
    const clearItem = await waitFor(() =>
      screen.getByRole('option', { name: CLEAR_TEXT, hidden: true }),
    );
    expect(clearItem).toHaveAttribute('data-state', 'checked');
  });

  it('shows the placeholder (not the item text) when the empty value item is selected', async () => {
    render(<SelectClearableTest value="" />);
    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveTextContent(PLACEHOLDER_TEXT);
    expect(trigger).not.toHaveTextContent(CLEAR_TEXT);
    expect(trigger).toHaveAttribute('data-placeholder');
  });

  it('lets the user reset a previously selected value back to the placeholder', async () => {
    function ControlledSelect() {
      const [value, setValue] = React.useState<string | undefined>('apple');
      return <SelectClearableTest value={value} onValueChange={setValue} defaultOpen />;
    }

    render(<ControlledSelect />);
    const trigger = screen.getByRole('combobox', { hidden: true });

    // Value starts as "apple" and the trigger reflects it.
    await waitFor(() => expect(trigger).toHaveTextContent('Apple'));
    expect(trigger).not.toHaveAttribute('data-placeholder');

    // Selecting the empty value item clears the selection.
    const clearItem = screen.getByRole('option', { name: CLEAR_TEXT, hidden: true });
    fireEvent.click(clearItem);

    await waitFor(() => expect(trigger).toHaveTextContent(PLACEHOLDER_TEXT));
    expect(trigger).not.toHaveTextContent('Apple');
    expect(trigger).toHaveAttribute('data-placeholder');
  });

  it('renders a single empty native option when a clear item is provided', async () => {
    const { container } = render(
      <form>
        <SelectClearableTest name="fruit" value="" defaultOpen />
      </form>,
    );
    // Wait for items to register their native options.
    await waitFor(() => {
      const nativeSelect = container.querySelector('select');
      const optionValues = Array.from(nativeSelect?.querySelectorAll('option') ?? []).map(
        (o) => o.value,
      );
      expect(optionValues).toContain('apple');
    });
    const nativeSelect = container.querySelector('select');
    const emptyOptions = Array.from(nativeSelect?.querySelectorAll('option') ?? []).filter(
      (option) => option.value === '',
    );
    expect(emptyOptions).toHaveLength(1);
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4197
describe('handlers with a narrower parameter type than the prop', () => {
  afterEach(cleanup);

  type Fruit = 'apple' | 'banana';

  it('accepts an `onValueChange` handler typed with the item values on a controlled select', async () => {
    const handleValueChange = vi.fn((value: Fruit) => value);

    function ControlledSelect() {
      const [value, setValue] = React.useState<Fruit>('apple');
      return (
        <SelectTest
          value={value}
          onValueChange={(nextValue: Fruit) => {
            handleValueChange(nextValue);
            setValue(nextValue);
          }}
          defaultOpen
        />
      );
    }

    render(<ControlledSelect />);
    const bananaItem = await waitFor(() =>
      screen.getByRole('option', { name: 'Banana', hidden: true }),
    );
    fireEvent.click(bananaItem);

    expect(handleValueChange).toHaveBeenCalledWith('banana');
  });

  it('accepts an `onValueChange` handler typed with the item values on an uncontrolled select', async () => {
    const handleValueChange = vi.fn((value: Fruit) => value);

    render(<SelectTest defaultValue="apple" onValueChange={handleValueChange} defaultOpen />);
    const bananaItem = await waitFor(() =>
      screen.getByRole('option', { name: 'Banana', hidden: true }),
    );
    fireEvent.click(bananaItem);

    expect(handleValueChange).toHaveBeenCalledWith('banana');
  });

  it('accepts an `onOpenChange` handler typed with a narrower parameter', async () => {
    const handleOpenChange = vi.fn((open: false) => open);

    render(<SelectTest onOpenChange={handleOpenChange} defaultOpen />);
    const bananaItem = await waitFor(() =>
      screen.getByRole('option', { name: 'Banana', hidden: true }),
    );
    fireEvent.click(bananaItem);

    expect(handleOpenChange).toHaveBeenCalledWith(false);
  });
});

// Regression test for https://github.com/radix-ui/primitives/issues/1663
describe('given all select items are disabled', () => {
  afterEach(cleanup);

  it('positions content relative to the trigger', async () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger aria-label="Choice">
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="a" disabled>
                <Select.ItemText>Option A</Select.ItemText>
              </Select.Item>
              <Select.Item value="b" disabled>
                <Select.ItemText>Option B</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const content = await waitFor(() => screen.getByRole('listbox'));
    const options = screen.getAllByRole('option', { hidden: true });
    expect(options).toHaveLength(2);

    await waitFor(() => {
      expect(content.parentElement?.style.minWidth).not.toBe('');
    });
  });
});

describe('given `collisionStrategy` with item-aligned positioning', () => {
  afterEach(cleanup);

  it('does not render the Popper-only prop onto the content element', async () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger aria-label="Choice">
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="item-aligned" collisionStrategy="shift">
            <Select.Viewport>
              <Select.Item value="a">
                <Select.ItemText>Option A</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const content = await waitFor(() => screen.getByRole('listbox'));
    expect(content).not.toHaveAttribute('collisionstrategy');
    expect(content).not.toHaveAttribute('collisionStrategy');
  });
});

describe('disabled item', () => {
  afterEach(cleanup);

  const SelectWithDisabledItem = (
    props: React.ComponentProps<typeof Select.Root> & { onItemClick?: (() => void) | undefined },
  ) => {
    const { onItemClick, ...rootProps } = props;
    return (
      <Select.Root defaultOpen {...rootProps}>
        <Select.Trigger aria-label="Choice">
          <Select.Value placeholder={PLACEHOLDER_TEXT} />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper">
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
              <Select.Item value="banana" disabled onClick={onItemClick}>
                <Select.ItemText>Banana</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    );
  };

  it('does not select a disabled item that is clicked', async () => {
    const onValueChange = vi.fn();
    render(<SelectWithDisabledItem onValueChange={onValueChange} />);
    const banana = await waitFor(() =>
      screen.getByRole('option', { name: 'Banana', hidden: true }),
    );
    fireEvent.click(banana);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('still calls a consumer-provided `onClick` on a disabled item', async () => {
    const onItemClick = vi.fn();
    render(<SelectWithDisabledItem onItemClick={onItemClick} />);
    const banana = await waitFor(() =>
      screen.getByRole('option', { name: 'Banana', hidden: true }),
    );
    fireEvent.click(banana);
    expect(onItemClick).toHaveBeenCalledTimes(1);
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3232
describe('keys from focusable descendants', () => {
  afterEach(cleanup);

  const SelectWithPortaledInput = (props: React.ComponentProps<typeof Select.Root>) => (
    <Select.Root defaultOpen {...props}>
      <Select.Trigger aria-label="Choice">
        <Select.Value placeholder={PLACEHOLDER_TEXT} />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper">
          <Select.Viewport>
            <Select.Item value="apple">
              <Select.ItemText>Apple</Select.ItemText>
              {ReactDOM.createPortal(<input data-testid="input" defaultValue="" />, document.body)}
            </Select.Item>
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );

  it('does not select an item from Space/Enter typed into a portaled focusable descendant', async () => {
    const onValueChange = vi.fn();
    render(<SelectWithPortaledInput onValueChange={onValueChange} />);
    const input = await waitFor(() => screen.getByTestId('input'));
    input.focus();
    fireEvent.keyDown(input, { key: ' ' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('still selects the item via Enter when the item itself is focused', async () => {
    const onValueChange = vi.fn();
    render(<SelectWithPortaledInput onValueChange={onValueChange} />);
    const item = await waitFor(() => screen.getByRole('option', { name: 'Apple', hidden: true }));
    item.focus();
    fireEvent.keyDown(item, { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith('apple');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/3963
describe('Select ref stability', () => {
  afterEach(cleanup);

  const renderOpenSelect =
    (slot: 'content' | 'item' | 'itemText') => (ref: React.RefCallback<any>) => (
      <Select.Root defaultOpen>
        <Select.Trigger aria-label="Choice">
          <Select.Value placeholder={PLACEHOLDER_TEXT} />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content ref={slot === 'content' ? ref : undefined}>
            <Select.Viewport>
              <Select.Item value="apple" ref={slot === 'item' ? ref : undefined}>
                <Select.ItemText ref={slot === 'itemText' ? ref : undefined}>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    );

  it('keeps a stable composed ref on Content', () => {
    assertStableComposedRef(renderOpenSelect('content'));
  });

  it('keeps a stable composed ref on Item', () => {
    assertStableComposedRef(renderOpenSelect('item'));
  });

  it('keeps a stable composed ref on ItemText', () => {
    assertStableComposedRef(renderOpenSelect('itemText'));
  });
});

describe('given a Select in a form that cancels its reset', () => {
  afterEach(cleanup);

  it('should keep its value', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <form onReset={(event) => event.preventDefault()}>
        {/* Keep the content open so the items (and their selection state) stay mounted. */}
        <SelectTest
          name="fruit"
          defaultValue="apple"
          onValueChange={onValueChange}
          open
          onOpenChange={() => {}}
        />
        <button type="reset">Reset</button>
      </form>,
    );
    const form = container.querySelector('form')!;
    const select = container.querySelector('select')!;
    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });

    await act(async () => fireEvent.click(banana));
    expect(onValueChange).toHaveBeenCalledTimes(1);

    await act(async () => fireEvent.click(screen.getByText('Reset')));
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(apple).toHaveAttribute('data-state', 'unchecked');
    expect(banana).toHaveAttribute('data-state', 'checked');
    expect(select.value).toBe('banana');
    expect(new FormData(form).get('fruit')).toBe('banana');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});

describe('given a Select in a form that is reset', () => {
  afterEach(cleanup);

  describe('uncontrolled', () => {
    it('should restore its `defaultValue` when the form is reset', async () => {
      render(
        <form>
          {/* Keep the content open so the items (and their selection state) stay mounted. */}
          <SelectTest name="fruit" defaultValue="apple" open onOpenChange={() => {}} />
          <button type="reset">Reset</button>
        </form>,
      );

      const listbox = await screen.findByRole('listbox', { hidden: true });
      const apple = within(listbox).getByRole('option', { name: 'Apple' });
      const banana = within(listbox).getByRole('option', { name: 'Banana' });

      expect(apple).toHaveAttribute('data-state', 'checked');

      act(() => fireEvent.click(banana));
      expect(banana).toHaveAttribute('data-state', 'checked');
      expect(apple).toHaveAttribute('data-state', 'unchecked');

      act(() => fireEvent.click(screen.getByText('Reset')));
      expect(apple).toHaveAttribute('data-state', 'checked');
      expect(banana).toHaveAttribute('data-state', 'unchecked');
    });

    it('should restore the placeholder when reset with no initial value', async () => {
      render(
        <form>
          {/* Keep the content open so the items (and their selection state) stay mounted. */}
          <SelectTest name="fruit" open onOpenChange={() => {}} />
          <button type="reset">Reset</button>
        </form>,
      );

      const trigger = screen.getByRole('combobox', { name: 'Choice', hidden: true });
      // No value selected initially, so the placeholder is shown.
      expect(trigger).toHaveTextContent(PLACEHOLDER_TEXT);

      const listbox = await screen.findByRole('listbox', { hidden: true });
      const banana = within(listbox).getByRole('option', { name: 'Banana' });
      act(() => fireEvent.click(banana));
      expect(banana).toHaveAttribute('data-state', 'checked');
      expect(trigger).not.toHaveTextContent(PLACEHOLDER_TEXT);

      act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset', hidden: true })));
      expect(banana).toHaveAttribute('data-state', 'unchecked');
      expect(trigger).toHaveTextContent(PLACEHOLDER_TEXT);
    });
  });

  describe('controlled', () => {
    it('should restore its initial `value` when the form is reset', async () => {
      function ControlledSelect() {
        const [value, setValue] = React.useState('apple');
        return (
          <form>
            <SelectTest
              name="fruit"
              value={value}
              onValueChange={setValue}
              open
              onOpenChange={() => {}}
            />
            <button type="reset">Reset</button>
          </form>
        );
      }

      render(<ControlledSelect />);

      const listbox = await screen.findByRole('listbox', { hidden: true });
      const apple = within(listbox).getByRole('option', { name: 'Apple' });
      expect(apple).toHaveAttribute('data-state', 'checked');

      const banana = within(listbox).getByRole('option', { name: 'Banana' });
      act(() => fireEvent.click(banana));
      expect(banana).toHaveAttribute('data-state', 'checked');
      expect(apple).toHaveAttribute('data-state', 'unchecked');

      act(() => fireEvent.click(screen.getByText('Reset')));
      expect(apple).toHaveAttribute('data-state', 'checked');
      expect(banana).toHaveAttribute('data-state', 'unchecked');
    });
  });

  describe('external form association', () => {
    it('should restore its `defaultValue` when reset from an external form', async () => {
      render(
        <>
          <form id="select-reset-form">
            <button type="reset">Reset</button>
          </form>
          <SelectTest
            name="fruit"
            form="select-reset-form"
            defaultValue="apple"
            open
            onOpenChange={() => {}}
          />
        </>,
      );

      const listbox = await screen.findByRole('listbox', { hidden: true });
      const apple = within(listbox).getByRole('option', { name: 'Apple' });
      expect(apple).toHaveAttribute('data-state', 'checked');

      const banana = within(listbox).getByRole('option', { name: 'Banana' });
      act(() => fireEvent.click(banana));
      expect(banana).toHaveAttribute('data-state', 'checked');

      act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset', hidden: true })));
      expect(apple).toHaveAttribute('data-state', 'checked');
      expect(banana).toHaveAttribute('data-state', 'unchecked');
    });

    it('should restore its initial `value` when reset from an external form', async () => {
      function ControlledSelect() {
        const [value, setValue] = React.useState('apple');
        return (
          <>
            <form id="select-reset-form">
              <button type="reset">Reset</button>
            </form>
            <SelectTest
              name="fruit"
              form="select-reset-form"
              value={value}
              onValueChange={setValue}
              open
              onOpenChange={() => {}}
            />
          </>
        );
      }

      render(<ControlledSelect />);

      const listbox = await screen.findByRole('listbox', { hidden: true });
      const apple = within(listbox).getByRole('option', { name: 'Apple' });
      expect(apple).toHaveAttribute('data-state', 'checked');

      const banana = within(listbox).getByRole('option', { name: 'Banana' });
      act(() => fireEvent.click(banana));
      expect(banana).toHaveAttribute('data-state', 'checked');

      act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset', hidden: true })));
      expect(apple).toHaveAttribute('data-state', 'checked');
      expect(banana).toHaveAttribute('data-state', 'unchecked');
    });
  });
});

describe('given an uncontrolled Select in a form with an action', () => {
  afterEach(cleanup);

  function ActionForm() {
    const [saved, formAction] = React.useActionState(
      (_previous: string, formData: FormData) => String(formData.get('fruit')),
      'apple',
    );
    return (
      <form action={formAction}>
        {/* Keep the content open so the items (and their selection state) stay mounted. */}
        <SelectTest name="fruit" defaultValue={saved} open onOpenChange={() => {}} />
        <output data-testid="saved">{saved}</output>
        <button type="submit">Save</button>
      </form>
    );
  }

  it('should keep the `defaultValue` saved by the action after the form resets', async () => {
    const { container } = render(<ActionForm />);
    const form = container.querySelector('form')!;

    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });
    await act(async () => fireEvent.click(banana));
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('banana'));

    expect(apple).toHaveAttribute('data-state', 'unchecked');
    expect(banana).toHaveAttribute('data-state', 'checked');
    expect(new FormData(form).get('fruit')).toBe('banana');
  });

  it('should keep the `defaultValue` saved by each action after the form resets', async () => {
    const { container } = render(<ActionForm />);
    const form = container.querySelector('form')!;

    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });
    await act(async () => fireEvent.click(banana));
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('banana'));

    await act(async () => fireEvent.click(apple));
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('apple'));

    expect(apple).toHaveAttribute('data-state', 'checked');
    expect(banana).toHaveAttribute('data-state', 'unchecked');
    expect(new FormData(form).get('fruit')).toBe('apple');
  });
});

describe('given an uncontrolled Select whose `defaultValue` changes', () => {
  afterEach(cleanup);

  function FormWithDefault({ defaultValue }: { defaultValue?: string }) {
    return (
      <form>
        {/* Keep the content open so the items (and their selection state) stay mounted. */}
        <SelectTest name="fruit" defaultValue={defaultValue} open onOpenChange={() => {}} />
      </form>
    );
  }

  it('should reset to the current `defaultValue`', async () => {
    const { rerender, container } = render(<FormWithDefault defaultValue="apple" />);
    rerender(<FormWithDefault defaultValue="banana" />);
    const form = container.querySelector('form')!;

    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });
    expect(apple).toHaveAttribute('data-state', 'checked');

    await act(async () => form.reset());
    expect(apple).toHaveAttribute('data-state', 'unchecked');
    expect(banana).toHaveAttribute('data-state', 'checked');
    expect(new FormData(form).get('fruit')).toBe('banana');
  });

  it('should reset to the placeholder when `defaultValue` is removed', async () => {
    const { rerender, container } = render(<FormWithDefault defaultValue="apple" />);
    rerender(<FormWithDefault />);
    const form = container.querySelector('form')!;

    const trigger = screen.getByRole('combobox', { name: 'Choice', hidden: true });
    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    expect(apple).toHaveAttribute('data-state', 'checked');

    await act(async () => form.reset());
    expect(apple).toHaveAttribute('data-state', 'unchecked');
    expect(trigger).toHaveTextContent(PLACEHOLDER_TEXT);
    expect(new FormData(form).get('fruit')).toBe('');
  });

  it('should reset the form value to the current `defaultValue` after the user selects it', async () => {
    const { rerender, container } = render(<FormWithDefault defaultValue="apple" />);
    const form = container.querySelector('form')!;

    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });
    await act(async () => fireEvent.click(banana));
    rerender(<FormWithDefault defaultValue="banana" />);
    expect(banana).toHaveAttribute('data-state', 'checked');

    await act(async () => form.reset());
    expect(apple).toHaveAttribute('data-state', 'unchecked');
    expect(banana).toHaveAttribute('data-state', 'checked');
    expect(new FormData(form).get('fruit')).toBe('banana');
  });
});

describe('given a controlled Select with a `defaultValue` in a form', () => {
  afterEach(cleanup);

  it('should reset the form value to the value it was rendered with first', async () => {
    const { container } = render(
      <form>
        {/* Keep the content open so the items (and their selection state) stay mounted. */}
        <SelectTest
          name="fruit"
          value="apple"
          defaultValue="banana"
          onValueChange={() => {}}
          open
          onOpenChange={() => {}}
        />
      </form>,
    );
    const form = container.querySelector('form')!;

    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });

    await act(async () => form.reset());
    expect(apple).toHaveAttribute('data-state', 'checked');
    expect(banana).toHaveAttribute('data-state', 'unchecked');
    expect(new FormData(form).get('fruit')).toBe('apple');
  });
});

describe('given a controlled Select in a form whose parent ignores the reset', () => {
  afterEach(cleanup);

  it('should keep the form value matching the selection', async () => {
    const { rerender, container } = render(
      <form>
        {/* Keep the content open so the items (and their selection state) stay mounted. */}
        <SelectTest
          name="fruit"
          value="apple"
          onValueChange={() => {}}
          open
          onOpenChange={() => {}}
        />
      </form>,
    );
    rerender(
      <form>
        <SelectTest
          name="fruit"
          value="banana"
          onValueChange={() => {}}
          open
          onOpenChange={() => {}}
        />
      </form>,
    );
    const form = container.querySelector('form')!;

    const listbox = await screen.findByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });

    await act(async () => form.reset());
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(apple).toHaveAttribute('data-state', 'unchecked');
    expect(banana).toHaveAttribute('data-state', 'checked');
    expect(new FormData(form).get('fruit')).toBe('banana');
  });

  it('should match the selection as soon as the code that resets the form finishes', async () => {
    const { rerender, container } = render(
      <form>
        <SelectTest name="fruit" value="apple" onValueChange={() => {}} />
      </form>,
    );
    rerender(
      <form>
        <SelectTest name="fruit" value="banana" onValueChange={() => {}} />
      </form>,
    );
    const form = container.querySelector('form')!;

    await act(async () => {
      form.reset();
      await Promise.resolve();
      expect(new FormData(form).get('fruit')).toBe('banana');
    });
  });
});

describe('given a controlled Select in a form that is submitted right after it resets', () => {
  afterEach(cleanup);

  it('should submit the selection when the parent ignores the reset', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).get('fruit');
    });
    const { rerender, container } = render(
      <form onSubmit={onSubmit}>
        <SelectTest name="fruit" value="apple" onValueChange={() => {}} />
      </form>,
    );
    rerender(
      <form onSubmit={onSubmit}>
        <SelectTest name="fruit" value="banana" onValueChange={() => {}} />
      </form>,
    );
    const form = container.querySelector('form')!;

    await act(async () => {
      form.reset();
      form.requestSubmit();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith('banana');
  });

  it('should submit the reset value when the parent accepts the reset', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).get('fruit');
    });
    function ControlledSelect() {
      const [value, setValue] = React.useState('apple');
      return (
        <>
          <form onSubmit={onSubmit}>
            <SelectTest name="fruit" value={value} onValueChange={setValue} />
          </form>
          <button type="button" onClick={() => setValue('banana')}>
            Choose banana
          </button>
        </>
      );
    }
    const { container } = render(<ControlledSelect />);
    const form = container.querySelector('form')!;

    await act(async () => fireEvent.click(screen.getByText('Choose banana')));
    expect(new FormData(form).get('fruit')).toBe('banana');

    await act(async () => {
      form.reset();
      form.requestSubmit();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith('apple');
  });
});

/**
 * The scroll buttons mount off the viewport's scroll offsets, which jsdom
 * always reports as zero. We fake the metrics then re-notify the `scroll`
 * listener the buttons install once the content has been placed.
 */
function fakeViewportScroll(metrics: {
  scrollTop?: number | undefined;
  scrollHeight?: number | undefined;
}) {
  const viewport = document.querySelector('[data-radix-select-viewport]');
  if (!viewport) {
    console.warn('Expected a `Select.Viewport` to be rendered.');
    return;
  }
  for (const [property, value] of Object.entries(metrics)) {
    Object.defineProperty(viewport, property, {
      configurable: true,
      get: () => value,
      set: () => {},
    });
  }
  fireEvent.scroll(viewport);
}

describe('Select.Trigger', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Select.Root>
        <Select.Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
      </Select.Root>,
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
      <Select.Root>
        <Select.Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">
            <Select.Value placeholder="Pick one" />
          </button>
        </Select.Trigger>
      </Select.Root>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('role', 'combobox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.Icon', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Select.Root>
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
          <Select.Icon
            ref={ref}
            data-testid="icon"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </Select.Trigger>
      </Select.Root>,
    );

    const icon = screen.getByTestId('icon');
    expect(icon).toHaveClass('custom-class');
    expect(icon.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(icon);

    fireEvent.click(icon);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Select.Root>
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
          <Select.Icon
            asChild
            ref={ref}
            data-testid="icon"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </Select.Icon>
        </Select.Trigger>
      </Select.Root>,
    );

    const icon = screen.getByTestId('icon');
    expect(icon.tagName).toBe('ARTICLE');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveClass('custom-class');
    expect(icon.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(icon);

    fireEvent.click(icon);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('given a Select containing a nested Select rendered into another document', () => {
  afterEach(cleanupModal);

  it('does not warn about the nested Select', async () => {
    const consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {});
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    const iframeWindow = iframe.contentWindow as Window & typeof globalThis;
    iframeWindow.Element.prototype.scrollIntoView = () => {};

    const { unmount } = render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger aria-label="Choice">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper">
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
            <Select.Root open defaultValue="banana">
              <Select.Trigger aria-label="Nested choice">
                <Select.Value />
              </Select.Trigger>
              <Select.Portal container={iframeBody}>
                <Select.Content position="popper" data-testid="nested-content">
                  <Select.Viewport>
                    <Select.Item value="banana">
                      <Select.ItemText>Banana</Select.ItemText>
                    </Select.Item>
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );
    await act(async () => {});

    expect(iframeBody.querySelector('[data-testid="nested-content"]')).not.toBeNull();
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
});

describe('given a Select rendered into a document from another window', () => {
  afterEach(cleanupModal);

  it('should restore its `defaultValue` when reset from an external form', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    const iframeWindow = iframe.contentWindow as Window & typeof globalThis;
    iframeWindow.Element.prototype.scrollIntoView = () => {};

    const { unmount } = render(
      ReactDOM.createPortal(
        <>
          <form id="select-reset-form">
            <button type="reset">Reset</button>
          </form>
          <Select.Root
            name="fruit"
            form="select-reset-form"
            defaultValue="apple"
            open
            onOpenChange={() => {}}
          >
            <Select.Trigger aria-label="Choice">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal container={iframeBody}>
              <Select.Content position="popper">
                <Select.Viewport>
                  <Select.Item value="apple">
                    <Select.ItemText>Apple</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="banana">
                    <Select.ItemText>Banana</Select.ItemText>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </>,
        iframeBody,
      ),
    );
    await act(async () => {});
    // The iframe has its own globals, like a `window.open` popup
    expect(iframeBody.querySelector('form')).not.toBeInstanceOf(HTMLFormElement);

    const listbox = within(iframeBody).getByRole('listbox', { hidden: true });
    const apple = within(listbox).getByRole('option', { name: 'Apple' });
    const banana = within(listbox).getByRole('option', { name: 'Banana' });
    act(() => fireEvent.click(banana));
    expect(banana).toHaveAttribute('data-state', 'checked');

    act(() =>
      fireEvent.click(within(iframeBody).getByRole('button', { name: 'Reset', hidden: true })),
    );
    expect(apple).toHaveAttribute('data-state', 'checked');
    expect(banana).toHaveAttribute('data-state', 'unchecked');

    unmount();
    iframe.remove();
  });

  it('accounts for CSS zoom outside of the shadow root its content is in', async () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    const iframeWindow = iframe.contentWindow as Window & typeof globalThis;
    iframeWindow.Element.prototype.scrollIntoView = () => {};
    const host = iframeDocument.createElement('div');
    iframeDocument.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    expect(shadowRoot).not.toBeInstanceOf(ShadowRoot);
    const container = iframeDocument.createElement('div');
    shadowRoot.append(container);
    // jsdom does not implement `zoom`
    const originalGetComputedStyle = iframeWindow.getComputedStyle;
    const getComputedStyleMock = vi
      .spyOn(iframeWindow, 'getComputedStyle')
      .mockImplementation((element, pseudoElement) => {
        const styles = originalGetComputedStyle.call(iframeWindow, element, pseudoElement);
        Object.defineProperty(styles, 'zoom', { value: element === host ? '2' : '1' });
        return styles;
      });

    try {
      const { unmount } = render(
        <Select.Root defaultOpen defaultValue="apple">
          <Select.Trigger aria-label="Choice">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal container={container}>
            <Select.Content position="item-aligned" data-testid="content">
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
      );
      await act(async () => {});

      const content = shadowRoot.querySelector('[data-testid="content"]')!;
      const contentMargin = 10;
      expect(content.parentElement!.style.maxHeight).toBe(
        `${iframeWindow.innerHeight / 2 - contentMargin * 2}px`,
      );

      unmount();
    } finally {
      getComputedStyleMock.mockRestore();
      iframe.remove();
    }
  });
});

describe('given a Select with a ref on its content', () => {
  afterEach(cleanupModal);

  it('clears the ref once it closes', async () => {
    const ref = React.createRef<HTMLDivElement>();

    function Test({ open }: { open: boolean }) {
      return (
        <Select.Root open={open}>
          <Select.Trigger aria-label="Choice">
            <Select.Value placeholder={PLACEHOLDER_TEXT} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content position="popper" ref={ref}>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      );
    }

    const { rerender } = render(<Test open />);
    await act(async () => {});
    expect(ref.current).toBe(screen.getByRole('listbox'));

    rerender(<Test open={false} />);
    await act(async () => {});

    expect(ref.current).toBeNull();
  });
});

describe('given a Select inside a portal registry', () => {
  afterEach(cleanupModal);

  // Regression test for https://github.com/radix-ui/primitives/issues/4384
  it('unregisters its content once it closes', async () => {
    let registry: PortalRegistry | undefined;

    function Layer({ open }: { open: boolean }) {
      registry = usePortalRegistry();
      return (
        <PortalRegistryProvider registry={registry}>
          <SelectTest open={open} />
        </PortalRegistryProvider>
      );
    }

    const { rerender } = render(<Layer open />);
    await act(async () => {});
    expect([...registry!.elements]).toEqual([screen.getByRole('listbox')]);

    rerender(<Layer open={false} />);
    await act(async () => {});

    expect([...registry!.elements]).toEqual([]);
  });
});

// `position="item-aligned"` and `position="popper"` render entirely different
// internal trees so we need coverage for both.
describe('Select.Content', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders with `position="item-aligned"`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="item-aligned"
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set with `position="item-aligned"`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="item-aligned"
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </article>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'listbox');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('spreads props it does not consume onto the element it renders with `position="popper"`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set with `position="popper"`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            position="popper"
            asChild
            ref={ref}
            data-testid="content"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </article>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const content = screen.getByTestId('content');
    expect(content.tagName).toBe('ARTICLE');
    expect(content).toHaveAttribute('role', 'listbox');
    expect(content).toHaveAttribute('data-state', 'open');
    expect(content).toHaveClass('custom-class');
    expect(content.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(content);

    fireEvent.click(content);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('given an outside pointer press (#3146)', () => {
  afterEach(cleanupModal);

  async function waitForOutsidePointerListener() {
    // `DismissableLayer` registers its document `pointerdown` listener on the next tick
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
  }

  it('stays open while the press is held and closes on release', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <SelectTest defaultOpen onOpenChange={onOpenChange} />
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();
    const outside = screen.getByText('outside');

    fireEvent.pointerDown(outside, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.pointerUp(outside, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('stays open and does not select an item when released back inside the content', async () => {
    const onOpenChange = vi.fn();
    const onValueChange = vi.fn();
    render(
      <>
        <SelectTest defaultOpen onOpenChange={onOpenChange} onValueChange={onValueChange} />
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();
    const outside = screen.getByText('outside');
    const item = screen.getByRole('option', { name: 'Banana' });

    fireEvent.pointerDown(outside, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerMove(item, { pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(item, { button: 0, pointerId: 1, pointerType: 'mouse' });

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('stays open when a captured touch release lands inside the content', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <SelectTest defaultOpen onOpenChange={onOpenChange} />
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();
    const outside = screen.getByText('outside');
    const item = screen.getByRole('option', { name: 'Banana' });
    // Implicit touch capture keeps `pointerup` targeted at the press target, so only a hit test
    // of the release point finds the content. jsdom has no layout, so stub the hit test.
    const elementFromPoint = vi.fn(() => item);
    Object.defineProperty(document, 'elementFromPoint', {
      value: elementFromPoint,
      configurable: true,
    });

    try {
      fireEvent.pointerDown(outside, { button: 0, pointerId: 1, pointerType: 'touch' });
      fireEvent.pointerUp(outside, {
        button: 0,
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 20,
      });
    } finally {
      delete (document as { elementFromPoint?: unknown }).elementFromPoint;
    }

    expect(elementFromPoint).toHaveBeenCalledWith(10, 20);

    // `DismissableLayer` reports the press on `click`, after it was released.
    await act(async () => {
      fireEvent.click(outside);
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it.each(['touch', 'pen'])('closes when an outside %s press ends in a click', async (type) => {
    const onOpenChange = vi.fn();
    render(
      <>
        <SelectTest defaultOpen onOpenChange={onOpenChange} />
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();
    const outside = screen.getByText('outside');

    fireEvent.pointerDown(outside, { button: 0, pointerId: 1, pointerType: type });
    fireEvent.pointerUp(outside, { button: 0, pointerId: 1, pointerType: type });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(outside);
    });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('stays open when the press is cancelled', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <SelectTest defaultOpen onOpenChange={onOpenChange} />
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();
    const outside = screen.getByText('outside');

    fireEvent.pointerDown(outside, { button: 0, pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerCancel(outside, { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerUp(outside, { button: 0, pointerId: 1, pointerType: 'touch' });

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('closes on press for non-primary buttons', async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <SelectTest defaultOpen onOpenChange={onOpenChange} />
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();

    fireEvent.pointerDown(screen.getByText('outside'), {
      button: 2,
      pointerId: 1,
      pointerType: 'mouse',
    });

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('calls `onPointerDownOutside` on press and stays open when it is prevented', async () => {
    const onOpenChange = vi.fn();
    const onPointerDownOutside = vi.fn((event: Event) => event.preventDefault());
    render(
      <>
        <Select.Root defaultOpen onOpenChange={onOpenChange}>
          <Select.Trigger aria-label="Choice">
            <Select.Value placeholder={PLACEHOLDER_TEXT} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content position="popper" onPointerDownOutside={onPointerDownOutside}>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
        <button type="button">outside</button>
      </>,
    );
    await waitForOutsidePointerListener();
    const outside = screen.getByText('outside');

    fireEvent.pointerDown(outside, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(onPointerDownOutside).toHaveBeenCalledTimes(1);

    fireEvent.pointerUp(outside, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('Select.Viewport', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport
              ref={ref}
              data-testid="viewport"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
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
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport
              asChild
              ref={ref}
              data-testid="viewport"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </article>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const viewport = screen.getByTestId('viewport');
    expect(viewport.tagName).toBe('ARTICLE');
    expect(viewport).toHaveAttribute('data-radix-select-viewport', '');
    expect(viewport).toHaveAttribute('role', 'presentation');
    expect(viewport).toHaveClass('custom-class');
    expect(viewport.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(viewport);

    fireEvent.click(viewport);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.Group', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group
                ref={ref}
                data-testid="group"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <Select.Label>Fruit</Select.Label>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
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
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group
                asChild
                ref={ref}
                data-testid="group"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <article>
                  <Select.Label data-testid="label">Fruit</Select.Label>
                </article>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const group = screen.getByTestId('group');
    expect(group.tagName).toBe('ARTICLE');
    expect(group).toHaveAttribute('role', 'group');
    expect(group).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id);
    expect(group).toHaveClass('custom-class');
    expect(group.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(group);

    fireEvent.click(group);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.Label', () => {
  afterEach(cleanupModal);

  it('labels its group when it has a custom id', () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group data-testid="group">
                <Select.Label id="custom-label">Fruit</Select.Label>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    expect(screen.getByText('Fruit')).toHaveAttribute('id', 'custom-label');
    expect(screen.getByTestId('group')).toHaveAttribute('aria-labelledby', 'custom-label');
  });

  it('labels its group with the id of its child when `asChild` is set', () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group data-testid="group">
                <Select.Label asChild>
                  <article id="child-label">Fruit</article>
                </Select.Label>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    expect(screen.getByText('Fruit')).toHaveAttribute('id', 'child-label');
    expect(screen.getByTestId('group')).toHaveAttribute('aria-labelledby', 'child-label');
  });

  it('is not referenced by its group when it is not rendered', () => {
    render(
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group data-testid="group">
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    expect(screen.getByTestId('group')).not.toHaveAttribute('aria-labelledby');
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group>
                <Select.Label
                  ref={ref}
                  data-testid="label"
                  className="custom-class"
                  style={{ outlineColor: 'rgb(1, 2, 3)' }}
                  onClick={onClick}
                >
                  Fruit
                </Select.Label>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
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
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Group data-testid="group">
                <Select.Label
                  asChild
                  ref={ref}
                  data-testid="label"
                  className="custom-class"
                  style={{ outlineColor: 'rgb(1, 2, 3)' }}
                  onClick={onClick}
                >
                  <article>Fruit</article>
                </Select.Label>
              </Select.Group>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const label = screen.getByTestId('label');
    expect(label.tagName).toBe('ARTICLE');
    // The label owns the `id` its group points at, so that has to land on the consumer's element.
    expect(screen.getByTestId('group')).toHaveAttribute('aria-labelledby', label.id);
    expect(label).toHaveClass('custom-class');
    expect(label.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(label);

    fireEvent.click(label);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.Item', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item
                value="apple"
                ref={ref}
                data-testid="item"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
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
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item
                value="apple"
                asChild
                ref={ref}
                data-testid="item"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <article>
                  <Select.ItemText>Apple</Select.ItemText>
                </article>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item.tagName).toBe('ARTICLE');
    expect(item).toHaveAttribute('role', 'option');
    expect(item).toHaveAttribute('data-state', 'checked');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.ItemIndicator', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              {/* The indicator only renders inside the selected item. */}
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
                <Select.ItemIndicator
                  ref={ref}
                  data-testid="indicator"
                  className="custom-class"
                  style={{ outlineColor: 'rgb(1, 2, 3)' }}
                  onClick={onClick}
                />
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
                <Select.ItemIndicator
                  asChild
                  ref={ref}
                  data-testid="indicator"
                  className="custom-class"
                  style={{ outlineColor: 'rgb(1, 2, 3)' }}
                  onClick={onClick}
                >
                  <article />
                </Select.ItemIndicator>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator.tagName).toBe('ARTICLE');
    expect(indicator).toHaveAttribute('aria-hidden', 'true');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.ScrollUpButton', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.ScrollUpButton
              ref={ref}
              data-testid="scroll-up-button"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            />
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    // The up button only mounts once the viewport has been scrolled away from the top.
    fakeViewportScroll({ scrollTop: 1 });

    const scrollUpButton = screen.getByTestId('scroll-up-button');
    expect(scrollUpButton).toHaveClass('custom-class');
    expect(scrollUpButton.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scrollUpButton);

    fireEvent.click(scrollUpButton);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.ScrollUpButton
              asChild
              ref={ref}
              data-testid="scroll-up-button"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article />
            </Select.ScrollUpButton>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );
    fakeViewportScroll({ scrollTop: 1 });

    const scrollUpButton = screen.getByTestId('scroll-up-button');
    expect(scrollUpButton.tagName).toBe('ARTICLE');
    expect(scrollUpButton).toHaveAttribute('aria-hidden', 'true');
    expect(scrollUpButton).toHaveClass('custom-class');
    expect(scrollUpButton.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scrollUpButton);

    fireEvent.click(scrollUpButton);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.ScrollDownButton', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
            <Select.ScrollDownButton
              ref={ref}
              data-testid="scroll-down-button"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            />
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );
    // The down button only mounts once the viewport has more content than it can show.
    fakeViewportScroll({ scrollHeight: 100 });

    const scrollDownButton = screen.getByTestId('scroll-down-button');
    expect(scrollDownButton).toHaveClass('custom-class');
    expect(scrollDownButton.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scrollDownButton);

    fireEvent.click(scrollDownButton);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
            <Select.ScrollDownButton
              asChild
              ref={ref}
              data-testid="scroll-down-button"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <article />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );
    fakeViewportScroll({ scrollHeight: 100 });

    const scrollDownButton = screen.getByTestId('scroll-down-button');
    expect(scrollDownButton.tagName).toBe('ARTICLE');
    expect(scrollDownButton).toHaveAttribute('aria-hidden', 'true');
    expect(scrollDownButton).toHaveClass('custom-class');
    expect(scrollDownButton.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(scrollDownButton);

    fireEvent.click(scrollDownButton);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.Separator', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
              <Select.Separator
                ref={ref}
                data-testid="separator"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              />
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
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
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
              <Select.Separator
                asChild
                ref={ref}
                data-testid="separator"
                className="custom-class"
                style={{ outlineColor: 'rgb(1, 2, 3)' }}
                onClick={onClick}
              >
                <article />
              </Select.Separator>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const separator = screen.getByTestId('separator');
    expect(separator.tagName).toBe('ARTICLE');
    expect(separator).toHaveAttribute('aria-hidden', 'true');
    expect(separator).toHaveClass('custom-class');
    expect(separator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(separator);

    fireEvent.click(separator);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.Arrow', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          {/* The arrow only renders for `position="popper"`. */}
          <Select.Content position="popper">
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
            <Select.Arrow
              ref={ref}
              data-testid="arrow"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            />
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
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
      <Select.Root defaultOpen defaultValue="apple">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper">
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
            <Select.Arrow
              asChild
              ref={ref}
              data-testid="arrow"
              className="custom-class"
              style={{ outlineColor: 'rgb(1, 2, 3)' }}
              onClick={onClick}
            >
              <svg />
            </Select.Arrow>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const arrow = screen.getByTestId('arrow');
    // SVG tag names keep their authored case.
    expect(arrow.tagName).toBe('svg');
    expect(arrow).toHaveAttribute('viewBox', '0 0 30 10');
    expect(arrow).toHaveClass('custom-class');
    expect(arrow.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(arrow);

    fireEvent.click(arrow);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Select.BubbleInput', () => {
  afterEach(cleanupModal);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSelectElement>();
    const onClick = vi.fn();

    render(
      <Select.Provider>
        <Select.BubbleInput
          ref={ref}
          data-testid="bubble-input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Select.Provider>,
    );

    const bubbleInput = screen.getByTestId('bubble-input');
    expect(bubbleInput).toHaveAttribute('aria-hidden', 'true');
    expect(bubbleInput).toHaveAttribute('tabindex', '-1');
    expect(bubbleInput).toHaveClass('custom-class');
    expect(bubbleInput.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(bubbleInput);

    fireEvent.click(bubbleInput);
    expect(onClick).toHaveBeenCalled();
  });

  // TODO: Fix this
  it.todo('forwards props to the child element when `asChild` is set');
});

describe('Select.Value', () => {
  afterEach(cleanupModal);

  it('spreads unknown props and the ref onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Select.Root>
        <Select.Trigger>
          <Select.Value ref={ref} data-testid="value" onClick={onClick} placeholder="Pick one" />
        </Select.Trigger>
      </Select.Root>,
    );

    const value = screen.getByTestId('value');
    expect(ref.current).toBe(value);

    fireEvent.click(value);
    expect(onClick).toHaveBeenCalled();
  });

  // TODO: Fix this
  it.todo("applies the consumer's `className` and `style`");

  // TODO: Fix this
  it.todo('forwards props to the child element when `asChild` is set');
});

describe('Select.ItemText', () => {
  afterEach(cleanupModal);

  it('spreads unknown props and the ref onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Select.Root defaultOpen defaultValue="banana">
        <Select.Trigger>
          <Select.Value placeholder="Pick one" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="item-aligned">
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText ref={ref} data-testid="item-text" onClick={onClick}>
                  Apple
                </Select.ItemText>
              </Select.Item>
              <Select.Item value="banana">
                <Select.ItemText>Banana</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );

    const itemText = screen.getByTestId('item-text');
    expect(ref.current).toBe(itemText);

    fireEvent.click(itemText);
    expect(onClick).toHaveBeenCalled();
  });

  // TODO: Fix this
  it.todo("applies the consumer's `className` and `style`");
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4102
describe('bubble input change events', () => {
  afterEach(cleanupModal);

  it('does not bubble a programmatic value change to ancestor `onChange` listeners', async () => {
    const onFormChange = vi.fn();
    const onAncestorChange = vi.fn();

    function ControlledSelect() {
      const [value, setValue] = React.useState('apple');
      return (
        <form onChange={onFormChange}>
          <div onChange={onAncestorChange}>
            <SelectTest name="fruit" value={value} onValueChange={setValue} />
          </div>
          <button type="button" onClick={() => setValue('banana')}>
            Set programmatically
          </button>
        </form>
      );
    }

    const { container } = render(<ControlledSelect />);
    await waitFor(() => {
      expect(container.querySelector('select')).toHaveValue('apple');
    });
    onFormChange.mockClear();
    onAncestorChange.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Set programmatically' }));

    expect(onFormChange).not.toHaveBeenCalled();
    expect(onAncestorChange).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(container.querySelector('select')).toHaveValue('banana');
    });
    expect(new FormData(container.querySelector('form')!).get('fruit')).toBe('banana');
  });

  it('bubbles a user-driven value change to ancestor `onChange` listeners', async () => {
    const onFormChange = vi.fn();
    const onAncestorChange = vi.fn();

    const { container } = render(
      <form onChange={onFormChange}>
        <div onChange={onAncestorChange}>
          <SelectTest name="fruit" defaultValue="apple" defaultOpen />
        </div>
      </form>,
    );

    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();
    onAncestorChange.mockClear();

    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));

    expect(onAncestorChange).toHaveBeenCalled();
    expect(onFormChange).toHaveBeenCalled();
    await waitFor(() => {
      expect(container.querySelector('select')).toHaveValue('banana');
    });
  });

  it('bubbles a typeahead value change to the parent form', async () => {
    const onFormChange = vi.fn();

    render(
      <form onChange={onFormChange}>
        <SelectTest name="fruit" defaultValue="apple" />
      </form>,
    );

    const trigger = screen.getByRole('combobox');
    await waitFor(() => {
      expect(document.querySelector('select')).toHaveValue('apple');
    });
    onFormChange.mockClear();

    fireEvent.keyDown(trigger, { key: 'b' });

    expect(trigger).toHaveTextContent('Banana');
    expect(onFormChange).toHaveBeenCalled();
  });

  it('does not bubble a user-driven value change when the consumer stopped propagation', async () => {
    const onFormChange = vi.fn();

    render(
      <form onChange={onFormChange}>
        <Select.Root defaultValue="apple" defaultOpen>
          <Select.Trigger aria-label="Choice">
            <Select.Value placeholder={PLACEHOLDER_TEXT} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content position="popper">
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item
                  value="banana"
                  onClick={(event) => event.stopPropagation()}
                  onPointerUp={(event) => event.stopPropagation()}
                >
                  <Select.ItemText>Banana</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </form>,
    );

    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();

    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));

    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Banana');
    expect(onFormChange).not.toHaveBeenCalled();
  });

  it('does not bubble a programmatic update after a selection that did not change the value', async () => {
    const onFormChange = vi.fn();

    function LockedSelect({ value }: { value: string }) {
      return (
        <form onChange={onFormChange}>
          <SelectTest name="fruit" value={value} onValueChange={() => {}} defaultOpen />
        </form>
      );
    }

    const { rerender } = render(<LockedSelect value="apple" />);
    const listbox = await screen.findByRole('listbox', { hidden: true });
    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));
    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Apple');
    onFormChange.mockClear();

    rerender(<LockedSelect value="banana" />);

    expect(onFormChange).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(document.querySelector('select')).toHaveValue('banana');
    });
  });

  it('bubbles a user-driven value change once when the controlled parent applies it after a timeout', async () => {
    const onFormChange = vi.fn();

    function DelayedSelect() {
      const [value, setValue] = React.useState('apple');
      return (
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLSelectElement).value)}
        >
          <SelectTest
            name="fruit"
            value={value}
            onValueChange={(nextValue) => {
              setTimeout(() => setValue(nextValue));
            }}
            defaultOpen
          />
        </form>
      );
    }

    render(<DelayedSelect />);
    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();

    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Banana');
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith('banana');
    expect(new FormData(document.querySelector('form')!).get('fruit')).toBe('banana');
  });

  it('bubbles a user-driven value change once when the controlled parent applies it in a transition', async () => {
    const onFormChange = vi.fn();

    function TransitionSelect() {
      const [value, setValue] = React.useState('apple');
      return (
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLSelectElement).value)}
        >
          <SelectTest
            name="fruit"
            value={value}
            onValueChange={(nextValue) => {
              React.startTransition(() => setValue(nextValue));
            }}
            defaultOpen
          />
        </form>
      );
    }

    render(<TransitionSelect />);
    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();

    await act(async () => {
      fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));
    });

    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Banana');
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith('banana');
    expect(new FormData(document.querySelector('form')!).get('fruit')).toBe('banana');
  });

  it('bubbles the value a controlled parent applies in place of the user-selected one', async () => {
    const onFormChange = vi.fn();

    function CoercingSelect() {
      const [value, setValue] = React.useState('apple');
      return (
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLSelectElement).value)}
        >
          <Select.Root
            name="fruit"
            value={value}
            onValueChange={(nextValue) => setValue(nextValue === 'banana' ? 'cherry' : nextValue)}
            defaultOpen
          >
            <Select.Trigger aria-label="Choice">
              <Select.Value placeholder={PLACEHOLDER_TEXT} />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="popper">
                <Select.Viewport>
                  <Select.Item value="apple">
                    <Select.ItemText>Apple</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="banana">
                    <Select.ItemText>Banana</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="cherry">
                    <Select.ItemText>Cherry</Select.ItemText>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </form>
      );
    }

    render(<CoercingSelect />);
    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();

    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));

    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Cherry');
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith('cherry');
    expect(new FormData(document.querySelector('form')!).get('fruit')).toBe('cherry');
  });

  it('bubbles a user-driven value change that the controlled parent ignores, without applying it', async () => {
    const onFormChange = vi.fn();
    const onValueChange = vi.fn();

    render(
      <form
        onChange={(event) => onFormChange((event.target as unknown as HTMLSelectElement).value)}
      >
        <SelectTest name="fruit" value="apple" onValueChange={onValueChange} defaultOpen />
      </form>,
    );
    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();

    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));

    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith('banana');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Apple');
    expect(new FormData(document.querySelector('form')!).get('fruit')).toBe('apple');
  });

  it('does not bubble a user-driven value change when the consumer stopped propagation and the controlled parent applies it later', async () => {
    const onFormChange = vi.fn();

    function DelayedSelect() {
      const [value, setValue] = React.useState('apple');
      return (
        <form onChange={onFormChange}>
          <Select.Root
            name="fruit"
            value={value}
            onValueChange={(nextValue) => {
              setTimeout(() => setValue(nextValue));
            }}
            defaultOpen
          >
            <Select.Trigger aria-label="Choice">
              <Select.Value placeholder={PLACEHOLDER_TEXT} />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="popper">
                <Select.Viewport>
                  <Select.Item value="apple">
                    <Select.ItemText>Apple</Select.ItemText>
                  </Select.Item>
                  <Select.Item
                    value="banana"
                    onClick={(event) => event.stopPropagation()}
                    onPointerUp={(event) => event.stopPropagation()}
                  >
                    <Select.ItemText>Banana</Select.ItemText>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </form>
      );
    }

    render(<DelayedSelect />);
    const listbox = await screen.findByRole('listbox', { hidden: true });
    onFormChange.mockClear();

    fireEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.getByRole('combobox', { name: 'Choice' })).toHaveTextContent('Banana');
    expect(onFormChange).not.toHaveBeenCalled();
  });

  describe('aria-hidden and focus ordering (#4250)', () => {
    afterEach(() => {
      cleanupModal();
    });

    it('does not aria-hide an element that contains activeElement while opening via keyboard', async () => {
      const user = userEvent.setup();
      const hiddenElementsHoldingFocus: Element[] = [];

      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (
            mutation.type === 'attributes' &&
            mutation.attributeName === 'aria-hidden' &&
            mutation.target instanceof Element &&
            mutation.target.getAttribute('aria-hidden') === 'true'
          ) {
            if (document.activeElement && mutation.target.contains(document.activeElement)) {
              hiddenElementsHoldingFocus.push(mutation.target);
            }
          }
        }
      });

      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['aria-hidden'],
        subtree: true,
      });

      render(
        <section data-testid="container">
          <SelectTest />
        </section>,
      );

      const trigger = screen.getByRole('combobox', { name: 'Choice' });
      trigger.focus();
      expect(document.activeElement).toBe(trigger);

      await user.keyboard('{Enter}');
      await screen.findByRole('listbox');

      observer.disconnect();

      expect(hiddenElementsHoldingFocus).toEqual([]);
    });

    it('aria-hides outside content and focuses content when an empty item-aligned select opens', async () => {
      const user = userEvent.setup();

      render(
        <section data-testid="container">
          <Select.Root>
            <Select.Trigger aria-label="Choice">
              <Select.Value placeholder={PLACEHOLDER_TEXT} />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="item-aligned">
                <Select.Viewport />
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </section>,
      );

      const trigger = screen.getByRole('combobox', { name: 'Choice' });
      trigger.focus();
      await user.keyboard('{Enter}');
      const listbox = await screen.findByRole('listbox');

      await waitFor(() => {
        expect(screen.getByTestId('container').closest('[aria-hidden="true"]')).not.toBeNull();
      });
      expect(document.activeElement).toBe(listbox);
      expect(listbox.parentElement?.style.top).not.toBe('');
      expect(listbox.parentElement?.style.left).not.toBe('');
      expect(listbox.parentElement?.style.maxHeight).not.toBe('');
    });

    it('clamps empty item-aligned select wrapper inside the viewport on long pages', async () => {
      const user = userEvent.setup();

      render(
        <section data-testid="container">
          <Select.Root>
            <Select.Trigger aria-label="Choice">
              <Select.Value placeholder={PLACEHOLDER_TEXT} />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="item-aligned">
                <Select.Viewport />
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </section>,
      );

      const trigger = screen.getByRole('combobox', { name: 'Choice' });
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
        top: 2000,
        bottom: 2030,
        left: 50,
        right: 150,
        width: 100,
        height: 30,
        x: 50,
        y: 2000,
        toJSON: () => ({}),
      });

      trigger.focus();
      await user.keyboard('{Enter}');
      const listbox = await screen.findByRole('listbox');
      const wrapper = listbox.parentElement!;

      await waitFor(() => {
        expect(screen.getByTestId('container').closest('[aria-hidden="true"]')).not.toBeNull();
      });
      const expectedMaxTop = window.innerHeight - 20;
      expect(parseFloat(wrapper.style.top)).toBeLessThanOrEqual(expectedMaxTop);
      expect(wrapper.style.left).toBe('50px');
      expect(wrapper.style.maxHeight).toBe(`${expectedMaxTop}px`);
    });

    it('focuses newly added items when items are added to an open empty item-aligned select', async () => {
      const user = userEvent.setup();

      function DynamicSelect({ items }: { items: string[] }) {
        return (
          <section data-testid="container">
            <Select.Root>
              <Select.Trigger aria-label="Choice">
                <Select.Value placeholder={PLACEHOLDER_TEXT} />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content position="item-aligned">
                  <Select.Viewport>
                    {items.map((item) => (
                      <Select.Item key={item} value={item.toLowerCase()}>
                        <Select.ItemText>{item}</Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </section>
        );
      }

      const { rerender } = render(<DynamicSelect items={[]} />);

      const trigger = screen.getByRole('combobox', { name: 'Choice' });
      trigger.focus();
      await user.keyboard('{Enter}');
      const listbox = await screen.findByRole('listbox');

      await waitFor(() => {
        expect(screen.getByTestId('container').closest('[aria-hidden="true"]')).not.toBeNull();
      });
      expect(document.activeElement).toBe(listbox);

      rerender(<DynamicSelect items={['Apple', 'Banana']} />);
      const apple = await screen.findByRole('option', { name: 'Apple' });

      expect(screen.getByTestId('container').closest('[aria-hidden="true"]')).not.toBeNull();
      await waitFor(() => {
        expect(document.activeElement).toBe(apple);
      });
    });

    it('shows Select.ScrollDownButton without scrolling when overflowing items load into an open empty item-aligned select', async () => {
      const user = userEvent.setup();

      function DynamicSelect({ items }: { items: string[] }) {
        return (
          <Select.Root>
            <Select.Trigger aria-label="Choice">
              <Select.Value placeholder={PLACEHOLDER_TEXT} />
            </Select.Trigger>
            <Select.Portal>
              <Select.Content position="item-aligned">
                <Select.Viewport>
                  {items.map((item) => (
                    <Select.Item key={item} value={item.toLowerCase()}>
                      <Select.ItemText>{item}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Viewport>
                <Select.ScrollDownButton data-testid="scroll-down-button" />
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        );
      }

      const { rerender } = render(<DynamicSelect items={[]} />);

      const trigger = screen.getByRole('combobox', { name: 'Choice' });
      trigger.focus();
      await user.keyboard('{Enter}');
      await screen.findByRole('listbox');

      expect(screen.queryByTestId('scroll-down-button')).toBeNull();

      const viewport = document.querySelector('[data-radix-select-viewport]')!;
      Object.defineProperty(viewport, 'scrollHeight', { configurable: true, get: () => 1000 });
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, get: () => 200 });

      rerender(<DynamicSelect items={['Apple', 'Banana']} />);

      expect(await screen.findByTestId('scroll-down-button')).toBeInTheDocument();
    });
  });
});

function cleanupModal() {
  cleanup();
  // Open content is a modal layer, which sets this on the `body` and only
  // restores it on close.
  document.body.style.pointerEvents = '';
}

describe('disabling an open select', () => {
  afterEach(cleanup);

  it.each([false, true])('disables options with controlled open = %s', async (controlledOpen) => {
    const onValueChange = vi.fn();
    const openProps = controlledOpen ? { open: true } : { defaultOpen: true };
    const { rerender } = render(
      <SelectTest {...openProps} defaultValue="apple" onValueChange={onValueChange} />,
    );
    const banana = await waitFor(() =>
      screen.getByRole('option', { name: 'Banana', hidden: true }),
    );

    rerender(
      <SelectTest {...openProps} defaultValue="apple" disabled onValueChange={onValueChange} />,
    );
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(banana).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(banana);
    fireEvent.pointerDown(banana, { pointerType: 'mouse' });
    fireEvent.pointerUp(banana, { pointerType: 'mouse' });
    fireEvent.keyDown(banana, { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();

    rerender(<SelectTest {...openProps} defaultValue="apple" onValueChange={onValueChange} />);
    expect(banana).not.toHaveAttribute('aria-disabled');
    fireEvent.pointerDown(banana, { pointerType: 'mouse' });
    fireEvent.pointerUp(banana, { pointerType: 'mouse' });
    expect(onValueChange).toHaveBeenCalledWith('banana');
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/2417
describe('given a Select in a disabled fieldset', () => {
  afterEach(cleanupModal);

  it('does not open', () => {
    const onOpenChange = vi.fn();
    render(
      <fieldset disabled>
        <SelectTest onOpenChange={onOpenChange} />
      </fieldset>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Choice' });
    trigger.hasPointerCapture = () => false;

    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute('data-disabled');
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens once the fieldset is enabled', () => {
    const { rerender } = render(
      <fieldset disabled>
        <SelectTest />
      </fieldset>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Choice' });
    trigger.hasPointerCapture = () => false;

    rerender(
      <fieldset>
        <SelectTest />
      </fieldset>,
    );
    expect(trigger).toBeEnabled();
    expect(trigger).not.toHaveAttribute('data-disabled');
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('disables the options when the fieldset is disabled while open', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <fieldset>
        <SelectTest defaultOpen onValueChange={onValueChange} />
      </fieldset>,
    );

    rerender(
      <fieldset disabled>
        <SelectTest defaultOpen onValueChange={onValueChange} />
      </fieldset>,
    );
    const banana = screen.getByRole('option', { name: 'Banana' });
    expect(banana).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(banana, { key: 'Enter' });
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Select inside Shadow DOM', () => {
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
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={portalContainer}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item value="apricot">
                  <Select.ItemText>Apricot</Select.ItemText>
                </Select.Item>
                <Select.Item value="banana">
                  <Select.ItemText>Banana</Select.ItemText>
                </Select.Item>
                <Select.Item value="cherry">
                  <Select.ItemText>Cherry</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );

      const listbox = shadowRoot.querySelector('[role="listbox"]') as HTMLElement;
      expect(listbox).not.toBeNull();
      const options = Array.from(shadowRoot.querySelectorAll('[role="option"]')) as HTMLElement[];
      expect(options).toHaveLength(4);

      // ArrowDown from content should focus the first option, not jump to the last
      fireEvent.keyDown(listbox, { key: 'ArrowDown' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(options[0]));

      // Subsequent ArrowDown moves one item forward
      fireEvent.keyDown(options[0]!, { key: 'ArrowDown' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(options[1]));

      // ArrowUp moves one item back
      fireEvent.keyDown(options[1]!, { key: 'ArrowUp' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(options[0]));

      // Repeating typeahead character cycles through matching items inside the shadow root
      fireEvent.keyDown(options[0]!, { key: 'a' });
      await waitFor(() => expect(shadowRoot.activeElement).toBe(options[1]));

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });
});

// Regression tests for https://github.com/radix-ui/primitives/issues/4274
describe('touch interactions on Select.Trigger (#4274)', () => {
  afterEach(cleanupModal);

  it('keeps outside pointer events disabled until click on a second touch tap', async () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox', { name: 'Choice' });
    trigger.hasPointerCapture = () => false;

    // First tap opens the select on click.
    fireEvent.pointerDown(trigger, { pointerType: 'touch' });
    fireEvent.pointerUp(trigger, { pointerType: 'touch' });
    fireEvent.click(trigger);

    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(document.body.style.pointerEvents).toBe('none');

    // Second tap starts with pointerdown outside (hit-tested to documentElement while body has pointer-events: none).
    fireEvent.pointerDown(document.documentElement, { pointerType: 'touch' });
    fireEvent.pointerUp(document.documentElement, { pointerType: 'touch' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(document.body.style.pointerEvents).toBe('none');

    // Dismissal happens on click, after hit-testing has already missed the trigger.
    await act(async () => {
      fireEvent.click(document.documentElement);
    });

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not dismiss on pointerup when a second touch tap moves more than 10px from the opening tap', async () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox', { name: 'Choice' });
    trigger.hasPointerCapture = () => false;

    // First tap at x=10 opens the select on click.
    fireEvent.pointerDown(trigger, { pointerType: 'touch', pageX: 10, pageY: 10 });
    fireEvent.pointerUp(trigger, { pointerType: 'touch', pageX: 10, pageY: 10 });
    fireEvent.click(trigger, { pageX: 10, pageY: 10 });

    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Second tap at x=60 (>10px away) with slight finger movement must not close on pointerup before click.
    fireEvent.pointerDown(document.documentElement, {
      pointerType: 'touch',
      pageX: 60,
      pageY: 10,
    });
    fireEvent.pointerMove(document.documentElement, {
      pointerType: 'touch',
      pageX: 61,
      pageY: 10,
    });
    fireEvent.pointerUp(document.documentElement, {
      pointerType: 'touch',
      pageX: 61,
      pageY: 10,
    });

    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(document.body.style.pointerEvents).toBe('none');

    await act(async () => {
      fireEvent.click(document.documentElement, { pageX: 61, pageY: 10 });
    });

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('given a closed Select with a label', () => {
  afterEach(cleanupModal);

  it('focuses the trigger without opening when the label is clicked', () => {
    render(
      // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- the rule doesn't know that the trigger is a control
      <label>
        Fruit
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder={PLACEHOLDER_TEXT} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </label>,
    );
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.click(screen.getByText('Fruit'), { detail: 1 });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('focuses the trigger without opening when a label that points to it by id is clicked', () => {
    render(
      <>
        <label htmlFor="fruit">Fruit</label>
        <Select.Root>
          <Select.Trigger id="fruit">
            <Select.Value placeholder={PLACEHOLDER_TEXT} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </>,
    );
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.click(screen.getByText('Fruit'), { detail: 1 });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on a click with no pointer press after the label was clicked', () => {
    render(
      // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- the rule doesn't know that the trigger is a control
      <label>
        Fruit
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder={PLACEHOLDER_TEXT} />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </label>,
    );
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.click(screen.getByText('Fruit'), { detail: 1 });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(trigger, { detail: 0 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});

describe('given a closed Select with a label in a closed shadow root', () => {
  afterEach(cleanupModal);

  it('focuses the trigger without opening when the label is clicked', () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'closed' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <>
          <label htmlFor="fruit">Fruit</label>
          <Select.Root>
            <Select.Trigger id="fruit">
              <Select.Value placeholder={PLACEHOLDER_TEXT} />
            </Select.Trigger>
            <Select.Portal container={portalContainer}>
              <Select.Content>
                <Select.Viewport>
                  <Select.Item value="apple">
                    <Select.ItemText>Apple</Select.ItemText>
                  </Select.Item>
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
        </>,
        { container: appRoot },
      );
      const trigger = shadowRoot.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.click(shadowRoot.querySelector('label')!, { composed: true, detail: 1 });
      expect(shadowRoot.activeElement).toBe(trigger);
      expect(shadowRoot.querySelector('[role="listbox"]')).toBeNull();

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });
});

describe('given a closed Select and a press on its trigger', () => {
  afterEach(cleanupModal);

  it('opens on the press of a mouse', () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('does not open on the press of a mouse while the control key is held', () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, {
      button: 0,
      ctrlKey: true,
      pointerId: 1,
      pointerType: 'mouse',
    });
    fireEvent.pointerUp(trigger, { button: 0, ctrlKey: true, pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(trigger, { ctrlKey: true, detail: 1 });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it.each(['touch', 'pen'])('opens on the click that ends a %s press', (pointerType) => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType });
    fireEvent.click(trigger, { detail: 1 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it.each(['touch', 'pen'])('does not open when a %s press is canceled', (pointerType) => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
    fireEvent.pointerCancel(trigger, { pointerId: 1, pointerType });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on a click with no pointer press', () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.click(trigger, { detail: 0 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('opens on a click with no pointer press after it was opened and closed with a mouse', async () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(trigger, { detail: 1 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());

    fireEvent.click(trigger, { detail: 0 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('waits for the click when a screen reader sends a pointer press with no size', () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, {
      button: 0,
      height: 0,
      pointerId: 1,
      pointerType: 'mouse',
      width: 0,
    });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.click(trigger, { detail: 1 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('does not open when the consumer prevents the default of the press', () => {
    render(
      <Select.Root>
        <Select.Trigger aria-label="Choice" onPointerDown={(event) => event.preventDefault()}>
          <Select.Value placeholder={PLACEHOLDER_TEXT} />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(trigger, { detail: 1 });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on a click with no pointer press after a press that was not followed by a click', async () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, {
      button: 0,
      ctrlKey: true,
      pointerId: 1,
      pointerType: 'mouse',
    });
    fireEvent.pointerUp(trigger, { button: 0, ctrlKey: true, pointerId: 1, pointerType: 'mouse' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    fireEvent.click(trigger, { detail: 0 });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});

describe('given a closed Select in a shadow root', () => {
  afterEach(cleanupModal);

  it('does not open on a click of a mouse while the control key is held', () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={portalContainer}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = shadowRoot.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, {
        button: 0,
        composed: true,
        ctrlKey: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(trigger, {
        button: 0,
        composed: true,
        ctrlKey: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      fireEvent.click(trigger, { composed: true, ctrlKey: true, detail: 1 });
      expect(shadowRoot.querySelector('[role="listbox"]')).toBeNull();

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });
});

describe('given a closed Select and a mouse press on its trigger', () => {
  afterEach(cleanupModal);

  it('reports the open once for a press, release and click', () => {
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it.each([
    ['middle', 1],
    ['right', 2],
  ])('does not open on the press of the %s button', (_name, button) => {
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(trigger, { button, pointerId: 1, pointerType: 'mouse' });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it.each(['shiftKey', 'altKey', 'metaKey'])('opens on a press while `%s` is held', (modifier) => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      [modifier]: true,
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('asks a controlled select to open without opening it', () => {
    const onOpenChange = vi.fn();
    render(<SelectTest open={false} onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});

describe('given a closed Select and a touch or pen press on its trigger', () => {
  afterEach(cleanupModal);

  it.each(['touch', 'pen'])('reports the open once for a %s tap', (pointerType) => {
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType });
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it.each(['touch', 'pen'])(
    'does not open when a %s press is released away from the trigger',
    (pointerType) => {
      const onOpenChange = vi.fn();
      render(<SelectTest onOpenChange={onOpenChange} />);
      const trigger = screen.getByRole('combobox');
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
      fireEvent.pointerUp(document.body, { button: 0, pointerId: 1, pointerType });
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    },
  );

  it.each(['touch', 'pen'])(
    'opens on a click with no pointer press after a %s press was canceled',
    (pointerType) => {
      render(<SelectTest />);
      const trigger = screen.getByRole('combobox');
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
      fireEvent.pointerCancel(trigger, { pointerId: 1, pointerType });
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

      fireEvent.click(trigger, { detail: 0 });
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    },
  );

  it('does not open on a tap when the consumer prevents the default of the click', () => {
    render(
      <Select.Root>
        <Select.Trigger aria-label="Choice" onClick={(event) => event.preventDefault()}>
          <Select.Value placeholder={PLACEHOLDER_TEXT} />
        </Select.Trigger>
        <Select.Portal>
          <Select.Content>
            <Select.Viewport>
              <Select.Item value="apple">
                <Select.ItemText>Apple</Select.ItemText>
              </Select.Item>
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>,
    );
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType: 'touch' });
    fireEvent.click(trigger, { detail: 1 });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});

describe('given a closed Select and a pointer press sent by a screen reader', () => {
  afterEach(cleanupModal);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('waits for the click when a touch press has no size', () => {
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, {
      button: 0,
      height: 0,
      pointerId: 1,
      pointerType: 'touch',
      width: 0,
    });
    fireEvent.pointerUp(trigger, {
      button: 0,
      height: 0,
      pointerId: 1,
      pointerType: 'touch',
      width: 0,
    });
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('opens on a mouse press with a size of one pixel and no pressure outside Android', () => {
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, {
      button: 0,
      detail: 0,
      height: 1,
      pointerId: 1,
      pointerType: 'mouse',
      pressure: 0,
      width: 1,
    });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('waits for the click on a TalkBack press with a size of one pixel and no pressure', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    );
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    const pointerDown = createEvent.pointerDown(trigger, {
      button: 0,
      detail: 0,
      height: 1,
      pointerId: 1,
      pointerType: 'mouse',
      pressure: 0,
      width: 1,
    });
    // jsdom rejects its own window as `view` in the event's init.
    Object.defineProperty(pointerDown, 'view', { value: window });
    fireEvent(trigger, pointerDown);
    const pointerUp = createEvent.pointerUp(trigger, {
      button: 0,
      detail: 0,
      height: 1,
      pointerId: 1,
      pointerType: 'mouse',
      pressure: 0,
      width: 1,
    });
    // jsdom rejects its own window as `view` in the event's init.
    Object.defineProperty(pointerUp, 'view', { value: window });
    fireEvent(trigger, pointerUp);
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('opens on a mouse press with no size on Android', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    );
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    const pointerDown = createEvent.pointerDown(trigger, {
      button: 0,
      height: 0,
      pointerId: 1,
      pointerType: 'mouse',
      pressure: 0.5,
      width: 0,
    });
    // jsdom rejects its own window as `view` in the event's init.
    Object.defineProperty(pointerDown, 'view', { value: window });
    fireEvent(trigger, pointerDown);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('opens on a mouse press with pressure on Android', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    );
    render(<SelectTest />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    const pointerDown = createEvent.pointerDown(trigger, {
      button: 0,
      detail: 0,
      height: 1,
      pointerId: 1,
      pointerType: 'mouse',
      pressure: 0.5,
      width: 1,
    });
    // jsdom rejects its own window as `view` in the event's init.
    Object.defineProperty(pointerDown, 'view', { value: window });
    fireEvent(trigger, pointerDown);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});

describe('given a disabled Select', () => {
  afterEach(cleanupModal);

  it('does not open on the press of a mouse', () => {
    const onOpenChange = vi.fn();
    render(<SelectTest disabled onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it.each(['touch', 'pen'])('does not open on a %s tap', (pointerType) => {
    const onOpenChange = vi.fn();
    render(<SelectTest disabled onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
    fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType });
    fireEvent.click(trigger, { detail: 1 });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not open on a click with no pointer press', () => {
    const onOpenChange = vi.fn();
    render(<SelectTest disabled onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');

    fireEvent.click(trigger, { detail: 0 });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens on the press of a mouse once it is enabled', () => {
    const { rerender } = render(<SelectTest disabled />);
    const trigger = screen.getByRole('combobox');
    trigger.hasPointerCapture = () => false;

    fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    rerender(<SelectTest />);
    fireEvent.pointerDown(trigger, { button: 0, pointerId: 2, pointerType: 'mouse' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});

describe('given a closed Select in a shadow root and a press on its trigger', () => {
  afterEach(cleanupModal);

  it('opens on the press of a mouse', () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={portalContainer}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = shadowRoot.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, {
        button: 0,
        composed: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      expect(shadowRoot.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });

  it.each(['touch', 'pen'])('opens on the click that ends a %s press', (pointerType) => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={portalContainer}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = shadowRoot.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, { button: 0, composed: true, pointerId: 1, pointerType });
      fireEvent.pointerUp(trigger, { button: 0, composed: true, pointerId: 1, pointerType });
      expect(shadowRoot.querySelector('[role="listbox"]')).toBeNull();

      fireEvent.click(trigger, { composed: true, detail: 1 });
      expect(shadowRoot.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });

  it('waits for the click when a screen reader sends a pointer press with no size', () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={portalContainer}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = shadowRoot.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, {
        button: 0,
        composed: true,
        height: 0,
        pointerId: 1,
        pointerType: 'mouse',
        width: 0,
      });
      expect(shadowRoot.querySelector('[role="listbox"]')).toBeNull();

      fireEvent.click(trigger, { composed: true, detail: 1 });
      expect(shadowRoot.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });

  it('opens on a click with no pointer press after a press that was released outside the shadow root', () => {
    const shadowHost = document.createElement('div');
    document.body.append(shadowHost);
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' });
    const appRoot = document.createElement('div');
    const portalContainer = document.createElement('div');
    shadowRoot.append(appRoot, portalContainer);

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={portalContainer}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = shadowRoot.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, {
        button: 0,
        composed: true,
        ctrlKey: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      fireEvent.pointerUp(document.body, {
        button: 0,
        ctrlKey: true,
        pointerId: 1,
        pointerType: 'mouse',
      });
      expect(shadowRoot.querySelector('[role="listbox"]')).toBeNull();

      fireEvent.click(trigger, { composed: true, detail: 0 });
      expect(shadowRoot.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      shadowHost.remove();
    }
  });
});

describe('given a closed Select in an iframe and a press on its trigger', () => {
  afterEach(cleanupModal);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens on the press of a mouse', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const appRoot = iframeDocument.createElement('div');
    iframeDocument.body.append(appRoot);
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    (iframe.contentWindow as Window & typeof globalThis).Element.prototype.scrollIntoView =
      () => {};

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={iframeDocument.body}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = iframeDocument.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'mouse' });
      expect(iframeDocument.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      iframe.remove();
    }
  });

  it.each(['touch', 'pen'])('opens on the click that ends a %s press', (pointerType) => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const appRoot = iframeDocument.createElement('div');
    iframeDocument.body.append(appRoot);
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    (iframe.contentWindow as Window & typeof globalThis).Element.prototype.scrollIntoView =
      () => {};

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={iframeDocument.body}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = iframeDocument.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType });
      fireEvent.pointerUp(trigger, { button: 0, pointerId: 1, pointerType });
      expect(iframeDocument.querySelector('[role="listbox"]')).toBeNull();

      fireEvent.click(trigger, { detail: 1 });
      expect(iframeDocument.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      iframe.remove();
    }
  });

  it('does not open when a touch press is released away from the trigger', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const appRoot = iframeDocument.createElement('div');
    iframeDocument.body.append(appRoot);
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    (iframe.contentWindow as Window & typeof globalThis).Element.prototype.scrollIntoView =
      () => {};

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={iframeDocument.body}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = iframeDocument.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, { button: 0, pointerId: 1, pointerType: 'touch' });
      fireEvent.pointerUp(iframeDocument.body, { button: 0, pointerId: 1, pointerType: 'touch' });
      expect(iframeDocument.querySelector('[role="listbox"]')).toBeNull();

      fireEvent.click(trigger, { detail: 0 });
      expect(iframeDocument.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      iframe.remove();
    }
  });

  it('opens on a click with no pointer press', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const appRoot = iframeDocument.createElement('div');
    iframeDocument.body.append(appRoot);
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    (iframe.contentWindow as Window & typeof globalThis).Element.prototype.scrollIntoView =
      () => {};

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={iframeDocument.body}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = iframeDocument.querySelector('[role="combobox"]') as HTMLElement;

      fireEvent.click(trigger, { detail: 0 });
      expect(iframeDocument.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      iframe.remove();
    }
  });

  it('waits for the click on a TalkBack press when only the iframe reports Android', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const appRoot = iframeDocument.createElement('div');
    iframeDocument.body.append(appRoot);
    // jsdom does not implement `scrollIntoView` on the iframe's window either
    (iframe.contentWindow as Window & typeof globalThis).Element.prototype.scrollIntoView =
      () => {};
    vi.spyOn(iframe.contentWindow!.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
    );

    try {
      const rendered = render(
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick a fruit" />
          </Select.Trigger>
          <Select.Portal container={iframeDocument.body}>
            <Select.Content>
              <Select.Viewport>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>,
        { container: appRoot },
      );
      const trigger = iframeDocument.querySelector('[role="combobox"]') as HTMLElement;
      trigger.hasPointerCapture = () => false;

      fireEvent.pointerDown(trigger, {
        button: 0,
        detail: 0,
        height: 1,
        pointerId: 1,
        pointerType: 'mouse',
        pressure: 0,
        view: iframe.contentWindow,
        width: 1,
      });
      expect(iframeDocument.querySelector('[role="listbox"]')).toBeNull();

      fireEvent.click(trigger, { detail: 1 });
      expect(iframeDocument.querySelector('[role="listbox"]')).not.toBeNull();

      rendered.unmount();
    } finally {
      iframe.remove();
    }
  });
});

describe('given a closed Select and a key press on its trigger', () => {
  afterEach(cleanupModal);

  it.each([' ', 'Enter', 'ArrowDown', 'ArrowUp'])('opens once on the `%s` key', (key) => {
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');

    fireEvent.keyDown(trigger, { key });
    fireEvent.keyUp(trigger, { key });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it.each(['Escape', 'Tab', 'Home'])('does not open on the `%s` key', (key) => {
    const onOpenChange = vi.fn();
    render(<SelectTest onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('combobox');

    fireEvent.keyDown(trigger, { key });
    fireEvent.keyUp(trigger, { key });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it.each([' ', 'Enter', 'ArrowDown', 'ArrowUp'])(
    'does not open on the `%s` key when disabled',
    (key) => {
      const onOpenChange = vi.fn();
      render(<SelectTest disabled onOpenChange={onOpenChange} />);
      const trigger = screen.getByRole('combobox');

      fireEvent.keyDown(trigger, { key });
      fireEvent.keyUp(trigger, { key });
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    },
  );
});
