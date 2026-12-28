import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Meter from '../meter';
import type { MeterValueContextValue } from './meter';

function formatPercent(value: number, locale?: string) {
  return locale
    ? value.toLocaleString(locale, { style: 'percent' })
    : `${Math.round(value * 100)}%`;
}

describe('Meter.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Meter.Root
        value={50}
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Meter.Indicator />
      </Meter.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveAttribute('data-radix-meter-root', '');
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
      <Meter.Root
        value={50}
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <Meter.Indicator />
        </article>
      </Meter.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveAttribute('role', 'meter');
    expect(root).toHaveAttribute('aria-valuenow', '50');
    expect(root).toHaveAttribute('data-radix-meter-root', '');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not allow a consumer to override `data-radix-meter-root`', () => {
    render(
      <Meter.Root value={50} data-testid="root" data-radix-meter-root="overridden">
        <Meter.Indicator />
      </Meter.Root>,
    );

    expect(screen.getByTestId('root')).toHaveAttribute('data-radix-meter-root', '');
  });

  it('sets the correct aria attributes', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Label>Battery Level</Meter.Label>
        <Meter.Track>
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', '30');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '100');
    expect(meter).toHaveAttribute('aria-valuetext', formatPercent(0.3));
    expect(meter.getAttribute('aria-labelledby')).toBe(
      screen.getByText('Battery Level').getAttribute('id'),
    );
  });

  it('defaults aria-valuetext to the localized formatted value, matching Meter.Value', () => {
    const expected = formatPercent(0.3, 'de-DE');

    render(
      <Meter.Root value={30} locale="de-DE">
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuetext', expected);
    expect(meter.getAttribute('aria-valuetext')).toBe(screen.getByTestId('value').textContent);
  });

  it('rounds the default aria-valuetext like the displayed value', () => {
    const expected = formatPercent(0.33333);

    render(
      <Meter.Root value={33.333}>
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuetext', expected);
    expect(meter.getAttribute('aria-valuetext')).toBe(screen.getByTestId('value').textContent);
  });

  it('refreshes aria-valuenow, aria-valuetext, the value text, and the indicator when value changes', () => {
    const { rerender } = render(
      <Meter.Root value={50}>
        <Meter.Value data-testid="value" />
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    const value = screen.getByTestId('value');
    const indicator = screen.getByTestId('indicator');

    expect(meter).toHaveAttribute('aria-valuenow', '50');
    expect(meter).toHaveAttribute('aria-valuetext', formatPercent(0.5));
    expect(value.textContent).toBe(formatPercent(0.5));
    expect(indicator.style.width).toBe('50%');

    rerender(
      <Meter.Root value={77}>
        <Meter.Value data-testid="value" />
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    );

    expect(meter).toHaveAttribute('aria-valuenow', '77');
    expect(meter).toHaveAttribute('aria-valuetext', formatPercent(0.77));
    expect(value.textContent).toBe(formatPercent(0.77));
    expect(indicator.style.width).toBe('77%');
  });

  it('uses getAriaValueText and receives the formatted and raw value', () => {
    const formatted = formatPercent(0.3);
    const getAriaValueText = vi.fn(
      (formattedValue: string, value: number) => `${value} of 100 (${formattedValue})`,
    );

    render(
      <Meter.Root value={30} getAriaValueText={getAriaValueText}>
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    expect(getAriaValueText).toHaveBeenCalledWith(formatted, 30);
    expect(meter).toHaveAttribute('aria-valuetext', `30 of 100 (${formatted})`);
    expect(screen.getByTestId('value').textContent).toBe(formatted);
  });

  it('formats the value as its position within a custom range and keeps the indicator in sync', () => {
    render(
      <Meter.Root value={0.5} min={0} max={1}>
        <Meter.Value data-testid="value" />
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', '0.5');
    expect(meter).toHaveAttribute('aria-valuetext', formatPercent(0.5));
    expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.5));
    expect(screen.getByTestId('indicator').style.width).toBe('50%');
  });

  it('formats the value relative to a non-zero min', () => {
    render(
      <Meter.Root value={30} min={20} max={40}>
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', formatPercent(0.5));
    expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.5));
  });

  it('keeps range attributes, formatted text, and the indicator synchronized on rerender', () => {
    const { rerender } = render(
      <Meter.Root value={20} min={10} max={30}>
        <Meter.Value data-testid="value" />
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    );

    const meter = screen.getByRole('meter');
    const value = screen.getByTestId('value');
    const indicator = screen.getByTestId('indicator');

    expect(meter).toHaveAttribute('aria-valuemin', '10');
    expect(meter).toHaveAttribute('aria-valuemax', '30');
    expect(meter).toHaveAttribute('aria-valuenow', '20');
    expect(meter).toHaveAttribute('aria-valuetext', formatPercent(0.5));
    expect(value).toHaveTextContent(formatPercent(0.5));
    expect(indicator.style.width).toBe('50%');

    rerender(
      <Meter.Root value={50} min={20} max={60}>
        <Meter.Value data-testid="value" />
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    );

    expect(meter).toHaveAttribute('aria-valuemin', '20');
    expect(meter).toHaveAttribute('aria-valuemax', '60');
    expect(meter).toHaveAttribute('aria-valuenow', '50');
    expect(meter).toHaveAttribute('aria-valuetext', formatPercent(0.75));
    expect(value).toHaveTextContent(formatPercent(0.75));
    expect(indicator.style.width).toBe('75%');
  });

  it.each([
    { label: 'exceeds max', value: 150, expectedValue: '100' },
    { label: 'is below min', value: -10, expectedValue: '0' },
    { label: 'is NaN', value: Number.NaN, expectedValue: '0' },
  ])(
    'uses the nearest valid value and logs an error when the value $label',
    ({ value, expectedValue }) => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      render(
        <Meter.Root value={value}>
          <Meter.Value data-testid="value" />
          <Meter.Track>
            <Meter.Indicator data-testid="indicator" />
          </Meter.Track>
        </Meter.Root>,
      );

      const meter = screen.getByRole('meter');
      expect(meter).toHaveAttribute('aria-valuenow', expectedValue);
      expect(meter).toHaveAttribute('data-value', expectedValue);
      expect(meter).toHaveAttribute('aria-valuetext', `${expectedValue}%`);
      expect(screen.getByTestId('value')).toHaveTextContent(`${expectedValue}%`);
      expect(screen.getByTestId('indicator')).toHaveAttribute('data-value', expectedValue);
      expect(screen.getByTestId('indicator').style.width).toBe(`${expectedValue}%`);
      expect(errorSpy).toHaveBeenCalledWith(
        `Invalid prop \`value\` of value \`${value}\` supplied to \`Meter\`. The \`value\` prop must be a number between \`min\` (0) and \`max\` (100).`,
      );
      errorSpy.mockRestore();
    },
  );

  it('validates the value against a custom min', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { rerender } = render(<Meter.Root value={-10} min={-20} max={20} />);
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', '-10');
    expect(errorSpy).not.toHaveBeenCalled();

    rerender(<Meter.Root value={5} min={10} max={20} />);
    expect(meter).toHaveAttribute('aria-valuenow', '10');
    expect(meter).toHaveAttribute('aria-valuetext', '0%');
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('falls back to the default range and logs an error when min equals max', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<Meter.Root value={5} min={5} max={5} />);

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '100');
    expect(meter).toHaveAttribute('aria-valuenow', '5');
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('passes the nearest valid value to getAriaValueText when the value is invalid', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const getAriaValueText = vi.fn(() => 'unknown');

    render(<Meter.Root value={150} getAriaValueText={getAriaValueText} />);

    expect(getAriaValueText).toHaveBeenLastCalledWith('100%', 100);
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', 'unknown');
    errorSpy.mockRestore();
  });

  it('only renders the children it is given', () => {
    render(
      <Meter.Root value={50} data-testid="root">
        <Meter.Track />
      </Meter.Root>,
    );

    expect(screen.getByTestId('root').childNodes).toHaveLength(1);
  });

  it('does not use `Intl` without a format or locale', () => {
    const numberFormatSpy = vi.spyOn(Intl, 'NumberFormat');

    render(
      <Meter.Root value={30}>
        <Meter.Value />
      </Meter.Root>,
    );

    expect(numberFormatSpy).not.toHaveBeenCalled();
    numberFormatSpy.mockRestore();
  });

  it('formats the value with the format prop', () => {
    const format: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: 'USD',
    };
    const formatValue = (value: number) => new Intl.NumberFormat(undefined, format).format(value);

    render(
      <Meter.Root value={30} format={format}>
        <Meter.Value data-testid="value" />
        <Meter.Track>
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>,
    );

    expect(screen.getByTestId('value').textContent).toBe(formatValue(30));
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', formatValue(30));
  });

  it('sets the locale when formatting the value', () => {
    const expectedValue = new Intl.NumberFormat('de-DE').format(86.49);

    render(
      <Meter.Root
        value={86.49}
        format={{
          style: 'decimal',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }}
        locale="de-DE"
      >
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    expect(screen.getByTestId('value').textContent).toBe(expectedValue);
  });
});

