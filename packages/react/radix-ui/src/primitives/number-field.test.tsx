import * as React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Form from '../form';
import * as Portal from '../portal';
import * as NumberField from '../unstable/number-field';

function getHiddenInput(container: ParentNode = document) {
  return container.querySelector<HTMLInputElement>('[data-radix-number-field-hidden-input]');
}

function getFormValue(form: HTMLFormElement, name: string) {
  return new FormData(form).get(name);
}

// jsdom doesn't support `movementX` and `movementY`
function firePointerMove(movement: { x?: number; y?: number }) {
  const event = createEvent.pointerMove(window, { bubbles: true });
  Object.defineProperty(event, 'movementX', { value: movement.x ?? 0 });
  Object.defineProperty(event, 'movementY', { value: movement.y ?? 0 });
  fireEvent(window, event);
}

describe('NumberField.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <NumberField.Root
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-radix-number-field-root', '');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();

    render(
      <NumberField.Root asChild ref={ref} data-testid="root" className="custom-class">
        <section>
          <NumberField.Input />
        </section>
      </NumberField.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('SECTION');
    expect(root).toHaveAttribute('data-radix-number-field-root', '');
    expect(root).toHaveClass('custom-class');
    expect(ref.current).toBe(root);
  });

  it('does not allow a consumer to override `data-radix-number-field-root`', () => {
    render(
      <NumberField.Root data-testid="root" data-radix-number-field-root="overridden">
        <NumberField.Input />
      </NumberField.Root>,
    );

    expect(screen.getByTestId('root')).toHaveAttribute('data-radix-number-field-root', '');
  });

  it('sets its `id` on the root element rather than the input', () => {
    render(
      <NumberField.Root data-testid="root" id="root-id">
        <NumberField.Input />
      </NumberField.Root>,
    );

    expect(screen.getByTestId('root')).toHaveAttribute('id', 'root-id');
    expect(screen.getByRole('textbox')).not.toHaveAttribute('id', 'root-id');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <form>
        <NumberField.Root name="amount" defaultValue={5}>
          <NumberField.ScrubArea>
            <label htmlFor="amount">Amount</label>
          </NumberField.ScrubArea>
          <NumberField.Group>
            <NumberField.Decrement>-</NumberField.Decrement>
            <NumberField.Input id="amount" />
            <NumberField.Increment>+</NumberField.Increment>
          </NumberField.Group>
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it('sets state attributes on every part', () => {
    render(
      <NumberField.Root data-testid="root" disabled readOnly required>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Group data-testid="group">
          <NumberField.Decrement />
          <NumberField.Input />
          <NumberField.Increment />
        </NumberField.Group>
      </NumberField.Root>,
    );

    const parts = [
      screen.getByTestId('root'),
      screen.getByTestId('scrub-area'),
      screen.getByTestId('group'),
      screen.getByLabelText('Decrease'),
      screen.getByRole('textbox'),
      screen.getByLabelText('Increase'),
    ];
    for (const part of parts) {
      expect(part).toHaveAttribute('data-disabled', '');
      expect(part).toHaveAttribute('data-readonly', '');
      expect(part).toHaveAttribute('data-required', '');
      expect(part).not.toHaveAttribute('data-scrubbing');
    }
  });

  it('updates the text when the controlled value, format or locale changes', () => {
    const { rerender } = render(
      <NumberField.Root value={1234.5} locale="en-US">
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('1,234.5');

    rerender(
      <NumberField.Root value={9876.5} locale="en-US">
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('9,876.5');

    rerender(
      <NumberField.Root value={9876.5} locale="de-DE">
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('9.876,5');

    rerender(
      <NumberField.Root
        value={9876.5}
        locale="en-US"
        format={{ style: 'currency', currency: 'USD' }}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('$9,876.50');

    rerender(
      <NumberField.Root value={null} locale="en-US">
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('');
  });

  it('keeps the value when a controlled parent ignores the change', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );

    fireEvent.click(screen.getByLabelText('Increase'));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.lastCall?.[0]).toBe(6);
    expect(screen.getByRole('textbox')).toHaveValue('5');
  });

  it('calls `onValueChange` and `onValueCommit` with the new value', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        defaultValue={5}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
        <NumberField.Decrement />
      </NumberField.Root>,
    );

    fireEvent.click(screen.getByLabelText('Decrease'));

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(4);
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith(4);
  });

  it('is disabled by an ancestor fieldset', async () => {
    const { rerender } = render(
      <fieldset disabled>
        <NumberField.Root data-testid="root" defaultValue={5}>
          <NumberField.Input />
          <NumberField.Increment />
        </NumberField.Root>
      </fieldset>,
    );

    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled', '');
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByLabelText('Increase')).toBeDisabled();

    await act(async () => {
      rerender(
        <fieldset>
          <NumberField.Root data-testid="root" defaultValue={5}>
            <NumberField.Input />
            <NumberField.Increment />
          </NumberField.Root>
        </fieldset>,
      );
    });

    expect(screen.getByTestId('root')).not.toHaveAttribute('data-disabled');
    expect(screen.getByRole('textbox')).toBeEnabled();
    expect(screen.getByLabelText('Increase')).toBeEnabled();
  });
});

describe('NumberField.Group', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();

    render(
      <NumberField.Root>
        <NumberField.Group ref={ref} aria-label="Amount" className="custom-class">
          <NumberField.Input />
        </NumberField.Group>
      </NumberField.Root>,
    );

    const group = screen.getByRole('group', { name: 'Amount' });
    expect(group).toHaveAttribute('data-radix-number-field-group', '');
    expect(group).toHaveClass('custom-class');
    expect(ref.current).toBe(group);
  });

  it('forwards props to the child element when `asChild` is set', () => {
    render(
      <NumberField.Root>
        <NumberField.Group asChild className="custom-class">
          <section>
            <NumberField.Input />
          </section>
        </NumberField.Group>
      </NumberField.Root>,
    );

    const group = screen.getByRole('group');
    expect(group.tagName).toBe('SECTION');
    expect(group).toHaveAttribute('data-radix-number-field-group', '');
    expect(group).toHaveClass('custom-class');
  });

  it('does not allow a consumer to override `data-radix-number-field-group`', () => {
    render(
      <NumberField.Root>
        <NumberField.Group data-radix-number-field-group="overridden" />
      </NumberField.Root>,
    );

    expect(screen.getByRole('group')).toHaveAttribute('data-radix-number-field-group', '');
  });
});

