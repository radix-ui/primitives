import * as React from 'react';
import { canUseDOM } from '../../can-use-dom.js';
import { toValidId } from '../../dom.js';
import { useUnwrappedLazy } from '../use-unwrapped-lazy.js';

// React warns about layout effects on the server, where they don't run
const useLayoutEffect = canUseDOM ? React.useLayoutEffect : () => {};

interface ElementIdOptions {
  /**
   * The `id` prop of the part.
   */
  id: string | undefined;
  /**
   * The id to use when the part doesn't have one of its own. This has to be
   * passed in because `@radix-ui/react-id` depends on this package.
   */
  generatedId: string;
  asChild: boolean | undefined;
  children: React.ReactNode;
}

/**
 * Returns the id that a part's element ends up with in the DOM, or `undefined`
 * if it won't have one. With `asChild`, an `id` on the child overrides the
 * part's own.
 */
export function useElementId({
  id,
  generatedId,
  asChild,
  children,
}: ElementIdOptions): string | undefined {
  const child = useUnwrappedLazy(asChild ? children : undefined);
  if (React.isValidElement<{ id?: unknown }>(child)) {
    if (Object.prototype.hasOwnProperty.call(child.props, 'id')) {
      return toValidId(child.props.id);
    }
  }
  return toValidId(id) ?? toValidId(generatedId);
}

interface LabelIdOptions extends ElementIdOptions {
  /**
   * The id that is currently used to reference the label.
   */
  labelId: string | undefined;
  setLabelId: React.Dispatch<React.SetStateAction<string | undefined>>;
}

/**
 * Returns the id for a label's element, and keeps `labelId` in sync with it so
 * that the labelled element never references an id that isn't rendered.
 *
 * When several labels are rendered (eg. while one animates out), the last one
 * to mount is referenced until it unmounts.
 */
export function useLabelId({
  labelId,
  setLabelId,
  ...elementIdOptions
}: LabelIdOptions): string | undefined {
  const id = useElementId(elementIdOptions);

  useLayoutEffect(() => {
    if (id === undefined) {
      return undefined;
    }

    setLabelId(id);
    return () => {
      // Another label may have been registered since
      setLabelId((currentId) => (currentId === id ? undefined : currentId));
    };
  }, [id, setLabelId]);

  // Take over when the label that was referenced unmounts before this one
  useLayoutEffect(() => {
    if (id !== undefined && labelId === undefined) {
      setLabelId((currentId) => currentId ?? id);
    }
  }, [id, labelId, setLabelId]);

  return id;
}
