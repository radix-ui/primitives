import * as React from 'react';
import { composeEventHandlers } from '@radix-ui/utils/dom';
import { createContextScope } from '@radix-ui/react-context';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { Primitive } from '@radix-ui/react-primitive';
import { Presence } from '@radix-ui/react-presence';
import { useId } from '@radix-ui/utils/react/use-id';

import type { Scope } from '@radix-ui/react-context';

/* -------------------------------------------------------------------------------------------------
 * Collapsible
 * -----------------------------------------------------------------------------------------------*/

const COLLAPSIBLE_NAME = 'Collapsible';

type ScopedProps<P> = P & { __scopeCollapsible?: Scope | undefined };
const [createCollapsibleContext, createCollapsibleScope] = createContextScope(COLLAPSIBLE_NAME);

type CollapsibleContextValue = {
  contentId: string;
  disabled?: boolean | undefined;
  open: boolean;
  onOpenToggle(): void;
};

const [CollapsibleProvider, useCollapsibleContext] =
  createCollapsibleContext<CollapsibleContextValue>(COLLAPSIBLE_NAME);

type CollapsibleElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface CollapsibleProps extends PrimitiveDivProps {
  defaultOpen?: boolean | undefined;
  open?: boolean | undefined;
  disabled?: boolean | undefined;
  onOpenChange?: { bivarianceHack(open: boolean): void }['bivarianceHack'] | undefined;
}