describe('Meter.Track', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Meter.Root value={50}>
        <Meter.Track
          ref={ref}
          data-testid="track"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>,
    );

    const track = screen.getByTestId('track');
    expect(track).toHaveAttribute('data-radix-meter-track', '');
    expect(track).toHaveClass('custom-class');
    expect(track.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(track);

    fireEvent.click(track);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Meter.Root value={50}>
        <Meter.Track
          asChild
          ref={ref}
          data-testid="track"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>
            <Meter.Indicator />
          </article>
        </Meter.Track>
      </Meter.Root>,
    );

    const track = screen.getByTestId('track');
    expect(track.tagName).toBe('ARTICLE');
    expect(track).toHaveAttribute('data-radix-meter-track', '');
    expect(track).toHaveClass('custom-class');
    expect(track.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(track);

    fireEvent.click(track);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not allow a consumer to override `data-radix-meter-track`', () => {
    render(
      <Meter.Root value={50}>
        <Meter.Track data-testid="track" data-radix-meter-track="overridden">
          <Meter.Indicator />
        </Meter.Track>
      </Meter.Root>,
    );

    expect(screen.getByTestId('track')).toHaveAttribute('data-radix-meter-track', '');
  });
});

describe('Meter.Indicator', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Meter.Root value={50}>
        <Meter.Indicator
          ref={ref}
          data-testid="indicator"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Meter.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('data-radix-meter-indicator', '');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Meter.Root value={50}>
        <Meter.Indicator
          asChild
          ref={ref}
          data-testid="indicator"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article />
        </Meter.Indicator>
      </Meter.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator.tagName).toBe('ARTICLE');
    expect(indicator).toHaveAttribute('data-value', '50');
    expect(indicator).toHaveAttribute('data-radix-meter-indicator', '');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('does not allow a consumer to override `data-radix-meter-indicator`', () => {
    render(
      <Meter.Root value={50}>
        <Meter.Indicator data-testid="indicator" data-radix-meter-indicator="overridden" />
      </Meter.Root>,
    );

    expect(screen.getByTestId('indicator')).toHaveAttribute('data-radix-meter-indicator', '');
  });

  it('is sized by its position within the range inside a track', () => {
    render(
      <Meter.Root value={30} min={20} max={40}>
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" />
        </Meter.Track>
      </Meter.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator.style.width).toBe('50%');
    expect(indicator).toHaveAttribute('data-value', '30');
    expect(indicator).toHaveAttribute('data-min', '20');
    expect(indicator).toHaveAttribute('data-max', '40');
  });

  it('allows overriding its size inside a track', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Track>
          <Meter.Indicator data-testid="indicator" style={{ width: '100%' }} />
        </Meter.Track>
      </Meter.Root>,
    );

    expect(screen.getByTestId('indicator').style.width).toBe('100%');
  });

  it('is not sized outside of a track', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Indicator data-testid="indicator" style={{ transform: 'translateX(-70%)' }} />
      </Meter.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator.style.width).toBe('');
    expect(indicator.style.height).toBe('');
    expect(indicator.style.transform).toBe('translateX(-70%)');
  });
});

