import * as React from 'react';
import { useFieldsetDisabled as useFieldsetDisabledLegacy } from './use-fieldset-disabled/use-fieldset-disabled-legacy.js';
import { useFieldsetDisabled as useFieldsetDisabledModern } from './use-fieldset-disabled/use-fieldset-disabled-modern.js';

const useReactSyncExternalStore: typeof React.useSyncExternalStore | undefined = (React as any)[
  ' useSyncExternalStore '.trim().toString()
];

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
