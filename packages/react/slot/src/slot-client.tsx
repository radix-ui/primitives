'use client';
import * as React from 'react';
import type { unstable_MergePropsFunction } from './merge-props.js';
import { useRenderSlot } from './render-slot.js';
import type { SlotProps } from './slot-utils.js';
import { getSlotContext, useSlotContext } from './slot-context.js';

type AnyProps = Record<string, any>;

/* -------------------------------------------------------------------------------------------------
 * SlotProvider
 * -----------------------------------------------------------------------------------------------*/

interface SlotProviderProps {
  children: React.ReactNode;
  unstableMergeProps: unstable_MergePropsFunction<AnyProps, AnyProps, AnyProps>;
}

const SlotProvider: React.FC<SlotProviderProps> = ({ children, unstableMergeProps }) => {
  const SlotContext = getSlotContext();
  return <SlotContext.Provider value={unstableMergeProps}>{children}</SlotContext.Provider>;
};

/* -------------------------------------------------------------------------------------------------
 * ClientSlot
 * -----------------------------------------------------------------------------------------------*/

const ClientSlot = /* @__PURE__ */ React.forwardRef<
  HTMLElement,
  SlotProps<HTMLElement, React.HTMLAttributes<HTMLElement>>
>(function Slot(props, forwardedRef) {
  const context = useSlotContext();
  return useRenderSlot({
    context,
    ownerName: 'Slot',
    props,
    ref: forwardedRef,
  });
});

export { ClientSlot, SlotProvider };
export type { SlotProviderProps };