describe('NumberField.Input', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onFocus = vi.fn();

    render(
      <NumberField.Root>
        <NumberField.Input
          ref={ref}
          className="custom-class"
          placeholder="Amount"
          onFocus={onFocus}
        />
      </NumberField.Root>,
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('data-radix-number-field-input', '');
    expect(input).toHaveAttribute('placeholder', 'Amount');
    expect(input).toHaveClass('custom-class');
    expect(ref.current).toBe(input);

    fireEvent.focus(input);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('forwards props to the child element when `asChild` is set', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root onValueChange={onValueChange}>
        <NumberField.Input asChild>
          <input data-testid="custom-input" />
        </NumberField.Input>
      </NumberField.Root>,
    );

    const input = screen.getByTestId('custom-input');
    expect(input).toHaveAttribute('data-radix-number-field-input', '');

    await user.type(input, '12');
    expect(onValueChange.mock.lastCall?.[0]).toBe(12);
  });

  it('does not allow a consumer to override `data-radix-number-field-input`', () => {
    render(
      <NumberField.Root>
        <NumberField.Input data-radix-number-field-input="overridden" />
      </NumberField.Root>,
    );

    expect(screen.getByRole('textbox')).toHaveAttribute('data-radix-number-field-input', '');
  });

  it('is controlled by the buttons through its `id`', () => {
    const { rerender } = render(
      <NumberField.Root>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    expect(input.id).not.toBe('');
    expect(screen.getByLabelText('Increase')).toHaveAttribute('aria-controls', input.id);

    rerender(
      <NumberField.Root>
        <NumberField.Input id="input-id" />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    expect(input).toHaveAttribute('id', 'input-id');
    expect(screen.getByLabelText('Increase')).toHaveAttribute('aria-controls', 'input-id');
  });

  it('changes the value while typing and formats it on blur', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root locale="en-US" onValueChange={onValueChange} onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '1234.5');
    expect(input).toHaveValue('1234.5');
    expect(onValueChange.mock.lastCall?.[0]).toBe(1234.5);
    expect(onValueCommit).not.toHaveBeenCalled();

    await user.tab();
    expect(input).toHaveValue('1,234.5');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(1234.5);
  });

  it('parses text in the given locale', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root locale="de-DE" onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.type(screen.getByRole('textbox'), '1.234,5');
    expect(onValueChange.mock.lastCall?.[0]).toBe(1234.5);
  });

  it('ignores characters that cannot be part of a number', async () => {
    const user = userEvent.setup();
    render(
      <NumberField.Root locale="en-US">
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '1a2b.3.4');
    expect(input).toHaveValue('12.34');
  });

  it('ignores characters that would make the text invalid where they are typed', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root locale="en-US" defaultValue={-5.5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    // Before the sign
    await user.type(input, '7', { initialSelectionStart: 0, initialSelectionEnd: 0 });
    expect(input).toHaveValue('-5.5');
    // A second sign and decimal
    await user.type(input, '-.', { initialSelectionStart: 4, initialSelectionEnd: 4 });
    expect(input).toHaveValue('-5.5');
    expect(onValueChange).not.toHaveBeenCalled();

    // The same characters are allowed when they replace the others
    await user.type(input, '7', { initialSelectionStart: 0, initialSelectionEnd: 2 });
    expect(input).toHaveValue('7.5');
    expect(onValueChange.mock.calls).toEqual([[7.5]]);
  });

  it('allows a sign in both the number and its exponent', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'scientific' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.click(input);
    await user.keyboard('-1.5E-3');
    expect(input).toHaveValue('-1.5E-3');
    expect(onValueChange).toHaveBeenLastCalledWith(-0.0015);

    // There can only be one in each
    await user.keyboard('-');
    expect(input).toHaveValue('-1.5E-3');
    input.setSelectionRange(0, 0);
    await user.keyboard('-');
    expect(input).toHaveValue('-1.5E-3');

    await user.clear(input);
    await user.keyboard('--1.5E--3');
    expect(input).toHaveValue('-1.5E-3');

    // The number's sign can be entered last
    await user.clear(input);
    await user.keyboard('2.5E-3');
    input.setSelectionRange(0, 0);
    await user.keyboard('-');
    expect(input).toHaveValue('-2.5E-3');
    expect(onValueChange).toHaveBeenLastCalledWith(-0.0025);

    await user.clear(input);
    await user.keyboard('-3.5e-3');
    expect(input).toHaveValue('-3.5e-3');
    expect(onValueChange).toHaveBeenLastCalledWith(-0.0035);
    await user.tab();
    expect(input).toHaveValue('-3.5E-3');
  });

  it('allows a sign in an exponent that is not separated by a letter', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="sv"
        format={{ notation: 'scientific' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.click(input);
    await user.keyboard('-1,5×10^-3');
    expect(input).toHaveValue('-1,5×10^-3');
    expect(onValueChange).toHaveBeenLastCalledWith(-0.0015);
  });

  it('allows a decimal after a currency that includes a dot', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="es-PA"
        format={{ style: 'currency', currency: 'PAB' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.click(input);
    await user.keyboard('B/.1.50');
    expect(input).toHaveValue('B/.1.50');
    expect(onValueChange).toHaveBeenLastCalledWith(1.5);

    // There can only be one decimal
    await user.keyboard('.');
    expect(input).toHaveValue('B/.1.50');
    await user.clear(input);
    await user.keyboard('1.5.5');
    expect(input).toHaveValue('1.55');

    // The currency can be entered last
    await user.clear(input);
    await user.keyboard('2.5');
    input.setSelectionRange(0, 0);
    await user.keyboard('B/.');
    expect(input).toHaveValue('B/.2.5');
    expect(onValueChange).toHaveBeenLastCalledWith(2.5);
  });

  it('allows a label that includes signs or dots after the number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { unmount } = render(
      <NumberField.Root
        locale="de"
        format={{ style: 'currency', currency: 'USD', currencyDisplay: 'name' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await user.click(screen.getByRole('textbox'));
    await user.keyboard('-5 US-Dollar');
    expect(screen.getByRole('textbox')).toHaveValue('-5 US-Dollar');
    expect(onValueChange).toHaveBeenLastCalledWith(-5);
    unmount();

    render(
      <NumberField.Root
        locale="cy"
        format={{ style: 'unit', unit: 'mile-per-hour' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await user.click(screen.getByRole('textbox'));
    await user.keyboard('1.5 m.y.a.');
    expect(screen.getByRole('textbox')).toHaveValue('1.5 m.y.a.');
    expect(onValueChange).toHaveBeenLastCalledWith(1.5);
  });

  it('sets the value to `null` when it is cleared', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        defaultValue={5}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.clear(screen.getByRole('textbox'));
    expect(onValueChange.mock.lastCall?.[0]).toBe(null);

    await user.tab();
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(null);
  });

  it('clamps typed values, unless `allowOutOfRange` is set', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { unmount } = render(
      <NumberField.Root max={10} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    await user.type(screen.getByRole('textbox'), '25');
    await user.tab();
    expect(onValueChange.mock.lastCall?.[0]).toBe(10);
    expect(screen.getByRole('textbox')).toHaveValue('10');
    unmount();

    render(
      <NumberField.Root max={10} allowOutOfRange onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    await user.type(screen.getByRole('textbox'), '25');
    await user.tab();
    expect(onValueChange.mock.lastCall?.[0]).toBe(25);
    expect(screen.getByRole('textbox')).toHaveValue('25');

    // Steps are always clamped
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowDown' });
    expect(screen.getByRole('textbox')).toHaveValue('10');
  });

  it('only calls `onValueChange` while typing when the number changes', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root locale="en-US" onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '1.50');
    expect(input).toHaveValue('1.50');
    await user.tab();
    expect(input).toHaveValue('1.5');
    expect(onValueChange.mock.calls).toEqual([[1], [1.5]]);
  });

  it('only calls `onValueChange` once while typed values are clamped to the same number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root max={10} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '2555');
    expect(input).toHaveValue('2555');
    await user.tab();
    expect(input).toHaveValue('10');
    expect(onValueChange.mock.calls).toEqual([[2], [10]]);
  });

  it('calls `onValueChange` when typing returns to the current value after a refused change', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    expect(input).toHaveValue('57');
    await user.keyboard('{Backspace}');
    expect(input).toHaveValue('5');
    expect(onValueChange.mock.calls).toEqual([[57], [5]]);
  });

  it('calls `onValueChange` when a step returns to the current value after a refused change', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={50} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.clear(input);
    await user.type(input, '51');
    onValueChange.mockClear();

    await user.keyboard('{ArrowDown}');
    expect(input).toHaveValue('50');
    expect(onValueChange.mock.calls).toEqual([[50]]);
  });

  it('calls `onValueChange` for every step that is refused', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input).toHaveValue('5');
    expect(onValueChange.mock.calls).toEqual([[6], [6]]);
  });

  it('restores the current value on blur when typed values are refused', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.tab();
    expect(input).toHaveValue('5');
    expect(onValueChange.mock.calls).toEqual([[57]]);

    // The same number is reported again once the user starts over
    await user.type(input, '7');
    expect(onValueChange.mock.calls).toEqual([[57], [57]]);
    await user.tab();
    onValueChange.mockClear();

    await user.clear(input);
    await user.tab();
    expect(input).toHaveValue('5');
    expect(onValueChange.mock.calls).toEqual([[null]]);
  });

  it('restores the current value of a field in a form on blur when typed values are refused', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    render(
      <form data-testid="form" onChange={onChange}>
        <NumberField.Root name="amount" value={5} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.tab();
    expect(input).toHaveValue('5');
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('5');
    expect(onValueChange.mock.calls).toEqual([[57]]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not call `onValueCommit` on blur when the value is unchanged', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        defaultValue={5}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.click(input);
    await user.tab();
    expect(onValueCommit).not.toHaveBeenCalled();

    await user.type(input, '7{Backspace}');
    await user.tab();
    expect(onValueChange.mock.calls).toEqual([[57], [5]]);
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('does not round the value on blur when the text was not edited', async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    const { unmount } = render(
      <form data-testid="form">
        <NumberField.Root
          name="amount"
          defaultValue={3.14159}
          format={{ maximumFractionDigits: 2 }}
          onValueChange={onValueChange}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    expect(screen.getByRole('textbox')).toHaveValue('3.14');
    await userEvent.tab();
    expect(screen.getByRole('textbox')).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('textbox')).not.toHaveFocus();
    expect(screen.getByRole('textbox')).toHaveValue('3.14');
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('3.14159');
    unmount();

    render(
      <NumberField.Root
        defaultValue={0.125}
        format={{ style: 'percent', maximumFractionDigits: 0 }}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(screen.getByRole('textbox')).toHaveValue('13%');
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('textbox')).toHaveValue('13%');

    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('rounds typed values when `format` has rounding options', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root format={{ maximumFractionDigits: 2 }} onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '3.14159');
    expect(input).toHaveValue('3.14159');
    await userEvent.tab();
    expect(input).toHaveValue('3.14');
    expect(onValueCommit.mock.calls).toEqual([[3.14]]);
  });

  it('does not call `onValueCommit` on blur when the typed value is refused', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root value={5} onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.tab();
    await user.clear(input);
    await user.tab();
    expect(input).toHaveValue('5');
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('calls `onValueCommit` on blur with the value that a controlled parent applies', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <NumberField.Root
          value={value}
          onValueChange={(nextValue) => {
            setValue(nextValue === null ? null : Math.min(nextValue, 50));
          }}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
        </NumberField.Root>
      );
    }
    render(<ControlledField />);
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.tab();
    expect(input).toHaveValue('50');
    expect(onValueCommit.mock.calls).toEqual([[50]]);
  });

  it('calls `onValueCommit` on blur with the last valid value when the text is not a number', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.type(input, '7');
    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('7');
    expect(onValueCommit.mock.calls).toEqual([[7]]);
  });

  it('restores the current value on blur when the text is not a number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <form data-testid="form">
        <NumberField.Root
          name="amount"
          locale="en-US"
          defaultValue={1234.5}
          onValueChange={onValueChange}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.type(input, '-', {
      initialSelectionStart: 0,
      initialSelectionEnd: input.value.length,
    });
    expect(input).toHaveValue('-');

    await user.tab();
    expect(input).toHaveValue('1,234.5');
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('1234.5');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('clears text that is not a number on blur when the field has no value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-');
    expect(input).toHaveValue('-');

    await user.tab();
    expect(input).toHaveValue('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('restores the value of a controlled parent on blur when the text is not a number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 2 });
    expect(input).toHaveValue('-');

    await user.tab();
    expect(input).toHaveValue('5');
    expect(onValueChange.mock.calls).toEqual([[57]]);
  });

  it('does not call `onValueCommit` when a step undoes the typed value', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.clear(input);
    await user.type(input, '6{ArrowDown}');
    expect(input).toHaveValue('5');
    await user.tab();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('calls `onValueCommit` once per change in strict mode', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <React.StrictMode>
        <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
          <NumberField.Input />
        </NumberField.Root>
      </React.StrictMode>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.tab();
    await user.type(input, '{ArrowUp}');
    await user.tab();
    expect(onValueCommit.mock.calls).toEqual([[57], [58]]);
  });

  it('parses pasted text', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root locale="en-US" onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.click(screen.getByRole('textbox'));
    await user.paste('1,234');

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.lastCall?.[0]).toBe(1234);
  });

  it('ignores pasted text that is not a number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.click(screen.getByRole('textbox'));
    await user.paste('abc');

    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('ignores pasted text that is only partly a number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root locale="en-US" defaultValue={5} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.click(input);
    for (const text of [
      '123apples',
      '12abc34',
      '12.5 kg',
      '12:30',
      '10/12/2024',
      '555-1234',
      "1'234",
      '1_000',
      '1.5e',
      '1\n2\n3',
      '1\t2',
    ]) {
      input.select();
      await user.paste(text);
      expect(input).toHaveValue('5');
    }

    // The text around the caret counts as well
    input.setSelectionRange(1, 1);
    await user.paste(' apples');
    expect(input).toHaveValue('5');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('parses pasted numbers that cannot be typed', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root locale="en-US" onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.click(input);
    // Spreadsheets add a line break or tab after the number
    await user.paste('123\r\n');
    expect(onValueChange.mock.lastCall?.[0]).toBe(123);
    expect(input).toHaveValue('123');
    input.select();
    await user.paste('\t456\t');
    expect(onValueChange.mock.lastCall?.[0]).toBe(456);
    input.select();
    await user.paste('1 234,56');
    expect(onValueChange.mock.lastCall?.[0]).toBe(1234.56);
    input.select();
    await user.paste('1.23E+5');
    expect(onValueChange.mock.lastCall?.[0]).toBe(123000);
    input.select();
    await user.paste('1.5e-3');
    expect(onValueChange.mock.lastCall?.[0]).toBe(0.0015);
    input.select();
    await user.paste('5-');
    expect(onValueChange.mock.lastCall?.[0]).toBe(-5);
    input.select();
    await user.paste('12%');
    expect(onValueChange.mock.lastCall?.[0]).toBe(0.12);
  });

  it('replaces the currency when an amount is pasted over the digits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ style: 'currency', currency: 'USD' }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('$5.00');

    await user.click(input);
    input.setSelectionRange(1, 5);
    await user.paste('$12.50');
    expect(input).toHaveValue('$12.50');
    expect(input.selectionStart).toBe(6);
    expect(onValueChange.mock.calls).toEqual([[12.5]]);

    input.setSelectionRange(1, 6);
    await user.paste('13.50');
    expect(input).toHaveValue('$13.50');
    expect(onValueChange).toHaveBeenLastCalledWith(13.5);

    // The digits can be deleted first
    input.setSelectionRange(1, 6);
    await user.keyboard('{Backspace}');
    expect(input).toHaveValue('$');
    await user.paste('$14.50');
    expect(input).toHaveValue('$14.50');
    expect(onValueChange).toHaveBeenLastCalledWith(14.5);

    onValueChange.mockClear();
    input.setSelectionRange(1, 6);
    await user.paste('$$15.50');
    input.setSelectionRange(1, 6);
    await user.paste('15.50 EUR');
    // Some of the digits are left
    input.setSelectionRange(2, 3);
    await user.paste('$15.50');
    expect(input).toHaveValue('$14.50');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('replaces the unit when an amount is pasted over the digits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ style: 'unit', unit: 'kilogram' }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('5 kg');

    await user.click(input);
    input.setSelectionRange(0, 1);
    await user.paste('12 kg');
    expect(input).toHaveValue('12 kg');
    expect(onValueChange.mock.calls).toEqual([[12]]);

    input.setSelectionRange(0, 2);
    await user.paste('13 lb');
    expect(input).toHaveValue('12 kg');
    expect(onValueChange.mock.calls).toEqual([[12]]);
  });

  it('keeps the name of the currency when a signed number is pasted over the digits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="de-DE"
        format={{ style: 'currency', currency: 'USD', currencyDisplay: 'name' }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('5,00 US-Dollar');

    // The hyphen in the name isn't a sign
    await user.click(input);
    input.setSelectionRange(0, 4);
    await user.paste('-12');
    expect(input).toHaveValue('-12 US-Dollar');
    expect(onValueChange.mock.calls).toEqual([[-12]]);
  });

  it('keeps a pasted number that cannot be typed when `invalidTextStrategy` is `clear`', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root locale="en-US" invalidTextStrategy="clear" onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.click(screen.getByRole('textbox'));
    await user.paste('1.23E+5');
    await user.tab();
    expect(screen.getByRole('textbox')).toHaveValue('123,000');
    expect(onValueCommit.mock.calls).toEqual([[123000]]);
  });

  it('replaces the sign when a signed number is pasted over the digits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { unmount } = render(
      <NumberField.Root
        locale="en-US"
        format={{ style: 'currency', currency: 'USD' }}
        defaultValue={-5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    let input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('-$5.00');

    await user.click(input);
    input.setSelectionRange(2, 6);
    await user.paste('-$12.50');
    expect(input).toHaveValue('-$12.50');
    expect(onValueChange).toHaveBeenLastCalledWith(-12.5);

    // The sign wasn't selected, so it's kept if there isn't another one
    input.setSelectionRange(2, 7);
    await user.paste('$13.50');
    expect(input).toHaveValue('-$13.50');
    expect(onValueChange).toHaveBeenLastCalledWith(-13.5);
    unmount();

    render(
      <NumberField.Root
        locale="en-US"
        format={{ style: 'currency', currency: 'USD', currencySign: 'accounting' }}
        defaultValue={-5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('($5.00)');
    await user.click(input);
    input.setSelectionRange(2, 6);
    await user.paste('($14.50)');
    expect(input).toHaveValue('($14.50)');
    expect(onValueChange).toHaveBeenLastCalledWith(-14.5);
  });

  it('ignores pasted text with a different unit or currency', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <NumberField.Root
        key="kilogram"
        locale="en-US"
        format={{ style: 'unit', unit: 'kilogram' }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    let input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('5 kg');

    await user.click(input);
    input.select();
    await user.paste('6 g');
    input.select();
    await user.paste('6 lb');
    expect(input).toHaveValue('5 kg');
    expect(onValueChange).not.toHaveBeenCalled();

    input.select();
    await user.paste('6 kg');
    expect(onValueChange.mock.calls).toEqual([[6]]);
    input.setSelectionRange(0, 1);
    await user.paste('7');
    expect(input).toHaveValue('7 kg');
    expect(onValueChange.mock.calls).toEqual([[6], [7]]);

    // Part of the unit can still be deleted
    await user.type(input, '{Backspace}', { initialSelectionStart: 4, initialSelectionEnd: 4 });
    expect(input).toHaveValue('7 k');
    await user.tab();
    expect(input).toHaveValue('7 kg');
    expect(onValueChange.mock.calls).toEqual([[6], [7]]);

    onValueChange.mockClear();
    rerender(
      <NumberField.Root
        key="meter"
        locale="en-US"
        format={{ style: 'unit', unit: 'meter' }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    input = screen.getByRole<HTMLInputElement>('textbox');
    await user.click(input);
    input.select();
    await user.paste('6 mm');
    input.select();
    await user.paste('6 km');
    expect(input).toHaveValue('5 m');
    expect(onValueChange).not.toHaveBeenCalled();

    rerender(
      <NumberField.Root
        key="dollar"
        locale="en-US"
        format={{ style: 'currency', currency: 'USD', currencySign: 'accounting' }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    input = screen.getByRole<HTMLInputElement>('textbox');
    await user.click(input);
    input.select();
    await user.paste('12 EUR');
    expect(input).toHaveValue('$5.00');
    expect(onValueChange).not.toHaveBeenCalled();
    input.select();
    await user.paste('($12.50)');
    expect(onValueChange.mock.calls).toEqual([[-12.5]]);
  });

  it('steps with the arrow keys', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        defaultValue={5}
        step={2}
        smallStep={0.5}
        largeStep={20}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input).toHaveValue('7');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveValue('5');
    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    expect(input).toHaveValue('25');
    fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true });
    expect(input).toHaveValue('25.5');

    expect(onValueCommit.mock.calls.map(([value]) => value)).toEqual([7, 5, 25, 25.5]);
  });

  it('steps by 10 times the `step` while Shift is held by default', () => {
    const { unmount } = render(
      <NumberField.Root defaultValue={0} step={3}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp', shiftKey: true });
    expect(screen.getByRole('textbox')).toHaveValue('30');
    unmount();

    render(
      <NumberField.Root defaultValue={0} step="any">
        <NumberField.Input />
      </NumberField.Root>,
    );
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp', shiftKey: true });
    expect(screen.getByRole('textbox')).toHaveValue('10');
  });

  it('does not add floating point errors to the default amount of a large step', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={0} step={0.07} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    expect(onValueChange.mock.calls).toEqual([[0.7], [1.4]]);
  });

  it('ignores Alt when `smallStep` is not set', () => {
    const { unmount } = render(
      <NumberField.Root defaultValue={5} step={2}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp', altKey: true });
    expect(screen.getByRole('textbox')).toHaveValue('7');
    fireEvent.keyDown(screen.getByRole('textbox'), {
      key: 'ArrowUp',
      altKey: true,
      shiftKey: true,
    });
    expect(screen.getByRole('textbox')).toHaveValue('27');
    unmount();

    // Small steps snap to the nearest step, while others snap in their direction
    render(
      <NumberField.Root defaultValue={13} step={5} snapOnStep>
        <NumberField.Input />
      </NumberField.Root>,
    );
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp', altKey: true });
    expect(screen.getByRole('textbox')).toHaveValue('15');
  });

  it('steps to values that pass native validation by default', () => {
    render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={0} min={0} step={3}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp', altKey: true });
    expect(getFormValue(form, 'amount')).toBe('3');
    expect(form.checkValidity()).toBe(true);

    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    expect(getFormValue(form, 'amount')).toBe('33');
    expect(form.checkValidity()).toBe(true);
  });

  it('does not accumulate floating point errors while stepping', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={0.1} step={0.1} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });

    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([0.2, 0.3]);
  });

  it('snaps to multiples of the step when `snapOnStep` is set', () => {
    render(
      <NumberField.Root defaultValue={12} step={5} snapOnStep>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input).toHaveValue('15');
  });

  it('sets the value to the boundaries with Home and End', () => {
    render(
      <NumberField.Root defaultValue={5} min={0} max={10}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'End' });
    expect(input).toHaveValue('10');
    fireEvent.keyDown(input, { key: 'Home' });
    expect(input).toHaveValue('0');
  });

  it('lets the browser select text with Shift+Home and Shift+End', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={5} min={0} max={10} onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    // `fireEvent` returns `false` if the event was prevented
    expect(fireEvent.keyDown(input, { key: 'Home', shiftKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'End', shiftKey: true })).toBe(true);
    expect(input).toHaveValue('5');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('does not change with the keyboard while it is read-only', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={5} readOnly onValueChange={onValueChange}>
        <NumberField.Input />
      </NumberField.Root>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('lets parents receive the keys that it handles', () => {
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => [event.key, event.defaultPrevented]);
    render(
      <div onKeyDown={onKeyDown}>
        <NumberField.Root defaultValue={5} min={0} max={10}>
          <NumberField.Input />
        </NumberField.Root>
      </div>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Home' });
    fireEvent.keyDown(input, { key: 'End' });
    fireEvent.keyDown(input, { key: 'a' });
    fireEvent.keyDown(input, { key: '1' });

    // Handled keys are prevented, so that parents can tell them apart
    expect(onKeyDown.mock.results.map((result) => result.value)).toEqual([
      ['ArrowUp', true],
      ['ArrowDown', true],
      ['Home', true],
      ['End', true],
      ['a', true],
      ['1', false],
    ]);
  });

  it('does not handle events that the consumer prevents', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
        <NumberField.Input onKeyDown={(event) => event.preventDefault()} />
      </NumberField.Root>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('steps with the wheel while focused when `allowWheelScrub` is set', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={5} allowWheelScrub onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    fireEvent.wheel(input, { deltaY: -10 });
    expect(input).toHaveValue('5');

    act(() => input.focus());
    fireEvent.wheel(input, { deltaY: -10 });
    expect(input).toHaveValue('6');
    fireEvent.wheel(input, { deltaY: 10 });
    expect(input).toHaveValue('5');
    expect(onValueCommit).toHaveBeenCalledTimes(2);

    // Pinch to zoom
    fireEvent.wheel(input, { deltaY: -10, ctrlKey: true });
    expect(input).toHaveValue('5');
  });

  it('steps for every wheel event dispatched before React renders', () => {
    render(
      <NumberField.Root defaultValue={5} allowWheelScrub>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    act(() => input.focus());
    act(() => {
      fireEvent.wheel(input, { deltaY: -10 });
      fireEvent.wheel(input, { deltaY: -10 });
      fireEvent.wheel(input, { deltaY: -10 });
    });
    expect(input).toHaveValue('8');
  });

  it('does not step with the wheel by default', () => {
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    act(() => input.focus());
    fireEvent.wheel(input, { deltaY: -10 });
    expect(input).toHaveValue('5');
  });
});

describe('entering text in compact notation', () => {
  afterEach(cleanup);

  it('submits the full value when an abbreviated number is pasted', async () => {
    const onValueCommit = vi.fn();
    render(
      <form data-testid="form">
        <NumberField.Root
          name="amount"
          locale="en-US"
          format={{ notation: 'compact' }}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.click(input);
    await userEvent.paste('1.2K');
    await userEvent.keyboard('{Enter}');
    expect(input).toHaveValue('1.2K');
    expect(onValueCommit.mock.calls).toEqual([[1200]]);
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('1200');
  });

  it('can be typed, and edited once it is formatted', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact', maximumFractionDigits: 2 }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '1.2K');
    expect(onValueChange.mock.calls).toEqual([[1], [1.2], [1200]]);
    await userEvent.tab();
    expect(input).toHaveValue('1.2K');

    await userEvent.type(input, '5', { initialSelectionStart: 3, initialSelectionEnd: 3 });
    expect(input).toHaveValue('1.25K');
    expect(onValueChange).toHaveBeenLastCalledWith(1250);
  });

  it('ignores the case of the suffix unless it is ambiguous', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('1.2k');
    expect(onValueChange.mock.calls).toEqual([[1200]]);
    cleanup();

    // `m` is the unit here
    onValueChange.mockClear();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact', style: 'unit', unit: 'meter' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('5 m');
    await userEvent.clear(screen.getByRole('textbox'));
    await userEvent.paste('5M m');
    expect(onValueChange.mock.calls).toEqual([[5], [null], [5000000]]);
  });

  it('ignores pasted text with an unknown suffix', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.click(input);
    await userEvent.paste('1.2X');
    await userEvent.paste('1K5');
    expect(input).toHaveValue('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('parses the suffixes of other locales', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="de-DE"
        format={{ notation: 'compact', style: 'currency', currency: 'EUR' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('1,2 Mio. €');
    expect(onValueChange).toHaveBeenLastCalledWith(1200000);
    cleanup();

    // Contains the suffix for thousands
    render(
      <NumberField.Root
        locale="es-ES"
        format={{ notation: 'compact', compactDisplay: 'long' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('2,5 mil millones');
    expect(onValueChange).toHaveBeenLastCalledWith(2500000000);
    cleanup();

    render(
      <NumberField.Root
        locale="ja-JP"
        format={{ notation: 'compact' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    await userEvent.click(screen.getByRole('textbox'));
    await userEvent.paste('1.2万');
    expect(onValueChange).toHaveBeenLastCalledWith(12000);
  });

  it('is replaced when a number with a suffix is pasted over the digits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact' }}
        defaultValue={1200}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('1.2K');

    await user.click(input);
    input.setSelectionRange(0, 3);
    await user.paste('3M');
    expect(input).toHaveValue('3M');
    expect(onValueChange).toHaveBeenLastCalledWith(3000000);

    input.setSelectionRange(0, 1);
    await user.paste('4M');
    expect(input).toHaveValue('4M');
    expect(onValueChange).toHaveBeenLastCalledWith(4000000);

    input.setSelectionRange(0, 1);
    await user.paste('5');
    expect(input).toHaveValue('5M');
    expect(onValueChange).toHaveBeenLastCalledWith(5000000);
  });

  it('is removed when an amount with a currency is pasted over the digits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { unmount } = render(
      <NumberField.Root
        locale="en-US"
        format={{ notation: 'compact', style: 'currency', currency: 'USD' }}
        defaultValue={1200}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    let input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('$1.2K');
    await user.click(input);
    input.setSelectionRange(1, 4);
    await user.paste('$3');
    expect(input).toHaveValue('$3');
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    unmount();

    // The suffix is between the number and the currency
    render(
      <NumberField.Root
        locale="de"
        format={{ notation: 'compact', style: 'currency', currency: 'EUR' }}
        defaultValue={3400000}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input.value).toMatch(/^3,4\sMio\.\s€$/);
    await user.click(input);
    input.setSelectionRange(0, 3);
    await user.paste('1200 €');
    expect(input).toHaveValue('1200 €');
    expect(onValueChange).toHaveBeenLastCalledWith(1200);
  });

  it('is kept when it is pasted next to a currency that starts with the same letter', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-US"
        format={{
          notation: 'compact',
          style: 'currency',
          currency: 'GBP',
          currencyDisplay: 'name',
        }}
        defaultValue={5}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveValue('5 British pounds');

    await user.click(input);
    input.setSelectionRange(0, 1);
    await user.paste('3B');
    expect(input).toHaveValue('3B British pounds');
    expect(onValueChange.mock.calls).toEqual([[3000000000]]);
  });

  it('can be typed after a decimal when the suffix includes a dot', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="de-CH"
        format={{ notation: 'compact' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.click(screen.getByRole('textbox'));
    await user.keyboard('1.2 Mio.');
    expect(screen.getByRole('textbox')).toHaveValue('1.2 Mio.');
    expect(onValueChange).toHaveBeenLastCalledWith(1200000);
  });

  it('tells the suffix apart from a currency with the same symbol', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-ZM"
        format={{ notation: 'compact', style: 'currency', currency: 'ZMW' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.click(input);
    await userEvent.paste('K1.2K');
    expect(onValueChange).toHaveBeenLastCalledWith(1200);

    await userEvent.clear(input);
    await userEvent.paste('K5');
    expect(onValueChange).toHaveBeenLastCalledWith(5);

    await userEvent.clear(input);
    await userEvent.paste('1.3K');
    expect(onValueChange).toHaveBeenLastCalledWith(1300);

    onValueChange.mockClear();
    await userEvent.tripleClick(input);
    await userEvent.paste('KK1.2');
    expect(input).toHaveValue('1.3K');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('can be typed after a currency with the same symbol', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="en-ZM"
        format={{ notation: 'compact', style: 'currency', currency: 'ZMW' }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await user.click(input);
    await user.keyboard('K1.2K');
    expect(input).toHaveValue('K1.2K');
    expect(onValueChange).toHaveBeenLastCalledWith(1200);

    // There can only be one suffix
    await user.keyboard('K');
    expect(input).toHaveValue('K1.2K');

    await user.keyboard('{Backspace}');
    expect(input).toHaveValue('K1.2');
    expect(onValueChange).toHaveBeenLastCalledWith(1.2);
    await user.keyboard('K');
    expect(input).toHaveValue('K1.2K');
    expect(onValueChange).toHaveBeenLastCalledWith(1200);

    input.setSelectionRange(4, 5);
    await user.keyboard('K');
    expect(input).toHaveValue('K1.2K');

    // The currency can be entered last
    await user.clear(input);
    await user.keyboard('1.3K');
    input.setSelectionRange(0, 0);
    await user.keyboard('K');
    expect(input).toHaveValue('K1.3K');
    expect(onValueChange).toHaveBeenLastCalledWith(1300);

    // There can only be one currency
    input.setSelectionRange(0, 0);
    await user.keyboard('K');
    expect(input).toHaveValue('K1.3K');
    await user.clear(input);
    await user.keyboard('KK1.4');
    expect(input).toHaveValue('K1.4');
    expect(onValueChange).toHaveBeenLastCalledWith(1.4);
    input.setSelectionRange(0, 0);
    await user.keyboard('K');
    expect(input).toHaveValue('K1.4');
  });

  it('can be typed before a currency with the same symbol', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        locale="it"
        format={{
          notation: 'compact',
          style: 'currency',
          currency: 'MMK',
          currencyDisplay: 'narrowSymbol',
        }}
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.click(input);
    await user.keyboard('1,2K');
    expect(onValueChange).toHaveBeenLastCalledWith(1.2);
    await user.keyboard(' K');
    expect(input).toHaveValue('1,2K K');
    expect(onValueChange).toHaveBeenLastCalledWith(1200);
    await user.keyboard('K');
    expect(input).toHaveValue('1,2K K');
  });
});

describe('NumberField.Increment', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    render(
      <NumberField.Root>
        <NumberField.Input />
        <NumberField.Increment ref={ref} aria-label="Add one" className="custom-class" />
      </NumberField.Root>,
    );

    const button = screen.getByRole('button', { name: 'Add one' });
    expect(button).toHaveAttribute('data-radix-number-field-increment', '');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('custom-class');
    expect(ref.current).toBe(button);
  });

  it('forwards props to the child element when `asChild` is set', () => {
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
        <NumberField.Increment asChild>
          <button data-testid="custom-button">+</button>
        </NumberField.Increment>
      </NumberField.Root>,
    );

    const button = screen.getByTestId('custom-button');
    expect(button).toHaveAttribute('data-radix-number-field-increment', '');

    fireEvent.click(button);
    expect(screen.getByRole('textbox')).toHaveValue('6');
  });

  it('does not allow a consumer to override `data-radix-number-field-increment`', () => {
    render(
      <NumberField.Root>
        <NumberField.Increment data-radix-number-field-increment="overridden" />
      </NumberField.Root>,
    );

    expect(screen.getByLabelText('Increase')).toHaveAttribute(
      'data-radix-number-field-increment',
      '',
    );
  });

  it('is unavailable at the maximum without being natively disabled', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={10} max={10} onValueChange={onValueChange}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );

    const button = screen.getByLabelText('Increase');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('data-disabled', '');
    expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('sets an empty field to the valid value nearest to 0', () => {
    render(
      <NumberField.Root min={3}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(screen.getByRole('textbox')).toHaveValue('3');
  });
});

describe('NumberField.Decrement', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    render(
      <NumberField.Root>
        <NumberField.Input />
        <NumberField.Decrement ref={ref} aria-label="Remove one" className="custom-class" />
      </NumberField.Root>,
    );

    const button = screen.getByRole('button', { name: 'Remove one' });
    expect(button).toHaveAttribute('data-radix-number-field-decrement', '');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('custom-class');
    expect(ref.current).toBe(button);
  });

  it('forwards props to the child element when `asChild` is set', () => {
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
        <NumberField.Decrement asChild>
          <button data-testid="custom-button">-</button>
        </NumberField.Decrement>
      </NumberField.Root>,
    );

    const button = screen.getByTestId('custom-button');
    expect(button).toHaveAttribute('data-radix-number-field-decrement', '');

    fireEvent.click(button);
    expect(screen.getByRole('textbox')).toHaveValue('4');
  });

  it('does not allow a consumer to override `data-radix-number-field-decrement`', () => {
    render(
      <NumberField.Root>
        <NumberField.Decrement data-radix-number-field-decrement="overridden" />
      </NumberField.Root>,
    );

    expect(screen.getByLabelText('Decrease')).toHaveAttribute(
      'data-radix-number-field-decrement',
      '',
    );
  });

  it('is unavailable at the minimum without being natively disabled', () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={0} min={0} onValueChange={onValueChange}>
        <NumberField.Input />
        <NumberField.Decrement />
      </NumberField.Root>,
    );

    const button = screen.getByLabelText('Decrease');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('data-disabled', '');
    expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('pressing Enter while text is being entered', () => {
  afterEach(cleanup);

  it('applies and commits the text before the form is submitted', async () => {
    const calls: unknown[] = [];
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          calls.push(['submit', getFormValue(event.currentTarget, 'amount')]);
        }}
      >
        <NumberField.Root
          name="amount"
          max={10}
          onValueCommit={(value) => calls.push(['commit', value])}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button>Submit</button>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '2555');
    expect(input).toHaveValue('2555');
    await userEvent.keyboard('{Enter}');
    expect(input).toHaveValue('10');
    expect(input).toHaveFocus();
    expect(calls).toEqual([
      ['commit', 10],
      ['submit', '10'],
    ]);

    // There is nothing left to commit
    await userEvent.tab();
    expect(calls).toHaveLength(2);
  });

  it('commits each edit when the user keeps typing', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '1234{Enter}');
    expect(input).toHaveValue('1,234');
    await userEvent.type(input, '5{Enter}');
    expect(input).toHaveValue('12,345');
    expect(onValueCommit.mock.calls).toEqual([[1234], [12345]]);
  });

  it('applies `invalidTextStrategy` to text that is not a number', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return getFormValue(event.currentTarget, 'amount');
    });
    const { unmount: unmountRestore } = render(
      <form onSubmit={onSubmit}>
        <NumberField.Root name="amount" defaultValue={5}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button>Submit</button>
      </form>,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '-' } });
    await userEvent.type(screen.getByRole('textbox'), '{Enter}');
    expect(screen.getByRole('textbox')).toHaveValue('5');
    expect(onSubmit).toHaveLastReturnedWith('5');
    unmountRestore();

    const { unmount: unmountKeep } = render(
      <form onSubmit={onSubmit}>
        <NumberField.Root name="amount" defaultValue={5} invalidTextStrategy="keep">
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button>Submit</button>
      </form>,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '-' } });
    await userEvent.type(screen.getByRole('textbox'), '{Enter}');
    expect(screen.getByRole('textbox')).toHaveValue('-');
    expect(onSubmit).toHaveLastReturnedWith('5');
    unmountKeep();

    render(
      <form onSubmit={onSubmit}>
        <NumberField.Root name="amount" defaultValue={5} invalidTextStrategy="clear">
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button>Submit</button>
      </form>,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '-' } });
    await userEvent.type(screen.getByRole('textbox'), '{Enter}');
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(onSubmit).toHaveLastReturnedWith('');
    expect(onSubmit).toHaveBeenCalledTimes(3);
  });

  it('updates the form data before parents handle the key', async () => {
    const values: Array<FormDataEntryValue | null> = [];
    render(
      <form onKeyDown={(event) => values.push(getFormValue(event.currentTarget, 'amount'))}>
        <NumberField.Root name="amount" defaultValue={5} invalidTextStrategy="clear">
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '-' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(values).toEqual(['']);
  });

  it('commits when the field is removed', async () => {
    const onValueCommit = vi.fn();
    function InlineEditor() {
      const [isEditing, setIsEditing] = React.useState(true);
      return isEditing ? (
        <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
          <NumberField.Input
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                setIsEditing(false);
              }
            }}
          />
        </NumberField.Root>
      ) : null;
    }
    render(<InlineEditor />);

    await userEvent.type(screen.getByRole('textbox'), '0{Enter}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onValueCommit.mock.calls).toEqual([[50]]);
  });

  it('does not apply the text when Enter confirms an IME composition', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root max={10} onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '２５' } });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229, which: 229 });
    expect(input).toHaveValue('２５');
    expect(onValueCommit).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13, which: 13 });
    expect(input).toHaveValue('10');
    expect(onValueCommit.mock.calls).toEqual([[10]]);
  });

  it('does not apply the text when the consumer prevents the event', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root max={10} onValueCommit={onValueCommit}>
        <NumberField.Input
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
            }
          }}
        />
      </NumberField.Root>,
    );
    await userEvent.type(screen.getByRole('textbox'), '25{Enter}');
    expect(screen.getByRole('textbox')).toHaveValue('25');
    expect(onValueCommit).not.toHaveBeenCalled();
  });
});

