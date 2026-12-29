import * as React from 'react';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { act, cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as OneTimePasswordField from './one-time-password-field';
import { afterEach, describe, it, beforeEach, expect, vi } from 'vitest';
import { userEvent, type UserEvent } from '@testing-library/user-event';

describe('given a default OneTimePasswordField', () => {
  let rendered: RenderResult;
  let user: UserEvent;

  afterEach(cleanup);

  beforeEach(() => {
    user = userEvent.setup();
    rendered = render(
      <OneTimePasswordField.Root>
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput name="code" />
      </OneTimePasswordField.Root>,
    );
  });

  afterEach(cleanup);

  it('should have no accessibility violations', async () => {
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  it('should mask input value when type is password', async () => {
    rendered.rerender(
      <OneTimePasswordField.Root type="password">
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput name="code" />
      </OneTimePasswordField.Root>,
    );

    const input = rendered.container.querySelector(
      'input:not([type="hidden"])',
    ) as HTMLInputElement;

    await userEvent.type(input, '1');
    expect(input.type).toBe('password');

    const hiddenInput = rendered.container.querySelector(
      'input[type="hidden"]',
    ) as HTMLInputElement;
    expect(hiddenInput.value).toBe('1');
  });

  it('should disable all inputs when Root is disabled', () => {
    rendered.rerender(
      <OneTimePasswordField.Root disabled>
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput name="code" />
      </OneTimePasswordField.Root>,
    );

    const inputs = rendered.container.querySelectorAll('input');
    inputs.forEach((input) => {
      expect(input).toBeDisabled();
    });
  });

  it('should type digits and advance focus', async () => {
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', { hidden: false });
    await user.click(inputs[0]!);
    await user.keyboard('1');
    expect(inputs[0]!.value).toBe('1');
    // focus should have moved to second input
    expect(document.activeElement).toBe(inputs[1]);
    await user.keyboard('2');
    expect(inputs[1]!.value).toBe('2');
    expect(document.activeElement).toBe(inputs[2]);
  });

  it('should navigate with arrow keys', async () => {
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', { hidden: false });
    await user.click(inputs[0]!);
    await user.keyboard('1');
    // now on input 1
    expect(document.activeElement).toBe(inputs[1]);
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(inputs[0]);
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(inputs[1]);
  });

  it('should focus when autoFocus is true', () => {
    cleanup();
    rendered = render(
      <OneTimePasswordField.Root>
        <OneTimePasswordField.Input autoFocus />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput name="code" />
      </OneTimePasswordField.Root>,
    );

    const firstInput = rendered.container.querySelector('input:not([type="hidden"])');
    expect(document.activeElement).toBe(firstInput);
  });

  it('pastes the code into the input', async () => {
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', {
      hidden: false,
    });
    const firstInput = inputs[0]!;
    await user.click(firstInput);
    await act(async () => await user.paste('1,2,3,4,5,6'));
    expect(getInputValues(inputs)).toBe('1,2,3,4,5,6');
  });

  it('should truncate pasted characters to the number of inputs', async () => {
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', {
      hidden: false,
    });
    const firstInput = inputs[0]!;
    await user.click(firstInput);
    await act(async () => await user.paste('123456789'));
    expect(getInputValues(inputs)).toBe('1,2,3,4,5,6');
  });

  it('should keep its value and focus when nothing in the pasted text is valid', async () => {
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', {
      hidden: false,
    });
    await user.click(inputs[0]!);
    await user.keyboard('123');
    await user.click(inputs[1]!);
    await act(async () => await user.paste('abc'));
    expect(getInputValues(inputs)).toBe('1,2,3,,,');
    expect(inputs[1]).toHaveFocus();
  });

  it('should keep its value when nothing in the autofilled text is valid', async () => {
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', {
      hidden: false,
    });
    await user.click(inputs[0]!);
    await user.keyboard('123');
    fireEvent.input(inputs[1]!, { target: { value: 'abc' } });
    expect(getInputValues(inputs)).toBe('1,2,3,,,');
  });
});

