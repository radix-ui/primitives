import * as React from 'react';
import { getFieldsets, isFieldsetDisabled } from '../dom.js';
import { useFieldsetDisabled as useFieldsetDisabledLegacy } from './use-fieldset-disabled-legacy.js';

const useReactSyncExternalStore: typeof React.useSyncExternalStore | undefined = (React as any)[
  ' useSyncExternalStore '.trim().toString()
];

function useFieldsetDisabledModern(element: Element | null): boolean {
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

  return useReactSyncExternalStore!(
    subscribe,
    () => isFieldsetDisabled(element),
    () => false,
  );
}

/**
 * Returns whether an element is disabled by a `fieldset` it is rendered in.
 *
 * Browsers disable native controls in a disabled `fieldset`, but don't reflect
 * it in their `disabled` property and don't disable other elements at all.
 */
export const useFieldsetDisabled =
  typeof useReactSyncExternalStore === 'function'
    ? useFieldsetDisabledModern
    : useFieldsetDisabledLegacy;
