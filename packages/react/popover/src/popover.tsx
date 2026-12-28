import * as React from 'react';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { concatAriaDescribedby } from '@radix-ui/utils/aria';
import {
  composeEventHandlers,
  createUntabbableRadioCheck,
  findVisible,
  getNextTabbableCandidates,
  getOwnerDocument,
  getRootActiveElement,
  isFrame,
  isNode,
  isRadioInputElement,
  isTabbableCandidate,
  isVisible,
} from '@radix-ui/utils/dom';
import { useElementId, useLabelId } from '@radix-ui/utils/react/use-label-id';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { DismissableLayer, DismissableLayerBranch } from '@radix-ui/react-dismissable-layer';
import { useFocusGuards } from '@radix-ui/react-focus-guards';
import {
  FocusScope,
  FocusScopeBranchProvider,
  useFocusScopeBranch,
  useFocusScopeBranchRegistry,
  useFocusScopeTabBoundary,
} from '@radix-ui/react-focus-scope';
import type { FocusScopeBranchRegistry } from '@radix-ui/react-focus-scope';
import { useId } from '@radix-ui/utils/react/use-id';
import * as PopperPrimitive from '@radix-ui/react-popper';
import { createPopperScope } from '@radix-ui/react-popper';
import {
  Portal as PortalPrimitive,
  unstable_PortalRegistryProvider as PortalRegistryProvider,
  unstable_usePortalRegistry as usePortalRegistry,
} from '@radix-ui/react-portal';
import { Presence } from '@radix-ui/react-presence';
import { Primitive } from '@radix-ui/react-primitive';
import { createSlot } from '@radix-ui/react-slot';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import * as VisuallyHiddenPrimitive from '@radix-ui/react-visually-hidden';
import { hideOthers } from '@radix-ui/utils/aria-hidden';
import { RemoveScroll } from 'react-remove-scroll';

import type { Scope } from '@radix-ui/react-context';

/* -------------------------------------------------------------------------------------------------
 * Popover
 * -----------------------------------------------------------------------------------------------*/

const POPOVER_NAME = 'Popover';

type ScopedProps<P> = P & { __scopePopover?: Scope | undefined };
const [createPopoverContext, createPopoverScope] = createContextScope(POPOVER_NAME, [
  createPopperScope,
]);
const usePopperScope = createPopperScope();

interface PopoverContextValue {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  focusProxyRef: React.RefObject<HTMLSpanElement | null>;
  beforeGuardRef: React.RefObject<HTMLSpanElement | null>;
  afterGuardRef: React.RefObject<HTMLSpanElement | null>;
  contentId: string;
  titleId: string | undefined;
  setTitleId: React.Dispatch<React.SetStateAction<string | undefined>>;
  descriptionIds: Set<string>;
  setDescriptionIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  open: boolean;
  onOpenChange(open: boolean): void;
  onOpenToggle(): void;
  hasCustomAnchor: boolean;
  onCustomAnchorAdd(): void;
  onCustomAnchorRemove(): void;
  hasFocusProxy: boolean;
  onFocusProxyAdd(): void;
  onFocusProxyRemove(): void;
  onContentTabOrderRemove(): void;
  onContentTabOrderRestore(): void;
  modal: boolean;
}

const [PopoverProvider, usePopoverContext] =
  createPopoverContext<PopoverContextValue>(POPOVER_NAME);

interface PopoverProps {
  children?: React.ReactNode | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: { bivarianceHack(open: boolean): void }['bivarianceHack'] | undefined;
  modal?: boolean | undefined;
}

const Popover: React.FC<PopoverProps> = (props: ScopedProps<PopoverProps>) => {
  const {
    __scopePopover,
    children,
    open: openProp,
    defaultOpen,
    onOpenChange,
    modal = false,
  } = props;
  const popperScope = usePopperScope(__scopePopover);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const focusProxyRef = React.useRef<HTMLSpanElement>(null);
  const beforeGuardRef = React.useRef<HTMLSpanElement>(null);
  const afterGuardRef = React.useRef<HTMLSpanElement>(null);
  const restoreContentTabOrderRef = React.useRef(() => {});
  const [hasCustomAnchor, setHasCustomAnchor] = React.useState(false);
  const [hasFocusProxy, setHasFocusProxy] = React.useState(false);
  const [titleId, setTitleId] = React.useState<string | undefined>(undefined);
  const [descriptionIds, setDescriptionIds] = React.useState(() => new Set<string>());
  const [open, setOpen] = useControllableState({
    prop: openProp,
    defaultProp: defaultOpen ?? false,
    onChange: onOpenChange,
    caller: POPOVER_NAME,
  });

  return (
    <PopperPrimitive.Root {...popperScope}>
      <PopoverProvider
        scope={__scopePopover}
        contentId={useId()}
        titleId={titleId}
        setTitleId={setTitleId}
        descriptionIds={descriptionIds}
        setDescriptionIds={setDescriptionIds}
        triggerRef={triggerRef}
        contentRef={contentRef}
        focusProxyRef={focusProxyRef}
        beforeGuardRef={beforeGuardRef}
        afterGuardRef={afterGuardRef}
        open={open}
        onOpenChange={setOpen}
        onOpenToggle={React.useCallback(() => setOpen((prevOpen) => !prevOpen), [setOpen])}
        hasCustomAnchor={hasCustomAnchor}
        onCustomAnchorAdd={React.useCallback(() => setHasCustomAnchor(true), [])}
        onCustomAnchorRemove={React.useCallback(() => setHasCustomAnchor(false), [])}
        hasFocusProxy={hasFocusProxy}
        onFocusProxyAdd={React.useCallback(() => setHasFocusProxy(true), [])}
        onFocusProxyRemove={React.useCallback(() => setHasFocusProxy(false), [])}
        onContentTabOrderRemove={React.useCallback(() => {
          const content = contentRef.current;
          if (content) {
            restoreContentTabOrderRef.current();
            const guards = [beforeGuardRef.current, afterGuardRef.current].filter(
              (guard): guard is HTMLSpanElement => guard !== null,
            );
            restoreContentTabOrderRef.current = removeFromTabOrder([
              // The browser moves on to the unchecked radios in a group when the
              // checked one is taken out of the tab order
              ...getTabbableCandidates(content, { includeUncheckedRadios: true }),
              ...guards,
            ]);
          }
        }, [])}
        onContentTabOrderRestore={React.useCallback(() => {
          restoreContentTabOrderRef.current();
          restoreContentTabOrderRef.current = () => {};
        }, [])}
        modal={modal}
      >
        {children}
      </PopoverProvider>
    </PopperPrimitive.Root>
  );
};