describe('given a controlled value to OneTimePasswordField', () => {
  afterEach(cleanup);

  it('focuses the input at clamp(value.length, 0, lastIndex) as value grows', async () => {
    const Test = ({ value }: { value: string }) => (
      <OneTimePasswordField.Root value={value} onValueChange={() => {}} autoFocus>
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput />
      </OneTimePasswordField.Root>
    );

    const { rerender } = render(<Test value="" />);
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', { hidden: false });

    rerender(<Test value="0" />);
    await waitFor(() => {
      expect(inputs[1]).toHaveFocus();
    });

    rerender(<Test value="012" />);
    await waitFor(() => {
      expect(inputs[3]).toHaveFocus();
    });
  });

  it('clamps focus to the last input when value length exceeds inputs', async () => {
    const Test = ({ value }: { value: string }) => (
      <OneTimePasswordField.Root value={value} onValueChange={() => {}} autoFocus>
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput />
      </OneTimePasswordField.Root>
    );

    const { rerender } = render(<Test value="" />);
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox', { hidden: false });
    const lastIndex = inputs.length - 1;

    rerender(<Test value="0123456" />);
    await waitFor(() => {
      expect(inputs[lastIndex]).toHaveFocus();
    });
  });
});

function getInputValues(inputs: HTMLInputElement[]) {
  return inputs.map((input) => input.value).join(',');
}

describe('given an alphanumeric OneTimePasswordField', () => {
  let inputs: HTMLInputElement[];

  beforeEach(async () => {
    render(
      <OneTimePasswordField.Root validationType="alphanumeric" defaultValue="vab">
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
      </OneTimePasswordField.Root>,
    );
    inputs = screen.getAllByRole<HTMLInputElement>('textbox');
    await userEvent.click(inputs[0]!);
  });

  afterEach(cleanup);

  it.each(['ctrlKey', 'metaKey'])(
    'should allow the paste shortcut with %s when the input contains v',
    (modifier) => {
      const firstInput = inputs[0]!;
      expect(fireEvent.keyDown(firstInput, { key: 'v', [modifier]: true })).toBe(true);
      expect(firstInput).toHaveFocus();
    },
  );

  it('should not enter a shortcut key when the caret is after the character', () => {
    const firstInput = inputs[0]!;
    firstInput.setSelectionRange(1, 1);
    fireEvent.keyDown(firstInput, { key: 'c', ctrlKey: true });
    expect(getInputValues(inputs)).toBe('v,a,b');
    expect(firstInput).toHaveFocus();
  });

  it('should still advance when typing the same character', () => {
    fireEvent.keyDown(inputs[0]!, { key: 'v' });
    expect(inputs[1]).toHaveFocus();
  });

  it('should still advance when the same character is entered with AltGr', () => {
    fireEvent.keyDown(inputs[0]!, { key: 'v', ctrlKey: true, altKey: true });
    expect(inputs[1]).toHaveFocus();
  });
});

describe('given a read-only OneTimePasswordField', () => {
  let user: UserEvent;
  let inputs: HTMLInputElement[];
  let hiddenInput: HTMLInputElement;
  const onValueChange = vi.fn();

  afterEach(() => {
    cleanup();
    onValueChange.mockClear();
  });

  beforeEach(() => {
    user = userEvent.setup();
    const rendered = render(
      <OneTimePasswordField.Root defaultValue="123" readOnly onValueChange={onValueChange}>
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput name="code" />
      </OneTimePasswordField.Root>,
    );
    inputs = screen.getAllByRole<HTMLInputElement>('textbox');
    hiddenInput = rendered.container.querySelector<HTMLInputElement>('input[type="hidden"]')!;
  });

  it('should keep its value when pasting', async () => {
    await user.click(inputs[0]!);
    await act(async () => await user.paste('4567'));
    expect(hiddenInput.value).toBe('123');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('should keep its value when typing with the caret after a character', async () => {
    await user.click(inputs[0]!);
    inputs[0]!.setSelectionRange(1, 1);
    await user.keyboard('9');
    expect(hiddenInput.value).toBe('123');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('should keep its value when clearing from an empty input', async () => {
    await user.click(inputs[3]!);
    await user.keyboard('{Control>}{Backspace}{/Control}');
    expect(hiddenInput.value).toBe('123');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('given an uncontrolled OneTimePasswordField in a form that is reset', () => {
  afterEach(cleanup);

  it('should restore its `defaultValue` when the form is reset', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <OneTimePasswordField.Root name="code" defaultValue="12">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('9');
    expect(getInputValues(inputs)).toBe('9,2,,');

    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe('1,2,,');
    expect(new FormData(form).get('code')).toBe('12');
  });

  it('should clear when the form is reset with no `defaultValue`', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <OneTimePasswordField.Root name="code">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('12');
    expect(getInputValues(inputs)).toBe('1,2,,');

    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe(',,,');
    expect(new FormData(form).get('code')).toBe('');
  });

  it('should move focus back to the first input with ArrowLeft after the form is reset', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <OneTimePasswordField.Root name="code">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('12');
    expect(inputs[2]).toHaveFocus();

    await act(async () => form.reset());
    expect(inputs[2]).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(inputs[0]).toHaveFocus());
  });
});

describe('given a OneTimePasswordField in a form that cancels its reset', () => {
  afterEach(cleanup);

  it('should keep its value', async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <form onReset={(event) => event.preventDefault()}>
        <OneTimePasswordField.Root name="code" defaultValue="12" onValueChange={onValueChange}>
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('9');
    expect(getInputValues(inputs)).toBe('9,2,,');
    expect(onValueChange).toHaveBeenCalledTimes(1);

    await act(async () => form.reset());
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(getInputValues(inputs)).toBe('9,2,,');
    expect(new FormData(form).get('code')).toBe('92');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });
});

describe('given an uncontrolled OneTimePasswordField in a form with an action', () => {
  afterEach(cleanup);

  function ActionForm() {
    const [saved, formAction] = React.useActionState(
      (_previous: string, formData: FormData) => String(formData.get('code')),
      '',
    );
    return (
      <form action={formAction}>
        <OneTimePasswordField.Root name="code" defaultValue={saved}>
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
        <output data-testid="saved">{saved}</output>
        <button type="submit">Save</button>
      </form>
    );
  }

  it('should keep the `defaultValue` saved by the action after the form resets', async () => {
    const user = userEvent.setup();
    const { container } = render(<ActionForm />);
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('123');
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('123'));

    expect(getInputValues(inputs)).toBe('1,2,3,');
    expect(new FormData(form).get('code')).toBe('123');
  });

  it('should keep the `defaultValue` saved by each action after the form resets', async () => {
    const user = userEvent.setup();
    const { container } = render(<ActionForm />);
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('123');
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('123'));

    await user.click(inputs[0]!);
    await user.keyboard('9');
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('923'));

    expect(getInputValues(inputs)).toBe('9,2,3,');
    expect(new FormData(form).get('code')).toBe('923');
  });
});

