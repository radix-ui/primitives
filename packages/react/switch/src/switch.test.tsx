import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as Switch from '.';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';

const SWITCH_ROLE = 'switch';

describe('given a default Switch', () => {
  afterEach(cleanup);

  let cleanedUp = false;

  function Test() {
    return (
      <Switch.Root
        ref={() => () => {
          cleanedUp = true;
        }}
      >
        <Switch.Thumb />
      </Switch.Root>
    );
  }

  it('should correctly invoke the cleanup function of a ref callback', () => {
    const rendered = render(<Test />);
    rendered.unmount();
    expect(cleanedUp).toBe(true);
  });
});

describe('given a Switch in a form', () => {
  afterEach(cleanup);

  describe('uncontrolled', () => {
    it('should restore its `defaultChecked` value when the form is reset', () => {
      render(
        <form>
          <Switch.Root name="notifications" defaultChecked>
            <Switch.Thumb />
          </Switch.Root>
          <button type="reset">Reset</button>
        </form>,
      );

      const switchControl = screen.getByRole(SWITCH_ROLE);
      expect(switchControl).toHaveAttribute('aria-checked', 'true');

      act(() => fireEvent.click(switchControl));
      expect(switchControl).toHaveAttribute('aria-checked', 'false');

      act(() => fireEvent.click(screen.getByText('Reset')));
      expect(switchControl).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('controlled', () => {
    it('should restore its initial `checked` value when the form is reset', () => {
      function ControlledSwitch() {
        const [checked, setChecked] = React.useState(true);
        return (
          <form>
            <Switch.Root name="notifications" checked={checked} onCheckedChange={setChecked}>
              <Switch.Thumb />
            </Switch.Root>
            <button type="reset">Reset</button>
          </form>
        );
      }

      render(<ControlledSwitch />);

      const switchControl = screen.getByRole(SWITCH_ROLE);
      expect(switchControl).toHaveAttribute('aria-checked', 'true');

      act(() => fireEvent.click(switchControl));
      expect(switchControl).toHaveAttribute('aria-checked', 'false');

      act(() => fireEvent.click(screen.getByText('Reset')));
      expect(switchControl).toHaveAttribute('aria-checked', 'true');
    });
  });
});

describe('given a Switch in a form that cancels its reset', () => {
  afterEach(cleanup);

  it('should keep its state', async () => {
    const onCheckedChange = vi.fn();
    const { container } = render(
      <form onReset={(event) => event.preventDefault()}>
        <Switch.Root name="notifications" onCheckedChange={onCheckedChange}>
          <Switch.Thumb />
        </Switch.Root>
        <button type="reset">Reset</button>
      </form>,
    );
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    const switchControl = screen.getByRole(SWITCH_ROLE);

    await act(async () => fireEvent.click(switchControl));
    expect(onCheckedChange).toHaveBeenCalledTimes(1);

    await act(async () => fireEvent.click(screen.getByText('Reset')));
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(switchControl).toHaveAttribute('aria-checked', 'true');
    expect(input.checked).toBe(true);
    expect(new FormData(form).get('notifications')).toBe('on');
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
  });
});

describe('given a Switch with external form association', () => {
  afterEach(cleanup);

  describe('uncontrolled', () => {
    it('should restore its `defaultChecked` value when the external form is reset', () => {
      render(
        <>
          <form id="switch-reset-form">
            <button type="reset">Reset</button>
          </form>
          <Switch.Root name="notifications" form="switch-reset-form" defaultChecked>
            <Switch.Thumb />
          </Switch.Root>
        </>,
      );

      const switchControl = screen.getByRole(SWITCH_ROLE);
      expect(switchControl).toHaveAttribute('aria-checked', 'true');

      act(() => fireEvent.click(switchControl));
      expect(switchControl).toHaveAttribute('aria-checked', 'false');

      act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
      expect(switchControl).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('controlled', () => {
    it('should restore its initial `checked` value when the external form is reset', () => {
      function ControlledSwitch() {
        const [checked, setChecked] = React.useState(true);
        return (
          <>
            <form id="switch-reset-form">
              <button type="reset">Reset</button>
            </form>
            <Switch.Root
              name="notifications"
              form="switch-reset-form"
              checked={checked}
              onCheckedChange={setChecked}
            >
              <Switch.Thumb />
            </Switch.Root>
          </>
        );
      }

      render(<ControlledSwitch />);

      const switchControl = screen.getByRole(SWITCH_ROLE);
      expect(switchControl).toHaveAttribute('aria-checked', 'true');

      act(() => fireEvent.click(switchControl));
      expect(switchControl).toHaveAttribute('aria-checked', 'false');

      act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
      expect(switchControl).toHaveAttribute('aria-checked', 'true');
    });
  });
});

describe('given a Switch rendered into a document from another window', () => {
  afterEach(cleanup);

  it('should restore its `defaultChecked` value when the external form is reset', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeBody = iframe.contentDocument!.body;

    const { unmount } = render(
      ReactDOM.createPortal(
        <>
          <form id="switch-reset-form">
            <button type="reset">Reset</button>
          </form>
          <Switch.Root name="notifications" form="switch-reset-form" defaultChecked>
            <Switch.Thumb />
          </Switch.Root>
        </>,
        iframeBody,
      ),
    );
    // The iframe has its own globals, like a `window.open` popup
    expect(iframeBody.querySelector('form')).not.toBeInstanceOf(HTMLFormElement);

    const switchControl = within(iframeBody).getByRole(SWITCH_ROLE);
    act(() => fireEvent.click(switchControl));
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    act(() => fireEvent.click(within(iframeBody).getByRole('button', { name: 'Reset' })));
    expect(switchControl).toHaveAttribute('aria-checked', 'true');

    unmount();
    iframe.remove();
  });
});

describe('given an uncontrolled Switch in a form with an action', () => {
  afterEach(cleanup);

  function ActionForm() {
    const [saved, formAction] = React.useActionState(
      (_previous: boolean, formData: FormData) => formData.get('notifications') === 'on',
      false,
    );
    return (
      <form action={formAction}>
        <Switch.Root name="notifications" aria-label="notifications" defaultChecked={saved}>
          <Switch.Thumb />
        </Switch.Root>
        <output data-testid="saved">{String(saved)}</output>
        <button type="submit">Save</button>
      </form>
    );
  }

  it('should keep the `defaultChecked` saved by the action after the form resets', async () => {
    const { container } = render(<ActionForm />);
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    const switchControl = screen.getByRole(SWITCH_ROLE);
    await act(async () => fireEvent.click(switchControl));
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('true'));

    expect(switchControl).toHaveAttribute('aria-checked', 'true');
    expect(input.checked).toBe(true);
    expect(new FormData(form).get('notifications')).toBe('on');
  });

  it('should keep the `defaultChecked` saved by each action after the form resets', async () => {
    const { container } = render(<ActionForm />);
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    const switchControl = screen.getByRole(SWITCH_ROLE);
    await act(async () => fireEvent.click(switchControl));
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('true'));

    await act(async () => fireEvent.click(switchControl));
    await act(async () => fireEvent.click(screen.getByText('Save')));
    await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('false'));

    expect(switchControl).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });
});

describe('given an uncontrolled Switch whose `defaultChecked` changes', () => {
  afterEach(cleanup);

  function FormWithDefault({ defaultChecked }: { defaultChecked?: boolean }) {
    return (
      <form>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          defaultChecked={defaultChecked}
        >
          <Switch.Thumb />
        </Switch.Root>
      </form>
    );
  }

  it('should reset to the current `defaultChecked`', async () => {
    const { rerender, container } = render(<FormWithDefault defaultChecked={false} />);
    rerender(<FormWithDefault defaultChecked />);
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    const switchControl = screen.getByRole(SWITCH_ROLE);
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    await act(async () => form.reset());
    expect(switchControl).toHaveAttribute('aria-checked', 'true');
    expect(input.checked).toBe(true);
    expect(new FormData(form).get('notifications')).toBe('on');
  });

  it('should reset to unchecked when `defaultChecked` is removed', async () => {
    const { rerender, container } = render(<FormWithDefault defaultChecked />);
    rerender(<FormWithDefault />);
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    const switchControl = screen.getByRole(SWITCH_ROLE);
    expect(switchControl).toHaveAttribute('aria-checked', 'true');

    await act(async () => form.reset());
    expect(switchControl).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });

  it('should reset the form value to unchecked when `defaultChecked` is removed after the user unchecks it', async () => {
    const { rerender, container } = render(<FormWithDefault defaultChecked />);
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    const switchControl = screen.getByRole(SWITCH_ROLE);
    await act(async () => fireEvent.click(switchControl));
    rerender(<FormWithDefault />);
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    await act(async () => form.reset());
    expect(switchControl).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });

  it('should keep the form value when `defaultChecked` changes after the form resets', async () => {
    const { rerender, container } = render(<FormWithDefault defaultChecked={false} />);
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => form.reset());
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    rerender(<FormWithDefault defaultChecked />);

    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });
});

describe('given a controlled Switch in a form whose parent ignores the reset', () => {
  afterEach(cleanup);

  it('should keep the form value matching the checked state', async () => {
    const { rerender, container } = render(
      <form>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    rerender(
      <form>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked={false}
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => form.reset());
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });

  it('should match the checked state as soon as the code that resets the form finishes', async () => {
    const { rerender, container } = render(
      <form>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    rerender(
      <form>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked={false}
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => {
      form.reset();
      await Promise.resolve();
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('notifications')).toBeNull();
    });
  });
});

describe('given an uncontrolled Switch that is associated with a form after it is checked', () => {
  afterEach(cleanup);

  function LateFormSwitch() {
    const [form, setForm] = React.useState<string | undefined>(undefined);
    return (
      <>
        <form id="late-switch-form" />
        <Switch.Root name="notifications" aria-label="notifications" form={form} />
        <button type="button" onClick={() => setForm('late-switch-form')}>
          Associate
        </button>
      </>
    );
  }

  it('should include its checked state in the form value', async () => {
    const { container } = render(<LateFormSwitch />);
    const form = container.querySelector('form')!;

    await act(async () => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'true');
    expect(input.checked).toBe(true);
    expect(new FormData(form).get('notifications')).toBe('on');
  });

  it('should reset to unchecked', async () => {
    const { container } = render(<LateFormSwitch />);
    const form = container.querySelector('form')!;

    await act(async () => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => form.reset());
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });
});

describe('given a controlled Switch that is associated with a form after it is checked', () => {
  afterEach(cleanup);

  function LateFormSwitch() {
    const [form, setForm] = React.useState<string | undefined>(undefined);
    const [checked, setChecked] = React.useState(false);
    return (
      <>
        <form id="late-switch-form" />
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          form={form}
          checked={checked}
          onCheckedChange={setChecked}
        />
        <button type="button" onClick={() => setForm('late-switch-form')}>
          Associate
        </button>
      </>
    );
  }

  it('should include its checked state in the form value', async () => {
    const { container } = render(<LateFormSwitch />);
    const form = container.querySelector('form')!;

    await act(async () => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'true');
    expect(input.checked).toBe(true);
    expect(new FormData(form).get('notifications')).toBe('on');
  });

  it('should reset to the checked state it was rendered with first', async () => {
    const { container } = render(<LateFormSwitch />);
    const form = container.querySelector('form')!;

    await act(async () => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => form.reset());
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });
});

describe('given a controlled Switch in a form that is submitted right after it resets', () => {
  afterEach(cleanup);

  it('should submit the checked state when the parent ignores the reset', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).get('notifications');
    });
    const { rerender, container } = render(
      <form onSubmit={onSubmit}>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    rerender(
      <form onSubmit={onSubmit}>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked={false}
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    const form = container.querySelector('form')!;

    await act(async () => {
      form.reset();
      form.requestSubmit();
    });
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith(null);
  });

  it('should submit the reset state when the parent accepts the reset', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return new FormData(event.currentTarget).get('notifications');
    });
    function ControlledSwitch() {
      const [checked, setChecked] = React.useState<boolean>(true);
      return (
        <form onSubmit={onSubmit}>
          <Switch.Root
            name="notifications"
            aria-label="notifications"
            checked={checked}
            onCheckedChange={setChecked}
          />
        </form>
      );
    }
    const { container } = render(<ControlledSwitch />);
    const form = container.querySelector('form')!;

    const control = screen.getByRole(SWITCH_ROLE);
    await act(async () => fireEvent.click(control));
    expect(control).toHaveAttribute('aria-checked', 'false');

    await act(async () => {
      form.reset();
      form.requestSubmit();
    });
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveReturnedWith('on');
  });
});