describe('changing the controlled value while text is being entered', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('clears the text when the form clears the value after it is submitted', async () => {
    const onValueCommit = vi.fn();
    function Example() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setValue(null);
          }}
        >
          <NumberField.Root
            name="amount"
            value={value}
            onValueChange={setValue}
            onValueCommit={onValueCommit}
          >
            <NumberField.Input />
            <NumberField.HiddenInput />
          </NumberField.Root>
          <button>Submit</button>
        </form>
      );
    }
    render(<Example />);
    const input = screen.getByRole('textbox');

    await userEvent.clear(input);
    await userEvent.type(input, '25');
    fireEvent.submit(input.closest('form')!);
    expect(input).toHaveFocus();
    expect(input).toHaveValue('');

    // The user didn't clear the value, so there is nothing to commit
    await userEvent.tab();
    expect(input).toHaveValue('');
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('replaces the text, and commits what is typed after', async () => {
    const onValueCommit = vi.fn();
    function Example() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <>
          <NumberField.Root value={value} onValueChange={setValue} onValueCommit={onValueCommit}>
            <NumberField.Input />
          </NumberField.Root>
          <button onClick={() => setValue(1000)}>Set</button>
        </>
      );
    }
    render(<Example />);
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '0');
    fireEvent.click(screen.getByText('Set'));
    expect(input).toHaveValue('1,000');

    await userEvent.type(input, '5');
    expect(input).toHaveValue('1,0005');
    await userEvent.tab();
    expect(input).toHaveValue('10,005');
    expect(onValueCommit.mock.calls).toEqual([[10005]]);
  });

  it('replaces text that is not a number', async () => {
    const { rerender } = render(
      <NumberField.Root value={5}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, '-');
    expect(input).toHaveValue('-');

    rerender(
      <NumberField.Root value={10}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('10');
  });

  it('replaces text that was refused before', async () => {
    const { rerender } = render(
      <NumberField.Root value={5}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    await userEvent.type(input, '7');
    expect(input).toHaveValue('57');

    rerender(
      <NumberField.Root value={null}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('');
  });

  it('keeps the text when the parent adjusts the typed value', async () => {
    function Example() {
      const [value, setValue] = React.useState<number | null>(null);
      return (
        <NumberField.Root
          value={value}
          onValueChange={(value) => setValue(value === null ? null : Math.max(value, 10))}
        >
          <NumberField.Input />
        </NumberField.Root>
      );
    }
    render(<Example />);
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '2');
    expect(input).toHaveValue('2');
    await userEvent.type(input, '5');
    expect(input).toHaveValue('25');
  });

  it('keeps the text when the parent applies typed values later', () => {
    vi.useFakeTimers();
    function Example() {
      const [value, setValue] = React.useState<number | null>(null);
      return (
        <>
          <NumberField.Root
            value={value}
            onValueChange={(value) => setTimeout(() => setValue(value), 300)}
          >
            <NumberField.Input />
          </NumberField.Root>
          <output>{value}</output>
        </>
      );
    }
    render(<Example />);
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '2' } });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.change(input, { target: { value: '25' } });

    // The first value is applied after the second one was typed
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole('status')).toHaveTextContent('2');
    expect(input).toHaveValue('25');

    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByRole('status')).toHaveTextContent('25');
    expect(input).toHaveValue('25');
  });
});

