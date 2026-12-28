import * as React from 'react';
import { isLazyComponent } from './is-lazy-component.js';

const use: typeof React.use | undefined = (React as any)[' use '.trim().toString()];

/**
 * Unwraps React lazy references until a real element is reached. A reference
 * can resolve to another reference (eg. a Flight chunk whose resolved element
 * still has unresolved dependencies) so unwrapping a single level is not
 * enough. Unlike other hooks, `use` may be called conditionally or in a loop.
 */
export function useUnwrappedLazy(value: React.ReactNode): React.ReactNode {
  let unwrapped = value;
  while (isLazyComponent(unwrapped) && typeof use === 'function') {
    unwrapped = use(unwrapped._payload);
  }
  return unwrapped;
}
