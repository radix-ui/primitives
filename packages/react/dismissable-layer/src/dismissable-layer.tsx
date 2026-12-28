import * as React from 'react';
import { canUseDOM } from '@radix-ui/utils/can-use-dom';
import {
  composeEventHandlers,
  getOwnerDocument,
  getOwnerWindow,
  isNode,
} from '@radix-ui/utils/dom';
import { Primitive, dispatchDiscreteCustomEvent } from '@radix-ui/react-primitive';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import { createContextScope, type Scope } from '@radix-ui/react-context';

/* -------------------------------------------------------------------------------------------------
 * DismissableLayerProvider
 * -----------------------------------------------------------------------------------------------*/

type ScopedProps<P = {}> = P & { __scopeDismissableLayer?: Scope | undefined };
const [createDismissableLayerProviderContext, createDismissableLayerScope] =
  createContextScope('DismissableLayer');

const PROVIDER_NAME = 'DismissableLayerProvider';

interface DismissableLayerContextValue {
  onInertElementsAdded: (nodes: Set<Element>) => void;
}

const [DismissableLayerProviderContextProvider, useDismissableLayerProviderContext] =
  createDismissableLayerProviderContext<DismissableLayerContextValue>(PROVIDER_NAME, {
    onInertElementsAdded: () => void 0,
  });

export interface DismissableLayerProviderProps {
  children: React.ReactNode;
  /**
   * Called when a modal layer renders elements added to the `body` inert.
   *
   * While a modal layer is open it sets `pointer-events: none` on the `body`,
   * which is inherited by elements appended to the `body` afterwards (eg. the
   * full-viewport "drag cover" some charting/drag libraries create on pointer
   * down). By default those elements stay inert. Use this handler to opt
   * specific elements back into pointer interactions, eg. by setting
   * `pointer-events` on them. Only the top-most modal layer's handler is called.
   */
  onInertElementsAdded?: ((nodes: Set<Element>) => void) | undefined;
}