describe('Meter.Value', () => {
  afterEach(cleanup);

  it('renders the value when children is not provided', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.3));
  });

  it('renders a formatted value when a format is provided', () => {
    const format: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: 'USD',
    };

    render(
      <Meter.Root value={30} format={format}>
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    expect(screen.getByTestId('value').textContent).toBe(
      new Intl.NumberFormat(undefined, format).format(30),
    );
  });

  it('accepts children as a function', () => {
    const childrenSpy = vi.fn<(context: MeterValueContextValue) => React.ReactNode>();
    const format: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: 'USD',
    };

    render(
      <Meter.Root value={30} format={format}>
        <Meter.Value>{childrenSpy}</Meter.Value>
      </Meter.Root>,
    );

    expect(childrenSpy.mock.lastCall?.[0]).toEqual({
      formattedValue: new Intl.NumberFormat(undefined, format).format(30),
      value: 30,
    });
  });

  it('passes updated arguments to children when value changes', () => {
    const childrenSpy = vi.fn<(context: MeterValueContextValue) => React.ReactNode>();
    const { rerender } = render(
      <Meter.Root value={30}>
        <Meter.Value>{childrenSpy}</Meter.Value>
      </Meter.Root>,
    );

    expect(childrenSpy.mock.lastCall?.[0]).toEqual({
      formattedValue: formatPercent(0.3),
      value: 30,
    });

    rerender(
      <Meter.Root value={60}>
        <Meter.Value>{childrenSpy}</Meter.Value>
      </Meter.Root>,
    );

    expect(childrenSpy.mock.lastCall?.[0]).toEqual({
      formattedValue: formatPercent(0.6),
      value: 60,
    });
  });

  it('accepts a `render` prop', () => {
    const renderSpy = vi.fn(
      ({ props }: { context: MeterValueContextValue; props: React.ComponentProps<'span'> }) => (
        <span {...props} data-testid="value" />
      ),
    );
    const format: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: 'USD',
    };

    render(
      <Meter.Root value={30} format={format}>
        <Meter.Value render={renderSpy} />
      </Meter.Root>,
    );

    expect(renderSpy.mock.lastCall?.[0].context).toEqual({
      formattedValue: new Intl.NumberFormat(undefined, format).format(30),
      value: 30,
    });
    expect(screen.getByTestId('value').tagName).toBe('SPAN');
  });

  it('spreads `render` props onto the element returned by `render`', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Meter.Root value={30}>
        <Meter.Value
          ref={ref}
          data-testid="value"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
          render={({ props }) => <strong {...props} />}
        />
      </Meter.Root>,
    );

    const value = screen.getByTestId('value');
    expect(value.tagName).toBe('STRONG');
    expect(value).toHaveAttribute('aria-hidden', 'true');
    expect(value).toHaveAttribute('data-radix-meter-value', '');
    expect(value).toHaveClass('custom-class');
    expect(value.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(value);

    fireEvent.click(value);
    expect(onClick).toHaveBeenCalled();
  });

  it('passes updated arguments to the `render` prop when value changes', () => {
    const renderSpy = vi.fn(
      ({
        context,
        props,
      }: {
        context: MeterValueContextValue;
        props: React.ComponentProps<'span'>;
      }) => <span {...props}>{context.formattedValue}</span>,
    );
    const { rerender } = render(
      <Meter.Root value={30}>
        <Meter.Value data-testid="value" render={renderSpy} />
      </Meter.Root>,
    );

    expect(renderSpy.mock.lastCall?.[0].context).toEqual({
      formattedValue: formatPercent(0.3),
      value: 30,
    });
    expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.3));

    rerender(
      <Meter.Root value={60}>
        <Meter.Value data-testid="value" render={renderSpy} />
      </Meter.Root>,
    );

    expect(renderSpy.mock.lastCall?.[0].context).toEqual({
      formattedValue: formatPercent(0.6),
      value: 60,
    });
    expect(screen.getByTestId('value').textContent).toBe(formatPercent(0.6));
  });

  it('does not allow a consumer to override `data-radix-meter-value` when using `render`', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Value
          data-testid="value"
          data-radix-meter-value="overridden"
          render={({ props }) => <span {...props} />}
        />
      </Meter.Root>,
    );

    expect(screen.getByTestId('value')).toHaveAttribute('data-radix-meter-value', '');
  });

  it('hides the value from assistive technology', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Value data-testid="value" />
      </Meter.Root>,
    );

    expect(screen.getByTestId('value')).toHaveAttribute('aria-hidden', 'true');
  });

  it('does not allow a consumer to override `data-radix-meter-value`', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Value data-testid="value" data-radix-meter-value="overridden" />
      </Meter.Root>,
    );

    expect(screen.getByTestId('value')).toHaveAttribute('data-radix-meter-value', '');
  });
});