describe('text that is not a number when the input loses focus', () => {
  afterEach(cleanup);

  it('is replaced with the current value when `invalidTextStrategy` is `restore`', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberField.Root
        defaultValue={5}
        invalidTextStrategy="restore"
        onValueChange={onValueChange}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('5');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('is kept without changing the value when `invalidTextStrategy` is `keep`', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    const renderField = (className: string) => (
      <form data-testid="form">
        <NumberField.Root
          className={className}
          name="amount"
          defaultValue={5}
          invalidTextStrategy="keep"
          onValueChange={onValueChange}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>
    );
    const { rerender } = render(renderField('first'));
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('-');

    rerender(renderField('second'));
    expect(input).toHaveValue('-');

    // Leaving the field again without editing the text
    await user.click(input);
    await user.tab();
    expect(input).toHaveValue('-');

    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('5');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('commits the last valid value when it is kept', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root invalidTextStrategy="keep" onValueCommit={onValueCommit}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '7');
    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('-');
    expect(onValueCommit.mock.calls).toEqual([[7]]);
  });

  it('is kept until the text is edited', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        defaultValue={5}
        locale="en-US"
        invalidTextStrategy="keep"
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('-');

    await user.type(input, '1234');
    await user.tab();
    expect(input).toHaveValue('-1,234');
    expect(onValueCommit.mock.calls).toEqual([[-1234]]);
  });

  it('is kept until the value changes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <NumberField.Root value={5} invalidTextStrategy="keep">
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('-');

    rerender(
      <NumberField.Root value={8} invalidTextStrategy="keep">
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('8');

    rerender(
      <NumberField.Root value={5} invalidTextStrategy="keep">
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(input).toHaveValue('5');
  });

  it('is kept until the value is stepped', async () => {
    const user = userEvent.setup();
    render(
      <NumberField.Root defaultValue={5} invalidTextStrategy="keep">
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    fireEvent.click(screen.getByLabelText('Increase'));
    expect(input).toHaveValue('6');
  });

  it('is kept until the form is reset', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={5} invalidTextStrategy="keep">
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('-');

    await act(async () => screen.getByTestId<HTMLFormElement>('form').reset());
    expect(input).toHaveValue('5');
  });

  it('clears the value when `invalidTextStrategy` is `clear`', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <form data-testid="form" onChange={onChange}>
        <NumberField.Root
          name="amount"
          required
          defaultValue={5}
          invalidTextStrategy="clear"
          onValueChange={onValueChange}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    expect(getFormValue(form, 'amount')).toBe('5');
    expect(onValueChange).not.toHaveBeenCalled();

    await user.tab();
    expect(input).toHaveValue('');
    expect(getFormValue(form, 'amount')).toBe('');
    expect(getHiddenInput()!.validity.valueMissing).toBe(true);
    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect(onValueCommit.mock.calls).toEqual([[null]]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('is cleared without a change when the field has no value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        invalidTextStrategy="clear"
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-');
    await user.tab();
    expect(input).toHaveValue('');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('commits the value that a controlled parent applies when it is cleared', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    function ControlledField() {
      const [value, setValue] = React.useState(5);
      return (
        <NumberField.Root
          value={value}
          invalidTextStrategy="clear"
          onValueChange={(nextValue) => setValue(nextValue ?? 0)}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
        </NumberField.Root>
      );
    }
    render(<ControlledField />);
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('0');
    expect(onValueCommit.mock.calls).toEqual([[0]]);
  });

  it('does not commit when a controlled parent refuses to clear the value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        value={5}
        invalidTextStrategy="clear"
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    await user.tab();
    expect(input).toHaveValue('5');
    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('commits the cleared value when the field is removed on blur', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    function InlineEditor() {
      const [isEditing, setIsEditing] = React.useState(true);
      if (!isEditing) {
        return null;
      }
      return (
        <NumberField.Root
          defaultValue={5}
          invalidTextStrategy="clear"
          onValueCommit={onValueCommit}
        >
          <NumberField.Input onBlur={() => setIsEditing(false)} />
        </NumberField.Root>
      );
    }
    render(
      <React.StrictMode>
        <InlineEditor />
      </React.StrictMode>,
    );

    await user.type(screen.getByRole('textbox'), '-', {
      initialSelectionStart: 0,
      initialSelectionEnd: 1,
    });
    await user.tab();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onValueCommit.mock.calls).toEqual([[null]]);
  });
});

describe('pressing and holding a button', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('steps when pressed, repeats while held, and commits once when released', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={0} onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    const button = screen.getByLabelText('Increase');

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    expect(input).toHaveValue('1');
    expect(input).toHaveFocus();

    act(() => void vi.advanceTimersByTime(399));
    expect(input).toHaveValue('1');

    act(() => void vi.advanceTimersByTime(1));
    act(() => void vi.advanceTimersByTime(60));
    expect(input).toHaveValue('2');
    act(() => void vi.advanceTimersByTime(60));
    expect(input).toHaveValue('3');
    act(() => void vi.advanceTimersByTime(60));
    expect(input).toHaveValue('4');
    expect(onValueCommit).not.toHaveBeenCalled();

    fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' });
    // The browser dispatches a click for the same press
    fireEvent.click(button, { detail: 1 });
    act(() => void vi.advanceTimersByTime(1000));

    expect(input).toHaveValue('4');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(4);
  });

  it('stops at the boundary and still commits when released', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={0} max={2} onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByRole('textbox')).toHaveValue('2');

    fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(2);
  });

  it('commits the value that a controlled parent applies when released', () => {
    const onValueCommit = vi.fn();
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <NumberField.Root
          value={value}
          onValueChange={(nextValue) => setValue(nextValue === null ? null : nextValue * 10)}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.Increment />
        </NumberField.Root>
      );
    }
    render(<ControlledField />);
    const button = screen.getByLabelText('Increase');

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' });
    expect(screen.getByRole('textbox')).toHaveValue('60');
    expect(onValueCommit.mock.calls).toEqual([[60]]);
  });

  it('does not commit when released if a controlled parent refuses the value', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange} onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' });
    expect(onValueChange.mock.calls).toEqual([[6]]);
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('commits the last step when released before React renders', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={0} onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(400));
    act(() => {
      vi.advanceTimersByTime(60);
      fireEvent.pointerUp(button, { button: 0, pointerType: 'mouse' });
    });
    expect(screen.getByRole('textbox')).toHaveValue('2');
    expect(onValueCommit.mock.calls).toEqual([[2]]);
  });

  it('commits the first step of a touch when released before React renders', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={0} onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(50);
      fireEvent.pointerUp(button, { button: 0, pointerType: 'touch' });
    });
    expect(screen.getByRole('textbox')).toHaveValue('1');
    expect(onValueCommit.mock.calls).toEqual([[1]]);
  });

  it('stops when a controlled parent disables the field after the first step', () => {
    const onValueChange = vi.fn();
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(0);
      return (
        <NumberField.Root
          value={value}
          disabled={value !== 0}
          onValueChange={(nextValue) => {
            onValueChange(nextValue);
            setValue(nextValue);
          }}
        >
          <NumberField.Input />
          <NumberField.Increment />
        </NumberField.Root>
      );
    }
    render(<ControlledField />);
    const button = screen.getByLabelText('Increase');

    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    act(() => void vi.advanceTimersByTime(50));
    act(() => void vi.advanceTimersByTime(2000));
    expect(onValueChange.mock.calls).toEqual([[1]]);
  });

  it('stops when the browser cancels the pointer', () => {
    render(
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    fireEvent.pointerCancel(button, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(2000));

    expect(screen.getByRole('textbox')).toHaveValue('1');
  });

  it('does not step when the browser cancels a touch before it is held', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        defaultValue={0}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    act(() => void vi.advanceTimersByTime(20));
    fireEvent.pointerCancel(button, { pointerType: 'touch' });
    fireEvent.touchCancel(button);
    act(() => void vi.advanceTimersByTime(2000));

    expect(onValueChange).not.toHaveBeenCalled();
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('commits when the browser cancels a touch that is held', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={0} onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    act(() => void vi.advanceTimersByTime(50));
    expect(screen.getByRole('textbox')).toHaveValue('1');

    fireEvent.pointerCancel(button, { pointerType: 'touch' });
    fireEvent.touchCancel(button);
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByRole('textbox')).toHaveValue('1');
    expect(onValueCommit.mock.calls).toEqual([[1]]);
  });

  it('does not commit text that is being entered when a button is tapped', () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root onValueCommit={onValueCommit}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '5' } });
    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    fireEvent.pointerUp(button, { button: 0, pointerType: 'touch' });
    fireEvent.touchEnd(button);
    expect(onValueCommit).not.toHaveBeenCalled();

    fireEvent.click(button, { detail: 1 });
    expect(onValueCommit.mock.calls).toEqual([[6]]);
  });

  it('stops when the mouse leaves the button after a touch was canceled', () => {
    render(
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const button = screen.getByLabelText('Increase');

    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    fireEvent.pointerCancel(button, { pointerType: 'touch' });
    fireEvent.touchCancel(button);
    act(() => void vi.advanceTimersByTime(1000));

    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
    fireEvent.mouseLeave(button);
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByRole('textbox')).toHaveValue('1');
  });

  it('stops when it is unmounted', () => {
    const onValueChange = vi.fn();
    const { unmount } = render(
      <NumberField.Root defaultValue={0} onValueChange={onValueChange}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );

    fireEvent.pointerDown(screen.getByLabelText('Increase'), { button: 0, pointerType: 'mouse' });
    unmount();
    vi.advanceTimersByTime(2000);

    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('steps once when tapped, without focusing the input', () => {
    render(
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    const button = screen.getByLabelText('Increase');

    fireEvent.touchStart(button);
    fireEvent.pointerDown(button, { button: 0, pointerType: 'touch' });
    fireEvent.pointerUp(button, { button: 0, pointerType: 'touch' });
    fireEvent.touchEnd(button);
    fireEvent.click(button, { detail: 1 });
    act(() => void vi.advanceTimersByTime(1000));

    expect(input).toHaveValue('1');
    expect(input).not.toHaveFocus();
  });
});

describe('NumberField.ScrubArea', () => {
  let requestPointerLock: ReturnType<typeof vi.fn>;
  let exitPointerLock: ReturnType<typeof vi.fn>;

  // Not supported by jsdom
  beforeEach(() => {
    requestPointerLock = vi.fn(async () => {});
    exitPointerLock = vi.fn();
    Object.assign(document.body, { requestPointerLock });
    Object.assign(document, { exitPointerLock });
  });
  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(document.body, 'requestPointerLock');
    Reflect.deleteProperty(document, 'exitPointerLock');
    Reflect.deleteProperty(document, 'pointerLockElement');
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    render(
      <NumberField.Root>
        <NumberField.ScrubArea ref={ref} data-testid="scrub-area" className="custom-class" />
        <NumberField.Input />
      </NumberField.Root>,
    );

    const scrubArea = screen.getByTestId('scrub-area');
    expect(scrubArea).toHaveAttribute('data-radix-number-field-scrub-area', '');
    expect(scrubArea).toHaveAttribute('data-orientation', 'horizontal');
    expect(scrubArea).toHaveClass('custom-class');
    expect(ref.current).toBe(scrubArea);
  });

  it('forwards props to the child element when `asChild` is set', () => {
    render(
      <NumberField.Root>
        <NumberField.ScrubArea asChild className="custom-class">
          <div data-testid="scrub-area" />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>,
    );

    const scrubArea = screen.getByTestId('scrub-area');
    expect(scrubArea.tagName).toBe('DIV');
    expect(scrubArea).toHaveAttribute('data-radix-number-field-scrub-area', '');
    expect(scrubArea).toHaveClass('custom-class');
  });

  it('does not allow a consumer to override `data-radix-number-field-scrub-area`', () => {
    render(
      <NumberField.Root>
        <NumberField.ScrubArea
          data-testid="scrub-area"
          data-radix-number-field-scrub-area="overridden"
        />
      </NumberField.Root>,
    );

    expect(screen.getByTestId('scrub-area')).toHaveAttribute(
      'data-radix-number-field-scrub-area',
      '',
    );
  });

  it('changes the value while dragging and commits it when released', async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root
        data-testid="root"
        defaultValue={5}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      >
        <NumberField.ScrubArea data-testid="scrub-area">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    const root = screen.getByTestId('root');
    expect(screen.queryByTestId('cursor')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
    expect(root).toHaveAttribute('data-scrubbing', '');
    expect(input).toHaveFocus();

    const cursor = screen.getByTestId('cursor');
    expect(cursor).toHaveAttribute('data-radix-number-field-scrub-area-cursor', '');
    expect(cursor.parentElement).toBe(document.body);

    firePointerMove({ x: 10 });
    expect(input).toHaveValue('10');
    firePointerMove({ x: -4 });
    expect(input).toHaveValue('8');
    expect(onValueCommit).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(exitPointerLock).toHaveBeenCalled();
    expect(root).not.toHaveAttribute('data-scrubbing');
    expect(screen.queryByTestId('cursor')).not.toBeInTheDocument();
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(8);

    firePointerMove({ x: 10 });
    expect(input).toHaveValue('8');
  });

  it('steps for every movement dispatched before React renders', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    await act(async () => {
      firePointerMove({ x: 10 });
      firePointerMove({ x: 10 });
      firePointerMove({ x: 10 });
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(screen.getByRole('textbox')).toHaveValue('20');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(20);
  });

  it('does not commit when released without a change', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    const scrubArea = screen.getByTestId('scrub-area');

    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(onValueCommit).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 10 });
    firePointerMove({ x: -10 });
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(screen.getByRole('textbox')).toHaveValue('5');
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('does not commit when released if a controlled parent refuses the value', async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root value={5} onValueChange={onValueChange} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 10 });
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(onValueChange.mock.calls).toEqual([[10]]);
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it('leaves the typed value to be committed on blur when released without moving', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );

    await user.type(screen.getByRole('textbox'), '7');
    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(onValueCommit).not.toHaveBeenCalled();

    await user.tab();
    expect(onValueCommit.mock.calls).toEqual([[57]]);
  });

  it('increases the value when dragged up with a vertical orientation', async () => {
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub-area" orientation="vertical" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    const scrubArea = screen.getByTestId('scrub-area');
    expect(scrubArea).toHaveAttribute('data-orientation', 'vertical');

    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 10 });
    expect(screen.getByRole('textbox')).toHaveValue('5');
    firePointerMove({ y: -10 });
    expect(screen.getByRole('textbox')).toHaveValue('10');
  });

  it('changes the value by one step each time the pointer moves by `pixelSensitivity`', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueChange={onValueChange}>
        <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={10} />
        <NumberField.Input />
      </NumberField.Root>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 6 });
    expect(onValueChange.mock.calls).toEqual([]);
    firePointerMove({ x: 6 });
    expect(onValueChange.mock.calls).toEqual([[6]]);
    // The 2 pixels left over from the last step count towards this one
    firePointerMove({ x: 8 });
    expect(onValueChange.mock.calls).toEqual([[6], [7]]);
    firePointerMove({ x: 35 });
    expect(onValueChange.mock.calls).toEqual([[6], [7], [10]]);
    firePointerMove({ x: -55 });
    expect(onValueChange.mock.calls).toEqual([[6], [7], [10], [5]]);
  });

  it('changes the value by the same amount no matter how the movement is split', async () => {
    for (const movements of [[41], [1, 40], [20, 21], [3, 3, 3, 5, 7, 9, 11], Array(41).fill(1)]) {
      render(
        <NumberField.Root defaultValue={100}>
          <NumberField.ScrubArea data-testid="scrub-area" />
          <NumberField.Input />
        </NumberField.Root>,
      );
      await act(async () => {
        fireEvent.pointerDown(screen.getByTestId('scrub-area'), {
          button: 0,
          pointerType: 'mouse',
        });
      });
      for (const movement of movements) {
        firePointerMove({ x: movement });
      }
      expect(screen.getByRole('textbox')).toHaveValue('120');
      cleanup();
    }
  });

  it('does not carry leftover movement into the next drag', async () => {
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={10} />
        <NumberField.Input />
      </NumberField.Root>,
    );
    const scrubArea = screen.getByTestId('scrub-area');

    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 9 });
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });

    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 9 });
    expect(screen.getByRole('textbox')).toHaveValue('5');
    firePointerMove({ x: 1 });
    expect(screen.getByRole('textbox')).toHaveValue('6');
  });

  it('changes the value by one step per pixel if `pixelSensitivity` is not positive', async () => {
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={0} />
        <NumberField.Input />
      </NumberField.Root>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 3 });
    expect(screen.getByRole('textbox')).toHaveValue('8');
  });

  it('measures touches by their position', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    // Some browsers don't report `movementX` for touch, or scale it
    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), {
        button: 0,
        pointerType: 'touch',
        pointerId: 2,
        clientX: 200,
      });
    });
    expect(requestPointerLock).not.toHaveBeenCalled();
    fireEvent.pointerMove(window, { pointerType: 'touch', pointerId: 2, clientX: 210 });
    expect(input).toHaveValue('10');
    fireEvent.pointerMove(window, { pointerType: 'touch', pointerId: 2, clientX: 206 });
    expect(input).toHaveValue('8');

    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'touch', pointerId: 2, clientX: 206 });
    });
    expect(onValueCommit.mock.calls).toEqual([[8]]);
  });

  it('ignores other touches while scrubbing', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root data-testid="root" defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), {
        button: 0,
        pointerType: 'touch',
        pointerId: 2,
        clientX: 200,
      });
    });
    fireEvent.pointerMove(window, { pointerType: 'touch', pointerId: 2, clientX: 210 });
    expect(input).toHaveValue('10');

    fireEvent.pointerMove(window, { pointerType: 'touch', pointerId: 3, clientX: 500 });
    expect(input).toHaveValue('10');
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'touch', pointerId: 3, clientX: 500 });
    });
    expect(screen.getByTestId('root')).toHaveAttribute('data-scrubbing', '');
    expect(onValueCommit).not.toHaveBeenCalled();

    fireEvent.pointerMove(window, { pointerType: 'touch', pointerId: 2, clientX: 214 });
    expect(input).toHaveValue('12');
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'touch', pointerId: 2, clientX: 214 });
    });
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-scrubbing');
    expect(onValueCommit.mock.calls).toEqual([[12]]);
  });

  it('portals the cursor into a custom container', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub-area">
          <NumberField.ScrubAreaCursor data-testid="cursor" container={container} />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(container).toBeEmptyDOMElement();

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    expect(screen.getByTestId('cursor').parentElement).toBe(container);
    expect(screen.getByTestId('cursor')).not.toHaveAttribute('container');

    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(container).toBeEmptyDOMElement();
    container.remove();
  });

  it('portals the cursor into the container of a `Portal.Provider`', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    render(
      <Portal.Provider container={container}>
        <NumberField.Root defaultValue={5}>
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor data-testid="cursor" />
          </NumberField.ScrubArea>
          <NumberField.Input />
        </NumberField.Root>
      </Portal.Provider>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    expect(screen.getByTestId('cursor').parentElement).toBe(container);

    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    container.remove();
  });

  it('does not render the cursor if the pointer cannot be locked', async () => {
    requestPointerLock.mockRejectedValue(new Error('Denied'));
    render(
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub-area">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    expect(screen.queryByTestId('cursor')).not.toBeInTheDocument();

    firePointerMove({ x: 10 });
    expect(screen.getByRole('textbox')).toHaveValue('10');
  });

  it('stops scrubbing and commits the value when the browser unlocks the pointer', async () => {
    const onValueCommit = vi.fn();
    render(
      <NumberField.Root data-testid="root" defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    Object.assign(document, { pointerLockElement: document.body });
    fireEvent(document, new Event('pointerlockchange'));
    firePointerMove({ x: 10 });
    expect(input).toHaveValue('10');
    expect(screen.getByTestId('root')).toHaveAttribute('data-scrubbing', '');
    expect(onValueCommit).not.toHaveBeenCalled();

    // e.g. the user pressed Escape
    Object.assign(document, { pointerLockElement: null });
    fireEvent(document, new Event('pointerlockchange'));
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-scrubbing');
    expect(screen.queryByTestId('cursor')).not.toBeInTheDocument();
    expect(onValueCommit.mock.calls).toEqual([[10]]);

    // The button is still pressed
    firePointerMove({ x: 10 });
    expect(input).toHaveValue('10');
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(onValueCommit.mock.calls).toEqual([[10]]);
  });

  it('does not commit or click when the browser unlocks the pointer before it moves', async () => {
    vi.useFakeTimers();
    const onValueCommit = vi.fn();
    const onClick = vi.fn();
    render(
      <NumberField.Root data-testid="root" defaultValue={5} onValueCommit={onValueCommit}>
        <NumberField.ScrubArea data-testid="scrub-area" onClick={onClick} />
        <NumberField.Input />
      </NumberField.Root>,
    );

    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    Object.assign(document, { pointerLockElement: document.body });
    fireEvent(document, new Event('pointerlockchange'));
    Object.assign(document, { pointerLockElement: null });
    fireEvent(document, new Event('pointerlockchange'));
    act(() => {
      vi.runAllTimers();
    });
    vi.useRealTimers();
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-scrubbing');
    expect(onValueCommit).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps scrubbing when the pointer is unlocked by the previous drag', async () => {
    render(
      <NumberField.Root data-testid="root" defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    const input = screen.getByRole('textbox');
    const scrubArea = screen.getByTestId('scrub-area');

    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    Object.assign(document, { pointerLockElement: document.body });
    fireEvent(document, new Event('pointerlockchange'));
    firePointerMove({ x: 10 });
    await act(async () => {
      fireEvent.pointerUp(window, { pointerType: 'mouse' });
    });
    expect(input).toHaveValue('10');

    // The event is dispatched some time after the pointer is unlocked
    await act(async () => {
      fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse' });
    });
    Object.assign(document, { pointerLockElement: null });
    fireEvent(document, new Event('pointerlockchange'));
    expect(screen.getByTestId('root')).toHaveAttribute('data-scrubbing', '');
    firePointerMove({ x: 10 });
    expect(input).toHaveValue('15');
  });

  it('only sets `touch-action: none` while the field can be scrubbed', () => {
    const { rerender } = render(
      <NumberField.Root>
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>,
    );
    expect(screen.getByTestId('scrub-area').style.touchAction).toBe('none');

    rerender(
      <NumberField.Root disabled>
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>,
    );
    expect(screen.getByTestId('scrub-area').style.touchAction).toBe('');

    rerender(
      <NumberField.Root readOnly>
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>,
    );
    expect(screen.getByTestId('scrub-area').style.touchAction).toBe('');

    rerender(
      <NumberField.Root>
        <NumberField.ScrubArea data-testid="scrub-area" style={{ touchAction: 'pan-y' }} />
      </NumberField.Root>,
    );
    expect(screen.getByTestId('scrub-area').style.touchAction).toBe('pan-y');
  });

  it('does not scrub while the field is disabled or read-only', async () => {
    const { rerender } = render(
      <NumberField.Root defaultValue={5} disabled>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 10 });
    expect(screen.getByRole('textbox')).toHaveValue('5');

    rerender(
      <NumberField.Root defaultValue={5} readOnly>
        <NumberField.ScrubArea data-testid="scrub-area" />
        <NumberField.Input />
      </NumberField.Root>,
    );
    await act(async () => {
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' });
    });
    firePointerMove({ x: 10 });
    expect(screen.getByRole('textbox')).toHaveValue('5');
    expect(requestPointerLock).not.toHaveBeenCalled();
  });
});

