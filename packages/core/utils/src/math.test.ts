import { describe, expect, it } from 'vitest';
import { linearScale, valueToPercent } from './math';

describe('valueToPercent', () => {
  it('returns the position of the value within the range', () => {
    expect(valueToPercent(24, 0, 100)).toBe(24);
    expect(valueToPercent(30, 20, 40)).toBe(50);
    expect(valueToPercent(0, -10, 10)).toBe(50);
  });

  it('clamps values outside of the range', () => {
    expect(valueToPercent(-5, 0, 10)).toBe(0);
    expect(valueToPercent(15, 0, 10)).toBe(100);
    expect(valueToPercent(-Infinity, 0, 10)).toBe(0);
    expect(valueToPercent(Infinity, 0, 10)).toBe(100);
  });

  it('returns 0 when the value is NaN', () => {
    expect(valueToPercent(Number.NaN, 0, 100)).toBe(0);
  });

  it('returns a finite percentage when min equals max', () => {
    expect(valueToPercent(4, 5, 5)).toBe(0);
    expect(valueToPercent(5, 5, 5)).toBe(0);
    expect(valueToPercent(6, 5, 5)).toBe(100);
  });
});

describe('linearScale', () => {
  it('maps a value from the input range to the output range', () => {
    expect(linearScale([0, 10], [0, 100])(5)).toBe(50);
    expect(linearScale([10, 20], [100, 200])(15)).toBe(150);
  });

  it('supports inverted ranges', () => {
    expect(linearScale([0, 10], [100, 0])(2)).toBe(80);
    expect(linearScale([10, 0], [0, 100])(2)).toBe(80);
  });

  it('extrapolates values outside of the input range', () => {
    expect(linearScale([0, 10], [0, 100])(-1)).toBe(-10);
    expect(linearScale([0, 10], [0, 100])(11)).toBe(110);
  });

  it('returns the start of the output range when either range is empty', () => {
    expect(linearScale([5, 5], [10, 20])(7)).toBe(10);
    expect(linearScale([0, 10], [20, 20])(7)).toBe(20);
  });
});