describe('given a controlled Switch with a `defaultChecked` in a form', () => {
  afterEach(cleanup);

  it('should reset the form value to the checked state it was rendered with first', async () => {
    const { container } = render(
      <form>
        <Switch.Root
          name="notifications"
          aria-label="notifications"
          checked={false}
          defaultChecked
          onCheckedChange={() => void 0}
        />
      </form>,
    );
    const form = container.querySelector('form')!;
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

    await act(async () => form.reset());
    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(input.checked).toBe(false);
    expect(new FormData(form).get('notifications')).toBeNull();
  });
});

describe('given a Switch with a clickable ancestor inside a form', () => {
  afterEach(cleanup);

  const onParentClick = vi.fn();
  const onFormChange = vi.fn();

  afterEach(() => {
    onParentClick.mockClear();
    onFormChange.mockClear();
  });

  function App({ checked }: { checked: boolean }) {
    return (
      <form
        onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
      >
        <div onClick={onParentClick}>
          <Switch.Root checked={checked} onCheckedChange={() => {}}>
            <Switch.Thumb />
          </Switch.Root>
        </div>
      </form>
    );
  }

  // regression test for https://github.com/radix-ui/primitives/issues/3265
  it('should not trigger the ancestor `onClick` when `checked` is updated programmatically', () => {
    const { rerender } = render(<App checked={false} />);
    act(() => rerender(<App checked={true} />));
    expect(onParentClick).not.toHaveBeenCalled();
    // the form should still be notified of the change
    expect(onFormChange).toHaveBeenCalledWith(true);
  });

  it('should trigger the ancestor `onClick` on a real user click', () => {
    render(
      <form
        onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
      >
        <div onClick={onParentClick}>
          <Switch.Root>
            <Switch.Thumb />
          </Switch.Root>
        </div>
      </form>,
    );
    act(() => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    expect(onParentClick).toHaveBeenCalledTimes(1);
  });

  // regression test for https://github.com/radix-ui/primitives/issues/3265
  it('should not trigger the ancestor `onClick` on a programmatic update after a click that did not change `checked`', () => {
    const { rerender } = render(<App checked={false} />);
    // user click that is rejected by the controlled parent (no `checked` change)
    act(() => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    onParentClick.mockClear();
    // subsequent programmatic update
    act(() => rerender(<App checked />));
    expect(onParentClick).not.toHaveBeenCalled();
    // the form should still be notified of the change
    expect(onFormChange).toHaveBeenCalledWith(true);
  });

  it('should trigger the ancestor `onClick` for a user click that the controlled parent ignores', () => {
    render(<App checked={false} />);

    act(() => fireEvent.click(screen.getByRole(SWITCH_ROLE)));

    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'false');
    expect(onParentClick).toHaveBeenCalledTimes(1);
    expect(onFormChange).not.toHaveBeenCalled();
  });

  it('should trigger the ancestor `onClick` once and notify the form when the controlled parent applies `checked` after a timeout', async () => {
    function DelayedApp() {
      const [checked, setChecked] = React.useState(false);
      return (
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
        >
          <div onClick={onParentClick}>
            <Switch.Root
              checked={checked}
              onCheckedChange={(nextChecked) => {
                setTimeout(() => setChecked(nextChecked));
              }}
            >
              <Switch.Thumb />
            </Switch.Root>
          </div>
        </form>
      );
    }

    render(<DelayedApp />);
    act(() => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'true');
    expect(onParentClick).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith(true);
  });

  it('should trigger the ancestor `onClick` once and notify the form when the controlled parent applies `checked` in a transition', async () => {
    function TransitionApp() {
      const [checked, setChecked] = React.useState(false);
      return (
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
        >
          <div onClick={onParentClick}>
            <Switch.Root
              checked={checked}
              onCheckedChange={(nextChecked) => {
                React.startTransition(() => setChecked(nextChecked));
              }}
            >
              <Switch.Thumb />
            </Switch.Root>
          </div>
        </form>
      );
    }

    render(<TransitionApp />);
    await act(async () => fireEvent.click(screen.getByRole(SWITCH_ROLE)));

    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'true');
    expect(onParentClick).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith(true);
  });

  it('should not notify the form when propagation is stopped on the trigger and the controlled parent applies `checked` later', async () => {
    function DelayedApp() {
      const [checked, setChecked] = React.useState(false);
      return (
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
        >
          <div onClick={onParentClick}>
            <Switch.Root
              checked={checked}
              onCheckedChange={(nextChecked) => {
                setTimeout(() => setChecked(nextChecked));
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <Switch.Thumb />
            </Switch.Root>
          </div>
        </form>
      );
    }

    render(<DelayedApp />);
    act(() => fireEvent.click(screen.getByRole(SWITCH_ROLE)));
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'true');
    expect(onParentClick).not.toHaveBeenCalled();
    expect(onFormChange).not.toHaveBeenCalled();
  });

  it('should not notify the form when propagation is stopped on the trigger', () => {
    render(
      <form
        onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
      >
        <div onClick={onParentClick}>
          <Switch.Root onClick={(event) => event.stopPropagation()}>
            <Switch.Thumb />
          </Switch.Root>
        </div>
      </form>,
    );

    act(() => fireEvent.click(screen.getByRole(SWITCH_ROLE)));

    expect(screen.getByRole(SWITCH_ROLE)).toHaveAttribute('aria-checked', 'true');
    expect(onParentClick).not.toHaveBeenCalled();
    expect(onFormChange).not.toHaveBeenCalled();
  });
});

describe('Switch.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Switch.Root
        defaultChecked
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Switch.Thumb />
      </Switch.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    // Composed with the switch's own click handler rather than replaced by it.
    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Switch.Root
        defaultChecked
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <button type="button">
          <Switch.Thumb />
        </button>
      </Switch.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('BUTTON');
    expect(root).toHaveAttribute('role', 'switch');
    expect(root).toHaveAttribute('data-state', 'checked');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Switch.unstable_Trigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Switch.unstable_Provider defaultChecked>
        <Switch.unstable_Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Switch.Thumb />
        </Switch.unstable_Trigger>
      </Switch.unstable_Provider>,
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
      <Switch.unstable_Provider defaultChecked>
        <Switch.unstable_Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">
            <Switch.Thumb />
          </button>
        </Switch.unstable_Trigger>
      </Switch.unstable_Provider>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('role', 'switch');
    expect(trigger).toHaveAttribute('aria-checked', 'true');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Switch.Thumb', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Switch.Root defaultChecked>
        <Switch.Thumb
          ref={ref}
          data-testid="thumb"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Switch.Root>,
    );

    const thumb = screen.getByTestId('thumb');
    expect(thumb).toHaveClass('custom-class');
    expect(thumb.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(thumb);

    fireEvent.click(thumb);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Switch.Root defaultChecked>
        <Switch.Thumb
          asChild
          ref={ref}
          data-testid="thumb"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </Switch.Thumb>
      </Switch.Root>,
    );

    const thumb = screen.getByTestId('thumb');
    expect(thumb.tagName).toBe('ARTICLE');
    expect(thumb).toHaveAttribute('data-state', 'checked');
    expect(thumb).toHaveClass('custom-class');
    expect(thumb.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(thumb);

    fireEvent.click(thumb);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Switch.unstable_BubbleInput', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <Switch.unstable_Provider defaultChecked>
        <Switch.unstable_BubbleInput
          ref={ref}
          data-testid="bubble-input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Switch.unstable_Provider>,
    );

    const input = screen.getByTestId('bubble-input');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    // The input is visually hidden, so a real user never clicks it. The part
    // composes `onClick` to swallow the synthetic clicks it dispatches at
    // forms, and that composition is exactly where a consumer's handler could
    // get dropped.
    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <Switch.unstable_Provider defaultChecked>
        <Switch.unstable_BubbleInput
          asChild
          ref={ref}
          data-testid="bubble-input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <input />
        </Switch.unstable_BubbleInput>
      </Switch.unstable_Provider>,
    );

    const input = screen.getByTestId('bubble-input');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('type', 'checkbox');
    expect(input).toHaveAttribute('aria-hidden', 'true');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('given a Switch outside of a form', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/4339
  it('should mount in a single commit', () => {
    let commitCount = 0;
    render(
      <React.Profiler
        id="switch"
        onRender={() => {
          commitCount++;
        }}
      >
        <Switch.Root defaultChecked>
          <Switch.Thumb />
        </Switch.Root>
      </React.Profiler>,
    );
    expect(commitCount).toBe(1);
  });

  it('should match the size of the trigger when it renders a bubble input', () => {
    const offsetWidth = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(16);
    const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(18);
    render(
      <Switch.unstable_Provider>
        <Switch.unstable_Trigger />
        <Switch.unstable_BubbleInput data-testid="bubble-input" />
      </Switch.unstable_Provider>,
    );
    const input = screen.getByTestId('bubble-input');
    expect(input.style.width).toBe('16px');
    expect(input.style.height).toBe('18px');
    offsetWidth.mockRestore();
    offsetHeight.mockRestore();
  });
});

describe('given a Switch in a disabled fieldset', () => {
  afterEach(cleanup);

  it('should be disabled until the fieldset is enabled', () => {
    const { rerender } = render(
      <fieldset disabled>
        <Switch.Root>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      </fieldset>,
    );
    const switchControl = screen.getByRole(SWITCH_ROLE);
    const thumb = screen.getByTestId('thumb');
    expect(switchControl).toBeDisabled();
    expect(switchControl).toHaveAttribute('data-disabled');
    expect(thumb).toHaveAttribute('data-disabled');
    fireEvent.click(switchControl);
    expect(switchControl).toHaveAttribute('aria-checked', 'false');

    rerender(
      <fieldset>
        <Switch.Root>
          <Switch.Thumb data-testid="thumb" />
        </Switch.Root>
      </fieldset>,
    );
    expect(switchControl).toBeEnabled();
    expect(switchControl).not.toHaveAttribute('data-disabled');
    expect(thumb).not.toHaveAttribute('data-disabled');
    fireEvent.click(switchControl);
    expect(switchControl).toHaveAttribute('aria-checked', 'true');
  });
});
