import { describe, expect, it } from 'vitest';
import { wrapArray } from './array';

describe('wrapArray', () => {
  it('rotates the array so the start index is first', () => {
    expect(wrapArray(['a', 'b', 'c', 'd'], 2)).toEqual(['c', 'd', 'a', 'b']);
  });

  it('wraps an index past the end', () => {
    expect(wrapArray(['a', 'b', 'c', 'd'], 6)).toEqual(['c', 'd', 'a', 'b']);
  });

  it('returns a copy when the index is NaN', () => {
    const array = [0, 1, 2];
    expect(wrapArray(array, Number.NaN)).toEqual([0, 1, 2]);
    expect(wrapArray(array, Number.NaN)).not.toBe(array);
  });

  it('returns a copy when the index is not an integer', () => {
    const array = [0, 1, 2];
    expect(wrapArray(array, 1.5)).toEqual([0, 1, 2]);
    expect(wrapArray(array, 1.5)).not.toBe(array);
  });

  it('returns a copy when the index is negative', () => {
    const array = [0, 1, 2];
    expect(wrapArray(array, -1)).toEqual([0, 1, 2]);
    expect(wrapArray(array, -1)).not.toBe(array);
  });
});
