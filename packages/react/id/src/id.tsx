import * as React from 'react';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';

// We add spaces and call `.trim().toString()` to prevent bundlers from trying to `import { useId } from 'react';`
const useReactId: typeof React.useId | undefined = (React as any)[' useId '.trim().toString()];
let count = 0;

function useIdModern(deterministicId?: string): string {
  const id = useReactId!();
  return deterministicId || `radix-${id}`;
}

function useIdLegacy(deterministicId?: string): string {
  const [id, setId] = React.useState<string | undefined>(undefined);
  // React versions older than 18 will have client-side ids only.
  useLayoutEffect(() => {
    if (!deterministicId) setId((reactId) => reactId ?? String(count++));
  }, [deterministicId]);
  return deterministicId || (id ? `radix-${id}` : '');
}

/** @deprecated */
const useId: (deterministicId?: string) => string =
  typeof useReactId === 'function' ? useIdModern : useIdLegacy;

export { useId };
