import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as NumberField from '../unstable/number-field';

// The platform is only detected once, when its module is first imported
vi.hoisted(() => {
  Object.defineProperty(navigator, 'platform', { value: 'iPhone', configurable: true });
});

// Neither the numeric nor the decimal keyboard on iOS has a minus key
describe('NumberField on iOS', () => {
  afterEach(cleanup);

  it('uses the decimal keyboard if the value cannot be negative', () => {
    render(
      <NumberField.Root min={0}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('inputmode', 'decimal');
  });

  it('uses the text keyboard if there is no minimum', () => {
    render(
      <NumberField.Root>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('inputmode', 'text');
  });

  it('uses the text keyboard if the minimum is negative', () => {
    render(
      <NumberField.Root min={-10}>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('inputmode', 'text');
  });

  it('uses the text keyboard if a negative value can be typed below the minimum', () => {
    render(
      <NumberField.Root min={0} allowOutOfRange>
        <NumberField.Input />
      </NumberField.Root>,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('inputmode', 'text');
  });
});
