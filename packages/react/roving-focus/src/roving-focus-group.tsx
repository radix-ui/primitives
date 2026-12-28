import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { wrapArray } from '@radix-ui/utils/array';
import { composeEventHandlers, getOwnerWindow, getRootActiveElement } from '@radix-ui/utils/dom';
import { createCollection } from '@radix-ui/react-collection';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { useId } from '@radix-ui/utils/react/use-id';
import { Primitive } from '@radix-ui/react-primitive';
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { useDirection } from '@radix-ui/react-direction';
import type { Scope } from '@radix-ui/react-context';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';

import { useIsHydrated } from '@radix-ui/react-use-is-hydrated';

const ENTRY_FOCUS = 'rovingFocusGroup.onEntryFocus';
const EVENT_OPTIONS = { bubbles: false, cancelable: true };

/* -------------------------------------------------------------------------------------------------
 * RovingFocusGroup
 * -----------------------------------------------------------------------------------------------*/

const GROUP_NAME = 'RovingFocusGroup';

type ItemData = { id: string; focusable: boolean; active: boolean };
const [Collection, useCollection, createCollectionScope] = createCollection<
  HTMLSpanElement,
  ItemData
>(GROUP_NAME);

type ScopedProps<P> = P & { __scopeRovingFocusGroup?: Scope | undefined };
const [createRovingFocusGroupContext, createRovingFocusGroupScope] = createContextScope(
  GROUP_NAME,
  [createCollectionScope],
);

const Orientation = {
  Vertical: 'vertical',
  Horizontal: 'horizontal',
} as const;

const Direction = {
  LTR: 'ltr',
  RTL: 'rtl',
} as const;

type Orientation = (typeof Orientation)[keyof typeof Orientation];
type Direction = (typeof Direction)[keyof typeof Direction];

interface RovingFocusGroupOptions {
  /**
   * The orientation of the group.
   * Mainly so arrow navigation is done accordingly (left & right vs. up & down)
   */
  orientation?: Orientation | undefined;
  /**
   * The direction of navigation between items.
   */
  dir?: Direction | undefined;
  /**
   * Whether keyboard navigation should loop around
   * @defaultValue false
   */
  loop?: boolean | undefined;
}

type PendingFocusMove = {
  target: HTMLElement;
  intent: FocusIntent;
};

type RovingContextValue = RovingFocusGroupOptions & {
  currentTabStopId: string | null;
  onItemFocus(tabStopId: string): void;
  onItemShiftTab(): void;
  onFocusableItemAdd(): void;
  onFocusableItemRemove(): void;
  scheduleFocusMove(origin: HTMLElement, intent: FocusIntent): void;
  consumeFocusIntent(target: HTMLElement): FocusIntent | undefined;
};

const [RovingFocusProvider, useRovingFocusContext] =
  createRovingFocusGroupContext<RovingContextValue>(GROUP_NAME);

type RovingFocusGroupElement = RovingFocusGroupImplElement;
interface RovingFocusGroupProps extends RovingFocusGroupImplProps {}

const RovingFocusGroup = /* @__PURE__ */ React.forwardRef<
  RovingFocusGroupElement,
  RovingFocusGroupProps
