import * as React from 'react';
import { isPromiseLike } from './type-checking.js';

export { useFieldsetDisabled } from './react/use-fieldset-disabled.js';

const use: typeof React.use | undefined = (React as any)[' use '.trim().toString()];

const REACT_LAZY_TYPE = Symbol.for('react.lazy');

export interface LazyReactElement extends React.ReactElement {
  $$typeof: typeof REACT_LAZY_TYPE;
  _payload: PromiseLike<Exclude<React.ReactNode, PromiseLike<any>>>;
}

export function isLazyComponent(element: React.ReactNode): element is LazyReactElement {
  return (
    element != null &&
    typeof element === 'object' &&
    '$$typeof' in element &&
    element.$$typeof === REACT_LAZY_TYPE &&
    '_payload' in element &&
    isPromiseLike(element._payload)
  );
}

export function whenMouse<E>(handler: React.PointerEventHandler<E>): React.PointerEventHandler<E> {
  return (event) => (event.pointerType === 'mouse' ? handler(event) : undefined);
}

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
