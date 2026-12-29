import * as React from 'react';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { DismissableLayer } from '@radix-ui/react-dismissable-layer';
import { useFocusScopeBranch } from '@radix-ui/react-focus-scope';
import { useId } from '@radix-ui/utils/react/use-id';
import * as PopperPrimitive from '@radix-ui/react-popper';
import { createPopperScope } from '@radix-ui/react-popper';
import { Portal as PortalPrimitive } from '@radix-ui/react-portal';
import { Presence } from '@radix-ui/react-presence';
import { Primitive } from '@radix-ui/react-primitive';
import { createSlottable } from '@radix-ui/react-slot';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import * as VisuallyHiddenPrimitive from '@radix-ui/react-visually-hidden';
import { concatAriaDescribedby } from '@radix-ui/utils/aria';
import {
  composeEventHandlers,
  getOwnerDocument,
  getOwnerWindow,
  getRootActiveElement,
  isNode,
} from '@radix-ui/utils/dom';
import type { Scope } from '@radix-ui/react-context';

type ScopedProps<P = {}> = P & { __scopeTooltip?: Scope | undefined };
const [createTooltipContext, createTooltipScope] = createContextScope('Tooltip', [
  createPopperScope,
]);
const usePopperScope = createPopperScope();

/* -------------------------------------------------------------------------------------------------
 * TooltipProvider
 * -----------------------------------------------------------------------------------------------*/

const PROVIDER_NAME = 'TooltipProvider';
const DEFAULT_DELAY_DURATION = 700;
const TOOLTIP_OPEN = 'tooltip.open';

interface TooltipProviderContextValue {
  isOpenDelayedRef: React.RefObject<boolean>;
  delayDuration: number;
  onOpen(): void;
  onClose(): void;
  onPointerInTransitChange(inTransit: boolean): void;
  isPointerInTransitRef: React.RefObject<boolean>;
  disableHoverableContent: boolean;
}

const [TooltipProviderContextProvider, useTooltipProviderContext] =
  createTooltipContext<TooltipProviderContextValue>(PROVIDER_NAME);

interface TooltipProviderProps {
  children: React.ReactNode;
  /**
   * The duration from when the pointer enters the trigger until the tooltip gets opened.
   * @defaultValue 700
   */
  delayDuration?: number | undefined;
  /**
   * How much time a user has to enter another trigger without incurring a delay again.
   * @defaultValue 300
   */
  skipDelayDuration?: number | undefined;
  /**
   * When `true`, trying to hover the content will result in the tooltip closing as the pointer leaves the trigger.
   * @defaultValue false
   */
  disableHoverableContent?: boolean | undefined;
}

interface InteractionTracker {
  isPointer: boolean;
  users: number;
  handlePointerDown(): void;
  handleKeyDown(): void;
}

const interactionTrackers = new WeakMap<Document, InteractionTracker>();

function trackInteractions(ownerDocument: Document) {
  let tracker = interactionTrackers.get(ownerDocument);
  if (!tracker) {
    const newTracker: InteractionTracker = {
      isPointer: false,
      users: 0,
      handlePointerDown: () => (newTracker.isPointer = true),
      handleKeyDown: () => (newTracker.isPointer = false),
    };
    ownerDocument.addEventListener('pointerdown', newTracker.handlePointerDown, true);
    ownerDocument.addEventListener('keydown', newTracker.handleKeyDown, true);
    interactionTrackers.set(ownerDocument, newTracker);
    tracker = newTracker;
  }
  const current = tracker;
  current.users++;
  return () => {
    current.users--;
    if (current.users > 0) return;
    ownerDocument.removeEventListener('pointerdown', current.handlePointerDown, true);
    ownerDocument.removeEventListener('keydown', current.handleKeyDown, true);
    interactionTrackers.delete(ownerDocument);
  };
}

const isLastInteractionPointer = (ownerDocument: Document) =>
  interactionTrackers.get(ownerDocument)?.isPointer ?? false;

