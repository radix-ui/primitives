import * as React from 'react';
import {
  useFloating,
  autoUpdate,
  offset,
  shift,
  limitShift,
  hide,
  arrow as floatingUIarrow,
  flip,
  size,
} from '@floating-ui/react-dom';
import * as ArrowPrimitive from '@radix-ui/react-arrow';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { Primitive } from '@radix-ui/react-primitive';
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { useSize } from '@radix-ui/utils/react/use-size';
import { getOwnerWindow } from '@radix-ui/utils/dom';

import type { Placement, Middleware } from '@floating-ui/react-dom';
import type { Scope } from '@radix-ui/react-context';

const SIDE_OPTIONS = ['top', 'right', 'bottom', 'left'] as const;
const ALIGN_OPTIONS = ['start', 'center', 'end'] as const;

type Side = (typeof SIDE_OPTIONS)[number];
type Align = (typeof ALIGN_OPTIONS)[number];

const Sticky = {
  Partial: 'partial',
  Always: 'always',
} as const;

const CollisionStrategy = {
  Flip: 'flip',
  Shift: 'shift',
} as const;

const UpdatePositionStrategy = {
  Optimized: 'optimized',
  Always: 'always',
} as const;

type Sticky = (typeof Sticky)[keyof typeof Sticky];
type CollisionStrategy = (typeof CollisionStrategy)[keyof typeof CollisionStrategy];
type UpdatePositionStrategy = (typeof UpdatePositionStrategy)[keyof typeof UpdatePositionStrategy];

/* -------------------------------------------------------------------------------------------------
 * Popper
 * -----------------------------------------------------------------------------------------------*/

const POPPER_NAME = 'Popper';

type ScopedProps<P> = P & { __scopePopper?: Scope | undefined };
const [createPopperContext, createPopperScope] = createContextScope(POPPER_NAME);

type AnchorChangeListener = (anchor: Measurable | null) => void;

type PopperContextValue = {
  anchorRef: React.RefObject<Measurable | null>;
  onAnchorChange(anchor: Measurable | null): void;
  subscribeToAnchorChange(listener: AnchorChangeListener): () => void;
  placementState: Placement | undefined;
  setPlacementState: React.Dispatch<React.SetStateAction<Placement | undefined>>;
};
const [PopperProvider, usePopperContext] = createPopperContext<PopperContextValue>(POPPER_NAME);

