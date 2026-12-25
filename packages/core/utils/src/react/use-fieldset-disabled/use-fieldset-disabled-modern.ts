import * as React from 'react';
import { getFieldsets, isFieldsetDisabled } from '../../dom.js';

const useSyncExternalStore: typeof React.useSyncExternalStore = (React as any)[
  ' useSyncExternalStore '.trim().toString()
]!;

export function useFieldsetDisabled(element: Element | null): boolean {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const observer = new MutationObserver(onChange);
      for (const fieldset of getFieldsets(element)) {
        observer.observe(fieldset, { attributes: true, attributeFilter: ['disabled'] });
      }
      return () => observer.disconnect();
    },
    [element],
  );

  return useSyncExternalStore!(
    subscribe,
    () => isFieldsetDisabled(element),
    () => false,
  );
}