describe('given an uncontrolled OneTimePasswordField whose `defaultValue` changes', () => {
  afterEach(cleanup);

  function FormWithDefault(props: {
    defaultValue?: string;
    onValueChange?: (value: string) => void;
  }) {
    return (
      <form>
        <OneTimePasswordField.Root name="code" {...props}>
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>
    );
  }

  it('should reset to the current `defaultValue`', async () => {
    const { rerender, container } = render(<FormWithDefault defaultValue="12" />);
    rerender(<FormWithDefault defaultValue="34" />);
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');
    expect(getInputValues(inputs)).toBe('1,2,,');

    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe('3,4,,');
    expect(new FormData(form).get('code')).toBe('34');
  });

  it('should clear when `defaultValue` is removed', async () => {
    const { rerender, container } = render(<FormWithDefault defaultValue="12" />);
    rerender(<FormWithDefault />);
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');
    expect(getInputValues(inputs)).toBe('1,2,,');

    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe(',,,');
    expect(new FormData(form).get('code')).toBe('');
  });

  it('should not call `onValueChange` when the form is reset to the value it already has', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <FormWithDefault defaultValue="12" onValueChange={onValueChange} />,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => form.reset());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(getInputValues(inputs)).toBe('1,2,,');
    expect(new FormData(form).get('code')).toBe('12');
  });
});

