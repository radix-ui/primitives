import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { formatRangeValue, isValueInRange, resolveRange } from './range';

describe('resolveRange', () => {
  let consoleErrorMock: MockInstance;

  beforeEach(() => {
    consoleErrorMock = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorMock.mockRestore();
  });

  it('defaults to a range from 0 to 100', () => {
    expect(resolveRange(undefined, undefined, 'Test')).toEqual({ min: 0, max: 100 });
    expect(consoleErrorMock).not.toHaveBeenCalled();
  });

  it('returns a valid range as it is', () => {
    expect(resolveRange(20, 40, 'Test')).toEqual({ min: 20, max: 40 });
    expect(resolveRange(-20, 0, 'Test')).toEqual({ min: -20, max: 0 });
    expect(resolveRange(20, undefined, 'Test')).toEqual({ min: 20, max: 100 });
    expect(resolveRange(undefined, 40, 'Test')).toEqual({ min: 0, max: 40 });
    expect(consoleErrorMock).not.toHaveBeenCalled();
  });

  it('falls back to the default max when it is not greater than 0', () => {
    expect(resolveRange(undefined, 0, 'Test')).toEqual({ min: 0, max: 100 });
    expect(consoleErrorMock).toHaveBeenLastCalledWith(
      'Invalid prop `max` of value `0` supplied to `Test`. Only numbers greater than 0 are valid max values. Defaulting to `100`.',
    );
  });

  it('falls back to the default range when max is not greater than min', () => {
    expect(resolveRange(50, 50, 'Test')).toEqual({ min: 0, max: 100 });
    expect(consoleErrorMock).toHaveBeenLastCalledWith(
      'Invalid prop `max` of value `50` supplied to `Test`. Only numbers greater than 50 are valid max values. Defaulting to `100` and `min` to `0`.',
    );
  });

  it('falls back to the default range when min is not less than the default max', () => {
    expect(resolveRange(100, undefined, 'Test')).toEqual({ min: 0, max: 100 });
    expect(consoleErrorMock).toHaveBeenCalledTimes(1);
    expect(consoleErrorMock.mock.lastCall?.[0]).toContain('Invalid prop `min` of value `100`');
  });

  it('falls back to the default min when it is not finite', () => {
    expect(resolveRange(Number.NaN, 40, 'Test')).toEqual({ min: 0, max: 40 });
    expect(resolveRange(-Infinity, 40, 'Test')).toEqual({ min: 0, max: 40 });
    expect(consoleErrorMock).toHaveBeenCalledTimes(2);
  });
});

describe('isValueInRange', () => {
  it('includes both ends of the range', () => {
    expect(isValueInRange(20, 20, 40)).toBe(true);
    expect(isValueInRange(40, 20, 40)).toBe(true);
  });

  it('excludes anything else', () => {
    expect(isValueInRange(19, 20, 40)).toBe(false);
    expect(isValueInRange(41, 20, 40)).toBe(false);
    expect(isValueInRange(Number.NaN, 20, 40)).toBe(false);
    expect(isValueInRange(null, -10, 40)).toBe(false);
    expect(isValueInRange('30', 20, 40)).toBe(false);
  });
});

describe('formatRangeValue', () => {
  it('formats the position within the range as a rounded percentage', () => {
    expect(formatRangeValue(30, { min: 20, max: 40, format: undefined, locale: undefined })).toBe(
      '50%',
    );
    expect(formatRangeValue(1, { min: 0, max: 3, format: undefined, locale: undefined })).toBe(
      '33%',
    );
  });

  it('does not use `Intl` without a format or locale', () => {
    const numberFormatSpy = vi.spyOn(Intl, 'NumberFormat');
    formatRangeValue(30, { min: 0, max: 100, format: undefined, locale: undefined });
    expect(numberFormatSpy).not.toHaveBeenCalled();
    numberFormatSpy.mockRestore();
  });

  it('localizes the percentage when there is a locale', () => {
    expect(formatRangeValue(30, { min: 0, max: 100, format: undefined, locale: 'de-DE' })).toBe(
      new Intl.NumberFormat('de-DE', { style: 'percent' }).format(0.3),
    );
  });

  it('formats the value itself when there is a format', () => {
    const format: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' };
    expect(formatRangeValue(30, { min: 0, max: 60, format, locale: 'en-US' })).toBe('$30.00');
  });
});