describe('useMeterValue', () => {
  afterEach(cleanup);

  it('returns the formatted and raw value inside Meter.Value', () => {
    function ValueReader() {
      const { formattedValue, value } = Meter.useMeterValue('ValueReader');
      return (
        <span data-testid="reader">
          {formattedValue}:{value}
        </span>
      );
    }

    render(
      <Meter.Root value={30}>
        <Meter.Value>
          <ValueReader />
        </Meter.Value>
      </Meter.Root>,
    );

    expect(screen.getByTestId('reader')).toHaveTextContent(`${formatPercent(0.3)}:30`);
  });

  it('returns a formatted value when a format is provided', () => {
    const format: Intl.NumberFormatOptions = {
      style: 'currency',
      currency: 'USD',
    };

    function ValueReader() {
      const { formattedValue, value } = Meter.useMeterValue('ValueReader');
      return (
        <span data-testid="reader">
          {formattedValue}:{value}
        </span>
      );
    }

    render(
      <Meter.Root value={30} format={format}>
        <Meter.Value>
          <ValueReader />
        </Meter.Value>
      </Meter.Root>,
    );

    expect(screen.getByTestId('reader')).toHaveTextContent(
      `${new Intl.NumberFormat(undefined, format).format(30)}:30`,
    );
  });

  it('updates when the meter value changes', () => {
    function ValueReader() {
      const { formattedValue, value } = Meter.useMeterValue('ValueReader');
      return (
        <span data-testid="reader">
          {formattedValue}:{value}
        </span>
      );
    }

    const { rerender } = render(
      <Meter.Root value={30}>
        <Meter.Value>
          <ValueReader />
        </Meter.Value>
      </Meter.Root>,
    );

    expect(screen.getByTestId('reader')).toHaveTextContent(`${formatPercent(0.3)}:30`);

    rerender(
      <Meter.Root value={60}>
        <Meter.Value>
          <ValueReader />
        </Meter.Value>
      </Meter.Root>,
    );

    expect(screen.getByTestId('reader')).toHaveTextContent(`${formatPercent(0.6)}:60`);
  });

  it('returns the formatted and raw value inside a `render` prop', () => {
    function ValueReader() {
      const { formattedValue, value } = Meter.useMeterValue('ValueReader');
      return (
        <span data-testid="reader">
          {formattedValue}:{value}
        </span>
      );
    }

    render(
      <Meter.Root value={30}>
        <Meter.Value render={() => <ValueReader />} />
      </Meter.Root>,
    );

    expect(screen.getByTestId('reader')).toHaveTextContent(`${formatPercent(0.3)}:30`);
  });

  it('throws a descriptive error when used outside Meter.Value', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function ValueReader() {
      Meter.useMeterValue('ValueReader');
      return null;
    }

    try {
      expect(() =>
        render(
          <Meter.Root value={30}>
            <ValueReader />
          </Meter.Root>,
        ),
      ).toThrow('`ValueReader` must be used within `MeterValue`');
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('Meter.Label', () => {
  afterEach(cleanup);

  it('updates and clears the meter label association', () => {
    function App() {
      const [labelId, setLabelId] = React.useState('label-a');
      const [showLabel, setShowLabel] = React.useState(true);

      return (
        <>
          <Meter.Root value={50}>
            {showLabel ? <Meter.Label id={labelId}>Battery level</Meter.Label> : null}
          </Meter.Root>
          <button onClick={() => setLabelId('label-b')}>Change id</button>
          <button onClick={() => setShowLabel(false)}>Remove label</button>
        </>
      );
    }

    render(<App />);

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-labelledby', 'label-a');

    fireEvent.click(screen.getByRole('button', { name: 'Change id' }));
    expect(meter).toHaveAttribute('aria-labelledby', 'label-b');

    fireEvent.click(screen.getByRole('button', { name: 'Remove label' }));
    expect(meter).not.toHaveAttribute('aria-labelledby');
  });

  it('references the remaining label when the newer of two unmounts', () => {
    const { rerender } = render(
      <Meter.Root value={50}>
        <Meter.Label key="a" id="label-a" />
        <Meter.Label key="b" id="label-b" />
      </Meter.Root>,
    );
    expect(screen.getByRole('meter')).toHaveAttribute('aria-labelledby', 'label-b');

    rerender(
      <Meter.Root value={50}>
        <Meter.Label key="a" id="label-a" />
      </Meter.Root>,
    );
    expect(screen.getByRole('meter')).toHaveAttribute('aria-labelledby', 'label-a');
  });

  it('throws a descriptive error when rendered outside Meter.Root', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() => render(<Meter.Label />)).toThrow('`MeterLabel` must be used within `Meter`');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('labels the meter with the id of the asChild element', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Label asChild>
          <span id="custom">Battery</span>
        </Meter.Label>
      </Meter.Root>,
    );

    expect(screen.getByText('Battery')).toHaveAttribute('id', 'custom');
    expect(screen.getByRole('meter')).toHaveAttribute('aria-labelledby', 'custom');
  });

  it('does not reference a missing id when the asChild element removes it', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Label asChild>
          <span id="">Battery</span>
        </Meter.Label>
      </Meter.Root>,
    );

    expect(screen.getByText('Battery')).toHaveAttribute('id', '');
    expect(screen.getByRole('meter')).not.toHaveAttribute('aria-labelledby');
  });

  it('does not allow a consumer to override `data-radix-meter-label`', () => {
    render(
      <Meter.Root value={30}>
        <Meter.Label data-testid="label" data-radix-meter-label="overridden">
          Battery
        </Meter.Label>
      </Meter.Root>,
    );

    expect(screen.getByTestId('label')).toHaveAttribute('data-radix-meter-label', '');
  });
});
