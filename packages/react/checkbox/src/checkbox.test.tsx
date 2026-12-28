import * as React from 'react';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { cleanup, render, fireEvent, screen, waitFor, act } from '@testing-library/react';
import * as Checkbox from '.';
import { afterEach, describe, it, beforeEach, vi, expect } from 'vitest';

const CHECKBOX_ROLE = 'checkbox';
const INDICATOR_TEST_ID = 'checkbox-indicator';

global.ResizeObserver = class ResizeObserver {
  cb: any;
  constructor(cb: any) {
    this.cb = cb;
  }
  observe() {
    this.cb([{ borderBoxSize: { inlineSize: 0, blockSize: 0 } }]);
  }
  unobserve() {}
  disconnect() {}
};

describe('Checkbox', () => {
  afterEach(cleanup);

  describe('given a default Checkbox', () => {
    let rendered: RenderResult;
    beforeEach(() => {
      rendered = render(
        <Checkbox.unstable_Provider>
          <Checkbox.unstable_Trigger aria-label="basic checkbox">
            <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
          </Checkbox.unstable_Trigger>
        </Checkbox.unstable_Provider>,
      );
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should toggle the indicator when clicked', async () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));

      let indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).toBeVisible();

      await act(async () => fireEvent.click(checkbox));
      indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).not.toBeInTheDocument();
    });
  });

  describe('given a disabled Checkbox', () => {
    let rendered: RenderResult;
    beforeEach(() => {
      rendered = render(
        <Checkbox.unstable_Provider disabled>
          <Checkbox.unstable_Trigger aria-label="basic checkbox">
            <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
          </Checkbox.unstable_Trigger>
        </Checkbox.unstable_Provider>,
      );
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should not toggle the indicator when clicked', async () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);

      await act(async () => fireEvent.click(checkbox));
      const indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).not.toBeInTheDocument();

      await act(async () => fireEvent.click(checkbox));
      expect(indicator).not.toBeInTheDocument();
    });
  });

  describe('given an uncontrolled `checked` Checkbox', () => {
    const onCheckedChange = vi.fn();
    let rendered: RenderResult;

    beforeEach(() => {
      rendered = render(
        <Checkbox.unstable_Provider defaultChecked onCheckedChange={onCheckedChange}>
          <Checkbox.unstable_Trigger aria-label="basic checkbox">
            <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
          </Checkbox.unstable_Trigger>
        </Checkbox.unstable_Provider>,
      );
    });

    afterEach(cleanup);

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should render a visible indicator', () => {
      const indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).toBeVisible();
    });

    it('should toggle the indicator when clicked', async () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      let indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).not.toBeInTheDocument();

      await act(async () => fireEvent.click(checkbox));
      indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).toBeVisible();
    });

    it('should call `onCheckedChange` prop', () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      fireEvent.click(checkbox);
      waitFor(() => {
        expect(onCheckedChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe('given a controlled Checkbox', () => {
    const onCheckedChange = vi.fn();
    let rendered: RenderResult;

    function ControlledCheckbox() {
      const [checked, setChecked] = React.useState(false);
      const [blockToggle, setBlockToggle] = React.useState(false);
      return (
        <div>
          <Checkbox.unstable_Provider
            checked={checked}
            onCheckedChange={(checked) => {
              onCheckedChange(checked);
              if (!blockToggle) {
                setChecked(checked);
              }
            }}
          >
            <Checkbox.unstable_Trigger aria-label="basic checkbox">
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.unstable_Trigger>
          </Checkbox.unstable_Provider>
          <button type="button" onClick={() => setChecked((prev) => !prev)}>
            Toggle checkbox
          </button>
          <button type="button" onClick={() => setBlockToggle((prev) => !prev)}>
            {blockToggle ? 'Unblock' : 'Block'} checkbox
          </button>
        </div>
      );
    }

    beforeEach(() => {
      rendered = render(<ControlledCheckbox />);
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should toggle the indicator', async () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      const indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).toBeVisible();
    });

    it('should call `onCheckedChange` prop', async () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      expect(onCheckedChange).toHaveBeenCalledWith(true);
    });

    it('should not toggle unless state is updated', async () => {
      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      const blocker = screen.getByText('Block checkbox');
      await act(async () => fireEvent.click(blocker));
      await act(async () => fireEvent.click(checkbox));
      const indicator = screen.queryByTestId(INDICATOR_TEST_ID);
      expect(indicator).not.toBeInTheDocument();
    });
  });

  describe('given an uncontrolled Checkbox in form with bubble input', () => {
    const onChange = vi.fn();

    it('should receive change event with next state', async () => {
      render(
        <form
          onChange={(event) => {
            const target = event.target as unknown as HTMLInputElement;
            onChange(target.checked);
          }}
        >
          <Checkbox.unstable_Provider>
            <Checkbox.unstable_Trigger aria-label="basic checkbox">
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.unstable_Trigger>
            <Checkbox.unstable_BubbleInput />
          </Checkbox.unstable_Provider>
        </form>,
      );

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      act(() => fireEvent.click(checkbox));
      expect(onChange).toHaveBeenCalledWith(true);
    });

    describe('when `defaultChecked` is true', () => {
      it('should receive change event with next state', async () => {
        console.log(parseInt(React.version));
        render(
          <form
            onChange={(event) => {
              const target = event.target as unknown as HTMLInputElement;
              onChange(target.checked);
            }}
          >
            <Checkbox.unstable_Provider defaultChecked>
              <Checkbox.unstable_Trigger aria-label="basic checkbox">
                <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
              </Checkbox.unstable_Trigger>
              <Checkbox.unstable_BubbleInput />
            </Checkbox.unstable_Provider>
          </form>,
        );

        const checkbox = screen.getByRole(CHECKBOX_ROLE);
        act(() => fireEvent.click(checkbox));
        expect(onChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe('given a controlled Checkbox in form with bubble input', () => {
    const onChange = vi.fn();

    function ControlledCheckbox() {
      const [checked, setChecked] = React.useState(false);
      return (
        <>
          <Checkbox.unstable_Provider checked={checked} onCheckedChange={setChecked as any}>
            <Checkbox.unstable_Trigger aria-label="basic checkbox">
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.unstable_Trigger>
            <Checkbox.unstable_BubbleInput />
          </Checkbox.unstable_Provider>
          <button type="button" onClick={() => setChecked((prev) => !prev)}>
            Toggle checkbox
          </button>
        </>
      );
    }

    it('should receive change event with controlled state when clicked', async () => {
      render(
        <form
          onChange={(event) => {
            const target = event.target as unknown as HTMLInputElement;
            onChange(target.checked);
          }}
        >
          <ControlledCheckbox />
        </form>,
      );

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      act(() => fireEvent.click(checkbox));
      expect(onChange).toHaveBeenCalledWith(true);

      act(() => fireEvent.click(checkbox));
      expect(onChange).toHaveBeenCalledWith(false);
    });

    it('should receive change event with controlled state when set externally', async () => {
      render(
        <form
          onChange={(event) => {
            const target = event.target as unknown as HTMLInputElement;
            onChange(target.checked);
          }}
        >
          <ControlledCheckbox />
        </form>,
      );

      const toggleButton = screen.getByText('Toggle checkbox');
      act(() => fireEvent.click(toggleButton));
      expect(onChange).toHaveBeenCalledWith(false);
    });
  });

  describe('given a Checkbox with external form association', () => {
    it('should restore its `defaultChecked` value when the external form is reset', async () => {
      const { container } = render(
        <>
          <form id="checkbox-reset-form">
            <button type="reset">Reset</button>
          </form>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            form="checkbox-reset-form"
            defaultChecked
          />
        </>,
      );
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      expect(checkbox).toHaveAttribute('aria-checked', 'false');

      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });

    it('should restore its initial `checked` value when the external form is reset', async () => {
      function ControlledCheckbox() {
        const [checked, setChecked] = React.useState<Checkbox.CheckedState>(true);
        return (
          <>
            <form id="checkbox-reset-form">
              <button type="reset">Reset</button>
            </form>
            <Checkbox.Root
              name="accept"
              aria-label="basic checkbox"
              form="checkbox-reset-form"
              checked={checked}
              onCheckedChange={setChecked}
            />
          </>
        );
      }
      const { container } = render(<ControlledCheckbox />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      expect(checkbox).toHaveAttribute('aria-checked', 'false');

      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });

    it('should restore its `defaultChecked` value when an external form in a shadow root is reset', async () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadowRoot.appendChild(container);
      render(
        <>
          <form id="checkbox-reset-form" />
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            form="checkbox-reset-form"
            defaultChecked
          />
        </>,
        { container },
      );
      const form = shadowRoot.querySelector('form')!;
      const input = shadowRoot.querySelector('input[type="checkbox"]') as HTMLInputElement;
      const checkbox = shadowRoot.querySelector('[role="checkbox"]')!;

      await act(async () => fireEvent.click(checkbox));
      expect(checkbox).toHaveAttribute('aria-checked', 'false');

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
      cleanup();
      host.remove();
    });
  });

  describe('given a Checkbox in a form that cancels its reset', () => {
    it('should keep its state (uncontrolled)', async () => {
      const onCheckedChange = vi.fn();
      const { container } = render(
        <form onReset={(event) => event.preventDefault()}>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            onCheckedChange={onCheckedChange}
          />
          <button type="reset">Reset</button>
        </form>,
      );
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
      const checkbox = screen.getByRole(CHECKBOX_ROLE);

      await act(async () => fireEvent.click(checkbox));
      expect(onCheckedChange).toHaveBeenCalledTimes(1);

      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
      expect(onCheckedChange).toHaveBeenCalledTimes(1);
    });

    it('should keep its state (controlled)', async () => {
      const onCheckedChange = vi.fn();
      function ControlledCheckbox() {
        const [checked, setChecked] = React.useState<Checkbox.CheckedState>(false);
        return (
          <form onReset={(event) => event.preventDefault()}>
            <Checkbox.Root
              name="accept"
              aria-label="basic checkbox"
              checked={checked}
              onCheckedChange={(nextChecked) => {
                onCheckedChange(nextChecked);
                setChecked(nextChecked);
              }}
            />
            <button type="reset">Reset</button>
          </form>
        );
      }
      const { container } = render(<ControlledCheckbox />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
      const checkbox = screen.getByRole(CHECKBOX_ROLE);

      await act(async () => fireEvent.click(checkbox));
      expect(onCheckedChange).toHaveBeenCalledTimes(1);

      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
      expect(onCheckedChange).toHaveBeenCalledTimes(1);
    });

    it('should keep its state after a form action', async () => {
      const action = vi.fn();
      const onReset = vi.fn((event: React.FormEvent) => event.preventDefault());
      const { container } = render(
        <form action={action} onReset={onReset}>
          <Checkbox.Root name="accept" aria-label="basic checkbox" />
          <button type="submit">Submit</button>
        </form>,
      );
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
      const checkbox = screen.getByRole(CHECKBOX_ROLE);

      await act(async () => fireEvent.click(checkbox));
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Submit' })));
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(action).toHaveBeenCalledTimes(1);
      expect(onReset).toHaveBeenCalledTimes(1);
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });
  });

  describe('given an uncontrolled Checkbox in a form inside an iframe', () => {
    it('should restore its `defaultChecked` value when the form is reset', async () => {
      const iframe = document.createElement('iframe');
      document.body.appendChild(iframe);
      const iframeDocument = iframe.contentDocument!;
      const container = iframeDocument.createElement('div');
      iframeDocument.body.appendChild(container);
      render(
        <form>
          <Checkbox.Root name="accept" aria-label="basic checkbox" defaultChecked />
        </form>,
        { container },
      );
      const form = iframeDocument.querySelector('form')!;
      const input = iframeDocument.querySelector('input[type="checkbox"]') as HTMLInputElement;
      const checkbox = iframeDocument.querySelector('[role="checkbox"]')!;

      await act(async () => fireEvent.click(checkbox));
      expect(checkbox).toHaveAttribute('aria-checked', 'false');

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
      cleanup();
      iframe.remove();
    });
  });

  describe('given an uncontrolled Checkbox that is associated with a form after it is checked', () => {
    function LateFormCheckbox() {
      const [form, setForm] = React.useState<string | undefined>(undefined);
      return (
        <>
          <form id="late-checkbox-form" />
          <Checkbox.Root name="accept" aria-label="basic checkbox" form={form} />
          <button type="button" onClick={() => setForm('late-checkbox-form')}>
            Associate
          </button>
        </>
      );
    }

    it('should include its checked state in the form value', async () => {
      const { container } = render(<LateFormCheckbox />);
      const form = container.querySelector('form')!;

      await act(async () => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });

    it('should reset to unchecked', async () => {
      const { container } = render(<LateFormCheckbox />);
      const form = container.querySelector('form')!;

      await act(async () => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      await act(async () => form.reset());
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });
  });

  describe('given a controlled Checkbox that is associated with a form after it is checked', () => {
    function LateFormCheckbox() {
      const [form, setForm] = React.useState<string | undefined>(undefined);
      const [checked, setChecked] = React.useState<Checkbox.CheckedState>(false);
      return (
        <>
          <form id="late-checkbox-form" />
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            form={form}
            checked={checked}
            onCheckedChange={setChecked}
          />
          <button type="button" onClick={() => setForm('late-checkbox-form')}>
            Associate
          </button>
        </>
      );
    }

    it('should include its checked state in the form value', async () => {
      const { container } = render(<LateFormCheckbox />);
      const form = container.querySelector('form')!;

      await act(async () => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });

    it('should reset to the checked state it was rendered with first', async () => {
      const { container } = render(<LateFormCheckbox />);
      const form = container.querySelector('form')!;

      await act(async () => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Associate' })));
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      await act(async () => form.reset());
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });
  });

  describe('given an uncontrolled Checkbox in a form with an action', () => {
    function ActionForm() {
      const [saved, formAction] = React.useActionState(
        (_previous: boolean, formData: FormData) => formData.get('accept') === 'on',
        false,
      );
      return (
        <form action={formAction}>
          <Checkbox.Root name="accept" aria-label="accept" defaultChecked={saved}>
            <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
          </Checkbox.Root>
          <output data-testid="saved">{String(saved)}</output>
          <button type="submit">Save</button>
        </form>
      );
    }

    it('should keep the `defaultChecked` saved by the action after the form resets', async () => {
      const { container } = render(<ActionForm />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('true'));

      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByTestId(INDICATOR_TEST_ID)).toBeInTheDocument();
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });

    it('should keep the `defaultChecked` saved by each action after the form resets', async () => {
      const { container } = render(<ActionForm />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('true'));

      await act(async () => fireEvent.click(checkbox));
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('false'));

      expect(checkbox).toHaveAttribute('aria-checked', 'false');
      expect(screen.queryByTestId(INDICATOR_TEST_ID)).not.toBeInTheDocument();
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });
  });

  describe('given an uncontrolled Checkbox whose `defaultChecked` changes', () => {
    function FormWithDefault({ defaultChecked }: { defaultChecked?: boolean }) {
      return (
        <form>
          <Checkbox.Root name="accept" aria-label="basic checkbox" defaultChecked={defaultChecked}>
            <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
          </Checkbox.Root>
        </form>
      );
    }

    it('should reset to the current `defaultChecked`', async () => {
      const { rerender, container } = render(<FormWithDefault defaultChecked={false} />);
      rerender(<FormWithDefault defaultChecked />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      expect(checkbox).toHaveAttribute('aria-checked', 'false');

      await act(async () => form.reset());
      expect(checkbox).toHaveAttribute('aria-checked', 'true');
      expect(input.checked).toBe(true);
      expect(new FormData(form).get('accept')).toBe('on');
    });

    it('should reset to unchecked when `defaultChecked` is removed', async () => {
      const { rerender, container } = render(<FormWithDefault defaultChecked />);
      rerender(<FormWithDefault />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      expect(checkbox).toHaveAttribute('aria-checked', 'true');

      await act(async () => form.reset());
      expect(checkbox).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });

    it('should reset the form value to unchecked when `defaultChecked` is removed after the user unchecks it', async () => {
      const { rerender, container } = render(<FormWithDefault defaultChecked />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      rerender(<FormWithDefault />);
      expect(checkbox).toHaveAttribute('aria-checked', 'false');

      await act(async () => form.reset());
      expect(checkbox).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });

    it('should keep the form value when `defaultChecked` changes after the form resets', async () => {
      const { rerender, container } = render(<FormWithDefault defaultChecked={false} />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      rerender(<FormWithDefault defaultChecked />);

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });
  });

  describe('given a controlled Checkbox in a form that is submitted right after it resets', () => {
    it('should submit the checked state when the parent ignores the reset', async () => {
      const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        return new FormData(event.currentTarget).get('accept');
      });
      const { rerender, container } = render(
        <form onSubmit={onSubmit}>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            checked
            onCheckedChange={() => void 0}
          />
        </form>,
      );
      rerender(
        <form onSubmit={onSubmit}>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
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
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveReturnedWith(null);
    });

    it('should submit the reset state when the parent accepts the reset', async () => {
      const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        return new FormData(event.currentTarget).get('accept');
      });
      function ControlledCheckbox() {
        const [checked, setChecked] = React.useState<Checkbox.CheckedState>(true);
        return (
          <form onSubmit={onSubmit}>
            <Checkbox.Root
              name="accept"
              aria-label="basic checkbox"
              checked={checked}
              onCheckedChange={setChecked}
            />
          </form>
        );
      }
      const { container } = render(<ControlledCheckbox />);
      const form = container.querySelector('form')!;

      const control = screen.getByRole(CHECKBOX_ROLE);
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

  describe('given a controlled Checkbox in a form', () => {
    it('should reset to the checked state it was rendered with first', async () => {
      function ControlledCheckbox() {
        const [checked, setChecked] = React.useState<Checkbox.CheckedState>(false);
        return (
          <form>
            <Checkbox.Root
              name="accept"
              aria-label="basic checkbox"
              checked={checked}
              onCheckedChange={setChecked}
            />
          </form>
        );
      }
      const { container } = render(<ControlledCheckbox />);
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      const checkbox = screen.getByRole(CHECKBOX_ROLE);
      await act(async () => fireEvent.click(checkbox));
      expect(checkbox).toHaveAttribute('aria-checked', 'true');

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(checkbox).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });

    it('should keep the form value matching the checked state when the parent ignores the reset', async () => {
      const { rerender, container } = render(
        <form>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            checked
            onCheckedChange={() => void 0}
          />
        </form>,
      );
      rerender(
        <form>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            checked={false}
            onCheckedChange={() => void 0}
          />
        </form>,
      );
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });

    it('should match the checked state as soon as the code that resets the form finishes when the parent ignores the reset', async () => {
      const { rerender, container } = render(
        <form>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            checked
            onCheckedChange={() => void 0}
          />
        </form>,
      );
      rerender(
        <form>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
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
        expect(new FormData(form).get('accept')).toBeNull();
      });
    });

    it('should reset the form value to the checked state it was rendered with first when `defaultChecked` is also set', async () => {
      const { container } = render(
        <form>
          <Checkbox.Root
            name="accept"
            aria-label="basic checkbox"
            checked={false}
            defaultChecked
            onCheckedChange={() => void 0}
          />
        </form>,
      );
      const form = container.querySelector('form')!;
      const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;

      await act(async () => form.reset());
      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(input.checked).toBe(false);
      expect(new FormData(form).get('accept')).toBeNull();
    });
  });

  describe('given a Checkbox with a clickable ancestor inside a form', () => {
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
            <Checkbox.Root checked={checked}>
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.Root>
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
            <Checkbox.Root>
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.Root>
          </div>
        </form>,
      );
      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      expect(onParentClick).toHaveBeenCalledTimes(1);
    });

    // regression test for https://github.com/radix-ui/primitives/issues/3265
    it('should not trigger the ancestor `onClick` on a programmatic update after a click that did not change `checked`', () => {
      function LockedApp({ checked }: { checked: boolean }) {
        return (
          <form
            onChange={(event) =>
              onFormChange((event.target as unknown as HTMLInputElement).checked)
            }
          >
            <div onClick={onParentClick}>
              <Checkbox.Root checked={checked} onCheckedChange={() => void 0}>
                <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
              </Checkbox.Root>
            </div>
          </form>
        );
      }

      const { rerender } = render(<LockedApp checked={false} />);

      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      onParentClick.mockClear();
      // subsequent programmatic update
      act(() => rerender(<LockedApp checked />));
      expect(onParentClick).not.toHaveBeenCalled();

      // the form should still be notified of the change
      expect(onFormChange).toHaveBeenCalledWith(true);
    });

    it('should trigger the ancestor `onClick` for a user click that the controlled parent ignores', () => {
      render(
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
        >
          <div onClick={onParentClick}>
            <Checkbox.Root checked={false} onCheckedChange={() => void 0}>
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.Root>
          </div>
        </form>,
      );

      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'false');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).not.toHaveBeenCalled();
    });

    it('should trigger the ancestor `onClick` once and notify the form when the controlled parent applies `checked` after a timeout', async () => {
      function DelayedApp() {
        const [checked, setChecked] = React.useState(false);
        return (
          <form
            onChange={(event) =>
              onFormChange((event.target as unknown as HTMLInputElement).checked)
            }
          >
            <div onClick={onParentClick}>
              <Checkbox.Root
                checked={checked}
                onCheckedChange={(nextChecked) => {
                  setTimeout(() => setChecked(nextChecked === true));
                }}
              >
                <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
              </Checkbox.Root>
            </div>
          </form>
        );
      }

      render(<DelayedApp />);
      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      await act(() => new Promise((resolve) => setTimeout(resolve)));

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledWith(true);
    });

    it('should trigger the ancestor `onClick` once and notify the form when the controlled parent applies `checked` in a transition', async () => {
      function TransitionApp() {
        const [checked, setChecked] = React.useState(false);
        return (
          <form
            onChange={(event) =>
              onFormChange((event.target as unknown as HTMLInputElement).checked)
            }
          >
            <div onClick={onParentClick}>
              <Checkbox.Root
                checked={checked}
                onCheckedChange={(nextChecked) => {
                  React.startTransition(() => setChecked(nextChecked === true));
                }}
              >
                <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
              </Checkbox.Root>
            </div>
          </form>
        );
      }

      render(<TransitionApp />);
      await act(async () => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledWith(true);
    });

    it('should trigger the ancestor `onClick` once and notify the form when the controlled parent applies a different `checked` state than requested', () => {
      function CoercingApp() {
        const [checked, setChecked] = React.useState<Checkbox.CheckedState>(true);
        return (
          <form
            onChange={(event) =>
              onFormChange((event.target as unknown as HTMLInputElement).checked)
            }
          >
            <div onClick={onParentClick}>
              <Checkbox.Root
                checked={checked}
                onCheckedChange={(nextChecked) =>
                  setChecked(nextChecked === false ? 'indeterminate' : nextChecked)
                }
              >
                <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
              </Checkbox.Root>
            </div>
          </form>
        );
      }

      render(<CoercingApp />);
      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'mixed');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledWith(false);
    });

    it('should not notify the form when propagation is stopped on the trigger and the controlled parent applies `checked` later', async () => {
      function DelayedApp() {
        const [checked, setChecked] = React.useState(false);
        return (
          <form
            onChange={(event) =>
              onFormChange((event.target as unknown as HTMLInputElement).checked)
            }
          >
            <div onClick={onParentClick}>
              <Checkbox.Root
                checked={checked}
                onCheckedChange={(nextChecked) => {
                  setTimeout(() => setChecked(nextChecked === true));
                }}
                onClick={(event) => event.stopPropagation()}
              >
                <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
              </Checkbox.Root>
            </div>
          </form>
        );
      }

      render(<DelayedApp />);
      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));
      await act(() => new Promise((resolve) => setTimeout(resolve)));

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).not.toHaveBeenCalled();
      expect(onFormChange).not.toHaveBeenCalled();
    });

    it('should not notify the form when propagation is stopped on the trigger', () => {
      render(
        <form
          onChange={(event) => onFormChange((event.target as unknown as HTMLInputElement).checked)}
        >
          <div onClick={onParentClick}>
            <Checkbox.Root onClick={(event) => event.stopPropagation()}>
              <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
            </Checkbox.Root>
          </div>
        </form>,
      );

      act(() => fireEvent.click(screen.getByRole(CHECKBOX_ROLE)));

      expect(screen.getByRole(CHECKBOX_ROLE)).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).not.toHaveBeenCalled();
      expect(onFormChange).not.toHaveBeenCalled();
    });
  });
});

describe('Legacy Checkbox', () => {
  describe('given a default Checkbox', () => {
    let rendered: RenderResult;
    let checkbox: HTMLElement;
    let indicator: HTMLElement | null;

    beforeEach(() => {
      rendered = render(<LegacyCheckbox />);
      checkbox = rendered.getByRole(CHECKBOX_ROLE);
      indicator = rendered.queryByTestId(INDICATOR_TEST_ID);
    });

    afterEach(cleanup);

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    describe('when clicking the checkbox', () => {
      beforeEach(async () => {
        fireEvent.click(checkbox);
        indicator = rendered.queryByTestId(INDICATOR_TEST_ID);
      });

      it('should render a visible indicator', () => {
        expect(indicator).toBeVisible();
      });

      describe('and clicking the checkbox again', () => {
        beforeEach(async () => {
          fireEvent.click(checkbox);
        });

        it('should remove the indicator', () => {
          expect(indicator).not.toBeInTheDocument();
        });
      });
    });
  });

  describe('given a disabled Checkbox', () => {
    let rendered: RenderResult;

    beforeEach(() => {
      rendered = render(<LegacyCheckbox disabled />);
    });

    afterEach(cleanup);

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });
  });

  describe('given an uncontrolled `checked` Checkbox', () => {
    let rendered: RenderResult;
    let checkbox: HTMLElement;
    let indicator: HTMLElement | null;
    const onCheckedChange = vi.fn();

    beforeEach(() => {
      rendered = render(<LegacyCheckbox defaultChecked onCheckedChange={onCheckedChange} />);
      checkbox = rendered.getByRole(CHECKBOX_ROLE);
      indicator = rendered.queryByTestId(INDICATOR_TEST_ID);
    });

    afterEach(cleanup);

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    describe('when clicking the checkbox', () => {
      beforeEach(async () => {
        fireEvent.click(checkbox);
      });

      it('should remove the indicator', () => {
        expect(indicator).not.toBeInTheDocument();
      });

      it('should call `onCheckedChange` prop', () => {
        expect(onCheckedChange).toHaveBeenCalled();
      });
    });
  });

  describe('given a controlled `checked` Checkbox', () => {
    let rendered: RenderResult;
    let checkbox: HTMLElement;
    const onCheckedChange = vi.fn();

    beforeEach(() => {
      rendered = render(<LegacyCheckbox checked onCheckedChange={onCheckedChange} />);
      checkbox = rendered.getByRole(CHECKBOX_ROLE);
    });

    afterEach(cleanup);

    describe('when clicking the checkbox', () => {
      beforeEach(() => {
        fireEvent.click(checkbox);
      });

      it('should call `onCheckedChange` prop', () => {
        expect(onCheckedChange).toHaveBeenCalled();
      });
    });
  });

  describe('given an uncontrolled Checkbox in form', () => {
    afterEach(cleanup);

    describe('when clicking the checkbox', () => {
      it('should receive change event with target `defaultChecked` same as the `defaultChecked` prop of Checkbox', () =>
        new Promise((done) => {
          const rendered = render(
            <form
              onChange={(event) => {
                const target = event.target as unknown as HTMLInputElement;
                expect(target.defaultChecked).toBe(true);
              }}
            >
              <LegacyCheckbox defaultChecked />
            </form>,
          );
          const checkbox = rendered.getByRole(CHECKBOX_ROLE);
          fireEvent.click(checkbox);
          rendered.rerender(
            <form
              onChange={(event) => {
                const target = event.target as unknown as HTMLInputElement;
                expect(target.defaultChecked).toBe(false);
                done(null);
              }}
            >
              <LegacyCheckbox defaultChecked={false} />
            </form>,
          );
          fireEvent.click(checkbox);
        }));
    });
  });

  describe('given a controlled Checkbox in a form', () => {
    afterEach(cleanup);

    describe('when clicking the checkbox', () => {
      it('should receive change event with target `defaultChecked` same as initial value of `checked` of Checkbox', () =>
        new Promise((done) => {
          const rendered = render(
            <form
              onChange={(event) => {
                const target = event.target as unknown as HTMLInputElement;
                expect(target.defaultChecked).toBe(true);
              }}
            >
              <LegacyCheckbox checked />
            </form>,
          );
          const checkbox = rendered.getByRole(CHECKBOX_ROLE);
          fireEvent.click(checkbox);
          rendered.rerender(
            <form
              onChange={(event) => {
                const target = event.target as unknown as HTMLInputElement;
                expect(target.defaultChecked).toBe(true);
                done(null);
              }}
            >
              <LegacyCheckbox checked={false} />
            </form>,
          );
          fireEvent.click(checkbox);
        }));
    });
  });
});

function LegacyCheckbox(props: React.ComponentProps<typeof Checkbox.Root>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    // We use the `hidden` attribute to hide the nested input from both sighted users and the
    // accessibility tree. This is perfectly valid so long as users don't override the display of
    // `hidden` in CSS. Unfortunately axe doesn't recognize this, so we get a violation because the
    // input doesn't have a label. This adds an additional `aria-hidden` attribute to the input to
    // get around that.
    // https://developer.paciellogroup.com/blog/2012/05/html5-accessibility-chops-hidden-and-aria-hidden/
    containerRef.current?.querySelector('input')?.setAttribute('aria-hidden', 'true');
  }, []);
  return (
    <div ref={containerRef}>
      <Checkbox.Root aria-label="basic checkbox" {...props}>
        <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
      </Checkbox.Root>
    </div>
  );
}

describe('Checkbox.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Checkbox.Root
        defaultChecked
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Checkbox.Indicator />
      </Checkbox.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Checkbox.Root
        defaultChecked
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <button type="button">
          <Checkbox.Indicator />
        </button>
      </Checkbox.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('BUTTON');
    expect(root).toHaveAttribute('role', 'checkbox');
    expect(root).toHaveAttribute('data-state', 'checked');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Checkbox.unstable_Trigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Checkbox.unstable_Provider defaultChecked>
        <Checkbox.unstable_Trigger
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Checkbox.Indicator />
        </Checkbox.unstable_Trigger>
      </Checkbox.unstable_Provider>,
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
      <Checkbox.unstable_Provider defaultChecked>
        <Checkbox.unstable_Trigger
          asChild
          ref={ref}
          data-testid="trigger"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">
            <Checkbox.Indicator />
          </button>
        </Checkbox.unstable_Trigger>
      </Checkbox.unstable_Provider>,
    );

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('role', 'checkbox');
    expect(trigger).toHaveAttribute('aria-checked', 'true');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Checkbox.Indicator', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Checkbox.Root defaultChecked>
        <Checkbox.Indicator
          ref={ref}
          data-testid="indicator"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Checkbox.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveClass('custom-class');
    // The indicator sets `pointerEvents` itself, so this also proves `style` is
    // merged, not replaced.
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(indicator.style.pointerEvents).toBe('none');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Checkbox.Root defaultChecked>
        <Checkbox.Indicator
          asChild
          ref={ref}
          data-testid="indicator"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </Checkbox.Indicator>
      </Checkbox.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator.tagName).toBe('ARTICLE');
    expect(indicator).toHaveAttribute('data-state', 'checked');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Checkbox.unstable_BubbleInput', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <Checkbox.unstable_Provider defaultChecked>
        <Checkbox.unstable_BubbleInput
          ref={ref}
          data-testid="bubble-input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Checkbox.unstable_Provider>,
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
      <Checkbox.unstable_Provider defaultChecked>
        <Checkbox.unstable_BubbleInput
          asChild
          ref={ref}
          data-testid="bubble-input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <input />
        </Checkbox.unstable_BubbleInput>
      </Checkbox.unstable_Provider>,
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

describe('given a Checkbox outside of a form', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/4339
  it('should mount in a single commit', () => {
    let commitCount = 0;
    render(
      <React.Profiler
        id="checkbox"
        onRender={() => {
          commitCount++;
        }}
      >
        <Checkbox.Root defaultChecked>
          <Checkbox.Indicator />
        </Checkbox.Root>
      </React.Profiler>,
    );
    expect(commitCount).toBe(1);
  });

  it('should match the size of the trigger when it renders a bubble input', () => {
    const offsetWidth = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(16);
    const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(18);
    render(
      <Checkbox.unstable_Provider>
        <Checkbox.unstable_Trigger />
        <Checkbox.unstable_BubbleInput data-testid="bubble-input" />
      </Checkbox.unstable_Provider>,
    );
    const input = screen.getByTestId('bubble-input');
    expect(input.style.width).toBe('16px');
    expect(input.style.height).toBe('18px');
    offsetWidth.mockRestore();
    offsetHeight.mockRestore();
  });
});

describe('given a Checkbox in a disabled fieldset', () => {
  afterEach(cleanup);

  it('should be disabled until the fieldset is enabled', () => {
    const { rerender } = render(
      <fieldset disabled>
        <Checkbox.Root defaultChecked>
          <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
        </Checkbox.Root>
      </fieldset>,
    );
    const checkbox = screen.getByRole(CHECKBOX_ROLE);
    const indicator = screen.getByTestId(INDICATOR_TEST_ID);
    expect(checkbox).toBeDisabled();
    expect(checkbox).toHaveAttribute('data-disabled');
    expect(indicator).toHaveAttribute('data-disabled');
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');

    rerender(
      <fieldset>
        <Checkbox.Root defaultChecked>
          <Checkbox.Indicator data-testid={INDICATOR_TEST_ID} />
        </Checkbox.Root>
      </fieldset>,
    );
    expect(checkbox).toBeEnabled();
    expect(checkbox).not.toHaveAttribute('data-disabled');
    expect(indicator).not.toHaveAttribute('data-disabled');
    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'false');
  });
});