>(
  // blank line to reduce diff noise
  function RovingFocusGroup(props: ScopedProps<RovingFocusGroupProps>, forwardedRef) {
    return (
      <Collection.Provider scope={props.__scopeRovingFocusGroup}>
        <Collection.Slot scope={props.__scopeRovingFocusGroup}>
          <RovingFocusGroupImpl {...props} ref={forwardedRef} />
        </Collection.Slot>
      </Collection.Provider>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

type RovingFocusGroupImplElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface RovingFocusGroupImplProps
  extends Omit<PrimitiveDivProps, 'dir'>, RovingFocusGroupOptions {
  currentTabStopId?: string | null | undefined;
  defaultCurrentTabStopId?: string | undefined;
  onCurrentTabStopIdChange?:
    | { bivarianceHack(tabStopId: string | null): void }['bivarianceHack']
    | undefined;
  onEntryFocus?: { bivarianceHack(event: Event): void }['bivarianceHack'] | undefined;
  preventScrollOnEntryFocus?: boolean | undefined;
}

const RovingFocusGroupImpl = /* @__PURE__ */ React.forwardRef<
  RovingFocusGroupImplElement,
  RovingFocusGroupImplProps
>(function RovingFocusGroupImpl(props: ScopedProps<RovingFocusGroupImplProps>, forwardedRef) {
  const {
    __scopeRovingFocusGroup,
    orientation,
    loop = false,
    dir,
    currentTabStopId: currentTabStopIdProp,
    defaultCurrentTabStopId,
    onCurrentTabStopIdChange,
    onEntryFocus,
    preventScrollOnEntryFocus = false,
    ...groupProps
  } = props;
  const ref = React.useRef<RovingFocusGroupImplElement>(null);
  const composedRefs = useComposedRefs(forwardedRef, ref);
  const direction = useDirection(dir);
  const [currentTabStopId, setCurrentTabStopId] = useControllableState({
    prop: currentTabStopIdProp,
    defaultProp: defaultCurrentTabStopId ?? null,
    onChange: onCurrentTabStopIdChange,
    caller: GROUP_NAME,
  });
  const [isTabbingBackOut, setIsTabbingBackOut] = React.useState(false);
  const handleEntryFocus = useCallbackRef(onEntryFocus);
  const getItems = useCollection(__scopeRovingFocusGroup);
  const isClickFocusRef = React.useRef(false);
  const isFocusedWhileDocumentBlurredRef = React.useRef(false);
  const pendingFocusMoveRef = React.useRef<PendingFocusMove | null>(null);
  const pendingTimersRef = React.useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const focusMoveCountRef = React.useRef(0);
  const loopRef = React.useRef(loop);

  useLayoutEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  // The group is only tabbable while it has focusable items, which register in
  // effects. In client renders we assume that it has some and correct that
  // before paint if it doesn't. Assuming that it has none would render almost
  // every group again as soon as it mounts.
  //
  // See: https://github.com/radix-ui/primitives/issues/4477
  const isHydrated = useIsHydrated();
  const [hasFocusableItems, setHasFocusableItems] = React.useState(isHydrated);
  const focusableItemsCountRef = React.useRef(0);
  const isMountedRef = React.useRef(false);

  const updateFocusableItemsCount = React.useCallback((change: 1 | -1) => {
    focusableItemsCountRef.current += change;
    // Items mount before the group, so wait until all of them have registered
    if (isMountedRef.current) {
      setHasFocusableItems(focusableItemsCountRef.current > 0);
    }
  }, []);

  useLayoutEffect(() => {
    isMountedRef.current = true;
    setHasFocusableItems(focusableItemsCountRef.current > 0);
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const clearPendingFocusMoves = React.useCallback(() => {
    for (const timerId of pendingTimersRef.current) {
      clearTimeout(timerId);
    }
    pendingTimersRef.current.clear();
  }, []);

  React.useEffect(() => clearPendingFocusMoves, [clearPendingFocusMoves]);

  const scheduleFocusMove = React.useCallback(
    (origin: HTMLElement, intent: FocusIntent) => {
      const scheduledAtMoveCount = focusMoveCountRef.current;
      // Snapshot directional candidates at keydown so removing or disabling `origin`
      // before the timer fires still advances in the pressed direction. When `origin`
      // is already absent from focusable nodes, fall back to all focusable nodes in
      // the pressed direction so navigation can recover onto a focusable item.
      let fallbackCandidates: HTMLElement[] | null = null;
      if (intent === 'prev' || intent === 'next') {
        const focusableNodes = getFocusableNodes(getItems());
        fallbackCandidates =
          getDirectionalCandidates(focusableNodes, intent, origin, loopRef.current) ??
          (intent === 'prev' ? [...focusableNodes].reverse() : focusableNodes);
      }

      /**
       * Imperative focus during keydown is risky so we prevent React's batching updates
       * to avoid potential bugs. See: https://github.com/facebook/react/issues/20332
       */
      const timerId = setTimeout(() => {
        pendingTimersRef.current.delete(timerId);

        const liveNodes = getFocusableNodes(getItems());
        let candidateNodes: HTMLElement[] = [];

        switch (intent) {
          case 'first': {
            candidateNodes = liveNodes;
            break;
          }
          case 'last': {
            candidateNodes = [...liveNodes].reverse();
            break;
          }
          case 'prev':
          case 'next': {
            // If an earlier deferred move already shifted focus, continue from the live
            // active item so rapid key presses chain instead of repeating the same step.
            const activeElement =
              focusMoveCountRef.current !== scheduledAtMoveCount
                ? getRootActiveElement(ref.current ?? origin)
                : null;
            const resolvedFromActive = activeElement
              ? getDirectionalCandidates(
                  liveNodes,
                  intent,
                  activeElement as HTMLElement,
                  loopRef.current,
                )
              : null;
            const resolved =
              resolvedFromActive ??
              getDirectionalCandidates(liveNodes, intent, origin, loopRef.current);

            if (resolved !== null) {
              candidateNodes = resolved;
            } else {
              const liveNodeSet = new Set(liveNodes);
              candidateNodes = (fallbackCandidates ?? []).filter((node) => liveNodeSet.has(node));
            }
            break;
          }
          default: {
            intent satisfies never;
          }
        }

        const didFocusMove = focusFirst(candidateNodes, false, (candidate) => {
          pendingFocusMoveRef.current = { target: candidate, intent };
          return () => {
            pendingFocusMoveRef.current = null;
          };
        });
        if (didFocusMove) {
          focusMoveCountRef.current += 1;
        }
      });

      pendingTimersRef.current.add(timerId);
    },
    [getItems],
  );

  const consumeFocusIntent = React.useCallback((target: HTMLElement) => {
    const pending = pendingFocusMoveRef.current;
    if (pending && pending.target === target) {
      pendingFocusMoveRef.current = null;
      return pending.intent;
    }
    return undefined;
  }, []);

  React.useEffect(() => {
    const node = ref.current;
    if (node) {
      node.addEventListener(ENTRY_FOCUS, handleEntryFocus);
      return () => node.removeEventListener(ENTRY_FOCUS, handleEntryFocus);
    }
  }, [handleEntryFocus]);

  React.useEffect(() => {
    const node = ref.current;
    if (node) {
      const ownerWindow = getOwnerWindow(node);
      const handleWindowFocus = () => {
        if (getRootActiveElement(node) !== node) {
          isFocusedWhileDocumentBlurredRef.current = false;
        }
      };
      ownerWindow.addEventListener('focus', handleWindowFocus);
      return () => ownerWindow.removeEventListener('focus', handleWindowFocus);
    }
  }, []);

  return (
    <RovingFocusProvider
      scope={__scopeRovingFocusGroup}
      orientation={orientation}
      dir={direction}
      loop={loop}
      currentTabStopId={currentTabStopId}
      onItemFocus={React.useCallback(
        (tabStopId) => setCurrentTabStopId(tabStopId),
        [setCurrentTabStopId],
      )}
      onItemShiftTab={React.useCallback(() => {
        clearPendingFocusMoves();
        // Applied synchronously: an ancestor `FocusScope` (Dialog, Popover) computes its
        // tabbable edges during this same keydown. With the root still at `tabIndex={0}` it
        // was taken as the first tabbable, so Shift+Tab from an item did not wrap.
        // See: https://github.com/radix-ui/primitives/issues/4313 (same class as #3077)
        ReactDOM.flushSync(() => setIsTabbingBackOut(true));
      }, [clearPendingFocusMoves])}
      onFocusableItemAdd={React.useCallback(
        () => updateFocusableItemsCount(1),
        [updateFocusableItemsCount],
      )}
      onFocusableItemRemove={React.useCallback(
        () => updateFocusableItemsCount(-1),
        [updateFocusableItemsCount],
      )}
      scheduleFocusMove={scheduleFocusMove}
      consumeFocusIntent={consumeFocusIntent}
    >
      <Primitive.div
        tabIndex={isTabbingBackOut || !hasFocusableItems ? -1 : 0}
        data-orientation={orientation}
        {...groupProps}
        ref={composedRefs}
        style={{ outline: 'none', ...props.style }}
        onMouseDownCapture={composeEventHandlers(props.onMouseDownCapture, () => {
          isClickFocusRef.current = true;
        })}
        onMouseDown={composeEventHandlers(
          props.onMouseDown,
          (event) => {
            if (event.defaultPrevented) {
              isClickFocusRef.current = false;
            } else if (event.button === 0) {
              clearPendingFocusMoves();
            }
          },
          { checkForDefaultPrevented: false },
        )}
        onFocus={composeEventHandlers(props.onFocus, (event) => {
          // We normally wouldn't need this check, because we already check
          // that the focus is on the current target and not bubbling to it.
          // We do this because Safari doesn't focus buttons when clicked, and
          // instead, the wrapper will get focused and not through a bubbling event.
          const isKeyboardFocus = !isClickFocusRef.current;
          const isFocusRestoration =
            isFocusedWhileDocumentBlurredRef.current && event.relatedTarget === null;

          if (
            event.target === event.currentTarget &&
            isKeyboardFocus &&
            !isTabbingBackOut &&
            !isFocusRestoration
          ) {
            const entryFocusEvent = new CustomEvent(ENTRY_FOCUS, EVENT_OPTIONS);
            event.currentTarget.dispatchEvent(entryFocusEvent);

            if (!entryFocusEvent.defaultPrevented) {
              const items = getItems().filter((item) => item.focusable);
              const activeItem = items.find((item) => item.active);
              const currentItem = items.find((item) => item.id === currentTabStopId);
              const candidateItems = [activeItem, currentItem, ...items].filter(
                Boolean,
              ) as typeof items;
              const candidateNodes = candidateItems.map((item) => item.ref.current!);
              focusFirst(candidateNodes, preventScrollOnEntryFocus);
            }
          }

          isClickFocusRef.current = false;
          isFocusedWhileDocumentBlurredRef.current = false;
        })}
        onBlur={composeEventHandlers(props.onBlur, (event) => {
          isFocusedWhileDocumentBlurredRef.current =
            event.target === event.currentTarget &&
            getRootActiveElement(event.currentTarget) === event.currentTarget;
          setIsTabbingBackOut(false);
        })}
      />
    </RovingFocusProvider>
  );
});

/* -------------------------------------------------------------------------------------------------
 * RovingFocusGroupItem
 * -----------------------------------------------------------------------------------------------*/

const ITEM_NAME = 'RovingFocusGroupItem';

type RovingFocusItemElement = React.ComponentRef<typeof Primitive.span>;
type PrimitiveSpanProps = React.ComponentPropsWithoutRef<typeof Primitive.span>;
interface RovingFocusItemProps extends Omit<PrimitiveSpanProps, 'children'> {
  tabStopId?: string | undefined;
  focusable?: boolean | undefined;
  active?: boolean | undefined;
  onRovingFocus?: ((intent: FocusIntent) => void) | undefined;
  children?:
    | React.ReactNode
    | ((props: { hasTabStop: boolean; isCurrentTabStop: boolean }) => React.ReactNode)
    | undefined;
}

const RovingFocusGroupItem = /* @__PURE__ */ React.forwardRef<
  RovingFocusItemElement,
  RovingFocusItemProps
>(
  // blank line to reduce diff noise
  function RovingFocusGroupItem(props: ScopedProps<RovingFocusItemProps>, forwardedRef) {
    const {
      __scopeRovingFocusGroup,
      focusable = true,
      active = false,
      tabStopId,
      onRovingFocus,
      children,
      ...itemProps
    } = props;
    const autoId = useId();
    const id = tabStopId || autoId;
    const context = useRovingFocusContext(ITEM_NAME, __scopeRovingFocusGroup);
    const isCurrentTabStop = context.currentTabStopId === id;

    const { onFocusableItemAdd, onFocusableItemRemove, currentTabStopId } = context;

    const isHydrated = useIsHydrated();

    // The group is only tabbable while it has registered focusable items.
    //
    // Post-hydration (e.g. when a `Dialog`/`Popover` opens) we register in a
    // layout effect so the count (and therefore the group's `tabIndex`) is
    // resolved before paint. Otherwise focus libraries such as `FocusScope` can
    // read a stale `tabIndex` when auto-focusing on open.
    //
    // See: https://github.com/radix-ui/primitives/issues/3077
    useLayoutEffect(() => {
      if (!isHydrated || !focusable) {
        return;
      }

      onFocusableItemAdd();
      return () => onFocusableItemRemove();
    }, [isHydrated, focusable, onFocusableItemAdd, onFocusableItemRemove]);

    // Before hydration we register in a passive effect instead. Running a
    // layout effect during hydration would trigger a synchronous re-render
    // mid-hydration, so we keep the pre-hydration path asynchronous.
    React.useEffect(() => {
      if (isHydrated || !focusable) {
        return;
      }

      onFocusableItemAdd();
      return () => onFocusableItemRemove();
    }, [isHydrated, focusable, onFocusableItemAdd, onFocusableItemRemove]);

    return (
      <Collection.ItemSlot
        scope={__scopeRovingFocusGroup}
        id={id}
        focusable={focusable}
        active={active}
      >
        <Primitive.span
          tabIndex={isCurrentTabStop ? 0 : -1}
          data-orientation={context.orientation}
          {...itemProps}
          ref={forwardedRef}
          onMouseDown={composeEventHandlers(props.onMouseDown, (event) => {
            // We prevent focusing non-focusable items on `mousedown`.
            // Even though the item has tabIndex={-1}, that only means take it out of the tab order.
            if (!focusable) event.preventDefault();
            // Safari doesn't focus a button when clicked so we run our logic on mousedown also
            else context.onItemFocus(id);
          })}
          onFocus={composeEventHandlers(props.onFocus, (event) => {
            context.onItemFocus(id);
            if (event.target === event.currentTarget) {
              const focusIntent = context.consumeFocusIntent(event.currentTarget);
              if (focusIntent !== undefined) {
                onRovingFocus?.(focusIntent);
              }
            }
          })}
          onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
            if (event.key === 'Tab' && event.shiftKey) {
              context.onItemShiftTab();
              return;
            }

            if (event.target !== event.currentTarget) return;

            const focusIntent = getFocusIntent(event, context.orientation, context.dir);

            if (focusIntent !== undefined) {
              if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
              event.preventDefault();
              context.scheduleFocusMove(event.currentTarget, focusIntent);
            }
          })}
        >
          {typeof children === 'function'
            ? children({ isCurrentTabStop, hasTabStop: currentTabStopId != null })
            : children}
        </Primitive.span>
      </Collection.ItemSlot>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

const MAP_KEY_TO_FOCUS_INTENT: Record<string, FocusIntent> = {
  ArrowLeft: 'prev',
  ArrowUp: 'prev',
  ArrowRight: 'next',
  ArrowDown: 'next',
  PageUp: 'first',
  Home: 'first',
  PageDown: 'last',
  End: 'last',
};

function getDirectionAwareKey(key: string, dir?: Direction) {
  if (dir !== Direction.RTL) return key;
  return key === 'ArrowLeft' ? 'ArrowRight' : key === 'ArrowRight' ? 'ArrowLeft' : key;
}

type FocusIntent = 'first' | 'last' | 'prev' | 'next';

function getFocusIntent(event: React.KeyboardEvent, orientation?: Orientation, dir?: Direction) {
  const key = getDirectionAwareKey(event.key, dir);
  if (orientation === Orientation.Vertical && ['ArrowLeft', 'ArrowRight'].includes(key)) {
    return undefined;
  }
  if (orientation === Orientation.Horizontal && ['ArrowUp', 'ArrowDown'].includes(key)) {
    return undefined;
  }
  return MAP_KEY_TO_FOCUS_INTENT[key];
}

function getFocusableNodes(
  items: Array<{ focusable: boolean; ref: React.RefObject<HTMLElement | null> }>,
) {
  return items
    .filter((item) => item.focusable)
    .map((item) => item.ref.current)
    .filter((node): node is HTMLElement => node !== null);
}

function getDirectionalCandidates(
  focusableNodes: HTMLElement[],
  intent: 'prev' | 'next',
  currentNode: HTMLElement,
  loop: boolean,
): HTMLElement[] | null {
  const orderedNodes = intent === 'prev' ? [...focusableNodes].reverse() : focusableNodes;
  const currentIndex = orderedNodes.indexOf(currentNode);
  if (currentIndex === -1) {
    return null;
  }
  return loop ? wrapArray(orderedNodes, currentIndex + 1) : orderedNodes.slice(currentIndex + 1);
}

function focusFirst(
  candidates: HTMLElement[],
  preventScroll = false,
  onBeforeCandidateFocus?: (candidate: HTMLElement) => () => void,
): boolean {
  for (const candidate of candidates) {
    const previouslyFocusedElement = getRootActiveElement(candidate);
    // if focus is already where we want to go, we don't want to keep going through the candidates
    if (candidate === previouslyFocusedElement) {
      return false;
    }
    const cleanup = onBeforeCandidateFocus?.(candidate);
    try {
      candidate.focus({ preventScroll });
    } finally {
      cleanup?.();
    }
    if (getRootActiveElement(candidate) !== previouslyFocusedElement) {
      return true;
    }
  }
  return false;
}

export {
  createRovingFocusGroupScope,
  //
  RovingFocusGroup,
  RovingFocusGroupItem,
  //
  RovingFocusGroup as Root,
  RovingFocusGroupItem as Item,
};
export type { FocusIntent, RovingFocusGroupProps, RovingFocusItemProps };