interface PopperProps {
  children?: React.ReactNode | undefined;
}
const Popper: React.FC<PopperProps> = (props: ScopedProps<PopperProps>) => {
  const { __scopePopper, children } = props;
  // The anchor is stored in a ref rather than state so that registering an
  // anchor never schedules a render. Only a mounted `PopperContent` needs the
  // anchor.
  // see https://github.com/radix-ui/primitives/issues/3858
  const anchorRef = React.useRef<Measurable | null>(null);
  const [anchorChangeListeners] = React.useState(() => new Set<AnchorChangeListener>());
  const [placementState, setPlacementState] = React.useState<Placement | undefined>(undefined);

  const onAnchorChange = React.useCallback(
    (anchor: Measurable | null) => {
      anchorRef.current = anchor;
      for (const listener of anchorChangeListeners) {
        listener(anchor);
      }
    },
    [anchorChangeListeners],
  );

  const subscribeToAnchorChange = React.useCallback(
    (listener: AnchorChangeListener) => {
      anchorChangeListeners.add(listener);
      return () => {
        anchorChangeListeners.delete(listener);
      };
    },
    [anchorChangeListeners],
  );

  return (
    <PopperProvider
      scope={__scopePopper}
      anchorRef={anchorRef}
      onAnchorChange={onAnchorChange}
      subscribeToAnchorChange={subscribeToAnchorChange}
      placementState={placementState}
      setPlacementState={setPlacementState}
    >
      {children}
    </PopperProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * PopperAnchor
 * -----------------------------------------------------------------------------------------------*/

const ANCHOR_NAME = 'PopperAnchor';

type PopperAnchorElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface PopperAnchorProps extends PrimitiveDivProps {
  virtualRef?: React.RefObject<Measurable | null> | undefined;
}

const PopperAnchor = /* @__PURE__ */ React.forwardRef<PopperAnchorElement, PopperAnchorProps>(
  function PopperAnchor(props: ScopedProps<PopperAnchorProps>, forwardedRef) {
    const { __scopePopper, virtualRef, ...anchorProps } = props;
    const context = usePopperContext(ANCHOR_NAME, __scopePopper);
    const ref = React.useRef<PopperAnchorElement>(null);
    const onAnchorChange = context.onAnchorChange;

    const callbackRef = React.useCallback(
      (node: PopperAnchorElement | null) => {
        ref.current = node;
        if (node) {
          onAnchorChange(node);
        }
      },
      [onAnchorChange],
    );
    const composedRefs = useComposedRefs(forwardedRef, callbackRef);

    React.useEffect(() => {
      // Consumer can anchor the popper to something that isn't a DOM node e.g.
      // pointer position, so we override the `anchorRef` with their virtual ref
      // in this case.
      //
      // Compare against the popper's current anchor since another anchor may
      // have claimed the popper and then unmounted.
      //
      // see https://github.com/radix-ui/primitives/issues/3659
      const desiredAnchor = virtualRef?.current || ref.current;
      if (context.anchorRef.current !== desiredAnchor) {
        onAnchorChange(desiredAnchor);
      }
    });

    const sideAndAlign =
      context.placementState && getSideAndAlignFromPlacement(context.placementState);
    const placedSide = sideAndAlign?.[0];
    const placedAlign = sideAndAlign?.[1];

    return virtualRef ? null : (
      <Primitive.div
        data-radix-popper-side={placedSide}
        data-radix-popper-align={placedAlign}
        {...anchorProps}
        ref={composedRefs}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopperContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'PopperContent';

type PopperContentContextValue = {
  placedSide: Side;
  placedAlign: Align;
  onArrowChange(arrow: HTMLSpanElement | null): void;
  arrowX?: number | undefined;
  arrowY?: number | undefined;
  shouldHideArrow: boolean;
};

const [PopperContentProvider, useContentContext] =
  createPopperContext<PopperContentContextValue>(CONTENT_NAME);

type Boundary = Element | null;

type PopperContentElement = React.ComponentRef<typeof Primitive.div>;
interface PopperContentProps extends PrimitiveDivProps {
  side?: Side | undefined;
  sideOffset?: number | undefined;
  align?: Align | undefined;
  alignOffset?: number | undefined;
  arrowPadding?: number | undefined;
  avoidCollisions?: boolean | undefined;
  collisionBoundary?: Boundary | Boundary[] | undefined;
  collisionPadding?: number | Partial<Record<Side, number>> | undefined;
  collisionStrategy?: CollisionStrategy | undefined;
  sticky?: Sticky | undefined;
  hideWhenDetached?: boolean | undefined;
  updatePositionStrategy?: UpdatePositionStrategy | undefined;
  onPlaced?: (() => void) | undefined;
}

const PopperContent = /* @__PURE__ */ React.forwardRef<PopperContentElement, PopperContentProps>(
  function PopperContent(props: ScopedProps<PopperContentProps>, forwardedRef) {
    const {
      __scopePopper,
      side = 'bottom',
      sideOffset = 0,
      align = 'center',
      alignOffset = 0,
      arrowPadding = 0,
      avoidCollisions = true,
      collisionBoundary = [],
      collisionPadding: collisionPaddingProp = 0,
      collisionStrategy = CollisionStrategy.Flip,
      sticky = Sticky.Partial,
      hideWhenDetached = false,
      updatePositionStrategy = UpdatePositionStrategy.Optimized,
      onPlaced,
      ...contentProps
    } = props;

    const context = usePopperContext(CONTENT_NAME, __scopePopper);

    const [anchor, setAnchor] = React.useState<Measurable | null>(null);
    const { anchorRef, subscribeToAnchorChange } = context;
    useLayoutEffect(() => {
      setAnchor(anchorRef.current);
      return subscribeToAnchorChange(setAnchor);
    }, [anchorRef, subscribeToAnchorChange]);

    const [content, setContent] = React.useState<HTMLDivElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setContent);

    const [arrow, setArrow] = React.useState<HTMLSpanElement | null>(null);
    const arrowSize = useSize(arrow);
    const arrowWidth = arrowSize?.width ?? 0;
    const arrowHeight = arrowSize?.height ?? 0;

    const desiredPlacement = (side + (align !== 'center' ? '-' + align : '')) as Placement;

    const collisionPadding =
      typeof collisionPaddingProp === 'number'
        ? collisionPaddingProp
        : { top: 0, right: 0, bottom: 0, left: 0, ...collisionPaddingProp };

    const boundary = Array.isArray(collisionBoundary) ? collisionBoundary : [collisionBoundary];
    const hasExplicitBoundaries = boundary.length > 0;

    const detectOverflowOptions = {
      padding: collisionPadding,
      boundary: boundary.filter(isNotNull),
      // with `strategy: 'fixed'`, this is the only way to get it to respect boundaries
      altBoundary: hasExplicitBoundaries,
    };

    const { refs, floatingStyles, placement, isPositioned, middlewareData, update } = useFloating({
      // default to `fixed` strategy so users don't have to pick and we also avoid focus scroll issues
      strategy: 'fixed',
      placement: desiredPlacement,
      whileElementsMounted: (...args) => {
        const cleanup = autoUpdate(...args, {
          animationFrame: updatePositionStrategy === UpdatePositionStrategy.Always,
        });
        return cleanup;
      },
      elements: {
        reference: anchor,
      },
      middleware: [
        offset({ mainAxis: sideOffset + arrowHeight, alignmentAxis: alignOffset }),
        avoidCollisions &&
          shift({
            mainAxis: true,
            crossAxis: collisionStrategy === CollisionStrategy.Shift,
            // Spread rather than passing `limiter: undefined`, which
            // `exactOptionalPropertyTypes` rejects for Floating UI's optional option.
            ...(sticky === Sticky.Partial ? { limiter: limitShift() } : {}),
            ...detectOverflowOptions,
          }),
        avoidCollisions &&
          collisionStrategy === CollisionStrategy.Flip &&
          flip({ ...detectOverflowOptions }),
        size({
          ...detectOverflowOptions,
          apply: ({ elements, rects, availableWidth, availableHeight }) => {
            const { width: anchorWidth, height: anchorHeight } = rects.reference;
            const contentStyle = elements.floating.style;
            contentStyle.setProperty('--radix-popper-available-width', `${availableWidth}px`);
            contentStyle.setProperty('--radix-popper-available-height', `${availableHeight}px`);
            contentStyle.setProperty('--radix-popper-anchor-width', `${anchorWidth}px`);
            contentStyle.setProperty('--radix-popper-anchor-height', `${anchorHeight}px`);
          },
        }),
        arrow && floatingUIarrow({ element: arrow, padding: arrowPadding }),
        transformOrigin({ arrowWidth, arrowHeight }),
        hideWhenDetached &&
          // `hide` detects whether the anchor (reference) is clipped, so when
          // no explicit `collisionBoundary` is set we omit `boundary` entirely
          // and fall back to Floating UI's default clipping ancestors (e.g. a
          // scrollable menu). This lets an occluded submenu hide once its anchor
          // scrolls out of view (#3237). The collision/size middlewares
          // deliberately keep the viewport-based default to avoid clamping
          // content rendered inside transformed or overflow-clipping portal
          // containers. The key is omitted rather than set to `undefined`
          // because `exactOptionalPropertyTypes` rejects the explicit value.
          hide(
            hasExplicitBoundaries
              ? { strategy: 'referenceHidden', ...detectOverflowOptions }
              : {
                  strategy: 'referenceHidden',
                  padding: detectOverflowOptions.padding,
                  altBoundary: detectOverflowOptions.altBoundary,
                },
          ),
      ],
    });

    const setPlacementState = context.setPlacementState;
    useLayoutEffect(() => {
      setPlacementState(placement);
      return () => {
        setPlacementState(undefined);
      };
    }, [placement, setPlacementState]);

    const prevDirRef = React.useRef(props.dir);
    useLayoutEffect(() => {
      if (prevDirRef.current !== props.dir) {
        prevDirRef.current = props.dir;
        update();
      }
    }, [props.dir, update]);

    const [placedSide, placedAlign] = getSideAndAlignFromPlacement(placement);

    const handlePlaced = useCallbackRef(onPlaced);
    useLayoutEffect(() => {
      if (isPositioned) {
        handlePlaced?.();
      }
    }, [isPositioned, handlePlaced]);

    const arrowX = middlewareData.arrow?.x;
    const arrowY = middlewareData.arrow?.y;
    const cannotCenterArrow = middlewareData.arrow?.centerOffset !== 0;

    const [contentZIndex, setContentZIndex] = React.useState<string>();
    useLayoutEffect(() => {
      if (content) setContentZIndex(getOwnerWindow(content).getComputedStyle(content).zIndex);
    }, [content]);

    return (
      <div
        ref={refs.setFloating}
        data-radix-popper-content-wrapper=""
        style={{
          ...floatingStyles,
          transform: isPositioned ? floatingStyles.transform : 'translate(0, -200%)', // keep off the page when measuring
          minWidth: 'max-content',
          zIndex: contentZIndex,
          '--radix-popper-transform-origin': [
            middlewareData.transformOrigin?.x,
            middlewareData.transformOrigin?.y,
          ].join(' '),

          // hide the content if using the hide middleware and should be hidden
          // set visibility to hidden and disable pointer events so the UI behaves
          // as if the PopperContent isn't there at all
          ...(middlewareData.hide?.referenceHidden && {
            visibility: 'hidden',
            pointerEvents: 'none',
          }),
        }}
        // Floating UI interally calculates logical alignment based the `dir` attribute on
        // the reference/floating node, we must add this attribute here to ensure
        // this is calculated when portalled as well as inline.
        dir={props.dir}
      >
        <PopperContentProvider
          scope={__scopePopper}
          placedSide={placedSide}
          placedAlign={placedAlign}
          onArrowChange={setArrow}
          arrowX={arrowX}
          arrowY={arrowY}
          shouldHideArrow={cannotCenterArrow}
        >
          <Primitive.div
            data-side={placedSide}
            data-align={placedAlign}
            {...contentProps}
            ref={composedRefs}
            style={{
              ...contentProps.style,
              // if the PopperContent hasn't been placed yet (not all
              // measurements done) we prevent animations so that users'
              // animations don't kick in too early from the wrong sides.
              animation: !isPositioned ? 'none' : contentProps.style?.animation,
            }}
          />
        </PopperContentProvider>
      </div>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopperArrow
 * -----------------------------------------------------------------------------------------------*/

const ARROW_NAME = 'PopperArrow';

const OPPOSITE_SIDE: Record<Side, Side> = {
  top: 'bottom',
  right: 'left',
  bottom: 'top',
  left: 'right',
};

type PopperArrowElement = React.ComponentRef<typeof ArrowPrimitive.Root>;
type ArrowProps = React.ComponentPropsWithoutRef<typeof ArrowPrimitive.Root>;
interface PopperArrowProps extends ArrowProps {}

const PopperArrow = /* @__PURE__ */ React.forwardRef<PopperArrowElement, PopperArrowProps>(
  function PopperArrow(props: ScopedProps<PopperArrowProps>, forwardedRef) {
    const { __scopePopper, ...arrowProps } = props;
    const contentContext = useContentContext(ARROW_NAME, __scopePopper);
    const baseSide = OPPOSITE_SIDE[contentContext.placedSide];

    return (
      // we have to use an extra wrapper because `ResizeObserver` (used by `useSize`)
      // doesn't report size as we'd expect on SVG elements.
      // it reports their bounding box which is effectively the largest path inside the SVG.
      <span
        ref={contentContext.onArrowChange}
        style={{
          position: 'absolute',
          left: contentContext.arrowX,
          top: contentContext.arrowY,
          [baseSide]: 0,
          transformOrigin: {
            top: '',
            right: '0 0',
            bottom: 'center 0',
            left: '100% 0',
          }[contentContext.placedSide],
          transform: {
            top: 'translateY(100%)',
            right: 'translateY(50%) rotate(90deg) translateX(-50%)',
            bottom: `rotate(180deg)`,
            left: 'translateY(50%) rotate(-90deg) translateX(50%)',
          }[contentContext.placedSide],
          visibility: contentContext.shouldHideArrow ? 'hidden' : undefined,
        }}
      >
        <ArrowPrimitive.Root
          {...arrowProps}
          ref={forwardedRef}
          style={{
            ...arrowProps.style,
            // ensures the element can be measured correctly (mostly for if SVG)
            display: 'block',
          }}
        />
      </span>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

interface Measurable {
  getBoundingClientRect(): DOMRect;
}

function isNotNull<T>(value: T | null): value is T {
  return value !== null;
}

const transformOrigin = (options: { arrowWidth: number; arrowHeight: number }): Middleware => ({
  name: 'transformOrigin',
  options,
  async fn(data) {
    const { placement, rects, middlewareData, elements, platform } = data;

    const cannotCenterArrow = middlewareData.arrow?.centerOffset !== 0;
    const isArrowHidden = cannotCenterArrow;
    const arrowWidth = isArrowHidden ? 0 : options.arrowWidth;
    const arrowHeight = isArrowHidden ? 0 : options.arrowHeight;

    const [placedSide, placedAlign] = getSideAndAlignFromPlacement(placement);
    const isVertical = placedSide === 'top' || placedSide === 'bottom';
    const isRtl = Boolean(await platform.isRTL?.(elements.floating));
    const alignPercentage = (
      isRtl && isVertical
        ? { start: '100%', center: '50%', end: '0%' }
        : { start: '0%', center: '50%', end: '100%' }
    )[placedAlign];
    // Without an arrow, keep the origin attached to the unshifted alignment point.
    // Preserve the existing fallback when an arrow cannot be centered.
    const alignmentShift = middlewareData.arrow
      ? 0
      : (middlewareData.shift?.[isVertical ? 'x' : 'y'] ?? 0);
    const noArrowAlign = alignmentShift
      ? `calc(${alignPercentage} - ${alignmentShift}px)`
      : alignPercentage;

    const arrowXCenter = (middlewareData.arrow?.x ?? 0) + arrowWidth / 2;
    const arrowYCenter = (middlewareData.arrow?.y ?? 0) + arrowHeight / 2;

    let x = '';
    let y = '';

    if (placedSide === 'bottom') {
      x = isArrowHidden ? noArrowAlign : `${arrowXCenter}px`;
      y = `${-arrowHeight}px`;
    } else if (placedSide === 'top') {
      x = isArrowHidden ? noArrowAlign : `${arrowXCenter}px`;
      y = `${rects.floating.height + arrowHeight}px`;
    } else if (placedSide === 'right') {
      x = `${-arrowHeight}px`;
      y = isArrowHidden ? noArrowAlign : `${arrowYCenter}px`;
    } else if (placedSide === 'left') {
      x = `${rects.floating.width + arrowHeight}px`;
      y = isArrowHidden ? noArrowAlign : `${arrowYCenter}px`;
    }
    return { data: { x, y } };
  },
});

function getSideAndAlignFromPlacement(placement: Placement) {
  const [side, align = 'center'] = placement.split('-');
  return [side as Side, align as Align] as const;
}

export {
  createPopperScope,
  //
  Popper,
  PopperAnchor,
  PopperContent,
  PopperArrow,
  //
  Popper as Root,
  PopperAnchor as Anchor,
  PopperContent as Content,
  PopperArrow as Arrow,
  //
  SIDE_OPTIONS,
  ALIGN_OPTIONS,
};
export type { PopperProps, PopperAnchorProps, PopperContentProps, PopperArrowProps };
