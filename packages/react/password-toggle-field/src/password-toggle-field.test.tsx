import * as React from 'react';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { act, cleanup, render, screen, fireEvent } from '@testing-library/react';
import * as PasswordToggleField from './password-toggle-field';
import { afterEach, describe, it, beforeEach, expect, vi } from 'vitest';
import { userEvent, type UserEvent } from '@testing-library/user-event';

describe('given a default PasswordToggleField', () => {
  let rendered: RenderResult;
  let user: UserEvent;

  afterEach(cleanup);

  beforeEach(() => {
    user = userEvent.setup();
    rendered = render(
      <>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle>
            <PasswordToggleField.Slot visible="Hide" hidden="Show" />
          </PasswordToggleField.Toggle>
        </PasswordToggleField.Root>
      </>,
    );
  });

  afterEach(cleanup);

  it('should have no accessibility violations', async () => {
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  it('should initially be hidden', () => {
    const toggle = screen.getByRole('button', { name: 'Show' });
    expect(toggle.textContent).toBe('Show');
  });

  it('toggles the children when clicked', async () => {
    const toggle = screen.getByRole('button', { name: 'Show' });
    await act(async () => await user.click(toggle));
    expect(toggle.textContent).toBe('Hide');
  });

  it('should initially render input as `type=password`', async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    expect(input.type).toBe('password');
  });

  it('should initially render input as `type=text` when toggled', async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    const toggle = screen.getByRole('button', { name: 'Show' });
    await act(async () => await user.click(toggle));
    expect(input.type).toBe('text');
  });

  it('should re-focus the input after toggling', async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    const toggle = screen.getByRole('button', { name: 'Show' });
    await act(async () => await user.click(toggle));
    expect(document.activeElement).toBe(input);
  });

  it("should restore the input's selection after toggling", async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    const toggle = screen.getByRole('button', { name: 'Show' });
    await act(async () => await user.click(input));
    await act(async () => await user.type(input, 'p'));
    await act(async () => await user.click(toggle));
    // selection should be at the end of the input value
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(1);

    await act(async () => await user.type(input, 'assword'));
    input.selectionStart = 0;
    input.selectionEnd = 4;

    await act(async () => await user.click(toggle));
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(4);
  });
});