describe('given a OneTimePasswordField with `autoSubmit` in a form that is reset', () => {
  afterEach(cleanup);

  it('should not submit the form when it resets to a complete `defaultValue`', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onAutoSubmit = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <form onSubmit={onSubmit}>
        <OneTimePasswordField.Root
          name="code"
          defaultValue="1234"
          autoSubmit
          onAutoSubmit={onAutoSubmit}
        >
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[3]!);
    await user.keyboard('{Backspace}');
    expect(getInputValues(inputs)).toBe('1,2,3,');

    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe('1,2,3,4');
    expect(onAutoSubmit).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should submit the form when the user completes the code after it resets', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onAutoSubmit = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <form onSubmit={onSubmit}>
        <OneTimePasswordField.Root
          name="code"
          defaultValue="1234"
          autoSubmit
          onAutoSubmit={onAutoSubmit}
        >
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>
      </form>,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[3]!);
    await user.keyboard('{Backspace}');
    await act(async () => form.reset());
    await user.click(inputs[3]!);
    await user.keyboard('{Backspace}');
    await user.click(inputs[3]!);
    await user.keyboard('4');

    expect(getInputValues(inputs)).toBe('1,2,3,4');
    expect(onAutoSubmit).toHaveBeenCalledTimes(1);
    expect(onAutoSubmit).toHaveBeenLastCalledWith('1234');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('should submit the form when the user completes the code after a parent ignores the reset', async () => {
    function ControlledField(props: {
      onAutoSubmit: (value: string) => void;
      onSubmit: (event: React.FormEvent) => void;
    }) {
      const [value, setValue] = React.useState('1234');
      const isResettingRef = React.useRef(false);
      return (
        <form
          onSubmit={props.onSubmit}
          onResetCapture={() => {
            isResettingRef.current = true;
          }}
        >
          <OneTimePasswordField.Root
            name="code"
            value={value}
            onValueChange={(nextValue) => {
              if (isResettingRef.current) {
                isResettingRef.current = false;
                return;
              }
              setValue(nextValue);
            }}
            autoSubmit
            onAutoSubmit={props.onAutoSubmit}
          >
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.HiddenInput />
          </OneTimePasswordField.Root>
        </form>
      );
    }

    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onAutoSubmit = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <ControlledField onSubmit={onSubmit} onAutoSubmit={onAutoSubmit} />,
    );
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[3]!);
    await user.keyboard('{Backspace}');
    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe('1,2,3,');

    await user.click(inputs[3]!);
    await user.keyboard('4');
    expect(getInputValues(inputs)).toBe('1,2,3,4');
    expect(onAutoSubmit).toHaveBeenCalledTimes(1);
    expect(onAutoSubmit).toHaveBeenLastCalledWith('1234');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('given a controlled OneTimePasswordField in a form that is reset', () => {
  afterEach(cleanup);

  it('should restore the value it was rendered with first', async () => {
    function ControlledField() {
      const [value, setValue] = React.useState('12');
      return (
        <form>
          <OneTimePasswordField.Root name="code" value={value} onValueChange={setValue}>
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.HiddenInput />
          </OneTimePasswordField.Root>
        </form>
      );
    }

    const user = userEvent.setup();
    const { container } = render(<ControlledField />);
    const form = container.querySelector('form')!;
    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await user.click(inputs[0]!);
    await user.keyboard('9');
    expect(getInputValues(inputs)).toBe('9,2,,');

    await act(async () => form.reset());
    expect(getInputValues(inputs)).toBe('1,2,,');
    expect(new FormData(form).get('code')).toBe('12');
  });
});

describe('OneTimePasswordField.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <OneTimePasswordField.Root
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <OneTimePasswordField.Input />
      </OneTimePasswordField.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('DIV');
    expect(root).toHaveAttribute('data-radix-one-time-password-field-root', '');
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
      <OneTimePasswordField.Root
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <OneTimePasswordField.Input />
        </article>
      </OneTimePasswordField.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    // The root's own `role` has to land on the slotted element too.
    expect(root).toHaveAttribute('role', 'group');
    expect(root).toHaveAttribute('data-radix-one-time-password-field-root', '');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not allow a consumer to override `data-radix-one-time-password-field-root`', () => {
    render(
      <OneTimePasswordField.Root
        data-testid="root"
        data-radix-one-time-password-field-root="overridden"
      >
        <OneTimePasswordField.Input />
      </OneTimePasswordField.Root>,
    );

    expect(screen.getByTestId('root')).toHaveAttribute(
      'data-radix-one-time-password-field-root',
      '',
    );
  });
});

describe('OneTimePasswordField.Input', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <OneTimePasswordField.Root defaultValue="1">
        <OneTimePasswordField.Input
          ref={ref}
          data-testid="input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </OneTimePasswordField.Root>,
    );

    const input = screen.getByTestId('input');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  // The part renders an `input`, so the slotted element is an `input` with no
  // children.
  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <OneTimePasswordField.Root defaultValue="1">
        <OneTimePasswordField.Input
          asChild
          ref={ref}
          data-testid="input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <input />
        </OneTimePasswordField.Input>
      </OneTimePasswordField.Root>,
    );

    const input = screen.getByTestId('input');
    expect(input.tagName).toBe('INPUT');
    // The attributes the part sets itself have to reach the slotted element, including the ones the
    // roving focus group and the collection contribute.
    expect(input).toHaveAttribute('data-radix-one-time-password-field-input', '');
    expect(input).toHaveAttribute('data-radix-index', '0');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    // TODO: remove this in v2
    expect(input).toHaveAttribute('data-radix-otp-input');

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not allow a consumer to override `data-radix-one-time-password-field-input`', () => {
    render(
      <OneTimePasswordField.Root>
        <OneTimePasswordField.Input
          data-testid="input"
          data-radix-one-time-password-field-input="overridden"
        />
      </OneTimePasswordField.Root>,
    );

    expect(screen.getByTestId('input')).toHaveAttribute(
      'data-radix-one-time-password-field-input',
      '',
    );
  });
});

