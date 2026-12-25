import * as React from 'react';
import { canUseDOM } from '../../can-use-dom.js';
import { getFieldsets, isFieldsetDisabled } from '../../dom.js';

// React warns about layout effects on the server, where they don't run
const useLayoutEffect = canUseDOM ? React.useLayoutEffect : () => {};

/**
 * Fallback for React < 18, which doesn't have `useSyncExternalStore`.
 */
export function useFieldsetDisabled(element: Element | null): boolean {
  const [isDisabled, setIsDisabled] = React.useState(false);

  // Updating while rendering avoids another nested update once `element` is
  // set. React limits how many of those can follow each other across the whole
  // root.
  const isCurrentlyDisabled = isFieldsetDisabled(element);
  if (isCurrentlyDisabled !== isDisabled) {
    setIsDisabled(isCurrentlyDisabled);
  }

  // A `fieldset` that changes in the same commit still has its previous state
  // while rendering, so check again before paint.
  //
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const isDisabledAfterCommit = isFieldsetDisabled(element);
    if (isDisabledAfterCommit !== isDisabled) {
      setIsDisabled(isDisabledAfterCommit);
    }
  });

  // The `fieldset` can also change without re-rendering this component.
  useLayoutEffect(() => {
    const fieldsets = getFieldsets(element);
    if (fieldsets.length === 0) {
      return;
    }

    const observer = new MutationObserver(() => {
      const isDisabledAfterChange = isFieldsetDisabled(element);
      if (isDisabledAfterChange !== isDisabled) {
        setIsDisabled(isDisabledAfterChange);
      }
    });
    for (const fieldset of fieldsets) {
      observer.observe(fieldset, { attributes: true, attributeFilter: ['disabled'] });
    }
    return () => observer.disconnect();
  }, [element, isDisabled]);

  return isDisabled;
}
