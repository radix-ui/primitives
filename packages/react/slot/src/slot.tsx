// This module intentionally has no `use client` directive. `Slottable` accepts
// a render function, which can't be passed from a Server Component to a client
// component, so both `Slottable` and the part of `Slot` that reads it must be
// able to run on the server. Anything that needs context is in `slot-client`.

import * as React from 'react';
import type { unstable_MergePropsFunction } from './merge-props.js';
import { useRenderSlottable, useSlottableElement } from './render-slot.js';
import { ClientSlot, SlotProvider } from './slot-client.js';
import type { SlotProviderProps } from './slot-client.js';
import { IS_CLIENT_BUILD } from './slot-context.js';
import { createSlottableError, getSlottableIdentifier } from './slot-utils.js';

/* -------------------------------------------------------------------------------------------------
 * Slot
 * -----------------------------------------------------------------------------------------------*/

export type Usable<T> = PromiseLike<T> | React.Context<T>;

type SlotProps<Elem extends Element = HTMLElement, Props = React.HTMLAttributes<Elem>> = Props & {
  children?: React.ReactNode | undefined;
  unstableMergeProps?: unstable_MergePropsFunction | undefined;
};

/**
 * Resolves any `Slottable` on the server, then leaves merging props to the
 * client so that `Slot.Provider` is still honored. Children passed to a client
 * component are rendered first, so `ClientSlot` would only receive the output
 * of a `Slottable` and couldn't tell which element to slot onto.
 */
const ServerSlot: typeof ClientSlot = /* @__PURE__ */ React.forwardRef(
  function Slot(props, forwardedRef) {
    const { children, ...slotProps } = props;
    const { hasSlottable, slottableElement } = useSlottableElement(children);
    if (hasSlottable && !slottableElement) {
      throw new Error(createSlottableError('Slot'));
    }

    return (
      <ClientSlot {...slotProps} ref={forwardedRef}>
        {hasSlottable ? slottableElement : children}
      </ClientSlot>
    );
  },
);

const Slot = IS_CLIENT_BUILD ? ClientSlot : ServerSlot;

/* -------------------------------------------------------------------------------------------------
 * Slottable
 * -----------------------------------------------------------------------------------------------*/

type SlottableChildrenProps = { children: React.ReactNode };
type SlottableRenderFnProps = {
  child: React.ReactNode;
  children: (slottable: React.ReactNode) => React.ReactNode;
};

type SlottableProps = SlottableRenderFnProps | SlottableChildrenProps;
interface SlottableComponent extends React.FC<SlottableProps> {
  __radixId: symbol;
}

const Slottable: SlottableComponent = /* @__PURE__ */ function Slottable(props) {
  return useRenderSlottable({ props });
};
Slottable.__radixId = getSlottableIdentifier();

export {
  Slot,
  Slottable,
  SlotProvider,
  //
  Slot as Root,
  SlotProvider as Provider,
};
export type { SlotProviderProps, SlotProps, SlottableProps };
