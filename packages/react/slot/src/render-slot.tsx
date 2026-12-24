import * as React from 'react';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { isLazyComponent, useUnwrappedLazy } from '@radix-ui/utils/react';
import {
  createSlotError,
  createSlottableError,
  getElementRef,
  getSlottableElementFromSlottable,
  isSlottable,
} from './slot-utils.js';
import type { SlotProps, SlottableProps } from './slot-utils.js';
import type { SlotContextValue } from './slot-context.js';

const use: typeof React.use | undefined = (React as any)[' use '.trim().toString()];

/**
 * Finds the element that a slot should render as. When `children` includes a
 * `Slottable`, that is the element it wraps, with the slot's other children
 * placed around the element's own children.
 */
export function useSlottableElement(children: React.ReactNode): {
  children: React.ReactNode;
  hasSlottable: boolean;
  slottableElement: React.ReactElement | null;
} {
  let slottableElement: React.ReactElement | null = null;
  let hasSlottable = false;
  const newChildren: React.ReactNode[] = [];

  const unwrappedChildren = useUnwrappedLazy(children);

  React.Children.forEach(unwrappedChildren, (maybeSlottable) => {
    if (isSlottable(maybeSlottable)) {
      hasSlottable = true;
      const slottable = maybeSlottable;
      let child = 'child' in slottable.props ? slottable.props.child : slottable.props.children;

      // Unwrap to completion — a reference can resolve to another reference
      // (see `useUnwrappedLazy`). Inlined rather than delegated because this
      // callback is neither a component nor a hook, which rules-of-hooks rejects.
      while (isLazyComponent(child) && typeof use === 'function') {
        child = use(child._payload);
      }

      slottableElement = getSlottableElementFromSlottable(slottable, child);
      newChildren.push((slottableElement?.props as any)?.children);
    } else {
      newChildren.push(maybeSlottable);
    }
  });

  if (slottableElement) {
    slottableElement = React.cloneElement(slottableElement, undefined, newChildren);
  } else if (
    // A `Slottable` was found but it didn't resolve to a single element (e.g.
    // it wrapped multiple elements, text, or a render-prop `child` that
    // wasn't an element). Don't fall back to treating the `Slottable` wrapper
    // itself as the slot target — callers throw a descriptive error instead.
    !hasSlottable &&
    React.Children.count(unwrappedChildren) === 1 &&
    React.isValidElement(unwrappedChildren)
  ) {
    slottableElement = unwrappedChildren;
  }

  return {
    children: unwrappedChildren,
    hasSlottable,
    slottableElement,
  };
}

export function useRenderSlot<
  Elem extends Element = HTMLElement,
  Props = React.HTMLAttributes<Elem>,
>(args: {
  //
  ownerName: string;
  ref: React.Ref<Elem>;
  context: SlotContextValue;
  props: React.PropsWithoutRef<SlotProps<Elem, Props>>;
}) {
  const { context, ownerName, props, ref: forwardedRef } = args;
  const {
    //
    unstableMergeProps: mergePropsProp = context,
    children: childrenProp,
    ...slotProps
  } = props;
  const { children, hasSlottable, slottableElement } = useSlottableElement(childrenProp);

  const slottableElementRef = slottableElement ? getElementRef(slottableElement) : undefined;
  const composedRef = useComposedRefs(forwardedRef, slottableElementRef);

  if (!slottableElement) {
    // Empty/falsy children (`null`, `undefined`, `false`, no children, etc.)
    // are valid and render nothing. Anything else is content we couldn't slot
    // onto a single element, which is a usage error, so we fail loudly with a
    // clear message.
    if (children || children === 0) {
      throw new Error(hasSlottable ? createSlottableError(ownerName) : createSlotError(ownerName));
    }
    return children;
  }

  const mergedProps = {
    ...mergePropsProp(slotProps, (slottableElement.props ?? {}) as Record<string, unknown>),
  };

  // do not pass ref to React.Fragment for React 19 compatibility
  if (slottableElement.type !== React.Fragment) {
    mergedProps.ref = forwardedRef ? composedRef : slottableElementRef;
  }

  return React.cloneElement(slottableElement, mergedProps);
}

export function useRenderSlottable(args: { props: SlottableProps }) {
  const { props } = args;
  return 'child' in props ? props.children(props.child) : props.children;
}