// `HiddenInput` renders a plain `input`, not a `Primitive`, so it has no
// `asChild` prop and there is no slotted variant to test. It is also always
// `type="hidden"`, which a real browser never dispatches a click to, so the
// click assertion is left out rather than faked.
describe('OneTimePasswordField.HiddenInput', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();

    render(
      <OneTimePasswordField.Root defaultValue="1" name="code">
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput
          ref={ref}
          data-testid="hidden-input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
        />
      </OneTimePasswordField.Root>,
    );

    const hiddenInput = screen.getByTestId('hidden-input');
    expect(hiddenInput.tagName).toBe('INPUT');
    expect(hiddenInput).toHaveAttribute('type', 'hidden');
    expect(hiddenInput).toHaveAttribute('name', 'code');
    expect(hiddenInput).toHaveClass('custom-class');
    expect(hiddenInput.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(hiddenInput);
  });

  it('does not allow a consumer to override `data-radix-one-time-password-field-hidden-input`', () => {
    render(
      <OneTimePasswordField.Root>
        <OneTimePasswordField.Input />
        <OneTimePasswordField.HiddenInput
          data-testid="hidden-input"
          data-radix-one-time-password-field-hidden-input="overridden"
        />
      </OneTimePasswordField.Root>,
    );

    expect(screen.getByTestId('hidden-input')).toHaveAttribute(
      'data-radix-one-time-password-field-hidden-input',
      '',
    );
  });

  it('omits values from FormData while disabled and includes them once enabled', async () => {
    const user = userEvent.setup();
    function CodeForm({ disabled }: { disabled: boolean }) {
      return (
        <form>
          <OneTimePasswordField.Root name="code" defaultValue="12" disabled={disabled}>
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.HiddenInput />
          </OneTimePasswordField.Root>
        </form>
      );
    }

    const { rerender, container } = render(<CodeForm disabled={true} />);
    const form = container.querySelector('form')!;

    expect(new FormData(form).get('code')).toBeNull();

    rerender(<CodeForm disabled={false} />);
    expect(new FormData(form).get('code')).toBe('12');

    const inputs = screen.getAllByRole('textbox');
    await user.click(inputs[0]!);
    await user.keyboard('9');
    expect(new FormData(form).get('code')).toBe('92');

    rerender(<CodeForm disabled={true} />);
    expect(new FormData(form).get('code')).toBeNull();
  });

  it('associates with an external form via `form` and omits values while disabled', () => {
    function ExternalCodeForm({ disabled }: { disabled: boolean }) {
      return (
        <>
          <form id="external-code-form" />
          <OneTimePasswordField.Root
            form="external-code-form"
            name="code"
            defaultValue="12"
            disabled={disabled}
          >
            <OneTimePasswordField.Input />
            <OneTimePasswordField.Input />
            <OneTimePasswordField.HiddenInput />
          </OneTimePasswordField.Root>
        </>
      );
    }

    const { rerender, container } = render(<ExternalCodeForm disabled={true} />);
    const form = container.querySelector('form')!;

    expect(new FormData(form).get('code')).toBeNull();

    rerender(<ExternalCodeForm disabled={false} />);
    expect(new FormData(form).get('code')).toBe('12');
  });
});

describe('given a OneTimePasswordField in a disabled fieldset', () => {
  afterEach(cleanup);

  it('should be disabled until the fieldset is enabled', () => {
    const { rerender } = render(
      <fieldset disabled>
        <OneTimePasswordField.Root data-testid="root">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput name="code" />
        </OneTimePasswordField.Root>
      </fieldset>,
    );
    const root = screen.getByTestId('root');
    const inputs = screen.getAllByRole('textbox');
    // The root must not be a tab stop when none of its inputs can be focused
    expect(root).toHaveAttribute('tabindex', '-1');
    inputs.forEach((input) => expect(input).toBeDisabled());

    rerender(
      <fieldset>
        <OneTimePasswordField.Root data-testid="root">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput name="code" />
        </OneTimePasswordField.Root>
      </fieldset>,
    );
    expect(root).toHaveAttribute('tabindex', '0');
    inputs.forEach((input) => expect(input).toBeEnabled());
  });
});