const DismissableLayerProvider: React.FC<DismissableLayerProviderProps> = (
  props: ScopedProps<DismissableLayerProviderProps>,
) => {
  const { __scopeDismissableLayer, onInertElementsAdded, children } = props;
  const onInertElementsAddedFn = useCallbackRef(onInertElementsAdded);

  return (
    <DismissableLayerProviderContextProvider
      scope={__scopeDismissableLayer}
      onInertElementsAdded={onInertElementsAddedFn}
    >
      {children}
    </DismissableLayerProviderContextProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * DismissableLayer
 * -----------------------------------------------------------------------------------------------*/
const CONTEXT_UPDATE = 'dismissableLayer.update';
const POINTER_DOWN_OUTSIDE = 'dismissableLayer.pointerDownOutside';
const FOCUS_OUTSIDE = 'dismissableLayer.focusOutside';

let originalBodyPointerEvents: string;

const DismissableLayerContext = React.createContext({
  layers: new Set<DismissableLayerElement>(),
  layersWithOutsidePointerEventsDisabled: new Set<DismissableLayerElement>(),
  branches: new Set<DismissableLayerBranchElement>(),
  inertCallbacks: new Map<DismissableLayerElement, (nodes: Set<Element>) => void>(),

  // Outside elements that belong to a layer's own dismiss affordance (eg, a
  // dialog overlay). Pressing them should dismiss the layer regardless of
  // whether or not they stop propagation.
  //
  // See https://github.com/radix-ui/primitives/issues/3346
  dismissableSurfaces: new Set<DismissableLayerBranchElement>(),

  // The nearest ancestor layer of each layer in the React tree, used to keep
  // nested layers above their ancestors when they register first (eg. when
  // both mount in the same commit, since effects run from the inside out).
  //
  // See https://github.com/radix-ui/primitives/issues/4382
  parentLayerRefs: new WeakMap<DismissableLayerElement, ParentLayerRef>(),
});

type ParentLayerRef = React.RefObject<DismissableLayerElement | null>;

const ParentLayerContext = React.createContext<ParentLayerRef | null>(null);

type DismissableLayerElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface DismissableLayerProps extends PrimitiveDivProps {
  /**
   * When `true`, hover/focus/click interactions will be disabled on elements outside
   * the `DismissableLayer`. Users will need to click twice on outside elements to
   * interact with them: once to close the `DismissableLayer`, and again to trigger the element.
   */
  disableOutsidePointerEvents?: boolean | undefined;
  /**
   * When `true`, a `'pointerdown'` event outside of the layered element will
   * wait for the interaction's click event before dispatching, allowing
   * third-party code to stop propagation of later events and cancel dismissal.
   */
  deferPointerDownOutside?: boolean | undefined;
  /**
   * Event handler called when the escape key is down.
   * Can be prevented.
   */
  onEscapeKeyDown?: { bivarianceHack(event: KeyboardEvent): void }['bivarianceHack'] | undefined;
  /**
   * Event handler called when the a `pointerdown` event happens outside of the `DismissableLayer`.
   * Can be prevented.
   */
  onPointerDownOutside?:
    | { bivarianceHack(event: PointerDownOutsideEvent): void }['bivarianceHack']
    | undefined;
  /**
   * Event handler called when the focus moves outside of the `DismissableLayer`.
   * Can be prevented.
   */
  onFocusOutside?: { bivarianceHack(event: FocusOutsideEvent): void }['bivarianceHack'] | undefined;
  /**
   * Event handler called when an interaction happens outside the `DismissableLayer`.
   * Specifically, when a `pointerdown` event happens outside or focus moves outside of it.
   * Can be prevented.
   */
  onInteractOutside?:
    | { bivarianceHack(event: PointerDownOutsideEvent | FocusOutsideEvent): void }['bivarianceHack']
    | undefined;
  /**
   * Handler called when the `DismissableLayer` should be dismissed
   */
  onDismiss?: (() => void) | undefined;
}

let bodyPointerEventsObserver: MutationObserver | null = null;

const DismissableLayer = /* @__PURE__ */ React.forwardRef<
  DismissableLayerElement,
  DismissableLayerProps
>(
  // blank line to reduce diff noise
  function DismissableLayer(props: ScopedProps<DismissableLayerProps>, forwardedRef) {
    const {
      disableOutsidePointerEvents = false,
      deferPointerDownOutside = false,
      onEscapeKeyDown,
      onPointerDownOutside,
      onFocusOutside,
      onInteractOutside,
      onDismiss,
      __scopeDismissableLayer,
      ...layerProps
    } = props;
    const context = React.useContext(DismissableLayerContext);
    const parentLayerRef = React.useContext(ParentLayerContext);
    const [node, setNode] = React.useState<DismissableLayerElement | null>(null);
    const nodeRef = React.useRef<DismissableLayerElement>(null);
    const ownerDocument = canUseDOM ? getOwnerDocument(node) : undefined;
    const [, force] = React.useState({});
    const composedRefs = useComposedRefs(forwardedRef, setNode, nodeRef);
    const layers = Array.from(context.layers);
    const highestLayerWithOutsidePointerEventsDisabledIndex = Math.max(
      -1,
      ...Array.from(context.layersWithOutsidePointerEventsDisabled, (layer) =>
        layers.indexOf(layer),
      ),
    );
    const index = node ? layers.indexOf(node) : -1;
    // Apply the override before the effect disables `body` pointer-events so
    // the layer is never painted while inheriting `none`
    //
    // See https://github.com/radix-ui/primitives/issues/4093
    const isBodyPointerEventsDisabled =
      context.layersWithOutsidePointerEventsDisabled.size > 0 || disableOutsidePointerEvents;
    const isPointerEventsEnabled = index >= highestLayerWithOutsidePointerEventsDisabledIndex;
    const isDeferredPointerDownOutsideRef = React.useRef(false);

    const pointerDownOutside = usePointerDownOutside(
      (event) => {
        onPointerDownOutside?.(event);
        onInteractOutside?.(event);
        if (!event.defaultPrevented) onDismiss?.();
      },
      {
        ownerDocument,
        deferPointerDownOutside,
        isDeferredPointerDownOutsideRef,
        dismissableSurfaces: context.dismissableSurfaces,
        shouldHandlePointerDownOutside: React.useCallback(
          (event: PointerEvent) => {
            const target = event.composedPath()[0] ?? event.target;
            if (!isNode(target)) {
              return false;
            }

            const isPointerDownOnBranch = [...context.branches].some((branch) =>
              isEventWithinElement(event, branch),
            );
            return isPointerEventsEnabled && !isPointerDownOnBranch;
          },
          [context.branches, isPointerEventsEnabled],
        ),
      },
    );

    // Focus moving into an ancestor layer while this layer mounts comes from
    // the ancestor's own mount auto-focus when both open in the same commit,
    // rather than from the user leaving this layer
    //
    // See https://github.com/radix-ui/primitives/issues/4383
    const isMountingRef = React.useRef(true);
    React.useEffect(() => {
      isMountingRef.current = true;
      const timerId = window.setTimeout(() => {
        isMountingRef.current = false;
      }, 0);
      return () => window.clearTimeout(timerId);
    }, []);

    const focusOutside = useFocusOutside((event) => {
      if (isDeferredPointerDownOutsideRef.current) {
        return;
      }

      const target = event.target as HTMLElement;
      const isFocusInBranch = [...context.branches].some((branch) => branch.contains(target));
      if (isFocusInBranch) return;
      if (
        isMountingRef.current &&
        isInsideAncestorLayer(context.parentLayerRefs, parentLayerRef, target)
      ) {
        return;
      }
      onFocusOutside?.(event);
      onInteractOutside?.(event);
      if (!event.defaultPrevented) onDismiss?.();
    }, ownerDocument);

    // Stabilize via `useCallbackRef` rather than `useEffectEvent`: React's
    // native `useEffectEvent` returns a stale closure inside `forwardRef`
    // components on React 19.2.x, which caused escape handlers to observe
    // mount-time props/state instead of the latest values.
    //
    // We should revert this to use useEffectEvent when the fix lands in React.
    //
    // - https://github.com/radix-ui/primitives/issues/4014
    // - https://github.com/react/react/pull/34831
    const handleKeyDown = useCallbackRef((event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }

      // An Escape pressed while an IME composition is open cancels the composition or the
      // conversion, so it belongs to the input method, not to the layer. On macOS it arrives
      // with the real key: Chromium sends `key: "Escape"` with `isComposing: true` and
      // `keyCode: 229`, and Safari sends it after `compositionend` with `isComposing: false`
      // and `keyCode: 229`, so the key alone does not tell them apart.
      if (event.isComposing || event.keyCode === 229) {
        return;
      }

      // Decide "highest" from the live layer set at event time, not from the
      // index captured at render. The top layer's last render can predate its
      // own registration, leaving the render-time index stale (-1), so an
      // Escape in that window would otherwise be ignored entirely.
      // See https://github.com/radix-ui/primitives/issues/4253
      const activeLayers = Array.from(context.layers);
      const isHighestLayer = node != null && activeLayers[activeLayers.length - 1] === node;
      if (!isHighestLayer) {
        return;
      }

      onEscapeKeyDown?.(event);
      if (!event.defaultPrevented && onDismiss) {
        event.preventDefault();
        onDismiss();
      }
    });

    // Attach the listener whenever the layer is mounted and let the handler
    // decide at event time whether this layer is on top. Gating the
    // attachment on the render-time index misses the case where the layer
    // registered after its last render.
    // See https://github.com/radix-ui/primitives/issues/4253
    React.useEffect(() => {
      if (!node || !ownerDocument) {
        return;
      }

      ownerDocument.addEventListener('keydown', handleKeyDown, { capture: true });
      return () => ownerDocument.removeEventListener('keydown', handleKeyDown, { capture: true });
    }, [ownerDocument, node, handleKeyDown]);

    const { onInertElementsAdded } = useDismissableLayerProviderContext(
      'DismissableLayer',
      __scopeDismissableLayer,
    );

    React.useEffect(() => {
      if (!node || !ownerDocument) {
        return;
      }

      if (disableOutsidePointerEvents) {
        if (context.layersWithOutsidePointerEventsDisabled.size === 0) {
          originalBodyPointerEvents = ownerDocument.body.style.pointerEvents;
          ownerDocument.body.style.pointerEvents = 'none';
          bodyPointerEventsObserver = observeBodyPointerEvents(ownerDocument, context);
        }
        context.layersWithOutsidePointerEventsDisabled.add(node);
        context.inertCallbacks.set(node, onInertElementsAdded);
      }
      addLayer(context, node, parentLayerRef);
      dispatchUpdate();
      return () => {
        // We must remove this layer from the disabled set whenever
        // `disableOutsidePointerEvents` becomes `false` (eg, when a modal
        // closes but stays mounted during an exit animation) and not only on
        // unmount. Otherwise the `body` `pointer-events` could be left as
        // `none` when multiple layers overlap.
        //
        // See: https://github.com/radix-ui/primitives/issues/3645
        if (disableOutsidePointerEvents) {
          context.layersWithOutsidePointerEventsDisabled.delete(node);
          context.inertCallbacks.delete(node);
          if (context.layersWithOutsidePointerEventsDisabled.size === 0) {
            ownerDocument.body.style.pointerEvents = originalBodyPointerEvents;
            bodyPointerEventsObserver?.disconnect();
            bodyPointerEventsObserver = null;
          }
        }
      };
    }, [
      node,
      ownerDocument,
      disableOutsidePointerEvents,
      context,
      parentLayerRef,
      onInertElementsAdded,
    ]);

    /**
     * We purposefully prevent combining this effect with the
     * `disableOutsidePointerEvents` effect because a change to
     * `disableOutsidePointerEvents` would remove this layer from the stack and
     * add it to the end again so the layering order wouldn't be _creation
     * order_. We only want them to be removed from context stacks when
     * unmounted.
     */
    React.useEffect(() => {
      return () => {
        if (!node) {
          return;
        }
        context.layers.delete(node);
        context.layersWithOutsidePointerEventsDisabled.delete(node);
        context.parentLayerRefs.delete(node);
        context.inertCallbacks.delete(node);
        dispatchUpdate();
      };
    }, [node, context]);

    React.useEffect(() => {
      const handleUpdate = () => force({});
      // oxlint-disable-next-line radix/no-global-dom -- Shared cross-layer event bus across all DismissableLayer instances.
      document.addEventListener(CONTEXT_UPDATE, handleUpdate);
      return () => {
        // oxlint-disable-next-line radix/no-global-dom -- Shared cross-layer event bus across all DismissableLayer instances.
        document.removeEventListener(CONTEXT_UPDATE, handleUpdate);
      };
    }, []);

    return (
      <ParentLayerContext.Provider value={nodeRef}>
        <Primitive.div
          {...layerProps}
          ref={composedRefs}
          style={{
            pointerEvents: isBodyPointerEventsDisabled
              ? isPointerEventsEnabled
                ? 'auto'
                : 'none'
              : undefined,
            ...props.style,
          }}
          onFocusCapture={composeEventHandlers(props.onFocusCapture, focusOutside.onFocusCapture)}
          onBlurCapture={composeEventHandlers(props.onBlurCapture, focusOutside.onBlurCapture)}
          onPointerDownCapture={composeEventHandlers(
            props.onPointerDownCapture,
            pointerDownOutside.onPointerDownCapture,
          )}
        />
      </ParentLayerContext.Provider>
    );
  },
);

/**
 * Adds `layer` to the stack in creation order, except that it is placed below
 * any already registered layers nested inside it so it never sits above them.
 */
function addLayer(
  context: React.ContextType<typeof DismissableLayerContext>,
  layer: DismissableLayerElement,
  parentLayerRef: ParentLayerRef | null,
) {
  if (parentLayerRef) {
    context.parentLayerRefs.set(layer, parentLayerRef);
  }
  if (context.layers.has(layer)) {
    return;
  }

  const layers = [...context.layers];
  const firstNestedLayerIndex = layers.findIndex((otherLayer) =>
    isNestedLayer(context.parentLayerRefs, otherLayer, layer),
  );
  if (firstNestedLayerIndex === -1) {
    context.layers.add(layer);
    return;
  }

  layers.splice(firstNestedLayerIndex, 0, layer);
  context.layers.clear();
  for (const orderedLayer of layers) {
    context.layers.add(orderedLayer);
  }
}

function isInsideAncestorLayer(
  parentLayerRefs: WeakMap<DismissableLayerElement, ParentLayerRef>,
  parentLayerRef: ParentLayerRef | null,
  target: Node,
) {
  let ancestorLayer = parentLayerRef?.current;
  while (ancestorLayer) {
    if (ancestorLayer.contains(target)) {
      return true;
    }
    ancestorLayer = parentLayerRefs.get(ancestorLayer)?.current;
  }
  return false;
}

function isNestedLayer(
  parentLayerRefs: WeakMap<DismissableLayerElement, ParentLayerRef>,
  layer: DismissableLayerElement,
  ancestorLayer: DismissableLayerElement,
) {
  let parentLayer = parentLayerRefs.get(layer)?.current;
  while (parentLayer) {
    if (parentLayer === ancestorLayer) {
      return true;
    }
    parentLayer = parentLayerRefs.get(parentLayer)?.current;
  }
  return false;
}

/* -------------------------------------------------------------------------------------------------
 * DismissableLayerBranch
 * -----------------------------------------------------------------------------------------------*/

type DismissableLayerBranchElement = React.ComponentRef<typeof Primitive.div>;
interface DismissableLayerBranchProps extends PrimitiveDivProps {}

const DismissableLayerBranch = /* @__PURE__ */ React.forwardRef<
  DismissableLayerBranchElement,
  DismissableLayerBranchProps
>(function DismissableLayerBranch(props, forwardedRef) {
  const context = React.useContext(DismissableLayerContext);
  const ref = React.useRef<DismissableLayerBranchElement>(null);
  const composedRefs = useComposedRefs(forwardedRef, ref);

  React.useEffect(() => {
    const node = ref.current;
    if (node) {
      context.branches.add(node);
      return () => {
        context.branches.delete(node);
      };
    }
  }, [context.branches]);

  return <Primitive.div {...props} ref={composedRefs} />;
});

/* -----------------------------------------------------------------------------------------------*/

const NOOP_CLICK_LISTENER_FOR_IOS_SAFARI_TAPS = () => {};

/**
 * Registers a node as a "dismiss surface" for the enclosing DismissableLayer
 */
function useDismissableLayerSurface(): React.RefCallback<DismissableLayerBranchElement> {
  const context = React.useContext(DismissableLayerContext);
  const [node, setNode] = React.useState<DismissableLayerBranchElement | null>(null);

  React.useEffect(() => {
    if (!node) {
      return;
    }
    context.dismissableSurfaces.add(node);
    node.addEventListener('click', NOOP_CLICK_LISTENER_FOR_IOS_SAFARI_TAPS);
    return () => {
      context.dismissableSurfaces.delete(node);
      node.removeEventListener('click', NOOP_CLICK_LISTENER_FOR_IOS_SAFARI_TAPS);
    };
  }, [node, context.dismissableSurfaces]);

  return setNode;
}

type PointerDownOutsideEvent = CustomEvent<{ originalEvent: PointerEvent }>;
type FocusOutsideEvent = CustomEvent<{ originalEvent: FocusEvent }>;

const IS_TRUE = () => true;

/**
 * Listens for `pointerdown` outside a react subtree. We detect the start of the interaction on
 * `pointerdown`, then wait for `click` so external code can intercept later mouse events.
 * Returns props to pass to the node we want to check for outside events.
 */
function usePointerDownOutside(
  onPointerDownOutside: ((event: PointerDownOutsideEvent) => void) | undefined,
  args: {
    ownerDocument: Document | undefined;
    deferPointerDownOutside: boolean;
    isDeferredPointerDownOutsideRef: React.RefObject<boolean>;
    dismissableSurfaces: Set<DismissableLayerBranchElement>;
    shouldHandlePointerDownOutside?:
      | { bivarianceHack(event: PointerEvent): boolean }['bivarianceHack']
      | undefined;
  },
) {
  const {
    ownerDocument: ownerDocumentProp,
    deferPointerDownOutside = false,
    isDeferredPointerDownOutsideRef,
    dismissableSurfaces,
    shouldHandlePointerDownOutside = IS_TRUE,
  } = args;
  const handlePointerDownOutside = useCallbackRef(onPointerDownOutside) as EventListener;
  const isPointerInsideReactTreeRef = React.useRef(false);
  const isPointerDownOutsideRef = React.useRef(false);
  const interceptedOutsideInteractionEventsRef = React.useRef<Map<string, boolean>>(new Map());
  const handleClickRef = React.useRef((_event: Event) => {});

  React.useEffect(() => {
    const ownerDocument = ownerDocumentProp ?? getOwnerDocument(null);
    let isListening = true;
    let outsidePointerId: number | null = null;
    const timers = new Set<number>();
    function resetOutsideInteraction() {
      outsidePointerId = null;
      isPointerDownOutsideRef.current = false;
      isDeferredPointerDownOutsideRef.current = false;
      interceptedOutsideInteractionEventsRef.current.clear();
    }

    function isOutsideInteractionIntercepted() {
      return Array.from(interceptedOutsideInteractionEventsRef.current.values()).some(Boolean);
    }

    function handleInteractionCapture(event: Event) {
      if (!isPointerDownOutsideRef.current) {
        return;
      }

      const isDismissableSurface = [...dismissableSurfaces].some((surface) =>
        isEventWithinElement(event, surface),
      );

      if (!isDismissableSurface) {
        interceptedOutsideInteractionEventsRef.current.set(event.type, true);
      }

      if (event.type === 'click') {
        const timerId = window.setTimeout(() => {
          timers.delete(timerId);
          if (isPointerDownOutsideRef.current) {
            handleClickRef.current(event);
          }
        }, 0);
        timers.add(timerId);
      }
    }

    function handleInteractionBubble(event: Event) {
      if (isPointerDownOutsideRef.current) {
        interceptedOutsideInteractionEventsRef.current.set(event.type, false);
      }
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.composedPath()[0] ?? event.target;
      if (target && !isPointerInsideReactTreeRef.current) {
        if (!shouldHandlePointerDownOutside(event)) {
          ownerDocument.removeEventListener('click', handleClickRef.current);
          resetOutsideInteraction();
          isPointerInsideReactTreeRef.current = false;
          return;
        }

        const eventDetail = { originalEvent: event };
        const shouldDefer =
          event.pointerType === 'touch' ||
          (event.button === 0 && (deferPointerDownOutside || event.pointerType === 'pen'));
        outsidePointerId = event.pointerId;
        isPointerDownOutsideRef.current = true;
        isDeferredPointerDownOutsideRef.current = shouldDefer;
        interceptedOutsideInteractionEventsRef.current.clear();

        function handleAndDispatchPointerDownOutsideEvent() {
          ownerDocument.removeEventListener('click', handleClickRef.current);
          const wasOutsideInteractionIntercepted =
            deferPointerDownOutside && isOutsideInteractionIntercepted();
          resetOutsideInteraction();

          if (!wasOutsideInteractionIntercepted) {
            handleAndDispatchCustomEvent(
              POINTER_DOWN_OUTSIDE,
              handlePointerDownOutside,
              eventDetail,
              { discrete: true },
            );
          }
        }

        /**
         * When deferring, we need to wait for a click event because:
         *
         * 1. On touch devices, browsers implement a ~350ms delay between the
         *    time the user stops touching the display and when the browser
         *    executes events. We need to ensure we don't reactivate
         *    pointer-events within this timeframe otherwise the browser may
         *    execute events that should have been prevented.
         *
         * 2. Browser extensions and other third-party code may call
         *    `stopPropagation` on later mouse events like `mousedown`,
         *    `mouseup`, or `click`. Waiting lets those intercepted events
         *    cancel the outside interaction before we dismiss the layer. See
         *    https://github.com/radix-ui/primitives/issues/2055
         *
         * Additionally, this also lets us deal automatically with cancellations
         * when a click event isn't raised because the page was considered
         * scrolled/drag-scrolled, long-pressed, etc.
         *
         * This is why we also continuously remove the previous listener,
         * because we cannot be certain that it was raised, and therefore
         * cleaned-up.
         *
         * For non-primary buttons, we dispatch the event immediately because we
         * cannot be certain that the event was canceled.
         */
        if (!shouldDefer) {
          handleAndDispatchPointerDownOutsideEvent();
        } else {
          ownerDocument.removeEventListener('click', handleClickRef.current);
          handleClickRef.current = (event: Event) => {
            if (event.isTrusted) {
              handleAndDispatchPointerDownOutsideEvent();
              return;
            }

            // Programmatic clicks can fire during a React commit, where
            // flushSync is not allowed.
            // See https://github.com/radix-ui/primitives/issues/4121
            queueMicrotask(() => {
              if (isListening && isPointerDownOutsideRef.current) {
                handleAndDispatchPointerDownOutsideEvent();
              }
            });
          };
          ownerDocument.addEventListener('click', handleClickRef.current, { once: true });
        }
      } else {
        // We need to remove the event listener in case the outside click has been canceled.
        // See: https://github.com/radix-ui/primitives/issues/2171
        ownerDocument.removeEventListener('click', handleClickRef.current);
        resetOutsideInteraction();
      }
      isPointerInsideReactTreeRef.current = false;
    };

    // A canceled pointer never raises a `click`, so stop waiting for one.
    // Otherwise the interaction would stay pending and focus moving outside
    // would be ignored.
    const handlePointerCancel = (event: PointerEvent) => {
      if (!isPointerDownOutsideRef.current || event.pointerId !== outsidePointerId) {
        return;
      }

      ownerDocument.removeEventListener('click', handleClickRef.current);
      resetOutsideInteraction();
    };

    // Listen during capture so that the pending state is cleared even if the
    // event's propagation is stopped
    ownerDocument.addEventListener('pointercancel', handlePointerCancel, true);

    const outsideInteractionEvents = [
      'pointerup',
      'mousedown',
      'mouseup',
      'touchstart',
      'touchend',
      'click',
    ];

    for (const eventName of outsideInteractionEvents) {
      ownerDocument.addEventListener(eventName, handleInteractionCapture, true);
      ownerDocument.addEventListener(eventName, handleInteractionBubble);
    }

    /**
     * if this hook executes in a component that mounts via a `pointerdown` event, the event
     * would bubble up to the document and trigger a `pointerDownOutside` event. We avoid
     * this by delaying the event listener registration on the document.
     * This is not React specific, but rather how the DOM works, ie:
     * ```
     * button.addEventListener('pointerdown', () => {
     *   console.log('I will log');
     *   document.addEventListener('pointerdown', () => {
     *     console.log('I will also log');
     *   })
     * });
     */
    const timerId = window.setTimeout(() => {
      timers.delete(timerId);
      ownerDocument.addEventListener('pointerdown', handlePointerDown);
    }, 0);
    timers.add(timerId);
    return () => {
      isListening = false;
      resetOutsideInteraction();
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
      ownerDocument.removeEventListener('pointerdown', handlePointerDown);
      ownerDocument.removeEventListener('pointercancel', handlePointerCancel, true);
      ownerDocument.removeEventListener('click', handleClickRef.current);
      for (const eventName of outsideInteractionEvents) {
        ownerDocument.removeEventListener(eventName, handleInteractionCapture, true);
        ownerDocument.removeEventListener(eventName, handleInteractionBubble);
      }
    };
  }, [
    ownerDocumentProp,
    handlePointerDownOutside,
    deferPointerDownOutside,
    isDeferredPointerDownOutsideRef,
    dismissableSurfaces,
    shouldHandlePointerDownOutside,
  ]);

  return {
    // ensures we check React component tree (not just DOM tree)
    onPointerDownCapture: () => (isPointerInsideReactTreeRef.current = true),
  };
}

/**
 * Listens for when focus happens outside a react subtree.
 * Returns props to pass to the root (node) of the subtree we want to check.
 */
function useFocusOutside(
  onFocusOutside?: (event: FocusOutsideEvent) => void,
  ownerDocumentProp?: Document,
) {
  const handleFocusOutside = useCallbackRef(onFocusOutside) as EventListener;
  const isFocusInsideReactTreeRef = React.useRef(false);
  const lastFocusedBeforeWindowBlurRef = React.useRef<Element | null>(null);

  React.useEffect(() => {
    const ownerDocument = ownerDocumentProp ?? getOwnerDocument(null);
    const ownerWindow = getOwnerWindow(ownerDocument);
    let clearLastFocusedTimer: number | undefined;

    const handleFocus = (event: FocusEvent) => {
      if (
        event.target &&
        !isFocusInsideReactTreeRef.current &&
        event.target !== lastFocusedBeforeWindowBlurRef.current
      ) {
        const eventDetail = { originalEvent: event };
        handleAndDispatchCustomEvent(FOCUS_OUTSIDE, handleFocusOutside, eventDetail, {
          discrete: false,
        });
      }
    };

    ownerDocument.addEventListener('focusin', handleFocus);

    const handleWindowBlur = () => {
      if (clearLastFocusedTimer !== undefined) {
        ownerWindow.clearTimeout(clearLastFocusedTimer);
        clearLastFocusedTimer = undefined;
      }
      lastFocusedBeforeWindowBlurRef.current = ownerDocument.activeElement;
    };

    const handleWindowFocus = () => {
      if (clearLastFocusedTimer !== undefined) {
        ownerWindow.clearTimeout(clearLastFocusedTimer);
      }
      // Clear after the current task so focusin fired during tab/window focus
      // restoration still matches, while subsequent in-page focus changes work normally.
      clearLastFocusedTimer = ownerWindow.setTimeout(() => {
        lastFocusedBeforeWindowBlurRef.current = null;
        clearLastFocusedTimer = undefined;
      }, 0);
    };

    ownerWindow.addEventListener('blur', handleWindowBlur);
    ownerWindow.addEventListener('focus', handleWindowFocus);

    return () => {
      ownerDocument.removeEventListener('focusin', handleFocus);
      ownerWindow.removeEventListener('blur', handleWindowBlur);
      ownerWindow.removeEventListener('focus', handleWindowFocus);
      if (clearLastFocusedTimer !== undefined) {
        ownerWindow.clearTimeout(clearLastFocusedTimer);
      }
      lastFocusedBeforeWindowBlurRef.current = null;
    };
  }, [ownerDocumentProp, handleFocusOutside]);

  return {
    onFocusCapture: () => (isFocusInsideReactTreeRef.current = true),
    onBlurCapture: () => (isFocusInsideReactTreeRef.current = false),
  };
}

function isEventWithinElement(event: Event, element: Element): boolean {
  const path = event.composedPath();
  if (path.length > 0) {
    return path.includes(element);
  }
  return isNode(event.target) && element.contains(event.target);
}

function dispatchUpdate() {
  const event = new CustomEvent(CONTEXT_UPDATE);
  // oxlint-disable-next-line radix/no-global-dom -- Shared cross-layer event bus across all DismissableLayer instances.
  document.dispatchEvent(event);
}

function handleAndDispatchCustomEvent<E extends CustomEvent, OriginalEvent extends Event>(
  name: string,
  handler: ((event: E) => void) | undefined,
  detail: { originalEvent: OriginalEvent } & (E extends CustomEvent<infer D> ? D : never),
  { discrete }: { discrete: boolean },
) {
  const target = detail.originalEvent.target;
  const event = new CustomEvent(name, { bubbles: false, cancelable: true, detail });
  if (handler) target.addEventListener(name, handler as EventListener, { once: true });

  if (discrete) {
    dispatchDiscreteCustomEvent(target, event);
  } else {
    target.dispatchEvent(event);
  }
}

/**
 * While outside pointer events are disabled we set `pointer-events: none` on
 * the `body`. Because `pointer-events` is inherited, any element that third
 * party code appends to the `body` *after* a layer opens also becomes
 * non-interactive. This silently breaks interactions that originate inside the
 * layer but rely on a helper element rendered on the `body`, eg. the
 * full-viewport "drag cover" overlay that charting/drag libraries (Plotly, d3,
 * etc.) create on pointer down to track a drag. The cover inherits
 * `pointer-events: none`, never receives `mousemove`/`mouseup`, and the drag
 * never tracks or ends.
 *
 * We observe the `body` for newly added top-level elements that inherit its
 * `pointer-events: none` and report them to the top-most disabled layer's
 * `onInertElementsAdded` handler. Consumers can opt those elements back into
 * pointer interactions while the rest of the page behind the layer stays inert.
 *
 * See: https://github.com/radix-ui/primitives/issues/3222
 */
function observeBodyPointerEvents(
  ownerDocument: Document,
  context: React.ContextType<typeof DismissableLayerContext>,
) {
  const body = ownerDocument.body;
  const observer = new MutationObserver((mutations) => {
    const addedNodes: Set<Element> = new Set();
    for (const mutation of mutations) {
      for (const addedNode of mutation.addedNodes) {
        if (
          isAnyElement(addedNode) &&
          isStylableElement(addedNode) &&
          // elements will be inert if the element has no `pointer-events` style
          // (inherits from the body by default) or has explicit
          // `pointer-events: inherit` (still inherits from the body since it's
          // a direct child)
          (addedNode.style.pointerEvents === '' || addedNode.style.pointerEvents === 'inherit')
        ) {
          addedNodes.add(addedNode);
        }
      }
    }

    if (addedNodes.size === 0) {
      return;
    }

    // Route to the top-most disabled layer whose nearest provider decides what
    // stays interactive during its interaction.
    const disabledLayers = [...context.layers].filter((layer) =>
      context.layersWithOutsidePointerEventsDisabled.has(layer),
    );
    const topLayer = disabledLayers[disabledLayers.length - 1];
    const onInertElementsAdded = topLayer ? context.inertCallbacks.get(topLayer) : undefined;
    onInertElementsAdded?.(addedNodes);
  });
  observer.observe(body, { childList: true });
  return observer;
}

function isAnyElement(node: Node): node is Element {
  const view = node.ownerDocument?.defaultView;
  return view ? node instanceof view.Element : node instanceof Element;
}

function isStylableElement(node: Element): node is Element & { style: CSSStyleDeclaration } {
  return 'style' in node && node.style != null && typeof node.style === 'object';
}

export {
  createDismissableLayerScope,
  //
  DismissableLayerProvider,
  DismissableLayer,
  DismissableLayerBranch,
  useDismissableLayerSurface,
  //
  DismissableLayerProvider as Provider,
  DismissableLayer as Root,
  DismissableLayerBranch as Branch,
};
export type { DismissableLayerProps };