const Collapsible = /* @__PURE__ */ React.forwardRef<CollapsibleElement, CollapsibleProps>(
  function Collapsible(props: ScopedProps<CollapsibleProps>, forwardedRef) {
    const {
      __scopeCollapsible,
      open: openProp,
      defaultOpen,
      disabled,
      onOpenChange,
      ...collapsibleProps
    } = props;

    const [open, setOpen] = useControllableState({
      prop: openProp,
      defaultProp: defaultOpen ?? false,
      onChange: onOpenChange,
      caller: COLLAPSIBLE_NAME,
    });

    return (
      <CollapsibleProvider
        scope={__scopeCollapsible}
        disabled={disabled}
        contentId={useId()}
        open={open}
        onOpenToggle={React.useCallback(() => setOpen((prevOpen) => !prevOpen), [setOpen])}
      >
        <Primitive.div
          data-state={getState(open)}
          data-disabled={disabled ? '' : undefined}
          {...collapsibleProps}
          ref={forwardedRef}
        />
      </CollapsibleProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * CollapsibleTrigger
 * -----------------------------------------------------------------------------------------------*/

const TRIGGER_NAME = 'CollapsibleTrigger';

type CollapsibleTriggerElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface CollapsibleTriggerProps extends PrimitiveButtonProps {}

const CollapsibleTrigger = /* @__PURE__ */ React.forwardRef<
  CollapsibleTriggerElement,
  CollapsibleTriggerProps
>(
  // blank line to reduce diff noise
  function CollapsibleTrigger(props: ScopedProps<CollapsibleTriggerProps>, forwardedRef) {
    const { __scopeCollapsible, ...triggerProps } = props;
    const context = useCollapsibleContext(TRIGGER_NAME, __scopeCollapsible);
    return (
      <Primitive.button
        type="button"
        aria-controls={context.open ? context.contentId : undefined}
        aria-expanded={context.open || false}
        data-state={getState(context.open)}
        data-disabled={context.disabled ? '' : undefined}
        disabled={context.disabled}
        {...triggerProps}
        ref={forwardedRef}
        onClick={composeEventHandlers(props.onClick, context.onOpenToggle)}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * CollapsibleContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'CollapsibleContent';
const contentDimensions = {
  '--radix-collapsible-content-height': 'var(--radix-collapsible-measured-height)',
  '--radix-collapsible-content-width': 'var(--radix-collapsible-measured-width)',
};
type CollapsibleContentElement = CollapsibleContentImplElement;
interface CollapsibleContentProps extends Omit<CollapsibleContentImplProps, 'present'> {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const CollapsibleContent = /* @__PURE__ */ React.forwardRef<
  CollapsibleContentElement,
  CollapsibleContentProps
>(
  // blank line to reduce diff noise
  function CollapsibleContent(props: ScopedProps<CollapsibleContentProps>, forwardedRef) {
    const { forceMount, ...contentProps } = props;
    const context = useCollapsibleContext(CONTENT_NAME, props.__scopeCollapsible);
    return (
      <Presence present={forceMount || context.open}>
        {({ present }) => (
          <CollapsibleContentImpl {...contentProps} ref={forwardedRef} present={present} />
        )}
      </Presence>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

type CollapsibleContentImplElement = React.ComponentRef<typeof Primitive.div>;
interface CollapsibleContentImplProps extends PrimitiveDivProps {
  present: boolean;
}

const CollapsibleContentImpl = /* @__PURE__ */ React.forwardRef<
  CollapsibleContentImplElement,
  CollapsibleContentImplProps
>(function CollapsibleContentImpl(props: ScopedProps<CollapsibleContentImplProps>, forwardedRef) {
  const { __scopeCollapsible, present, children, ...contentProps } = props;
  const context = useCollapsibleContext(CONTENT_NAME, __scopeCollapsible);
  const [isPresent, setIsPresent] = React.useState(present);
  const [isInitialOpen, setIsInitialOpen] = React.useState(context.open);
  if (isInitialOpen && !context.open) {
    setIsInitialOpen(false);
  }
  const ref = React.useRef<CollapsibleContentImplElement>(null);
  const composedRefs = useComposedRefs(forwardedRef, ref);
  const heightRef = React.useRef<number | undefined>(undefined);
  const height = heightRef.current;
  const widthRef = React.useRef<number | undefined>(undefined);
  const width = widthRef.current;
  // when opening we want it to immediately open to retrieve dimensions
  // when closing we delay `present` to retrieve dimensions before closing
  const isOpen = context.open || isPresent;
  const isMountAnimationPreventedRef = React.useRef(isOpen);
  const suppressedAnimationNodeRef = React.useRef<CollapsibleContentImplElement>(null);
  const animationName = props.style?.animationName;
  const animation = props.style?.animation;
  const preventMountAnimation = isInitialOpen && !animation;
  const originalTransitionDurationRef = React.useRef<string>(undefined);
  const hasExitPlayedRef = React.useRef(false);

  React.useEffect(() => {
    const rAF = requestAnimationFrame(() => (isMountAnimationPreventedRef.current = false));
    return () => {
      cancelAnimationFrame(rAF);
      // effects run again when an `<Activity>` shows the content, which is like a mount
      isMountAnimationPreventedRef.current = true;
    };
  }, []);

  useLayoutEffect(() => {
    const node = ref.current;
    if (node) {
      const { style } = node;
      if (
        suppressedAnimationNodeRef.current === node &&
        style.animationName === 'none' &&
        !animation &&
        animationName !== 'none'
      ) {
        style.animationName = '';
      }
      suppressedAnimationNodeRef.current = null;

      // `Presence` does not wait for the exit animation if its name is the same as before. Then the
      // animation has not started yet when the close finishes.
      hasExitPlayedRef.current =
        !present &&
        heightRef.current !== undefined &&
        getRunningAnimations(node).every((animation) => animation.currentTime);
      originalTransitionDurationRef.current ??= style.transitionDuration;
      // A shorthand or slotted child can supply animation styles not represented by animationName.
      const inlineStyles = animation || props.asChild ? style.cssText : undefined;
      // block any animations/transitions so the element renders at its full dimensions
      style.transitionDuration = '0s';
      style.animationName = 'none';

      // Let the stylesheet size the panel before the first measurement. Slot
      // may have replaced or explicitly cleared either reference on the target.
      const defaults =
        heightRef.current === undefined
          ? Object.entries(contentDimensions).filter(
              ([property, value]) => style.getPropertyValue(property) === value,
            )
          : [];
      for (const [property] of defaults) {
        style.removeProperty(property);
      }

      const rect = node.getBoundingClientRect();
      heightRef.current = rect.height;
      widthRef.current = rect.width;
      for (const [property, value] of defaults) {
        style.setProperty(property, value);
      }

      if (!context.open) {
        isMountAnimationPreventedRef.current = false;
      }
      const suppressAnimation = preventMountAnimation || isMountAnimationPreventedRef.current;
      if (inlineStyles !== undefined) {
        style.cssText = inlineStyles;
        if (
          suppressAnimation &&
          !Array.from(style).some(
            (property) => property === 'animation-name' || property === 'animation',
          )
        ) {
          style.animationName = 'none';
          suppressedAnimationNodeRef.current = node;
        }
      } else {
        style.animationName = animationName ?? (suppressAnimation ? 'none' : '');
      }
      style.transitionDuration = isMountAnimationPreventedRef.current
        ? '0s'
        : originalTransitionDurationRef.current;
      style.setProperty('--radix-collapsible-measured-height', `${rect.height}px`);
      style.setProperty('--radix-collapsible-measured-width', `${rect.width}px`);
    }
    /**
     * depends on `context.open` because it will change to `false`
     * when a close is triggered but `present` will be `false` on
     * animation end (so when close finishes). This allows us to
     * retrieve the dimensions *before* closing.
     */
  }, [animation, animationName, context.open, present, preventMountAnimation, props.asChild]);

  useLayoutEffect(() => {
    if (ref.current && isPresent !== present) {
      setIsPresent(present);
    }
  }, [isPresent, present]);

  useLayoutEffect(() => {
    // The measurement at the end of a close restarts the exit animation. That is only visible if
    // the content is still displayed (eg. `display: flex`, which overrides the `hidden` attribute),
    // so skip to its end.
    if (!isOpen && hasExitPlayedRef.current) {
      for (const animation of getRunningAnimations(ref.current)) {
        // `finish` throws if the animation is infinite
        if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) {
          animation.finish();
        }
      }
    }
  }, [isOpen]);

  return (
    <Primitive.div
      data-state={getState(context.open)}
      data-disabled={context.disabled ? '' : undefined}
      id={context.contentId}
      hidden={!isOpen}
      {...contentProps}
      ref={composedRefs}
      style={{
        // Clear the inactive declaration before setting the active shorthand or longhand.
        ...(animation
          ? { animationName: undefined }
          : { animation: undefined, animationName: preventMountAnimation ? 'none' : '' }),
        ...contentDimensions,
        [`--radix-collapsible-measured-height` as any]:
          height !== undefined ? `${height}px` : undefined,
        [`--radix-collapsible-measured-width` as any]:
          width !== undefined ? `${width}px` : undefined,
        ...props.style,
      }}
    >
      {isOpen && children}
    </Primitive.div>
  );
});

/* -----------------------------------------------------------------------------------------------*/

function getState(open?: boolean) {
  return open ? 'open' : 'closed';
}

function getRunningAnimations(node: HTMLElement | null) {
  // not available in jsdom
  const animations = node?.getAnimations?.() ?? [];
  return animations.filter(
    (animation) => 'animationName' in animation && animation.playState === 'running',
  );
}

export {
  createCollapsibleScope,
  //
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  //
  Collapsible as Root,
  CollapsibleTrigger as Trigger,
  CollapsibleContent as Content,
};
export type { CollapsibleProps, CollapsibleTriggerProps, CollapsibleContentProps };