describe('NumberField.HiddenInput', () => {
  afterEach(cleanup);

  it('is not rendered by default, so the value is not submitted', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <form data-testid="form" onChange={onChange}>
        <NumberField.Root name="amount" defaultValue={5}>
          <NumberField.Input />
        </NumberField.Root>
      </form>,
    );

    expect(getHiddenInput()).toBe(null);
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(Array.from(new FormData(form))).toEqual([]);

    // The visible input still notifies the form, like any other input
    await user.type(screen.getByRole('textbox'), '6');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    render(
      <NumberField.Root>
        <NumberField.Input />
        <NumberField.HiddenInput ref={ref} className="custom-class" data-testid="hidden-input" />
      </NumberField.Root>,
    );

    const hiddenInput = screen.getByTestId('hidden-input');
    expect(hiddenInput).toHaveAttribute('data-radix-number-field-hidden-input', '');
    expect(hiddenInput).toHaveAttribute('type', 'number');
    expect(hiddenInput).toHaveAttribute('aria-hidden', 'true');
    expect(hiddenInput).toHaveAttribute('tabindex', '-1');
    expect(hiddenInput).toHaveClass('custom-class');
    expect(ref.current).toBe(hiddenInput);
  });

  it('does not allow a consumer to override `data-radix-number-field-hidden-input`', () => {
    render(
      <NumberField.Root>
        <NumberField.Input />
        <NumberField.HiddenInput
          data-testid="hidden-input"
          data-radix-number-field-hidden-input="overridden"
        />
      </NumberField.Root>,
    );

    expect(screen.getByTestId('hidden-input')).toHaveAttribute(
      'data-radix-number-field-hidden-input',
      '',
    );
  });

  it('is configured by the props of the root', () => {
    render(
      <NumberField.Root
        name="amount"
        form="external-form"
        defaultValue={5}
        min={0}
        max={10}
        step={1}
        required
        readOnly
        disabled
      >
        <NumberField.Input />
        <NumberField.HiddenInput />
      </NumberField.Root>,
    );

    const hiddenInput = getHiddenInput()!;
    expect(hiddenInput).toHaveValue(5);
    expect(hiddenInput).toHaveAttribute('name', 'amount');
    expect(hiddenInput).toHaveAttribute('form', 'external-form');
    expect(hiddenInput).toHaveAttribute('min', '0');
    expect(hiddenInput).toHaveAttribute('max', '10');
    expect(hiddenInput).toHaveAttribute('step', '1');
    expect(hiddenInput).toHaveAttribute('readonly');
    expect(hiddenInput).toBeRequired();
    expect(hiddenInput).toBeDisabled();
  });

  it('submits the value instead of the formatted text', () => {
    render(
      <form data-testid="form">
        <NumberField.Root
          name="amount"
          defaultValue={1234.5}
          locale="en-US"
          format={{ style: 'currency', currency: 'USD' }}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    expect(screen.getByRole('textbox')).toHaveValue('$1,234.50');
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(new FormData(form).getAll('amount')).toEqual(['1234.5']);
  });

  it('is not submitted while the field is disabled', () => {
    render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={5} disabled>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    expect(getHiddenInput()).toBeDisabled();
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe(null);
  });

  it('focuses the visible input when it is focused', () => {
    render(
      <form>
        <NumberField.Root name="amount" required>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    act(() => getHiddenInput()!.focus());
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('notifies the form once per change, after its data is updated', async () => {
    const user = userEvent.setup();
    const values: Array<FormDataEntryValue | null> = [];
    render(
      <form onChange={(event) => values.push(getFormValue(event.currentTarget, 'amount'))}>
        <NumberField.Root name="amount">
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '12');
    expect(values).toEqual(['1', '12']);

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(values).toEqual(['1', '12', '13']);

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(values).toEqual(['1', '12', '13', '14']);

    await user.clear(input);
    expect(values).toEqual(['1', '12', '13', '14', '']);
  });

  it('does not notify the form when the value is changed programmatically', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <form data-testid="form" onChange={onChange}>
        <NumberField.Root name="amount" value={5}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    rerender(
      <form data-testid="form" onChange={onChange}>
        <NumberField.Root name="amount" value={6}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('6');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('notifies the form of the value that a controlled parent applies', () => {
    const values: Array<FormDataEntryValue | null> = [];
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <form onChange={(event) => values.push(getFormValue(event.currentTarget, 'amount'))}>
          <NumberField.Root
            name="amount"
            value={value}
            onValueChange={(nextValue) => setValue(nextValue === null ? null : nextValue * 10)}
          >
            <NumberField.Input />
            <NumberField.Increment />
            <NumberField.HiddenInput />
          </NumberField.Root>
        </form>
      );
    }
    render(<ControlledField />);

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(values).toEqual(['60']);
  });

  it('notifies the form once a controlled parent applies the value later', async () => {
    const values: Array<FormDataEntryValue | null> = [];
    let applyValue = () => {};
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <form onChange={(event) => values.push(getFormValue(event.currentTarget, 'amount'))}>
          <NumberField.Root
            name="amount"
            value={value}
            onValueChange={(nextValue) => {
              applyValue = () => setValue(nextValue);
            }}
          >
            <NumberField.Input />
            <NumberField.Increment />
            <NumberField.HiddenInput />
          </NumberField.Root>
        </form>
      );
    }
    render(<ControlledField />);

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(values).toEqual([]);

    await act(async () => applyValue());
    expect(values).toEqual(['6']);
  });

  it('does not notify the form when the consumer stops the propagation', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <form data-testid="form" onChange={onChange}>
        <NumberField.Root name="amount">
          <NumberField.Input onChange={(event) => event.stopPropagation()} />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    await user.type(screen.getByRole('textbox'), '5');
    expect(onChange).not.toHaveBeenCalled();
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('5');
  });

  it('dispatches a native `change` event when the user finishes typing', async () => {
    const user = userEvent.setup();
    const events: string[] = [];
    render(
      <form>
        <NumberField.Root name="amount" max={20}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button type="submit">Submit</button>
      </form>,
    );
    const hiddenInput = getHiddenInput()!;
    hiddenInput.addEventListener('input', () => events.push(`input ${hiddenInput.value}`));
    hiddenInput.addEventListener('change', () => events.push(`change ${hiddenInput.value}`));
    const input = screen.getByRole('textbox');

    await user.type(input, '12');
    expect(events).toEqual(['input 1', 'input 12']);

    await user.tab();
    expect(events).toEqual(['input 1', 'input 12', 'change 12']);

    // Nothing changed since
    await user.click(input);
    await user.tab();
    expect(events).toEqual(['input 1', 'input 12', 'change 12']);
  });

  it('dispatches a native `change` event after every step that is committed', () => {
    const events: string[] = [];
    render(
      <form>
        <NumberField.Root name="amount" defaultValue={5}>
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const hiddenInput = getHiddenInput()!;
    hiddenInput.addEventListener('input', () => events.push(`input ${hiddenInput.value}`));
    hiddenInput.addEventListener('change', () => events.push(`change ${hiddenInput.value}`));

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' });
    expect(events).toEqual(['input 6', 'change 6']);

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(events).toEqual(['input 6', 'change 6', 'input 7', 'change 7']);
  });

  it('dispatches one native `change` event when a pressed button is released', () => {
    vi.useFakeTimers();
    try {
      const events: string[] = [];
      render(
        <form>
          <NumberField.Root name="amount" defaultValue={5} max={8}>
            <NumberField.Input />
            <NumberField.Increment />
            <NumberField.HiddenInput />
          </NumberField.Root>
        </form>,
      );
      const hiddenInput = getHiddenInput()!;
      hiddenInput.addEventListener('input', () => events.push(`input ${hiddenInput.value}`));
      hiddenInput.addEventListener('change', () => events.push(`change ${hiddenInput.value}`));

      fireEvent.pointerDown(screen.getByLabelText('Increase'), { button: 0, pointerType: 'mouse' });
      act(() => vi.advanceTimersByTime(2000));
      expect(events).toEqual(['input 6', 'input 7', 'input 8']);

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' });
      expect(events).toEqual(['input 6', 'input 7', 'input 8', 'change 8']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not dispatch a native `change` event when a controlled parent refuses the value', async () => {
    const onChange = vi.fn();
    render(
      <form>
        <NumberField.Root name="amount" value={5}>
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    getHiddenInput()!.addEventListener('change', onChange);

    fireEvent.click(screen.getByLabelText('Increase'));
    await userEvent.type(screen.getByRole('textbox'), '6');
    await userEvent.tab();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('dispatches a native `change` event once a controlled parent applies the value later', async () => {
    const events: string[] = [];
    let applyValue = () => {};
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <form>
          <NumberField.Root
            name="amount"
            value={value}
            onValueChange={(nextValue) => {
              applyValue = () => setValue(nextValue);
            }}
          >
            <NumberField.Input />
            <NumberField.Increment />
            <NumberField.HiddenInput />
          </NumberField.Root>
        </form>
      );
    }
    render(<ControlledField />);
    const hiddenInput = getHiddenInput()!;
    hiddenInput.addEventListener('input', () => events.push(`input ${hiddenInput.value}`));
    hiddenInput.addEventListener('change', () => events.push(`change ${hiddenInput.value}`));

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(events).toEqual([]);

    await act(async () => applyValue());
    expect(events).toEqual(['input 6', 'change 6']);
  });

  it('applies a value that the browser autofills', () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    render(
      <form onChange={onChange}>
        <NumberField.Root name="amount" onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    fireEvent.change(getHiddenInput()!, { target: { value: '12' } });

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.lastCall?.[0]).toBe(12);
    expect(screen.getByRole('textbox')).toHaveValue('12');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('restores the value when the field is read-only', () => {
    render(
      <form>
        <NumberField.Root name="amount" defaultValue={5} readOnly>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );

    fireEvent.change(getHiddenInput()!, { target: { value: '12' } });
    expect(getHiddenInput()).toHaveValue(5);
    expect(screen.getByRole('textbox')).toHaveValue('5');
  });

  it('only validates the step relative to an explicit `min`', () => {
    const { unmount } = render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={4} step={2} max={5}>
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    fireEvent.click(screen.getByLabelText('Increase'));
    expect(getHiddenInput()).toHaveValue(5);
    expect(screen.getByTestId<HTMLFormElement>('form').checkValidity()).toBe(true);
    unmount();

    render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={4} step={2} min={0} max={5}>
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    fireEvent.click(screen.getByLabelText('Increase'));
    expect(getHiddenInput()!.validity.stepMismatch).toBe(true);
    expect(screen.getByTestId<HTMLFormElement>('form').checkValidity()).toBe(false);
  });

  it('works with `Form.Control`', async () => {
    const user = userEvent.setup();
    render(
      <Form.Root data-testid="form">
        <Form.Field name="amount">
          <Form.Label>Amount</Form.Label>
          <NumberField.Root name="amount" locale="en-US">
            <Form.Control asChild>
              <NumberField.Input />
            </Form.Control>
            <NumberField.Increment />
            <NumberField.HiddenInput />
          </NumberField.Root>
        </Form.Field>
      </Form.Root>,
    );

    const input = screen.getByLabelText('Amount');
    expect(screen.getByLabelText('Increase')).toHaveAttribute('aria-controls', input.id);

    await user.type(input, '1234');
    await user.tab();
    expect(input).toHaveValue('1,234');
    const form = screen.getByTestId<HTMLFormElement>('form');
    expect(new FormData(form).getAll('amount')).toEqual(['1234']);
  });

  it('shows validation messages when it is wrapped in `Form.Control`', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).getAll('amount');
    });
    render(
      <Form.Root onSubmit={onSubmit}>
        <Form.Field name="amount">
          <Form.Label htmlFor="amount">Amount</Form.Label>
          <NumberField.Root min={10} allowOutOfRange>
            <NumberField.Input id="amount" aria-describedby="amount-message" />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message id="amount-message" match="rangeUnderflow">
            Enter at least 10
          </Form.Message>
        </Form.Field>
        <Form.Submit>Submit</Form.Submit>
      </Form.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Amount' });

    await userEvent.type(input, '5');
    await userEvent.click(screen.getByText('Submit'));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription('Enter at least 10');

    await userEvent.type(input, '0');
    expect(screen.queryByText('Enter at least 10')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Submit'));
    expect(onSubmit).toHaveLastReturnedWith(['50']);
  });
});

describe('validating with a function in `Form.Message`', () => {
  afterEach(cleanup);

  it('shows the message on blur and prevents the form from being submitted', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).getAll('amount');
    });
    render(
      <Form.Root onSubmit={onSubmit}>
        <Form.Field name="amount">
          <NumberField.Root>
            <NumberField.Input />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={(value) => Number(value) > 10}>Too high</Form.Message>
        </Form.Field>
        <Form.Submit>Submit</Form.Submit>
      </Form.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '50');
    expect(screen.queryByText('Too high')).not.toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByText('Too high')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Submit'));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input).toHaveFocus();

    await userEvent.clear(input);
    await userEvent.type(input, '5');
    expect(screen.queryByText('Too high')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Submit'));
    expect(onSubmit).toHaveLastReturnedWith(['5']);
  });

  it('prevents the form from being submitted when Enter is pressed', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <Form.Root onSubmit={onSubmit}>
        <Form.Field name="amount">
          <NumberField.Root>
            <NumberField.Input />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={(value) => Number(value) > 10}>Too high</Form.Message>
        </Form.Field>
        <Form.Submit>Submit</Form.Submit>
      </Form.Root>,
    );

    await userEvent.type(screen.getByRole('textbox'), '50{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Too high')).toBeInTheDocument();
  });

  it('validates the rounded value when Enter is pressed', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const match = vi.fn((value: string) => value === '1.3');
    render(
      <Form.Root onSubmit={onSubmit}>
        <Form.Field name="amount">
          <NumberField.Root locale="en-US" format={{ maximumFractionDigits: 1 }}>
            <NumberField.Input />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={match}>Not available</Form.Message>
        </Form.Field>
        <Form.Submit>Submit</Form.Submit>
      </Form.Root>,
    );

    await userEvent.type(screen.getByRole('textbox'), '1.26{Enter}');
    expect(match.mock.lastCall?.[0]).toBe('1.3');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Not available')).toBeInTheDocument();
  });

  it('validates the value when it is changed with the buttons', () => {
    render(
      <Form.Root>
        <Form.Field name="amount">
          <NumberField.Root defaultValue={10}>
            <NumberField.Input />
            <NumberField.Decrement />
            <NumberField.Increment />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={(value) => Number(value) > 10}>Too high</Form.Message>
        </Form.Field>
      </Form.Root>,
    );

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(screen.getByText('Too high')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Decrease'));
    expect(screen.queryByText('Too high')).not.toBeInTheDocument();
  });

  it('validates the value again when an edit ends at the original value', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onValueCommit = vi.fn();
    render(
      <Form.Root onSubmit={onSubmit}>
        <Form.Field name="amount">
          <NumberField.Root onValueCommit={onValueCommit}>
            <NumberField.Input />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={(value) => Number(value) > 10}>Too high</Form.Message>
        </Form.Field>
        <Form.Submit>Submit</Form.Submit>
      </Form.Root>,
    );
    const input = screen.getByRole('textbox');

    await userEvent.type(input, '50');
    await userEvent.tab();
    expect(screen.getByText('Too high')).toBeInTheDocument();

    await userEvent.type(input, '0{Backspace}');
    expect(input).toHaveValue('50');
    expect(screen.queryByText('Too high')).not.toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByText('Too high')).toBeInTheDocument();
    expect(onValueCommit).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByText('Submit'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('validates the value without notifying the form when the consumer stops the propagation', async () => {
    const onFormChange = vi.fn();
    render(
      <Form.Root data-testid="form">
        <Form.Field name="amount">
          <NumberField.Root>
            <NumberField.Input onChange={(event) => event.stopPropagation()} />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={(value) => Number(value) > 10}>Too high</Form.Message>
        </Form.Field>
      </Form.Root>,
    );
    screen.getByTestId('form').addEventListener('change', (event) => {
      if (event.target === getHiddenInput()) {
        onFormChange();
      }
    });

    await userEvent.type(screen.getByRole('textbox'), '50');
    await userEvent.tab();
    expect(screen.getByText('Too high')).toBeInTheDocument();
    expect(onFormChange).not.toHaveBeenCalled();
  });

  it('does not show the message after the form is reset while text is being entered', async () => {
    render(
      <Form.Root data-testid="form">
        <Form.Field name="amount">
          <NumberField.Root>
            <NumberField.Input />
            <Form.Control asChild>
              <NumberField.HiddenInput />
            </Form.Control>
          </NumberField.Root>
          <Form.Message match={(value) => value === ''}>Enter an amount</Form.Message>
        </Form.Field>
      </Form.Root>,
    );

    await userEvent.type(screen.getByRole('textbox'), '50');
    await act(async () => screen.getByTestId<HTMLFormElement>('form').reset());
    expect(screen.queryByText('Enter an amount')).not.toBeInTheDocument();

    await userEvent.tab();
    expect(screen.queryByText('Enter an amount')).not.toBeInTheDocument();
  });
});

