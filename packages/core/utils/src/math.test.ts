import { describe, expect, it } from 'vitest';
import { addValues, getDecimalCount, multiplyValues } from './math';

describe('getDecimalCount', () => {
  it('counts the digits after the decimal point', () => {
    expect(getDecimalCount(5)).toBe(0);
    expect(getDecimalCount(0.25)).toBe(2);
    expect(getDecimalCount(-1.125)).toBe(3);
  });

  it('supports numbers that are serialized in scientific notation', () => {
    expect(getDecimalCount(1e-7)).toBe(7);
    expect(getDecimalCount(1.5e-7)).toBe(8);
    expect(getDecimalCount(1.5e21)).toBe(0);
  });

  it('returns 0 for numbers that are not finite', () => {
    expect(getDecimalCount(Infinity)).toBe(0);
    expect(getDecimalCount(NaN)).toBe(0);
  });
});

describe('addValues', () => {
  it('adds without floating-point error', () => {
    expect(0.425 - 0.1).not.toBe(0.325);
    expect(addValues(0.425, -0.1)).toBe(0.325);
  });

  it('does not round numbers that are too large for their precision', () => {
    expect(addValues(Number.MAX_SAFE_INTEGER, 0.5)).toBe(Number.MAX_SAFE_INTEGER + 0.5);
  });
});

describe('multiplyValues', () => {
  it('multiplies without floating-point error', () => {
    expect(0.07 * 10).not.toBe(0.7);
    expect(multiplyValues(0.07, 10)).toBe(0.7);
    expect(multiplyValues(3, 0.1)).toBe(0.3);
    expect(multiplyValues(1e-7, 10)).toBe(1e-6);
  });
});