/* -------------------------------------------------------------------------------------------------
 * PopoverAnchor
 * -----------------------------------------------------------------------------------------------*/

const ANCHOR_NAME = 'PopoverAnchor';

type PopoverAnchorElement = React.ComponentRef<typeof PopperPrimitive.Anchor>;
type PopperAnchorProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Anchor>;
interface PopoverAnchorProps extends PopperAnchorProps {}

const PopoverAnchor = /* @__PURE__ */ React.forwardRef<PopoverAnchorElement, PopoverAnchorProps>(
  function PopoverAnchor(props: ScopedProps<PopoverAnchorProps>, forwardedRef) {
    const { __scopePopover, ...anchorProps } = props;
    const context = usePopoverContext(ANCHOR_NAME, __scopePopover);
    const popperScope = usePopperScope(__scopePopover);
    const { onCustomAnchorAdd, onCustomAnchorRemove } = context;

    React.useEffect(() => {
      onCustomAnchorAdd();
      return () => onCustomAnchorRemove();
    }, [onCustomAnchorAdd, onCustomAnchorRemove]);

    return <PopperPrimitive.Anchor {...popperScope} {...anchorProps} ref={forwardedRef} />;
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopoverTrigger
 * -----------------------------------------------------------------------------------------------*/

const TRIGGER_NAME = 'PopoverTrigger';

type PopoverTriggerElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface PopoverTriggerProps extends PrimitiveButtonProps {}

const PopoverTrigger = /* @__PURE__ */ React.forwardRef<PopoverTriggerElement, PopoverTriggerProps>(
  function PopoverTrigger(props: ScopedProps<PopoverTriggerProps>, forwardedRef) {
    const { __scopePopover, ...triggerProps } = props;
    const context = usePopoverContext(TRIGGER_NAME, __scopePopover);
    const popperScope = usePopperScope(__scopePopover);
    const composedTriggerRef = useComposedRefs(forwardedRef, context.triggerRef);
    const tabBoundary = useFocusScopeTabBoundary();

    const trigger = (
      <Primitive.button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={context.open}
        aria-controls={context.open ? context.contentId : undefined}
        data-state={getState(context.open)}
        {...triggerProps}
        ref={composedTriggerRef}
        onClick={composeEventHandlers(props.onClick, context.onOpenToggle)}
        onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
          // A scope around the trigger (eg. a modal `Dialog`) is paused while the
          // popover is open, so it doesn't wrap focus when shift-tabbing back
          // from its first item. Wrap it here so that focus doesn't escape.
          const isShiftTab =
            event.key === 'Tab' &&
            event.shiftKey &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey;
          if (!isShiftTab || !context.open || !context.hasFocusProxy || !tabBoundary) {
            return;
          }
          const candidates = getTabbableCandidates(tabBoundary).filter(
            (candidate) => !candidate.hasAttribute('data-radix-popover-focus-sentinel'),
          );
          if (findVisible(candidates, tabBoundary) === event.currentTarget) {
            event.preventDefault();
            focusCandidates(candidates, 'backward');
          }
        })}
      />
    );

    return (
      <>
        {context.hasCustomAnchor ? (
          trigger
        ) : (
          <PopperPrimitive.Anchor asChild {...popperScope}>
            {trigger}
          </PopperPrimitive.Anchor>
        )}

        {/* Proxy tab order between the trigger and content that is portalled away from it. As a
            dismissable layer branch, focusing it doesn't dismiss the popover. */}
        {context.open && context.hasFocusProxy && (
          <DismissableLayerBranch asChild>
            <VisuallyHiddenPrimitive.Root
              aria-hidden
              tabIndex={0}
              data-radix-popover-focus-sentinel="trigger"
              ref={context.focusProxyRef}
              onFocus={(event) => {
                const content = context.contentRef.current;
                const previouslyFocusedElement = event.relatedTarget as HTMLElement | null;
                // Focus handed over by the content keeps moving from here in
                // the trigger's tab order
                if (!content || content.contains(previouslyFocusedElement)) {
                  return;
                }
                const wasTriggerFocused = previouslyFocusedElement === context.triggerRef.current;
                context.onContentTabOrderRestore();
                const candidates = getTabbableCandidates(content);
                if (!focusCandidates(candidates, wasTriggerFocused ? 'forward' : 'backward')) {
                  content.focus();
                }
              }}
            />
          </DismissableLayerBranch>
        )}
      </>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopoverPortal
 * -----------------------------------------------------------------------------------------------*/

const PORTAL_NAME = 'PopoverPortal';

type PortalContextValue = { forceMount?: true | undefined };
const [PortalProvider, usePortalContext] = createPopoverContext<PortalContextValue>(PORTAL_NAME, {
  forceMount: undefined,
});

type PortalProps = React.ComponentPropsWithoutRef<typeof PortalPrimitive>;
interface PopoverPortalProps {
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

const PopoverPortal: React.FC<PopoverPortalProps> = (props: ScopedProps<PopoverPortalProps>) => {
  const { __scopePopover, forceMount, children, container } = props;
  const context = usePopoverContext(PORTAL_NAME, __scopePopover);
  return (
    <PortalProvider scope={__scopePopover} forceMount={forceMount}>
      <Presence present={forceMount || context.open}>
        <PortalPrimitive asChild container={container}>
          {children}
        </PortalPrimitive>
      </Presence>
    </PortalProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * PopoverContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'PopoverContent';

interface PopoverContentProps extends PopoverContentTypeProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const PopoverContent = /* @__PURE__ */ React.forwardRef<
  PopoverContentTypeElement,
  PopoverContentProps
>(
  // blank line to reduce diff noise
  function PopoverContent(props: ScopedProps<PopoverContentProps>, forwardedRef) {
    const portalContext = usePortalContext(CONTENT_NAME, props.__scopePopover);
    const { forceMount = portalContext.forceMount, ...contentProps } = props;
    const context = usePopoverContext(CONTENT_NAME, props.__scopePopover);
    return (
      <Presence present={forceMount || context.open}>
        {context.modal ? (
          <PopoverContentModal {...contentProps} ref={forwardedRef} />
        ) : (
          <PopoverContentNonModal {...contentProps} ref={forwardedRef} />
        )}
      </Presence>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

const Slot = createSlot('PopoverContent.RemoveScroll');

type PopoverContentTypeElement = PopoverContentImplElement;
interface PopoverContentTypeProps extends Omit<
  PopoverContentImplProps,
  'trapFocus' | 'disableOutsidePointerEvents' | 'branchRegistry' | 'branchNodes'
> {}

const PopoverContentModal = /* @__PURE__ */ React.forwardRef<
  PopoverContentTypeElement,
  PopoverContentTypeProps
>(
  // blank line to reduce diff noise
  function PopoverContentModal(props: ScopedProps<PopoverContentTypeProps>, forwardedRef) {
    const context = usePopoverContext(CONTENT_NAME, props.__scopePopover);
    const contentRef = React.useRef<HTMLDivElement>(null);
    const [content, setContent] = React.useState<HTMLDivElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, contentRef, setContent);
    const isRightClickOutsideRef = React.useRef(false);

    // Make sure the whole tree has focus guards as our `Popover` may be
    // the last element in the DOM (because of the `Portal`)
    useFocusGuards(content ? getOwnerDocument(content) : null);

    // Allows nested portalled layers to register themselves as branches of this
    // modal `Popover` so focus isn't reclaimed and scroll isn't locked for
    // them. See: https://github.com/radix-ui/primitives/issues/3423
    const { nodes: branchNodes, registry: branchRegistry } = useFocusScopeBranchRegistry();
    const portalRegistry = usePortalRegistry();

    // aria-hide everything except the content and layers portalled from within
    // it (better supported equivalent to setting aria-modal)
    React.useEffect(() => {
      const content = contentRef.current;
      if (content) {
        const ownerDocument = getOwnerDocument(content);
        const portalledElements = [...portalRegistry.elements].filter(
          (element) => getOwnerDocument(element) === ownerDocument,
        );
        const hiddenOthers = hideOthers(
          new Set([content, ...portalledElements]),
          ownerDocument.body,
        );
        const unsubscribe = portalRegistry.subscribe((element) => {
          if (getOwnerDocument(element) === ownerDocument) {
            return hiddenOthers.keep(element);
          }
        });
        return () => {
          unsubscribe();
          hiddenOthers();
        };
      }
    }, [portalRegistry]);

    return (
      <PortalRegistryProvider registry={portalRegistry}>
        <RemoveScroll
          as={Slot}
          allowPinchZoom
          shards={React.useMemo(
            () => [contentRef, ...branchNodes.map((node) => ({ current: node }))],
            [contentRef, branchNodes],
          )}
        >
          <PopoverContentImpl
            {...props}
            ref={composedRefs}
            branchNodes={branchNodes}
            branchRegistry={branchRegistry}
            // we make sure we're not trapping once it's been closed
            // (closed !== unmounted when animating out)
            trapFocus={context.open}
            disableOutsidePointerEvents
            onCloseAutoFocus={composeEventHandlers(props.onCloseAutoFocus, (event) => {
              event.preventDefault();
              if (!isRightClickOutsideRef.current) context.triggerRef.current?.focus();
            })}
            onPointerDownOutside={composeEventHandlers(
              props.onPointerDownOutside,
              (event) => {
                const originalEvent = event.detail.originalEvent;
                const ctrlLeftClick = originalEvent.button === 0 && originalEvent.ctrlKey === true;
                const isRightClick = originalEvent.button === 2 || ctrlLeftClick;

                isRightClickOutsideRef.current = isRightClick;
              },
              { checkForDefaultPrevented: false },
            )}
            // When focus is trapped, a `focusout` event may still happen.
            // We make sure we don't trigger our `onDismiss` in such case.
            onFocusOutside={composeEventHandlers(
              props.onFocusOutside,
              (event) => event.preventDefault(),
              { checkForDefaultPrevented: false },
            )}
          />
        </RemoveScroll>
      </PortalRegistryProvider>
    );
  },
);

const PopoverContentNonModal = /* @__PURE__ */ React.forwardRef<
  PopoverContentTypeElement,
  PopoverContentTypeProps
>(
  // blank line to reduce diff noise
  function PopoverContentNonModal(props: ScopedProps<PopoverContentTypeProps>, forwardedRef) {
    const context = usePopoverContext(CONTENT_NAME, props.__scopePopover);
    const hasInteractedOutsideRef = React.useRef(false);
    const hasPointerDownOutsideRef = React.useRef(false);

    // Reopening while animating out keeps this content mounted, so forget the outside
    // interaction that closed it. Otherwise the next close does not focus the trigger.
    React.useEffect(() => {
      if (context.open) {
        hasInteractedOutsideRef.current = false;
        hasPointerDownOutsideRef.current = false;
      }
    }, [context.open]);

    const followsTriggerTabOrder = props.loopFocus === false && context.open;
    const tabBoundary = useFocusScopeTabBoundary();
    const blurTimerRef = React.useRef(0);
    const {
      onFocusProxyAdd,
      onFocusProxyRemove,
      onContentTabOrderRemove,
      onContentTabOrderRestore,
    } = context;

    React.useEffect(() => {
      if (followsTriggerTabOrder) {
        onFocusProxyAdd();
        return () => onFocusProxyRemove();
      }
    }, [followsTriggerTabOrder, onFocusProxyAdd, onFocusProxyRemove]);

    // Content that stays mounted once closed goes back into the tab order
    React.useEffect(() => {
      if (followsTriggerTabOrder && context.open) {
        return () => {
          window.clearTimeout(blurTimerRef.current);
          onContentTabOrderRestore();
        };
      }
    }, [followsTriggerTabOrder, context.open, onContentTabOrderRestore]);

    function isTabOrderNode(node: EventTarget | null) {
      return (
        node === context.focusProxyRef.current ||
        node === context.beforeGuardRef.current ||
        node === context.afterGuardRef.current ||
        (isNode(node) && !!context.contentRef.current?.contains(node))
      );
    }

    return (
      <>
        {followsTriggerTabOrder && context.open && (
          <DismissableLayerBranch asChild>
            <VisuallyHiddenPrimitive.Root
              aria-hidden
              tabIndex={0}
              data-radix-popover-focus-sentinel="before"
              ref={context.beforeGuardRef}
              onFocus={(event) => {
                if (isInTabOrder(event.currentTarget)) {
                  context.triggerRef.current?.focus();
                  onContentTabOrderRemove();
                }
              }}
            />
          </DismissableLayerBranch>
        )}
        <PopoverContentImpl
          {...props}
          ref={forwardedRef}
          trapFocus={false}
          disableOutsidePointerEvents={false}
          // While focus is outside the content, it's taken out of the tab order so that it's only
          // reachable through the focus proxy after the trigger, rather than from wherever it's
          // portalled to
          onOpenAutoFocus={composeEventHandlers(
            props.onOpenAutoFocus,
            (event) => {
              const content = event.currentTarget as HTMLElement;
              const isFocusOutside = !content.contains(getRootActiveElement(content));
              if (followsTriggerTabOrder && event.defaultPrevented && isFocusOutside) {
                onContentTabOrderRemove();
              }
            },
            { checkForDefaultPrevented: false },
          )}
          onFocusCapture={composeEventHandlers(props.onFocusCapture, () => {
            // Also runs for nested layers portalled out of the content. Their
            // triggers are in the content, so it has to stay in the tab order
            // for focus to move on from them.
            if (followsTriggerTabOrder) {
              window.clearTimeout(blurTimerRef.current);
              onContentTabOrderRestore();
            }
          })}
          onBlurCapture={composeEventHandlers(props.onBlurCapture, (event) => {
            if (!followsTriggerTabOrder || isTabOrderNode(event.relatedTarget)) {
              return;
            }
            if (event.relatedTarget) {
              onContentTabOrderRemove();
              return;
            }
            // There's no related target when focus moves into a frame, which may
            // be in the content. The frame only becomes the active element after
            // this event, so wait for that to find out.
            const content = event.currentTarget;
            window.clearTimeout(blurTimerRef.current);
            blurTimerRef.current = window.setTimeout(() => {
              if (!content.contains(getRootActiveElement(content))) {
                onContentTabOrderRemove();
              }
            }, 0);
          })}
          onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
            const content = context.contentRef.current;
            const focusProxy = context.focusProxyRef.current;
            const isTab =
              event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey;
            if (!isTab || !followsTriggerTabOrder || !content || !focusProxy) {
              return;
            }
            // The controls in a cross-origin frame can't be focused from here,
            // but the browser can tab to them. When one follows the trigger, let
            // it do so by moving focus next to the frame before it handles the key.
            // The browser doesn't wrap, so this leaves out frames before the trigger.
            const target = event.target as HTMLElement;
            let isLast = getTabbableCandidates(content).reverse().find(isVisible) === target;
            // Tab leaves a native radio group from any of its radios
            if (!isLast && isRadioInputElement(target)) {
              const candidates = getTabbableCandidates(content, { position: target });
              isLast =
                candidates.includes(target) &&
                !getNextTabbableCandidates(candidates, target).some(isVisible);
            }
            if (!isLast || isFrame(target)) {
              return;
            }
            const next = getCandidatesAfter(focusProxy, content, tabBoundary, {
              wrap: false,
            }).find((candidate) => isVisible(candidate) && !candidate.closest('[inert]'));
            if (next && isFrame(next) && !next.contentDocument) {
              focusProxy.focus();
              onContentTabOrderRemove();
            }
          })}
          onCloseAutoFocus={(event) => {
            props.onCloseAutoFocus?.(event);

            if (!event.defaultPrevented) {
              if (!hasInteractedOutsideRef.current) context.triggerRef.current?.focus();
              // Always prevent auto focus because we either focus manually or want user agent focus
              event.preventDefault();
            }

            hasInteractedOutsideRef.current = false;
            hasPointerDownOutsideRef.current = false;
          }}
          onInteractOutside={(event) => {
            props.onInteractOutside?.(event);

            const target = event.target as HTMLElement;
            const targetIsTrigger = context.triggerRef.current?.contains(target);
            // When following the trigger's tab order, focus moving onto the
            // trigger (eg. shift+tab from the first item) stays within the
            // popover's tab sequence, so closing after tabbing back into the
            // content still returns focus to the trigger
            const isTabOrderFocusOnTrigger =
              followsTriggerTabOrder &&
              targetIsTrigger &&
              event.detail.originalEvent.type === 'focusin';
            // A press can reopen the content while it animates out and be
            // reported after the refs are reset on open.
            const isTriggerPress =
              targetIsTrigger && event.detail.originalEvent.type === 'pointerdown';

            if (!event.defaultPrevented && !isTabOrderFocusOnTrigger && !isTriggerPress) {
              hasInteractedOutsideRef.current = true;
              if (event.detail.originalEvent.type === 'pointerdown') {
                hasPointerDownOutsideRef.current = true;
              }
            }

            // Focus leaving a frame in the content doesn't blur the content
            if (followsTriggerTabOrder && event.detail.originalEvent.type === 'focusin') {
              onContentTabOrderRemove();
            }

            // Prevent dismissing when clicking the trigger.
            // As the trigger is already setup to close, without doing so would
            // cause it to close and immediately open.
            if (targetIsTrigger) {
              event.preventDefault();
            }

            // On Safari if the trigger is inside a container with tabIndex={0},
            // when clicked we will get the pointer down outside event on the
            // trigger, but then a subsequent focus outside event on the
            // container, we ignore any focus outside event when we've already had
            // a pointer down outside event.
            if (event.detail.originalEvent.type === 'focusin' && hasPointerDownOutsideRef.current) {
              event.preventDefault();
            }
          }}
        />
        {followsTriggerTabOrder && context.open && (
          <DismissableLayerBranch asChild>
            <VisuallyHiddenPrimitive.Root
              aria-hidden
              tabIndex={0}
              data-radix-popover-focus-sentinel="after"
              ref={context.afterGuardRef}
              onFocus={(event) => {
                const content = context.contentRef.current;
                const element = context.focusProxyRef.current ?? context.triggerRef.current;
                if (!content || !element || !isInTabOrder(event.currentTarget)) {
                  return;
                }
                const candidates = getCandidatesAfter(element, content, tabBoundary);
                if (!focusCandidates(candidates, 'forward')) {
                  event.currentTarget.blur();
                }
                onContentTabOrderRemove();
              }}
            />
          </DismissableLayerBranch>
        )}
      </>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

type PopoverContentImplElement = React.ComponentRef<typeof PopperPrimitive.Content>;
type FocusScopeProps = React.ComponentPropsWithoutRef<typeof FocusScope>;
type DismissableLayerProps = React.ComponentPropsWithoutRef<typeof DismissableLayer>;
type PopperContentProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Content>;
interface PopoverContentImplProps
  extends Omit<PopperContentProps, 'onPlaced'>, Omit<DismissableLayerProps, 'onDismiss'> {
  /**
   * Whether focus should be trapped within the `Popover`
   * (default: false)
   */
  trapFocus?: FocusScopeProps['trapped'] | undefined;

  /**
   * Event handler called when auto-focusing on open.
   * Can be prevented.
   */
  onOpenAutoFocus?: FocusScopeProps['onMountAutoFocus'] | undefined;

  /**
   * Event handler called when auto-focusing on close.
   * Can be prevented.
   */
  onCloseAutoFocus?: FocusScopeProps['onUnmountAutoFocus'] | undefined;

  /**
   * When `true`, tabbing from the last item will focus the first tabbable and
   * shift+tab from the first item will focus the last tabbable. When `false`,
   * tabbing out of the content follows the trigger's place in the tab order:
   * tab from the last item focuses the next tabbable after the trigger, and
   * shift+tab from the first item focuses the trigger. Only applies to
   * non-modal popovers, modal popovers always loop focus.
   * @defaultValue true
   */
  loopFocus?: FocusScopeProps['loop'] | undefined;

  /**
   * Branch nodes registered by nested, portalled layers. Passed to the trapped
   * `FocusScope` so focus isn't reclaimed from them. Only provided by the modal
   * variant.
   * @internal
   */
  branchNodes?: HTMLElement[] | undefined;

  /**
   * Registry that nested, portalled layers use to register themselves as branches of this modal
   * `Popover`. Only provided by the modal variant.
   * @internal
   */
  branchRegistry?: FocusScopeBranchRegistry | undefined;
}

const PopoverContentImpl = /* @__PURE__ */ React.forwardRef<
  PopoverContentImplElement,
  PopoverContentImplProps
>(
  // blank line to reduce diff noise
  function PopoverContentImpl(props: ScopedProps<PopoverContentImplProps>, forwardedRef) {
    const {
      __scopePopover,
      trapFocus,
      loopFocus = true,
      onOpenAutoFocus,
      onCloseAutoFocus,
      disableOutsidePointerEvents,
      onEscapeKeyDown,
      onPointerDownOutside,
      onFocusOutside,
      onInteractOutside,
      'aria-describedby': ariaDescribedby,
      branchNodes,
      branchRegistry,
      ...contentProps
    } = props;
    const context = usePopoverContext(CONTENT_NAME, __scopePopover);
    const popperScope = usePopperScope(__scopePopover);

    // When this `Popover` is nested inside a modal layer (eg. a `Dialog`) but
    // portalled outside of it, register its content with the ancestor layer so
    // focus isn't reclaimed and scroll isn't locked for it. No-ops when there
    // is no ancestor layer. See:
    // https://github.com/radix-ui/primitives/issues/3423
    const [contentNode, setContentNode] = React.useState<PopoverContentImplElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setContentNode, context.contentRef);
    useFocusScopeBranch(contentNode);

    return (
      <FocusScopeBranchProvider registry={branchRegistry}>
        <FocusScope
          asChild
          loop={trapFocus || loopFocus}
          trapped={trapFocus}
          branches={branchNodes}
          onMountAutoFocus={onOpenAutoFocus}
          onUnmountAutoFocus={onCloseAutoFocus}
        >
          <DismissableLayer
            asChild
            disableOutsidePointerEvents={disableOutsidePointerEvents}
            onInteractOutside={onInteractOutside}
            onEscapeKeyDown={onEscapeKeyDown}
            onPointerDownOutside={onPointerDownOutside}
            onFocusOutside={onFocusOutside}
            onDismiss={() => context.onOpenChange(false)}
            deferPointerDownOutside
          >
            <PopperPrimitive.Content
              data-state={getState(context.open)}
              role="dialog"
              id={context.contentId}
              aria-labelledby={context.titleId}
              aria-describedby={
                context.descriptionIds.size > 0
                  ? concatAriaDescribedby(ariaDescribedby, ...context.descriptionIds)
                  : ariaDescribedby
              }
              {...popperScope}
              {...contentProps}
              ref={composedRefs}
              style={{
                ...contentProps.style,
                // re-namespace exposed content custom properties
                ...{
                  '--radix-popover-content-transform-origin':
                    'var(--radix-popper-transform-origin)',
                  '--radix-popover-content-available-width': 'var(--radix-popper-available-width)',
                  '--radix-popover-content-available-height':
                    'var(--radix-popper-available-height)',
                  '--radix-popover-trigger-width': 'var(--radix-popper-anchor-width)',
                  '--radix-popover-trigger-height': 'var(--radix-popper-anchor-height)',
                },
              }}
            />
          </DismissableLayer>
        </FocusScope>
      </FocusScopeBranchProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopoverTitle
 * -----------------------------------------------------------------------------------------------*/

type PopoverTitleElement = React.ComponentRef<typeof Primitive.h2>;
type PrimitiveHeading2Props = React.ComponentPropsWithoutRef<typeof Primitive.h2>;
interface PopoverTitleProps extends PrimitiveHeading2Props {}

const PopoverTitle = /* @__PURE__ */ React.forwardRef<PopoverTitleElement, PopoverTitleProps>(
  function PopoverTitle(props: ScopedProps<PopoverTitleProps>, forwardedRef) {
    const { __scopePopover, id: idProp, ...titleProps } = props;
    const context = usePopoverContext('PopoverTitle', __scopePopover);
    const generatedId = useId();
    const id = useLabelId({
      id: idProp,
      generatedId,
      asChild: titleProps.asChild,
      children: titleProps.children,
      labelId: context.titleId,
      setLabelId: context.setTitleId,
    });

    return <Primitive.h2 id={id} {...titleProps} ref={forwardedRef} />;
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopoverDescription
 * -----------------------------------------------------------------------------------------------*/

type PopoverDescriptionElement = React.ComponentRef<typeof Primitive.p>;
type PrimitiveParagraphProps = React.ComponentPropsWithoutRef<typeof Primitive.p>;
interface PopoverDescriptionProps extends PrimitiveParagraphProps {}

const PopoverDescription = /* @__PURE__ */ React.forwardRef<
  PopoverDescriptionElement,
  PopoverDescriptionProps
>(function PopoverDescription(props: ScopedProps<PopoverDescriptionProps>, forwardedRef) {
  const { __scopePopover, id: idProp, ...descriptionProps } = props;
  const context = usePopoverContext('PopoverDescription', __scopePopover);
  const { setDescriptionIds } = context;

  const generatedId = useId();
  const id = useElementId({
    id: idProp,
    generatedId,
    asChild: descriptionProps.asChild,
    children: descriptionProps.children,
  });

  useLayoutEffect(() => {
    if (id === undefined) {
      return undefined;
    }

    setDescriptionIds((descriptionIds) => {
      if (descriptionIds.has(id)) {
        return descriptionIds;
      }

      const newDescriptionIds = new Set(descriptionIds);
      newDescriptionIds.add(id);
      return newDescriptionIds;
    });
    return () => {
      setDescriptionIds((descriptionIds) => {
        const newDescriptionIds = new Set(descriptionIds);
        newDescriptionIds.delete(id);
        return newDescriptionIds.size === descriptionIds.size ? descriptionIds : newDescriptionIds;
      });
    };
  }, [setDescriptionIds, id]);

  return <Primitive.p id={id} {...descriptionProps} ref={forwardedRef} />;
});

/* -------------------------------------------------------------------------------------------------
 * PopoverClose
 * -----------------------------------------------------------------------------------------------*/

const CLOSE_NAME = 'PopoverClose';

type PopoverCloseElement = React.ComponentRef<typeof Primitive.button>;
interface PopoverCloseProps extends PrimitiveButtonProps {}

const PopoverClose = /* @__PURE__ */ React.forwardRef<PopoverCloseElement, PopoverCloseProps>(
  function PopoverClose(props: ScopedProps<PopoverCloseProps>, forwardedRef) {
    const { __scopePopover, ...closeProps } = props;
    const context = usePopoverContext(CLOSE_NAME, __scopePopover);
    return (
      <Primitive.button
        type="button"
        {...closeProps}
        ref={forwardedRef}
        onClick={composeEventHandlers(props.onClick, () => context.onOpenChange(false))}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * PopoverArrow
 * -----------------------------------------------------------------------------------------------*/

type PopoverArrowElement = React.ComponentRef<typeof PopperPrimitive.Arrow>;
type PopperArrowProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Arrow>;
interface PopoverArrowProps extends PopperArrowProps {}

const PopoverArrow = /* @__PURE__ */ React.forwardRef<PopoverArrowElement, PopoverArrowProps>(
  function PopoverArrow(props: ScopedProps<PopoverArrowProps>, forwardedRef) {
    const { __scopePopover, ...arrowProps } = props;
    const popperScope = usePopperScope(__scopePopover);
    return <PopperPrimitive.Arrow {...popperScope} {...arrowProps} ref={forwardedRef} />;
  },
);

/* -----------------------------------------------------------------------------------------------*/

function getState(open: boolean) {
  return open ? 'open' : 'closed';
}

/**
 * Takes elements out of the tab order, returning a function that puts them
 * back.
 */
function removeFromTabOrder(elements: HTMLElement[]) {
  const tabIndexAttributes = new Map(
    elements.map((element) => [element, element.getAttribute('tabindex')]),
  );
  for (const element of elements) {
    element.setAttribute('tabindex', '-1');
  }
  return () => {
    for (const [element, tabIndex] of tabIndexAttributes) {
      if (tabIndex === null) {
        element.removeAttribute('tabindex');
      } else {
        element.setAttribute('tabindex', tabIndex);
      }
    }
  };
}

/**
 * Whether a guard is in the tab order. It's taken out of it along with the
 * content while focus is elsewhere.
 */
function isInTabOrder(guard: HTMLElement) {
  return guard.tabIndex >= 0;
}

/**
 * Returns tabbable candidates in the order they are rendered, including those
 * in open shadow roots. `position` is included even if it isn't tabbable, and
 * everything inside of `skippedElements` is left out.
 *
 * This is separate from the shared `getTabbableCandidates` because a non-modal
 * popover hands focus over to whatever follows its trigger in the page, which
 * may be in a shadow root. The shared version uses a `TreeWalker`, which
 * doesn't enter shadow roots or follow slots and can't include an element while
 * leaving out what's inside of it.
 */
function getTabbableCandidates(
  container: Element | ShadowRoot,
  {
    position,
    skippedElements = [],
    includeUncheckedRadios = false,
  }: {
    position?: Element;
    skippedElements?: Element[];
    includeUncheckedRadios?: boolean;
  } = {},
) {
  const candidates: HTMLElement[] = [];
  const isUntabbableRadio = createUntabbableRadioCheck();
  function addCandidatesInside(parent: Element | ShadowRoot) {
    for (const element of getRenderedChildren(parent)) {
      const isTabStop =
        isTabbableCandidate(element) && (includeUncheckedRadios || !isUntabbableRadio(element));
      if (isTabStop || element === position) {
        candidates.push(element as HTMLElement);
      }
      // A negative `tabindex` on a shadow host applies to everything inside of it
      const isTabbableHost = !element.shadowRoot || Number(element.getAttribute('tabindex')) >= 0;
      if (isTabbableHost && !skippedElements.includes(element)) {
        addCandidatesInside(element);
      }
    }
  }
  addCandidatesInside(container);
  return candidates;
}

/**
 * Returns the children rendered inside of a node, which come from its shadow
 * root for a shadow host, and from the host for a slot.
 */
function getRenderedChildren(parent: Element | ShadowRoot): Element[] {
  if ('assignedElements' in parent) {
    const assignedElements = (parent as HTMLSlotElement).assignedElements();
    if (assignedElements.length > 0) {
      return assignedElements;
    }
  }
  return Array.from((('shadowRoot' in parent && parent.shadowRoot) || parent).children);
}

/**
 * Returns the host of the shadow root `node` is in, if any.
 */
function getShadowHost(node: Node): Element | null {
  const rootNode = node.getRootNode();
  return 'host' in rootNode ? (rootNode as ShadowRoot).host : null;
}

/**
 * Like `parent.contains(node)`, but also finds nodes in shadow roots.
 */
function containsNode(parent: Element, node: Node) {
  let current: Node | null = node;
  while (current && !parent.contains(current)) {
    current = getShadowHost(current);
  }
  return current !== null;
}

/**
 * Focuses the first candidate in the given direction that accepts focus.
 * Returns whether focus moved.
 */
function focusCandidates(candidates: HTMLElement[], direction: 'forward' | 'backward'): boolean {
  const orderedCandidates = direction === 'forward' ? candidates : [...candidates].reverse();
  return orderedCandidates.some((candidate) => {
    if (!isVisible(candidate)) {
      return false;
    }

    // Visible candidates can still refuse focus (eg. when they are inert), and
    // others hand it over to another element (eg. a roving focus group), so
    // check that focus moved rather than where it ended up
    const previouslyFocusedElement = getRootActiveElement(candidate);
    candidate.focus();
    if (getRootActiveElement(candidate) === previouslyFocusedElement) {
      return false;
    }

    // Tabbing to a frame moves focus to the controls inside of it. Those are
    // out of reach in a cross-origin frame, so the frame itself stays focused.
    // They can be focused even if the frame is inert, so it has to go first.
    const frameBody = isFrame(candidate) ? candidate.contentDocument?.body : null;
    if (frameBody) {
      focusCandidates(getTabbableCandidates(frameBody), direction);
    }
    return true;
  });
}

/**
 * Returns the tabbable candidates that follow `element`, leaving out `content`.
 * Stays inside of `tabBoundary` when `element` is in it, wrapping around unless
 * `wrap` is `false`.
 */
function getCandidatesAfter(
  element: HTMLElement,
  content: HTMLElement,
  tabBoundary: HTMLElement | null,
  { wrap = true }: { wrap?: boolean } = {},
) {
  const candidatesAfter: HTMLElement[] = [];
  const skippedElements: Element[] = [content];
  let position: Element = element;
  while (true) {
    const host = getShadowHost(position);
    const boundary = tabBoundary?.contains(position) ? tabBoundary : null;
    const container = host
      ? (position.getRootNode() as ShadowRoot)
      : getOwnerDocument(element).body;
    const candidates = getTabbableCandidates(boundary ?? container, { position, skippedElements });
    candidatesAfter.push(...candidates.slice(candidates.indexOf(position as HTMLElement) + 1));
    if (boundary) {
      if (wrap) {
        candidatesAfter.push(...getTabbableCandidates(boundary, { skippedElements: [content] }));
      }
      break;
    }
    if (!host) {
      break;
    }
    // Continue after the shadow root in the tree its host is in
    position = host;
    skippedElements.push(host);
  }

  return candidatesAfter.filter((candidate) => {
    const sentinel = candidate.getAttribute('data-radix-popover-focus-sentinel');
    if (sentinel === null) {
      return candidate !== content;
    }
    // The end of a popover that `element` is nested in. Focusing it moves on from
    // that popover's own trigger. Other sentinels aren't tab stops of their own.
    const guardedElement = candidate.previousElementSibling;
    return sentinel === 'after' && !!guardedElement && containsNode(guardedElement, element);
  });
}

export {
  createPopoverScope,
  //
  Popover,
  PopoverAnchor,
  PopoverTrigger,
  PopoverPortal,
  PopoverContent,
  PopoverTitle,
  PopoverDescription,
  PopoverClose,
  PopoverArrow,
  //
  Popover as Root,
  PopoverAnchor as Anchor,
  PopoverTrigger as Trigger,
  PopoverPortal as Portal,
  PopoverContent as Content,
  PopoverTitle as Title,
  PopoverDescription as Description,
  PopoverClose as Close,
  PopoverArrow as Arrow,
};
export type {
  PopoverProps,
  PopoverAnchorProps,
  PopoverTriggerProps,
  PopoverPortalProps,
  PopoverContentProps,
  PopoverTitleProps,
  PopoverDescriptionProps,
  PopoverCloseProps,
  PopoverArrowProps,
};