describe('given a PasswordToggleField with an Icon', () => {
  let rendered: RenderResult;
  let user: UserEvent;

  afterEach(cleanup);

  beforeEach(() => {
    user = userEvent.setup();
    rendered = render(
      <>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle>
            <PasswordToggleField.Icon
              visible={<EyeOpenIcon data-testid="open" />}
              hidden={<EyeClosedIcon data-testid="closed" />}
            />
          </PasswordToggleField.Toggle>
        </PasswordToggleField.Root>
      </>,
    );
  });

  afterEach(cleanup);

  it('should have no accessibility violations', async () => {
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  it('should initially be hidden', () => {
    const icon = screen.getByTestId('closed');
    expect(icon).toBeVisible();
    expect(screen.queryByTestId('open')).not.toBeInTheDocument();
  });

  it('toggles the icon when clicked', async () => {
    const toggle = screen.getByRole('button', { name: 'Show password' });
    await act(async () => await user.click(toggle));
    expect(screen.getByTestId('open')).toBeVisible();
    expect(screen.queryByTestId('closed')).not.toBeInTheDocument();
  });

  it('should initially render input as `type=password`', async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    expect(input.type).toBe('password');
  });

  it('should initially render input as `type=text` when toggled', async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    await act(async () => await user.click(toggle));
    expect(input.type).toBe('text');
  });

  it('should retain its value when toggled', async () => {
    const input = screen.getByLabelText('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    await act(async () => await user.type(input, 'pass123'));
    await act(async () => await user.click(toggle));
    expect(input).toHaveValue('pass123');
  });
});

describe('given a PasswordToggleField in a form', () => {
  let user: UserEvent;

  afterEach(cleanup);

  beforeEach(() => {
    user = userEvent.setup();
    render(
      <form onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle>
            <PasswordToggleField.Slot visible="Hide" hidden="Show" />
          </PasswordToggleField.Toggle>
        </PasswordToggleField.Root>
        <button>Submit</button>
      </form>,
    );
  });

  afterEach(cleanup);

  it('should reset visibility to hidden after submission', async () => {
    const toggle = screen.getByRole('button', { name: 'Show' });
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    await act(() => user.click(toggle));
    expect(input.type).toBe('text');
    const submitButton = screen.getByText('Submit');
    await act(() => user.click(submitButton));
    expect(input.type).toBe('password');
  });
});

describe('given a PasswordToggleField in a form that is reset', () => {
  afterEach(cleanup);

  it('should reset visibility to hidden', async () => {
    const user = userEvent.setup();
    render(
      <form>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle>
            <PasswordToggleField.Slot visible="Hide" hidden="Show" />
          </PasswordToggleField.Toggle>
        </PasswordToggleField.Root>
        <button type="reset">Reset</button>
      </form>,
    );
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    await act(() => user.click(screen.getByRole('button', { name: 'Show' })));
    expect(input.type).toBe('text');

    await act(() => user.click(screen.getByText('Reset')));
    expect(input.type).toBe('password');
  });

  it('should keep the password visible when the form cancels the reset', async () => {
    const user = userEvent.setup();
    render(
      <form onReset={(event) => event.preventDefault()}>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle>
            <PasswordToggleField.Slot visible="Hide" hidden="Show" />
          </PasswordToggleField.Toggle>
        </PasswordToggleField.Root>
        <button type="reset">Reset</button>
      </form>,
    );
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    await act(() => user.click(screen.getByRole('button', { name: 'Show' })));
    expect(input.type).toBe('text');

    await act(() => user.click(screen.getByText('Reset')));
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    expect(input.type).toBe('text');
  });
});

describe('given two PasswordToggleFields', () => {
  let user: UserEvent;

  afterEach(cleanup);

  beforeEach(() => {
    user = userEvent.setup();
    render(
      <>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle aria-label="Toggle password" />
        </PasswordToggleField.Root>
        <label htmlFor="confirm">Confirm password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="confirm" />
          <PasswordToggleField.Toggle aria-label="Toggle confirm password" />
        </PasswordToggleField.Root>
      </>,
    );
  });

  it("should restore each input's own selection after toggling", async () => {
    const password = screen.getByLabelText<HTMLInputElement>('Password');
    const confirm = screen.getByLabelText<HTMLInputElement>('Confirm password');
    const confirmToggle = screen.getByRole('button', { name: 'Toggle confirm password' });

    await act(async () => await user.click(confirm));
    await act(async () => await user.type(confirm, 'abcdef'));

    await act(async () => await user.click(password));
    await act(async () => await user.type(password, 'secret'));
    password.selectionStart = 0;
    password.selectionEnd = 2;

    await act(async () => await user.click(confirmToggle));
    await act(async () => await new Promise(requestAnimationFrame));

    expect(document.activeElement).toBe(confirm);
    expect(confirm.selectionStart).toBe(6);
    expect(confirm.selectionEnd).toBe(6);
  });
});

describe('given a PasswordToggleField whose toggle pointer press was cancelled', () => {
  let user: UserEvent;

  afterEach(cleanup);

  beforeEach(() => {
    user = userEvent.setup();
    render(
      <>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle aria-label="Toggle password" />
        </PasswordToggleField.Root>
      </>,
    );
  });

  it('should keep focus on the toggle when it is then toggled with the keyboard', async () => {
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    const toggle = screen.getByRole('button', { name: 'Toggle password' });

    fireEvent.pointerDown(toggle);
    fireEvent.pointerCancel(toggle);

    act(() => toggle.focus());
    await act(async () => await user.keyboard('{Enter}'));

    expect(input.type).toBe('text');
    expect(document.activeElement).toBe(toggle);
  });
});

function EyeClosedIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M14.7649 6.07596C14.9991 6.22231 15.0703 6.53079 14.9239 6.76495C14.4849 7.46743 13.9632 8.10645 13.3702 8.66305L14.5712 9.86406C14.7664 10.0593 14.7664 10.3759 14.5712 10.5712C14.3759 10.7664 14.0593 10.7664 13.8641 10.5712L12.6011 9.30817C11.805 9.90283 10.9089 10.3621 9.93375 10.651L10.383 12.3277C10.4544 12.5944 10.2961 12.8685 10.0294 12.94C9.76267 13.0115 9.4885 12.8532 9.41704 12.5865L8.95917 10.8775C8.48743 10.958 8.00036 10.9999 7.50001 10.9999C6.99965 10.9999 6.51257 10.958 6.04082 10.8775L5.58299 12.5864C5.51153 12.8532 5.23737 13.0115 4.97064 12.94C4.7039 12.8686 4.5456 12.5944 4.61706 12.3277L5.06625 10.651C4.09111 10.3621 3.19503 9.90282 2.3989 9.30815L1.1359 10.5712C0.940638 10.7664 0.624058 10.7664 0.428798 10.5712C0.233537 10.3759 0.233537 10.0593 0.428798 9.86405L1.62982 8.66303C1.03682 8.10643 0.515113 7.46742 0.0760677 6.76495C-0.0702867 6.53079 0.000898544 6.22231 0.235065 6.07596C0.469231 5.9296 0.777703 6.00079 0.924058 6.23496C1.40354 7.00213 1.989 7.68057 2.66233 8.2427C2.67315 8.25096 2.6837 8.25972 2.69397 8.26898C4.00897 9.35527 5.65537 9.99991 7.50001 9.99991C10.3078 9.99991 12.6564 8.5063 14.076 6.23495C14.2223 6.00079 14.5308 5.9296 14.7649 6.07596Z"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

function EyeOpenIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M7.5 11C4.80285 11 2.52952 9.62184 1.09622 7.50001C2.52952 5.37816 4.80285 4 7.5 4C10.1971 4 12.4705 5.37816 13.9038 7.50001C12.4705 9.62183 10.1971 11 7.5 11ZM7.5 3C4.30786 3 1.65639 4.70638 0.0760002 7.23501C-0.0253338 7.39715 -0.0253334 7.60288 0.0760014 7.76501C1.65639 10.2936 4.30786 12 7.5 12C10.6921 12 13.3436 10.2936 14.924 7.76501C15.0253 7.60288 15.0253 7.39715 14.924 7.23501C13.3436 4.70638 10.6921 3 7.5 3ZM7.5 9.5C8.60457 9.5 9.5 8.60457 9.5 7.5C9.5 6.39543 8.60457 5.5 7.5 5.5C6.39543 5.5 5.5 6.39543 5.5 7.5C5.5 8.60457 6.39543 9.5 7.5 9.5Z"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

describe('PasswordToggleField.Input', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input
          ref={ref}
          data-testid="input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </PasswordToggleField.Root>,
    );

    const input = screen.getByTestId('input');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input
          asChild
          ref={ref}
          data-testid="input"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <input />
        </PasswordToggleField.Input>
      </PasswordToggleField.Root>,
    );

    const input = screen.getByTestId('input');
    expect(input.tagName).toBe('INPUT');

    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'current-password');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('PasswordToggleField.Toggle', () => {
  afterEach(cleanup);

  it('does not render with the same `id` as the input', () => {
    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input data-testid="input" />
        <PasswordToggleField.Toggle data-testid="toggle">Show</PasswordToggleField.Toggle>
      </PasswordToggleField.Root>,
    );

    const input = screen.getByTestId('input');
    const toggle = screen.getByTestId('toggle');
    expect(input.id).not.toBe('');
    expect(toggle.id).not.toBe(input.id);
    expect(toggle).toHaveAttribute('aria-controls', input.id);
  });

  it('does not render with the same `id` as an input with a custom `id`', () => {
    render(
      <>
        <label htmlFor="password">Password</label>
        <PasswordToggleField.Root>
          <PasswordToggleField.Input id="password" />
          <PasswordToggleField.Toggle data-testid="toggle">Show</PasswordToggleField.Toggle>
        </PasswordToggleField.Root>
      </>,
    );

    const input = screen.getByLabelText('Password');
    const toggle = screen.getByTestId('toggle');
    expect(input.tagName).toBe('INPUT');
    expect(toggle).not.toHaveAttribute('id', 'password');
    expect(document.querySelectorAll('#password')).toHaveLength(1);
    expect(toggle).toHaveAttribute('aria-controls', 'password');
  });

  it('renders a custom `id` passed to the toggle', () => {
    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input data-testid="input" />
        <PasswordToggleField.Toggle data-testid="toggle" id="toggle-id">
          Show
        </PasswordToggleField.Toggle>
      </PasswordToggleField.Root>,
    );

    const toggle = screen.getByTestId('toggle');
    expect(toggle).toHaveAttribute('id', 'toggle-id');
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input />
        <PasswordToggleField.Toggle
          ref={ref}
          data-testid="toggle"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          Show
        </PasswordToggleField.Toggle>
      </PasswordToggleField.Root>,
    );

    const toggle = screen.getByTestId('toggle');
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle).toHaveClass('custom-class');
    expect(toggle.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(toggle);

    // Called alongside the toggle's own click handler, which flips the visibility.
    fireEvent.click(toggle);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input />
        <PasswordToggleField.Toggle
          asChild
          ref={ref}
          data-testid="toggle"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button>Show</button>
        </PasswordToggleField.Toggle>
      </PasswordToggleField.Root>,
    );

    const toggle = screen.getByTestId('toggle');
    expect(toggle.tagName).toBe('BUTTON');

    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveClass('custom-class');
    expect(toggle.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(toggle);

    fireEvent.click(toggle);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('PasswordToggleField.Icon', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<SVGSVGElement>();
    const onClick = vi.fn();

    render(
      <PasswordToggleField.Root>
        <PasswordToggleField.Input />
        <PasswordToggleField.Toggle>
          <PasswordToggleField.Icon
            visible={<svg data-icon="visible" />}
            hidden={<svg data-icon="hidden" />}
            ref={ref}
            data-testid="icon"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </PasswordToggleField.Toggle>
      </PasswordToggleField.Root>,
    );

    const icon = screen.getByTestId('icon');
    // SVG elements keep their lowercase tag name.
    expect(icon.tagName).toBe('svg');
    // The password starts hidden, so the `hidden` icon is the one that renders,
    // and the part's own `aria-hidden` has to land on it.
    expect(icon).toHaveAttribute('data-icon', 'hidden');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveClass('custom-class');
    expect(icon.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(icon);

    fireEvent.click(icon);
    expect(onClick).toHaveBeenCalled();
  });
});