const TooltipProvider: React.FC<TooltipProviderProps> = (
  props: ScopedProps<TooltipProviderProps>,
) => {
  const {
    __scopeTooltip,
    delayDuration = DEFAULT_DELAY_DURATION,
    skipDelayDuration = 300,
    disableHoverableContent = false,
    children,
  } = props;
  const isOpenDelayedRef = React.useRef(true);
  const isPointerInTransitRef = React.useRef(false);
  const skipDelayTimerRef = React.useRef(0);
  const skipDelayDurationRef = React.useRef(skipDelayDuration);
  useLayoutEffect(() => {
    skipDelayDurationRef.current = skipDelayDuration;
  }, [skipDelayDuration]);

  React.useEffect(() => {
    return () => window.clearTimeout(skipDelayTimerRef.current);
  }, []);

  React.useEffect(() => trackInteractions(getOwnerDocument(null)), []);

  return (
    <TooltipProviderContextProvider
      scope={__scopeTooltip}
      isOpenDelayedRef={isOpenDelayedRef}
      delayDuration={delayDuration}
      onOpen={React.useCallback(() => {
        if (skipDelayDurationRef.current <= 0) return;
        window.clearTimeout(skipDelayTimerRef.current);
        isOpenDelayedRef.current = false;
      }, [])}
      onClose={React.useCallback(() => {
        if (skipDelayDurationRef.current <= 0) return;
        window.clearTimeout(skipDelayTimerRef.current);
        skipDelayTimerRef.current = window.setTimeout(
          () => (isOpenDelayedRef.current = true),
          skipDelayDurationRef.current,
        );
      }, [])}
      isPointerInTransitRef={isPointerInTransitRef}
      onPointerInTransitChange={React.useCallback((inTransit: boolean) => {
        isPointerInTransitRef.current = inTransit;
      }, [])}
      disableHoverableContent={disableHoverableContent}
    >
      {children}
    </TooltipProviderContextProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * Tooltip
 * -----------------------------------------------------------------------------------------------*/

const TOOLTIP_NAME = 'Tooltip';

type TriggerChangeListener = (trigger: TooltipTriggerElement | null) => void;

interface TooltipContextValue {
  contentId: string;
  open: boolean;
  stateAttribute: 'closed' | 'delayed-open' | 'instant-open';
  triggerRef: React.RefObject<TooltipTriggerElement | null>;
  onTriggerChange(trigger: TooltipTriggerElement | null): void;
  subscribeToTriggerChange(listener: TriggerChangeListener): () => void;
  onTriggerEnter(): void;
  onTriggerLeave(): void;
  onOpen(): void;
  onClose(): void;
  disableHoverableContent: boolean;
  setContentId: React.Dispatch<React.SetStateAction<string | undefined>>;
}

const [TooltipContextProvider, useTooltipContext] =
  createTooltipContext<TooltipContextValue>(TOOLTIP_NAME);

interface TooltipProps {
  children?: React.ReactNode | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: { bivarianceHack(open: boolean): void }['bivarianceHack'] | undefined;
  /**
   * The duration from when the pointer enters the trigger until the tooltip gets opened. This will
   * override the prop with the same name passed to Provider.
   * @defaultValue 700
   */
  delayDuration?: number | undefined;
  /**
   * When `true`, trying to hover the content will result in the tooltip closing as the pointer leaves the trigger.
   * @defaultValue false
   */
  disableHoverableContent?: boolean | undefined;
}

const Tooltip: React.FC<TooltipProps> = (props: ScopedProps<TooltipProps>) => {
  const {
    __scopeTooltip,
    children,
    open: openProp,
    defaultOpen,
    onOpenChange,
    disableHoverableContent: disableHoverableContentProp,
    delayDuration: delayDurationProp,
  } = props;
  const providerContext = useTooltipProviderContext(TOOLTIP_NAME, props.__scopeTooltip);
  const popperScope = usePopperScope(__scopeTooltip);
  // The trigger is stored in a ref rather than state so that mounting a
  // trigger never schedules a render. Mounted hoverable content subscribes to
  // node changes so it can rebind listeners without rendering while closed.
  // see https://github.com/radix-ui/primitives/issues/3858
  const triggerRef = React.useRef<TooltipTriggerElement>(null);
  const [triggerChangeListeners] = React.useState(() => new Set<TriggerChangeListener>());
  const onTriggerChange = React.useCallback(
    (trigger: TooltipTriggerElement | null) => {
      triggerRef.current = trigger;
      for (const listener of triggerChangeListeners) {
        listener(trigger);
      }
    },
    [triggerChangeListeners],
  );
  const subscribeToTriggerChange = React.useCallback(
    (listener: TriggerChangeListener) => {
      triggerChangeListeners.add(listener);
      return () => {
        triggerChangeListeners.delete(listener);
      };
    },
    [triggerChangeListeners],
  );
  const [contentIdState, setContentId] = React.useState<string | undefined>(undefined);
  const generatedContentId = useId();
  const openTimerRef = React.useRef(0);
  const disableHoverableContent =
    disableHoverableContentProp ?? providerContext.disableHoverableContent;
  const delayDuration = delayDurationProp ?? providerContext.delayDuration;
  const wasOpenDelayedRef = React.useRef(false);
  const contentId = contentIdState ?? generatedContentId;
  const [open, setOpen] = useControllableState({
    prop: openProp,
    defaultProp: defaultOpen ?? false,
    onChange: onOpenChange,
    caller: TOOLTIP_NAME,
  });

  // A controlled tooltip can refuse a request to open, so only notify the provider and the other
  // tooltips once it has opened. Opening without a request (eg. setting `open`) doesn't notify.
  const isOpenRequestedRef = React.useRef(false);
  const contentIdRef = React.useRef(contentId);
  useLayoutEffect(() => {
    contentIdRef.current = contentId;
  }, [contentId]);
  const { onOpen: onProviderOpen, onClose: onProviderClose } = providerContext;
  useLayoutEffect(() => {
    if (!open || !isOpenRequestedRef.current) {
      return;
    }
    isOpenRequestedRef.current = false;
    onProviderOpen();

    // as this runs within a lifecycle method we
    // avoid dispatching via `dispatchDiscreteCustomEvent`.
    // oxlint-disable-next-line radix/no-global-dom -- Shared cross-tooltip event bus across all Tooltip instances.
    document.dispatchEvent(new CustomEvent(TOOLTIP_OPEN, { detail: contentIdRef.current }));

    // Closing in the cleanup keeps it ahead of any tooltip that opens in the same commit.
    return () => onProviderClose();
  }, [open, onProviderOpen, onProviderClose]);

  const stateAttribute = React.useMemo(() => {
    return open ? (wasOpenDelayedRef.current ? 'delayed-open' : 'instant-open') : 'closed';
  }, [open]);

  const handleOpen = React.useCallback(() => {
    window.clearTimeout(openTimerRef.current);
    openTimerRef.current = 0;
    wasOpenDelayedRef.current = false;
    isOpenRequestedRef.current = true;
    setOpen(true);
  }, [setOpen]);

  const cancelOpen = React.useCallback(() => {
    window.clearTimeout(openTimerRef.current);
    openTimerRef.current = 0;
    if (isOpenRequestedRef.current) {
      // An accepted request may not have rendered yet, so give it time to before discarding it.
      openTimerRef.current = window.setTimeout(() => {
        isOpenRequestedRef.current = false;
        openTimerRef.current = 0;
      }, 0);
    }
  }, []);

  const handleClose = React.useCallback(() => {
    cancelOpen();
    setOpen(false);
  }, [cancelOpen, setOpen]);

  const handleDelayedOpen = React.useCallback(() => {
    window.clearTimeout(openTimerRef.current);
    openTimerRef.current = window.setTimeout(() => {
      wasOpenDelayedRef.current = true;
      isOpenRequestedRef.current = true;
      setOpen(true);
      openTimerRef.current = 0;
    }, delayDuration);
  }, [delayDuration, setOpen]);

  React.useEffect(() => {
    return () => {
      if (openTimerRef.current) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = 0;
      }
    };
  }, []);

  return (
    <PopperPrimitive.Root {...popperScope}>
      <TooltipContextProvider
        scope={__scopeTooltip}
        contentId={contentId}
        setContentId={setContentId}
        open={open}
        stateAttribute={stateAttribute}
        triggerRef={triggerRef}
        onTriggerChange={onTriggerChange}
        subscribeToTriggerChange={subscribeToTriggerChange}
        onTriggerEnter={React.useCallback(() => {
          if (providerContext.isOpenDelayedRef.current) handleDelayedOpen();
          else handleOpen();
        }, [providerContext.isOpenDelayedRef, handleDelayedOpen, handleOpen])}
        onTriggerLeave={React.useCallback(() => {
          if (disableHoverableContent) {
            handleClose();
          } else {
            // Clear the timer in case the pointer leaves the trigger before the tooltip is opened.
            cancelOpen();
          }
        }, [cancelOpen, handleClose, disableHoverableContent])}
        onOpen={handleOpen}
        onClose={handleClose}
        disableHoverableContent={disableHoverableContent}
      >
        {children}
      </TooltipContextProvider>
    </PopperPrimitive.Root>
  );
};

/* -------------------------------------------------------------------------------------------------
 * TooltipTrigger
 * -----------------------------------------------------------------------------------------------*/

const TRIGGER_NAME = 'TooltipTrigger';

type TooltipTriggerElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface TooltipTriggerProps extends PrimitiveButtonProps {}

const TooltipTrigger = /* @__PURE__ */ React.forwardRef<TooltipTriggerElement, TooltipTriggerProps>(
  function TooltipTrigger(props: ScopedProps<TooltipTriggerProps>, forwardedRef) {
    const { __scopeTooltip, 'aria-describedby': ariaDescribedby, ...triggerProps } = props;
    const context = useTooltipContext(TRIGGER_NAME, __scopeTooltip);
    const providerContext = useTooltipProviderContext(TRIGGER_NAME, __scopeTooltip);
    const popperScope = usePopperScope(__scopeTooltip);
    const onTriggerChange = context.onTriggerChange;
    const triggerElementRef = React.useRef<TooltipTriggerElement>(null);
    const triggerRef = React.useCallback(
      (node: TooltipTriggerElement | null) => {
        triggerElementRef.current = node;
        // A replaced trigger calls this with null before the next node.
        // Publishing only the next node keeps the previous trigger until then.
        if (node) {
          onTriggerChange(node);
        }
      },
      [onTriggerChange],
    );
    const composedRefs = useComposedRefs(forwardedRef, triggerRef);
    const isPointerDownRef = React.useRef(false);
    const hasPointerMoveOpenedRef = React.useRef(false);
    const isWindowBlurredRef = React.useRef(false);
    const handlePointerUp = React.useCallback(() => (isPointerDownRef.current = false), []);

    React.useEffect(() => {
      const ownerDocument = getOwnerDocument(triggerElementRef.current);
      return () => ownerDocument.removeEventListener('pointerup', handlePointerUp);
    }, [handlePointerUp]);

    React.useEffect(() => trackInteractions(getOwnerDocument(triggerElementRef.current)), []);

    const { open, onClose } = context;
    const handleBlur = React.useCallback(
      function handleBlur() {
        // The trigger may blur just before the window does.
        getOwnerWindow(triggerElementRef.current).removeEventListener('blur', handleBlur);
        hasPointerMoveOpenedRef.current = false;
        onClose();
      },
      [onClose],
    );

    React.useEffect(() => {
      const ownerWindow = getOwnerWindow(triggerElementRef.current);
      if (open && hasPointerMoveOpenedRef.current) {
        ownerWindow.addEventListener('blur', handleBlur);
      }
      return () => ownerWindow.removeEventListener('blur', handleBlur);
    }, [open, handleBlur]);

    // Ignore browser refocus on the trigger that held focus when the window blurred. See #1800.
    React.useEffect(() => {
      const ownerWindow = getOwnerWindow(triggerElementRef.current);
      let resetFrame: number | undefined;
      const cancelReset = () => {
        if (resetFrame !== undefined) {
          ownerWindow.cancelAnimationFrame(resetFrame);
          resetFrame = undefined;
        }
      };
      const handleWindowBlur = () => {
        cancelReset();
        const trigger = triggerElementRef.current;
        isWindowBlurredRef.current = trigger !== null && getRootActiveElement(trigger) === trigger;
      };
      const handleWindowFocus = () => {
        cancelReset();
        if (isWindowBlurredRef.current) {
          resetFrame = ownerWindow.requestAnimationFrame(() => {
            isWindowBlurredRef.current = false;
            resetFrame = undefined;
          });
        }
      };
      ownerWindow.addEventListener('blur', handleWindowBlur);
      ownerWindow.addEventListener('focus', handleWindowFocus);
      return () => {
        ownerWindow.removeEventListener('blur', handleWindowBlur);
        ownerWindow.removeEventListener('focus', handleWindowFocus);
        cancelReset();
      };
    }, []);

    return (
      <PopperPrimitive.Anchor asChild {...popperScope}>
        <Primitive.button
          // We purposefully avoid adding `type=button` here because tooltip triggers are also
          // commonly anchors and the anchor `type` attribute signifies MIME type.
          aria-describedby={
            context.open
              ? concatAriaDescribedby(ariaDescribedby, context.contentId)
              : ariaDescribedby
          }
          data-state={context.stateAttribute}
          {...triggerProps}
          ref={composedRefs}
          onPointerMove={composeEventHandlers(props.onPointerMove, (event) => {
            if (event.pointerType === 'touch') return;
            if (
              !hasPointerMoveOpenedRef.current &&
              !providerContext.isPointerInTransitRef.current
            ) {
              context.onTriggerEnter();
              hasPointerMoveOpenedRef.current = true;
              // Switching windows can skip pointerleave, even during the open delay.
              getOwnerWindow(triggerElementRef.current).addEventListener('blur', handleBlur);
            }
          })}
          onPointerLeave={composeEventHandlers(props.onPointerLeave, () => {
            context.onTriggerLeave();
            hasPointerMoveOpenedRef.current = false;
            if (!open) {
              getOwnerWindow(triggerElementRef.current).removeEventListener('blur', handleBlur);
            }
          })}
          onPointerDown={composeEventHandlers(props.onPointerDown, () => {
            if (context.open) {
              context.onClose();
            }
            isPointerDownRef.current = true;
            getOwnerDocument(triggerElementRef.current).addEventListener(
              'pointerup',
              handlePointerUp,
              { once: true },
            );
          })}
          onFocus={composeEventHandlers(props.onFocus, () => {
            // Ignore focus caused by the tab/window regaining focus, which would
            // otherwise reopen the tooltip on the previously-focused trigger. See #1800.
            if (isWindowBlurredRef.current) {
              isWindowBlurredRef.current = false;
              return;
            }
            // A popover moving focus here after a click is not a request to open.
            if (
              isPointerDownRef.current ||
              isLastInteractionPointer(getOwnerDocument(triggerElementRef.current))
            ) {
              return;
            }
            context.onOpen();
          })}
          onBlur={composeEventHandlers(props.onBlur, handleBlur)}
          onClick={composeEventHandlers(props.onClick, context.onClose)}
        />
      </PopperPrimitive.Anchor>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * TooltipPortal
 * -----------------------------------------------------------------------------------------------*/

const PORTAL_NAME = 'TooltipPortal';

type PortalContextValue = { forceMount?: true | undefined };
const [PortalProvider, usePortalContext] = createTooltipContext<PortalContextValue>(PORTAL_NAME, {
  forceMount: undefined,
});

type PortalProps = React.ComponentPropsWithoutRef<typeof PortalPrimitive>;
interface TooltipPortalProps {
  children?: React.ReactNode | undefined;
  /**
   * Specify a container element to portal the content into.
   */
  container?: PortalProps['container'] | undefined;
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const TooltipPortal: React.FC<TooltipPortalProps> = (props: ScopedProps<TooltipPortalProps>) => {
  const { __scopeTooltip, forceMount, children, container } = props;
  const context = useTooltipContext(PORTAL_NAME, __scopeTooltip);
  return (
    <PortalProvider scope={__scopeTooltip} forceMount={forceMount}>
      <Presence present={forceMount || context.open}>
        <PortalPrimitive asChild container={container}>
          {children}
        </PortalPrimitive>
      </Presence>
    </PortalProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * TooltipContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'TooltipContent';

type TooltipContentElement = TooltipContentImplElement;
interface TooltipContentProps extends TooltipContentImplProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const TooltipContent = /* @__PURE__ */ React.forwardRef<TooltipContentElement, TooltipContentProps>(
  function TooltipContent(props: ScopedProps<TooltipContentProps>, forwardedRef) {
    const portalContext = usePortalContext(CONTENT_NAME, props.__scopeTooltip);
    const { forceMount = portalContext.forceMount, side = 'top', ...contentProps } = props;
    const context = useTooltipContext(CONTENT_NAME, props.__scopeTooltip);

    return (
      <Presence present={forceMount || context.open}>
        {context.disableHoverableContent ? (
          <TooltipContentImpl side={side} {...contentProps} ref={forwardedRef} />
        ) : (
          <TooltipContentHoverable side={side} {...contentProps} ref={forwardedRef} />
        )}
      </Presence>
    );
  },
);

type Point = { x: number; y: number };
type Polygon = Point[];

type TooltipContentHoverableElement = TooltipContentImplElement;
interface TooltipContentHoverableProps extends TooltipContentImplProps {}

const TooltipContentHoverable = /* @__PURE__ */ React.forwardRef<
  TooltipContentHoverableElement,
  TooltipContentHoverableProps
>(function TooltipContentHoverable(props: ScopedProps<TooltipContentHoverableProps>, forwardedRef) {
  const context = useTooltipContext(CONTENT_NAME, props.__scopeTooltip);
  const providerContext = useTooltipProviderContext(CONTENT_NAME, props.__scopeTooltip);
  const ref = React.useRef<TooltipContentHoverableElement>(null);
  const composedRefs = useComposedRefs(forwardedRef, ref);
  const [pointerGraceArea, setPointerGraceArea] = React.useState<Polygon | null>(null);

  const { triggerRef, subscribeToTriggerChange, onClose } = context;
  const content = ref.current;
  // Track the trigger node only while this content is mounted. A replaced
  // trigger must rebind `pointerleave`; doing that from state on the root
  // would render again while the tooltip is closed.
  const [trigger, setTrigger] = React.useState<TooltipTriggerElement | null>(null);
  useLayoutEffect(() => {
    setTrigger(triggerRef.current);
    return subscribeToTriggerChange(setTrigger);
  }, [triggerRef, subscribeToTriggerChange]);

  const { onPointerInTransitChange } = providerContext;

  const handleRemoveGraceArea = React.useCallback(() => {
    setPointerGraceArea(null);
    onPointerInTransitChange(false);
  }, [onPointerInTransitChange]);

  const handleCreateGraceArea = React.useCallback(
    (event: PointerEvent, hoverTarget: HTMLElement) => {
      const currentTarget = event.currentTarget as HTMLElement;
      const isCrossDocument = getOwnerDocument(currentTarget) !== getOwnerDocument(hoverTarget);
      const currentOffset = isCrossDocument ? getFrameOffset(currentTarget) : { x: 0, y: 0 };
      const targetOffset = isCrossDocument ? getFrameOffset(hoverTarget) : { x: 0, y: 0 };
      const exitPoint = {
        x: event.clientX + currentOffset.x,
        y: event.clientY + currentOffset.y,
      };
      const currentRect = offsetRect(currentTarget.getBoundingClientRect(), currentOffset);
      const exitSide = getExitSideFromRect(exitPoint, currentRect);
      const paddedExitPoints = getPaddedExitPoints(exitPoint, exitSide);
      const hoverTargetRect = offsetRect(hoverTarget.getBoundingClientRect(), targetOffset);
      const hoverTargetPoints = getPointsFromRect(hoverTargetRect);
      const graceArea = getHull([...paddedExitPoints, ...hoverTargetPoints]);
      setPointerGraceArea(graceArea);
      onPointerInTransitChange(true);
    },
    [onPointerInTransitChange],
  );

  React.useEffect(() => {
    return () => handleRemoveGraceArea();
  }, [handleRemoveGraceArea]);

  React.useEffect(() => {
    if (trigger && content) {
      const handleTriggerLeave = (event: PointerEvent) => handleCreateGraceArea(event, content);
      const handleContentLeave = (event: PointerEvent) => handleCreateGraceArea(event, trigger);

      trigger.addEventListener('pointerleave', handleTriggerLeave);
      content.addEventListener('pointerleave', handleContentLeave);
      return () => {
        trigger.removeEventListener('pointerleave', handleTriggerLeave);
        content.removeEventListener('pointerleave', handleContentLeave);
      };
    }
  }, [trigger, content, handleCreateGraceArea, handleRemoveGraceArea]);

  React.useEffect(() => {
    if (pointerGraceArea) {
      const ownerDocuments = new Set([
        getOwnerDocument(content),
        getOwnerDocument(triggerRef.current),
      ]);
      const isCrossDocument = ownerDocuments.size > 1;
      const handleTrackPointerGrace = (event: PointerEvent) => {
        const target = event.target as HTMLElement;
        const offset = isCrossDocument ? getFrameOffset(target) : { x: 0, y: 0 };
        const pointerPosition = { x: event.clientX + offset.x, y: event.clientY + offset.y };
        const hasEnteredTarget = triggerRef.current?.contains(target) || content?.contains(target);
        const isPointerOutsideGraceArea = !isPointInPolygon(pointerPosition, pointerGraceArea);

        if (hasEnteredTarget) {
          handleRemoveGraceArea();
        } else if (isPointerOutsideGraceArea) {
          handleRemoveGraceArea();
          onClose();
        }
      };
      for (const ownerDocument of ownerDocuments) {
        ownerDocument.addEventListener('pointermove', handleTrackPointerGrace);
      }
      return () => {
        for (const ownerDocument of ownerDocuments) {
          ownerDocument.removeEventListener('pointermove', handleTrackPointerGrace);
        }
      };
    }
  }, [triggerRef, content, pointerGraceArea, onClose, handleRemoveGraceArea]);

  return <TooltipContentImpl {...props} ref={composedRefs} />;
});

type TooltipContentImplElement = React.ComponentRef<typeof PopperPrimitive.Content>;
type DismissableLayerProps = React.ComponentPropsWithoutRef<typeof DismissableLayer>;
type PopperContentProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Content>;
interface TooltipContentImplProps extends Omit<PopperContentProps, 'onPlaced'> {
  /**
   * A more descriptive label for accessibility purpose
   */
  'aria-label'?: string | undefined;

  /**
   * Event handler called when the escape key is down.
   * Can be prevented.
   */
  onEscapeKeyDown?: DismissableLayerProps['onEscapeKeyDown'] | undefined;
  /**
   * Event handler called when the a `pointerdown` event happens outside of the `Tooltip`.
   * Can be prevented.
   */
  onPointerDownOutside?: DismissableLayerProps['onPointerDownOutside'] | undefined;
}

const Slottable = createSlottable('TooltipContent');

const TooltipContentImpl = /* @__PURE__ */ React.forwardRef<
  TooltipContentImplElement,
  TooltipContentImplProps
>(
  // blank line to reduce diff noise
  function TooltipContentImpl(props: ScopedProps<TooltipContentImplProps>, forwardedRef) {
    const {
      __scopeTooltip,
      children,
      'aria-label': ariaLabel,
      id: idProp,
      onEscapeKeyDown,
      onPointerDownOutside,
      ...contentProps
    } = props;
    const context = useTooltipContext(CONTENT_NAME, __scopeTooltip);
    const popperScope = usePopperScope(__scopeTooltip);
    const hasIntersectedOnceRef = React.useRef(false);
    const { onClose, triggerRef, subscribeToTriggerChange, open } = context;

    // When this `Tooltip` is nested inside a modal layer (eg. a `Dialog`) but
    // portalled outside of it, register its content with the ancestor layer so
    // focus isn't reclaimed by the Dialog's FocusScope when tabbing away from
    // focusable content inside the tooltip. No-ops when there is no ancestor
    // layer. See: https://github.com/radix-ui/primitives/issues/3185
    const [contentNode, setContentNode] = React.useState<TooltipContentImplElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setContentNode);
    useFocusScopeBranch(contentNode);

    // Track whether the trigger has intersected the viewport during this open
    // cycle. Focusing a trigger that is outside the viewport causes the browser
    // to scroll it into view, which would otherwise close the tooltip
    // immediately. `forceMount` keeps this content mounted while closed, so the
    // flag has to reset on every open rather than only on mount.
    //
    // See: https://github.com/radix-ui/primitives/issues/1944
    React.useEffect(() => {
      hasIntersectedOnceRef.current = false;
      if (!open) {
        return;
      }

      if (typeof IntersectionObserver === 'undefined') {
        hasIntersectedOnceRef.current = true;
        return;
      }

      let observer: IntersectionObserver | undefined;

      const observeTrigger = (trigger: TooltipTriggerElement | null) => {
        observer?.disconnect();
        hasIntersectedOnceRef.current = false;
        if (!trigger) {
          return;
        }

        observer = new IntersectionObserver(
          ([entry]) => {
            if (entry?.isIntersecting) {
              hasIntersectedOnceRef.current = true;
              observer?.disconnect();
            }
          },
          {
            root: null,
            rootMargin: '0px',
            threshold: 0.1,
          },
        );
        observer.observe(trigger);
      };

      observeTrigger(triggerRef.current);
      const unsubscribe = subscribeToTriggerChange(observeTrigger);
      return () => {
        unsubscribe();
        observer?.disconnect();
      };
    }, [open, triggerRef, subscribeToTriggerChange]);

    // Close this tooltip if another one opens. `forceMount` keeps this content
    // mounted while closed, so ignore the open event dispatched by this
    // tooltip.
    React.useEffect(() => {
      const handleTooltipOpen = (event: Event) => {
        if ((event as CustomEvent).detail === context.contentId) {
          return;
        }
        onClose();
      };
      // oxlint-disable-next-line radix/no-global-dom -- Shared cross-tooltip event bus across all Tooltip instances.
      document.addEventListener(TOOLTIP_OPEN, handleTooltipOpen);
      // oxlint-disable-next-line radix/no-global-dom -- Shared cross-tooltip event bus across all Tooltip instances.
      return () => document.removeEventListener(TOOLTIP_OPEN, handleTooltipOpen);
    }, [context.contentId, onClose]);

    // Close the tooltip if the trigger is scrolled after it has already
    // intersected with the viewport during this open cycle
    React.useEffect(() => {
      if (!open) {
        return;
      }

      const handleScroll = (event: Event) => {
        const trigger = triggerRef.current;
        if (
          trigger &&
          isNode(event.target) &&
          event.target.contains(trigger) &&
          hasIntersectedOnceRef.current
        ) {
          onClose();
        }
      };
      // The trigger may be in another window's document, whose scroll events
      // don't reach this window
      const ownerWindow = getOwnerWindow(triggerRef.current);
      ownerWindow.addEventListener('scroll', handleScroll, { capture: true });
      return () => ownerWindow.removeEventListener('scroll', handleScroll, { capture: true });
    }, [open, triggerRef, onClose]);

    const { setContentId } = context;
    useLayoutEffect(() => {
      setContentId(idProp);
      return () => {
        setContentId(undefined);
      };
    }, [idProp, setContentId]);

    return (
      <DismissableLayer
        asChild
        disableOutsidePointerEvents={false}
        onEscapeKeyDown={onEscapeKeyDown}
        onPointerDownOutside={onPointerDownOutside}
        onFocusOutside={(event) => event.preventDefault()}
        onDismiss={onClose}
        deferPointerDownOutside
      >
        <PopperPrimitive.Content
          data-state={context.stateAttribute}
          // Following the ARIA tooltip pattern, the visible content acts as the
          // accessible description (referenced by the trigger's
          // `aria-describedby`) when no `aria-label` override is provided. This
          // lets `children` render a single time instead of being duplicated
          // into a visually hidden copy.
          role={ariaLabel ? undefined : 'tooltip'}
          id={ariaLabel ? undefined : context.contentId}
          {...popperScope}
          {...contentProps}
          ref={composedRefs}
          style={{
            ...contentProps.style,
            // re-namespace exposed content custom properties
            ...{
              '--radix-tooltip-content-transform-origin': 'var(--radix-popper-transform-origin)',
              '--radix-tooltip-content-available-width': 'var(--radix-popper-available-width)',
              '--radix-tooltip-content-available-height': 'var(--radix-popper-available-height)',
              '--radix-tooltip-trigger-width': 'var(--radix-popper-anchor-width)',
              '--radix-tooltip-trigger-height': 'var(--radix-popper-anchor-height)',
            },
          }}
        >
          <Slottable>{children}</Slottable>
          {ariaLabel ? (
            <VisuallyHiddenPrimitive.Root id={context.contentId} role="tooltip">
              {ariaLabel}
            </VisuallyHiddenPrimitive.Root>
          ) : null}
        </PopperPrimitive.Content>
      </DismissableLayer>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * TooltipArrow
 * -----------------------------------------------------------------------------------------------*/

type TooltipArrowElement = React.ComponentRef<typeof PopperPrimitive.Arrow>;
type PopperArrowProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Arrow>;
interface TooltipArrowProps extends PopperArrowProps {}

const TooltipArrow = /* @__PURE__ */ React.forwardRef<TooltipArrowElement, TooltipArrowProps>(
  function TooltipArrow(props: ScopedProps<TooltipArrowProps>, forwardedRef) {
    const { __scopeTooltip, ...arrowProps } = props;
    const popperScope = usePopperScope(__scopeTooltip);
    return <PopperPrimitive.Arrow {...popperScope} {...arrowProps} ref={forwardedRef} />;
  },
);

/* -----------------------------------------------------------------------------------------------*/

type Side = NonNullable<TooltipContentProps['side']>;
type RectBounds = Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'>;

function getFrameOffset(node: Node | null | undefined): Point {
  let x = 0;
  let y = 0;
  let currentWindow: Window | null = getOwnerWindow(node);
  while (currentWindow && currentWindow.frameElement) {
    try {
      const frameRect = currentWindow.frameElement.getBoundingClientRect();
      x += frameRect.left;
      y += frameRect.top;
      currentWindow = currentWindow.parent;
    } catch {
      break;
    }
  }
  return { x, y };
}

function offsetRect(rect: DOMRect, offset: Point): RectBounds {
  return {
    top: rect.top + offset.y,
    right: rect.right + offset.x,
    bottom: rect.bottom + offset.y,
    left: rect.left + offset.x,
  };
}

function getExitSideFromRect(point: Point, rect: RectBounds): Side {
  const top = Math.abs(rect.top - point.y);
  const bottom = Math.abs(rect.bottom - point.y);
  const right = Math.abs(rect.right - point.x);
  const left = Math.abs(rect.left - point.x);

  switch (Math.min(top, bottom, right, left)) {
    case left:
      return 'left';
    case right:
      return 'right';
    case top:
      return 'top';
    case bottom:
      return 'bottom';
    default:
      throw new Error('unreachable');
  }
}

function getPaddedExitPoints(exitPoint: Point, exitSide: Side, padding = 5) {
  const paddedExitPoints: Point[] = [];
  switch (exitSide) {
    case 'top':
      paddedExitPoints.push(
        { x: exitPoint.x - padding, y: exitPoint.y + padding },
        { x: exitPoint.x + padding, y: exitPoint.y + padding },
      );
      break;
    case 'bottom':
      paddedExitPoints.push(
        { x: exitPoint.x - padding, y: exitPoint.y - padding },
        { x: exitPoint.x + padding, y: exitPoint.y - padding },
      );
      break;
    case 'left':
      paddedExitPoints.push(
        { x: exitPoint.x + padding, y: exitPoint.y - padding },
        { x: exitPoint.x + padding, y: exitPoint.y + padding },
      );
      break;
    case 'right':
      paddedExitPoints.push(
        { x: exitPoint.x - padding, y: exitPoint.y - padding },
        { x: exitPoint.x - padding, y: exitPoint.y + padding },
      );
      break;
  }
  return paddedExitPoints;
}

function getPointsFromRect(rect: RectBounds) {
  const { top, right, bottom, left } = rect;
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
}

// Determine if a point is inside of a polygon.
// Based on https://github.com/substack/point-in-polygon
function isPointInPolygon(point: Point, polygon: Polygon) {
  const { x, y } = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const ii = polygon[i]!;
    const jj = polygon[j]!;
    const xi = ii.x;
    const yi = ii.y;
    const xj = jj.x;
    const yj = jj.y;

    // oxfmt-ignore
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }

  return inside;
}

// Returns a new array of points representing the convex hull of the given set of points.
// https://www.nayuki.io/page/convex-hull-algorithm
function getHull<P extends Point>(points: Readonly<Array<P>>): Array<P> {
  const newPoints: Array<P> = points.slice();
  newPoints.sort((a: Point, b: Point) => {
    if (a.x < b.x) return -1;
    else if (a.x > b.x) return +1;
    else if (a.y < b.y) return -1;
    else if (a.y > b.y) return +1;
    else return 0;
  });
  return getHullPresorted(newPoints);
}

// Returns the convex hull, assuming that each points[i] <= points[i + 1]. Runs in O(n) time.
function getHullPresorted<P extends Point>(points: Readonly<Array<P>>): Array<P> {
  if (points.length <= 1) return points.slice();

  const upperHull: Array<P> = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    while (upperHull.length >= 2) {
      const q = upperHull[upperHull.length - 1]!;
      const r = upperHull[upperHull.length - 2]!;
      if ((q.x - r.x) * (p.y - r.y) >= (q.y - r.y) * (p.x - r.x)) upperHull.pop();
      else break;
    }
    upperHull.push(p);
  }
  upperHull.pop();

  const lowerHull: Array<P> = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i]!;
    while (lowerHull.length >= 2) {
      const q = lowerHull[lowerHull.length - 1]!;
      const r = lowerHull[lowerHull.length - 2]!;
      if ((q.x - r.x) * (p.y - r.y) >= (q.y - r.y) * (p.x - r.x)) lowerHull.pop();
      else break;
    }
    lowerHull.push(p);
  }
  lowerHull.pop();

  if (
    upperHull.length === 1 &&
    lowerHull.length === 1 &&
    upperHull[0]!.x === lowerHull[0]!.x &&
    upperHull[0]!.y === lowerHull[0]!.y
  ) {
    return upperHull;
  } else {
    return upperHull.concat(lowerHull);
  }
}

export {
  createTooltipScope,
  //
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipPortal,
  TooltipContent,
  TooltipArrow,
  //
  TooltipProvider as Provider,
  Tooltip as Root,
  TooltipTrigger as Trigger,
  TooltipPortal as Portal,
  TooltipContent as Content,
  TooltipArrow as Arrow,
};
export type {
  TooltipProviderProps,
  TooltipProps,
  TooltipTriggerProps,
  TooltipPortalProps,
  TooltipContentProps,
  TooltipArrowProps,
};
