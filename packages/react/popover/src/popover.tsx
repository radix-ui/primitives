import * as React from 'react';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';
import { concatAriaDescribedby } from '@radix-ui/utils/aria';
import {
  composeEventHandlers,
  findVisible,
  getTabbableCandidates as getDOMTabbableCandidates,
  isFrame,
  isHidden,
} from '@radix-ui/utils/dom';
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
import { useId } from '@radix-ui/react-id';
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
import { useControllableState } from '@radix-ui/react-use-controllable-state';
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
  titleId: string;
  descriptionId: string;
  titlePresent: boolean;
  descriptionPresent: boolean;
  setTitleCount: React.Dispatch<React.SetStateAction<number>>;
  setDescriptionCount: React.Dispatch<React.SetStateAction<number>>;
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
  const [titleCount, setTitleCount] = React.useState(0);
  const [descriptionCount, setDescriptionCount] = React.useState(0);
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
        titleId={useId()}
        descriptionId={useId()}
        titlePresent={titleCount > 0}
        descriptionPresent={descriptionCount > 0}
        setTitleCount={setTitleCount}
        setDescriptionCount={setDescriptionCount}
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
              ...getTabbableCandidates(content),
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
    const composedRefs = useComposedRefs(forwardedRef, contentRef);
    const isRightClickOutsideRef = React.useRef(false);

    // Make sure the whole tree has focus guards as our `Popover` may be
    // the last element in the DOM (because of the `Portal`)
    useFocusGuards();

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
        const ownerDocument = content.ownerDocument;
        const portalledElements = [...portalRegistry.elements].filter(
          (element) => element.ownerDocument === ownerDocument,
        );
        const hiddenOthers = hideOthers(
          new Set([content, ...portalledElements]),
          ownerDocument.body,
        );
        const unsubscribe = portalRegistry.subscribe((element) => {
          if (element.ownerDocument === ownerDocument) {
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
    const followsTriggerTabOrder = props.loopFocus === false;
    const tabBoundary = useFocusScopeTabBoundary();
    // Whether focus is in the content or a layer nested in it, including ones
    // portalled out of it
    const isFocusWithinRef = React.useRef(false);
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
        return () => onContentTabOrderRestore();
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
              onFocus={() => {
                if (isFocusWithinRef.current) {
                  context.triggerRef.current?.focus();
                  isFocusWithinRef.current = false;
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
              const isFocusOutside = !content.contains(getActiveElementInRoot(content));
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
              isFocusWithinRef.current = true;
              onContentTabOrderRestore();
            }
          })}
          onBlurCapture={composeEventHandlers(props.onBlurCapture, (event) => {
            if (followsTriggerTabOrder && !isTabOrderNode(event.relatedTarget)) {
              isFocusWithinRef.current = false;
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

            if (!event.defaultPrevented && !isTabOrderFocusOnTrigger) {
              hasInteractedOutsideRef.current = true;
              if (event.detail.originalEvent.type === 'pointerdown') {
                hasPointerDownOutsideRef.current = true;
              }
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
                if (!content || !element || !isFocusWithinRef.current) {
                  return;
                }
                if (!focusAfterElement(element, content, tabBoundary)) {
                  event.currentTarget.blur();
                }
                isFocusWithinRef.current = false;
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
              aria-labelledby={context.titlePresent ? context.titleId : undefined}
              aria-describedby={
                context.descriptionPresent
                  ? concatAriaDescribedby(ariaDescribedby, context.descriptionId)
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
    const { __scopePopover, ...titleProps } = props;
    const context = usePopoverContext('PopoverTitle', __scopePopover);
    const { setTitleCount } = context;
    useLayoutEffect(() => {
      setTitleCount((count) => count + 1);
      return () => setTitleCount((count) => count - 1);
    }, [setTitleCount]);

    return <Primitive.h2 id={context.titleId} {...titleProps} ref={forwardedRef} />;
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
  const { __scopePopover, ...descriptionProps } = props;
  const context = usePopoverContext('PopoverDescription', __scopePopover);
  const { setDescriptionCount } = context;
  useLayoutEffect(() => {
    setDescriptionCount((count) => count + 1);
    return () => setDescriptionCount((count) => count - 1);
  }, [setDescriptionCount]);

  return <Primitive.p id={context.descriptionId} {...descriptionProps} ref={forwardedRef} />;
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

function isNode(value: EventTarget | null): value is Node {
  return (
    typeof value === 'object' &&
    value !== null &&
    'nodeType' in value &&
    typeof value.nodeType === 'number'
  );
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
 * Returns tabbable candidates, treating a native radio group as a single tab
 * stop: its checked radio, or any of them when none is checked. The other
 * radios still report a `tabIndex` of 0, so they are skipped here.
 */
function getTabbableCandidates(container: HTMLElement | ShadowRoot) {
  return getDOMTabbableCandidates(container).filter((candidate) => {
    return !isRadioInput(candidate) || isRadioGroupTabStop(candidate);
  });
}

function isRadioInput(node: Element): node is HTMLInputElement {
  return node.tagName === 'INPUT' && (node as HTMLInputElement).type === 'radio';
}

/**
 * Returns the radios in the same group as `radio`: the same `name` and the same
 * form owner.
 */
function getRadioGroup(radio: HTMLInputElement) {
  if (!radio.name) {
    return [radio];
  }
  const elements = radio.form
    ? Array.from(radio.form.elements)
    : Array.from((radio.getRootNode() as Document | ShadowRoot).querySelectorAll('input'));
  return elements.filter(
    (element): element is HTMLInputElement =>
      isRadioInput(element) && element.name === radio.name && element.form === radio.form,
  );
}

function isRadioGroupTabStop(radio: HTMLInputElement) {
  const checkedRadio = getRadioGroup(radio).find((element) => element.checked && !element.disabled);
  return !checkedRadio || checkedRadio === radio;
}

/**
 * Returns the focused element in the document or shadow root `node` is in.
 */
function getActiveElementInRoot(node: Node) {
  return (node.getRootNode() as Document | ShadowRoot).activeElement;
}

function isShadowRoot(node: Node): node is ShadowRoot {
  return node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in node;
}

/**
 * Focuses the first candidate in the given direction that accepts focus.
 * Returns whether focus moved.
 */
function focusCandidates(candidates: HTMLElement[], direction: 'forward' | 'backward'): boolean {
  const orderedCandidates = direction === 'forward' ? candidates : [...candidates].reverse();
  return orderedCandidates.some((candidate) => {
    const isVisible =
      candidate.checkVisibility?.({ checkVisibilityCSS: true }) ?? !isHidden(candidate, {});
    if (!isVisible) {
      return false;
    }

    // Tabbing to a frame moves focus to the controls inside of it. Those are
    // out of reach in a cross-origin frame, so the frame itself is focused.
    const frameBody = isFrame(candidate) ? candidate.contentDocument?.body : null;
    if (frameBody && focusCandidates(getTabbableCandidates(frameBody), direction)) {
      return true;
    }

    // Visible candidates can still refuse focus (eg. when they are inert), and
    // others hand it over to another element (eg. a roving focus group), so
    // check that focus moved rather than where it ended up
    const previouslyFocusedElement = getActiveElementInRoot(candidate);
    candidate.focus();
    return getActiveElementInRoot(candidate) !== previouslyFocusedElement;
  });
}

/**
 * Moves focus to the next tabbable element after `element`, skipping `content`.
 * Wraps around inside of `tabBoundary` when `element` is in it. Returns whether
 * focus moved.
 */
function focusAfterElement(
  element: HTMLElement,
  content: HTMLElement,
  tabBoundary: HTMLElement | null,
) {
  let current: Element | null = element;
  while (current) {
    const position: Element = current;
    const rootNode = position.getRootNode();
    const shadowRoot = isShadowRoot(rootNode) ? rootNode : null;
    const boundary = tabBoundary?.contains(position) ? tabBoundary : null;
    const candidates = getTabbableCandidates(
      boundary ?? shadowRoot ?? element.ownerDocument.body,
    ).filter((candidate) => {
      const sentinel = candidate.getAttribute('data-radix-popover-focus-sentinel');
      if (sentinel !== null) {
        // The end of a popover that `element` is nested in. Focusing it moves
        // on from that popover's own trigger.
        return sentinel === 'after' && !!candidate.previousElementSibling?.contains(position);
      }
      return !content.contains(candidate);
    });
    const followingCandidates = candidates.filter(
      (candidate) => position.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING,
    );

    if (focusCandidates(followingCandidates, 'forward')) {
      return true;
    }
    if (boundary) {
      return focusCandidates(candidates, 'forward');
    }
    // Continue after the shadow root in the tree its host is in
    current = shadowRoot?.host ?? null;
  }
  return false;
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
