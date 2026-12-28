import { describe, expect, it } from 'vitest';
import { concatAriaDescribedby } from './aria';

describe('concatAriaDescribedby', () => {
  it('joins unique ids and ignores empty values', () => {
    expect(concatAriaDescribedby('one two', undefined, 'two three', null, 1)).toBe('one two three');
  });

  it('returns undefined when there are no ids', () => {
    expect(concatAriaDescribedby(undefined, '', '   ')).toBeUndefined();
  });
});