describe('resetting the form', () => {
  afterEach(cleanup);

  it('restores the default value of an uncontrolled field', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const input = screen.getByRole('textbox');

    await user.type(input, '6');
    expect(input).toHaveValue('56');

    await act(async () => form.reset());
    expect(input).toHaveValue('5');
    expect(getFormValue(form, 'amount')).toBe('5');
    expect(onValueChange.mock.lastCall?.[0]).toBe(5);
  });

  it('clears a field with a `defaultValue` of `null`', async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <NumberField.Root name="amount" defaultValue={null} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button type="reset">Reset</button>
      </form>,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('');

    await userEvent.type(input, '7');
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('7');

    await userEvent.click(screen.getByText('Reset'));
    expect(input).toHaveValue('');
    expect(getFormValue(screen.getByTestId<HTMLFormElement>('form'), 'amount')).toBe('');
    expect(onValueChange.mock.calls).toEqual([[7], [null]]);
  });

  it('restores the default value without a `NumberField.HiddenInput`', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <NumberField.Root defaultValue={5}>
          <NumberField.Input />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '6');
    expect(input).toHaveValue('56');

    await act(async () => screen.getByTestId<HTMLFormElement>('form').reset());
    expect(input).toHaveValue('5');
  });

  it('restores text that could not be parsed', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <NumberField.Root name="amount">
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-');
    expect(input).toHaveValue('-');

    await act(async () => screen.getByTestId<HTMLFormElement>('form').reset());
    expect(input).toHaveValue('');
  });

  it('requests the initial value from a controlled parent', async () => {
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <NumberField.Root name="amount" value={value} onValueChange={setValue}>
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      );
    }
    render(
      <form data-testid="form">
        <ControlledField />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(getFormValue(form, 'amount')).toBe('6');

    await act(async () => form.reset());
    expect(screen.getByRole('textbox')).toHaveValue('5');
    expect(getFormValue(form, 'amount')).toBe('5');
  });

  it('keeps the value when a controlled parent ignores the reset', async () => {
    const { rerender } = render(
      <form data-testid="form">
        <NumberField.Root name="amount" value={5}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    rerender(
      <form data-testid="form">
        <NumberField.Root name="amount" value={6}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    await act(async () => form.reset());
    expect(screen.getByRole('textbox')).toHaveValue('6');
    expect(getFormValue(form, 'amount')).toBe('6');
  });

  it('keeps the value when the form cancels the reset', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form" onReset={(event) => event.preventDefault()}>
        <NumberField.Root name="amount" defaultValue={5} onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
        <button type="reset">Reset</button>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const input = screen.getByRole('textbox');

    await user.type(input, '6');
    expect(input).toHaveValue('56');
    expect(onValueChange).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText('Reset'));
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(input).toHaveValue('56');
    expect(getFormValue(form, 'amount')).toBe('56');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('keeps the text being entered when the form cancels the reset', async () => {
    const user = userEvent.setup();
    const onValueCommit = vi.fn();
    render(
      <form data-testid="form" onReset={(event) => event.preventDefault()}>
        <NumberField.Root
          name="amount"
          locale="en-US"
          defaultValue={5}
          onValueCommit={onValueCommit}
        >
          <NumberField.Input />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    const input = screen.getByRole('textbox');

    await user.type(input, '000');
    expect(input).toHaveValue('5000');

    await act(async () => form.reset());
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(input).toHaveValue('5000');
    expect(onValueCommit).not.toHaveBeenCalled();

    await user.tab();
    expect(input).toHaveValue('5,000');
    expect(getFormValue(form, 'amount')).toBe('5000');
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.lastCall?.[0]).toBe(5000);
  });

  it('does not notify the form when the restored value was refused before', async () => {
    const onChange = vi.fn();
    let isRefusingChanges = false;
    function ControlledField() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <NumberField.Root
          name="amount"
          value={value}
          onValueChange={(nextValue) => {
            if (!isRefusingChanges) {
              setValue(nextValue);
            }
          }}
        >
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.Decrement />
          <NumberField.HiddenInput />
        </NumberField.Root>
      );
    }
    render(
      <form data-testid="form" onChange={onChange}>
        <ControlledField />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    fireEvent.click(screen.getByLabelText('Increase'));
    expect(onChange).toHaveBeenCalledTimes(1);

    isRefusingChanges = true;
    fireEvent.click(screen.getByLabelText('Decrease'));
    expect(getFormValue(form, 'amount')).toBe('6');

    isRefusingChanges = false;
    await act(async () => form.reset());
    expect(getFormValue(form, 'amount')).toBe('5');
    expect(onChange).toHaveBeenCalledTimes(1);

    // Changes after the reset still notify the form
    fireEvent.click(screen.getByLabelText('Increase'));
    expect(getFormValue(form, 'amount')).toBe('6');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('submits the restored value when submitted right after', async () => {
    let submittedValue: FormDataEntryValue | null = null;
    render(
      <form
        data-testid="form"
        onSubmit={(event) => {
          event.preventDefault();
          submittedValue = getFormValue(event.currentTarget, 'amount');
        }}
      >
        <NumberField.Root name="amount" defaultValue={5}>
          <NumberField.Input />
          <NumberField.Increment />
          <NumberField.HiddenInput />
        </NumberField.Root>
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');
    fireEvent.click(screen.getByLabelText('Increase'));

    await act(async () => {
      form.reset();
      form.requestSubmit();
    });
    expect(submittedValue).toBe('5');
  });
});

describe('server rendering', () => {
  afterEach(cleanup);

  it('renders the value before hydration and hydrates without errors', async () => {
    const onRecoverableError = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const element = (
      <NumberField.Root name="amount" defaultValue={1234.5}>
        <NumberField.Input />
        <NumberField.Increment />
        <NumberField.HiddenInput />
      </NumberField.Root>
    );

    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    document.body.append(container);
    expect(getHiddenInput(container)).toHaveValue(1234.5);
    expect(container.querySelector('input[type="text"]')).toHaveValue('1,234.5');

    const root = await act(async () => hydrateRoot(container, element, { onRecoverableError }));
    expect(getHiddenInput(container)).toHaveValue(1234.5);
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
    consoleError.mockRestore();
  });
});
