import * as React from 'react';
import { concatAriaDescribedby } from '@radix-ui/utils/aria';
import {
  composeEventHandlers,
  getOwnerDocument,
  getOwnerWindow,
  isDOMElement,
  isNode,
  isShadowRoot,
} from '@radix-ui/utils/dom';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { useId } from '@radix-ui/utils/react/use-id';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { DismissableLayer, useDismissableLayerSurface } from '@radix-ui/react-dismissable-layer';
import {
  FocusScope,
  FocusScopeBranchProvider,
  useFocusScopeBranchRegistry,
} from '@radix-ui/react-focus-scope';
import {
  Portal as PortalPrimitive,
  unstable_PortalRegistryProvider as PortalRegistryProvider,
  unstable_usePortalRegistry as usePortalRegistry,
} from '@radix-ui/react-portal';
import { Presence } from '@radix-ui/react-presence';
import { Primitive } from '@radix-ui/react-primitive';
import { useFocusGuards } from '@radix-ui/react-focus-guards';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { RemoveScroll } from 'react-remove-scroll';
import { hideOthers } from '@radix-ui/utils/aria-hidden';
import { warning } from '@radix-ui/utils/warning';
import { createSlot } from '@radix-ui/react-slot';

import type { Scope } from '@radix-ui/react-context';
import type { FocusScopeBranchRegistry } from '@radix-ui/react-focus-scope';
import { IS_DEVELOPMENT } from '@radix-ui/utils/is-development';

/* -------------------------------------------------------------------------------------------------
 * Dialog
 * -----------------------------------------------------------------------------------------------*/

const DIALOG_NAME = 'Dialog';

type ScopedProps<P> = P & { __scopeDialog?: Scope | undefined };
const [createDialogContext, createDialogScope] = createContextScope(DIALOG_NAME);

interface DialogContextValue {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<DialogContentElement | null>;
  content: DialogContentElement | null;
  onContentChange(content: DialogContentElement | null): void;
  contentId: string;
  setContentId: React.Dispatch<React.SetStateAction<string | undefined>>;
  titleId: string;
  titlePresent: boolean;
  descriptionPresent: boolean;
  setTitleCount: React.Dispatch<React.SetStateAction<number>>;
  setTitleId: React.Dispatch<React.SetStateAction<string | undefined>>;
  descriptionIds: Set<string>;
  setDescriptionIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  open: boolean;
  onOpenChange(open: boolean): void;
  onOpenToggle(): void;
  modal: boolean;
  // Nodes of nested, portalled layers (eg. a non-modal `Popover`) that should
  // be treated as part of this Dialog for focus trapping and scroll locking.
  // See https://github.com/radix-ui/primitives/issues/3423
  branchNodes: HTMLElement[];
  branchRegistry: FocusScopeBranchRegistry;
}

const [DialogProvider, useDialogContext] = createDialogContext<DialogContextValue>(DIALOG_NAME);

interface DialogProps {
  children?: React.ReactNode | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: { bivarianceHack(open: boolean): void }['bivarianceHack'] | undefined;
  modal?: boolean | undefined;
}

const Dialog: React.FC<DialogProps> = (props: ScopedProps<DialogProps>) => {
  const {
    __scopeDialog,
    children,
    open: openProp,
    defaultOpen,
    onOpenChange,
    modal = true,
  } = props;
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<DialogContentElement>(null);
  const [content, setContent] = React.useState<DialogContentElement | null>(null);
  const { nodes: branchNodes, registry: branchRegistry } = useFocusScopeBranchRegistry();
  const [open, setOpen] = useControllableState({
    prop: openProp,
    defaultProp: defaultOpen ?? false,
    onChange: onOpenChange,
    caller: DIALOG_NAME,
  });

  const defaultTitleId = useId();
  const defaultContentId = useId();
  const [titleId, setTitleId] = React.useState<string | undefined>(defaultTitleId);
  const [contentId, setContentId] = React.useState<string | undefined>(defaultContentId);
  const [descriptionIds, setDescriptionIds] = React.useState(() => new Set<string>());

  const [titleCount, setTitleCount] = React.useState(0);
  if (IS_DEVELOPMENT) {
    const hasMultipleTitles = titleCount > 1;
    // oxlint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      warning(
        !hasMultipleTitles,
        'Dialog has multiple titles. This is not supported and will lead to accessibility issues.',
      );
    }, [hasMultipleTitles]);
  }

  return (
    <DialogProvider
      scope={__scopeDialog}
      triggerRef={triggerRef}
      contentRef={contentRef}
      content={content}
      onContentChange={setContent}
      contentId={contentId || defaultContentId}
      setContentId={setContentId}
      titleId={titleId || defaultTitleId}
      setTitleId={setTitleId}
      descriptionIds={descriptionIds}
      setDescriptionIds={setDescriptionIds}
      titlePresent={titleCount > 0}
      descriptionPresent={descriptionIds.size > 0}
      setTitleCount={setTitleCount}
      open={open}
      onOpenChange={setOpen}
      onOpenToggle={React.useCallback(() => setOpen((prevOpen) => !prevOpen), [setOpen])}
      modal={modal}
      branchNodes={branchNodes}
      branchRegistry={branchRegistry}
    >
      {children}
    </DialogProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * DialogTrigger
 * -----------------------------------------------------------------------------------------------*/

const TRIGGER_NAME = 'DialogTrigger';

type DialogTriggerElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface DialogTriggerProps extends PrimitiveButtonProps {}

const DialogTrigger = /* @__PURE__ */ React.forwardRef<DialogTriggerElement, DialogTriggerProps>(
  function DialogTrigger(props: ScopedProps<DialogTriggerProps>, forwardedRef) {
    const { __scopeDialog, ...triggerProps } = props;
    const context = useDialogContext(TRIGGER_NAME, __scopeDialog);
    const composedTriggerRef = useComposedRefs(forwardedRef, context.triggerRef);
    return (
      <Primitive.button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={context.open}
        aria-controls={context.open ? context.contentId : undefined}
        data-state={getState(context.open)}
        {...triggerProps}
        ref={composedTriggerRef}
        onClick={composeEventHandlers(props.onClick, context.onOpenToggle)}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * DialogPortal
 * -----------------------------------------------------------------------------------------------*/

const PORTAL_NAME = 'DialogPortal';

type PortalContextValue = { forceMount?: true | undefined };
const [PortalProvider, usePortalContext] = createDialogContext<PortalContextValue>(PORTAL_NAME, {
  forceMount: undefined,
});

type PortalProps = React.ComponentPropsWithoutRef<typeof PortalPrimitive>;
interface DialogPortalProps {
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

const DialogPortal: React.FC<DialogPortalProps> = (props: ScopedProps<DialogPortalProps>) => {
  const { __scopeDialog, forceMount, children, container } = props;
  const context = useDialogContext(PORTAL_NAME, __scopeDialog);
  return (
    <PortalProvider scope={__scopeDialog} forceMount={forceMount}>
      {React.Children.map(children, (child) => (
        <Presence present={forceMount || context.open}>
          <PortalPrimitive asChild container={container}>
            {child}
          </PortalPrimitive>
        </Presence>
      ))}
    </PortalProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * DialogOverlay
 * -----------------------------------------------------------------------------------------------*/

const OVERLAY_NAME = 'DialogOverlay';

type DialogOverlayElement = DialogOverlayImplElement;
interface DialogOverlayProps extends DialogOverlayImplProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const DialogOverlay = /* @__PURE__ */ React.forwardRef<DialogOverlayElement, DialogOverlayProps>(
  function DialogOverlay(props: ScopedProps<DialogOverlayProps>, forwardedRef) {
    const portalContext = usePortalContext(OVERLAY_NAME, props.__scopeDialog);
    const { forceMount = portalContext.forceMount, ...overlayProps } = props;
    const context = useDialogContext(OVERLAY_NAME, props.__scopeDialog);
    return context.modal ? (
      <Presence present={forceMount || context.open}>
        <DialogOverlayImpl {...overlayProps} ref={forwardedRef} />
      </Presence>
    ) : null;
  },
);

type DialogOverlayImplElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface DialogOverlayImplProps extends PrimitiveDivProps {}

const Slot = createSlot('DialogOverlay.RemoveScroll');
const activeShadowDialogOverlays: symbol[] = [];

const DialogOverlayImpl = /* @__PURE__ */ React.forwardRef<
  DialogOverlayImplElement,
  DialogOverlayImplProps
>(
  // blank line to reduce diff noise
  function DialogOverlayImpl(props: ScopedProps<DialogOverlayImplProps>, forwardedRef) {
    const { __scopeDialog, ...overlayProps } = props;
    const context = useDialogContext(OVERLAY_NAME, __scopeDialog);

    // Register the overlay as a dismiss surface so a consumer calling
    // `stopPropagation` on it (eg. to avoid triggering parent handlers) does not
    // prevent the dialog from closing. See: https://github.com/radix-ui/primitives/issues/3346
    const registerDismissableSurface = useDismissableLayerSurface();
    const overlayRef = React.useRef<DialogOverlayImplElement>(null);
    const composedRefs = useComposedRefs(forwardedRef, registerDismissableSurface, overlayRef);

    // Track modal overlay stacking order independently of shard/branch updates
    // so adding or removing a branch in an older dialog cannot promote it above
    // a newer dialog.
    const overlayTokenRef = React.useRef<symbol | null>(null);
    React.useEffect(() => {
      if (!context.open) {
        return;
      }
      const overlayToken = Symbol();
      overlayTokenRef.current = overlayToken;
      activeShadowDialogOverlays.push(overlayToken);
      return () => {
        const index = activeShadowDialogOverlays.lastIndexOf(overlayToken);
        if (index !== -1) {
          activeShadowDialogOverlays.splice(index, 1);
        }
        if (overlayTokenRef.current === overlayToken) {
          overlayTokenRef.current = null;
        }
      };
    }, [context.open]);

    // `react-remove-scroll` checks shards on `document` using `shard.contains(event.target)`.
    // When a shard (like a sibling `Dialog.Content`) lives inside a shadow root, `event.target`
    // is retargeted to the shadow host by the time the event reaches `document`, so `RemoveScroll`
    // blocks scrolling inside it. Stopping propagation on the shadow root when the shard can
    // scroll in the gesture direction lets the shard scroll while keeping background scroll locked.
    // See: https://github.com/radix-ui/primitives/issues/3353
    React.useEffect(() => {
      const overlay = overlayRef.current;
      const contentNode = context.content ?? context.contentRef.current;
      const candidateShards = [contentNode, ...context.branchNodes].filter(
        (node): node is HTMLElement => node !== null && !overlay?.contains(node),
      );
      const shardsByShadowRoot = new Map<ShadowRoot, HTMLElement[]>();
      for (const shard of candidateShards) {
        const rootNode = shard.getRootNode();
        if (isShadowRoot(rootNode)) {
          const list = shardsByShadowRoot.get(rootNode) ?? [];
          list.push(shard);
          shardsByShadowRoot.set(rootNode, list);
        }
      }
      if (shardsByShadowRoot.size === 0) {
        return;
      }

      const cleanups: Array<() => void> = [];
      for (const [shadowRoot, rootShards] of shardsByShadowRoot) {
        let lastTouch: { x: number; y: number } | null = null;

        const findMatchingShard = (event: Event, target: Node) => {
          const path = event.composedPath();
          return rootShards.find((node) => path.includes(node) || node.contains(target));
        };

        const isTopmostOverlay = () =>
          overlayTokenRef.current !== null &&
          activeShadowDialogOverlays[activeShadowDialogOverlays.length - 1] ===
            overlayTokenRef.current;

        const handleWheel = (event: Event) => {
          if (!isTopmostOverlay()) {
            return;
          }
          const wheelEvent = event as WheelEvent;
          const target = wheelEvent.composedPath()[0] ?? wheelEvent.target;
          if (!isNode(target)) {
            return;
          }
          const shard = findMatchingShard(wheelEvent, target);
          if (!shard) {
            return;
          }
          if (
            wheelEvent.ctrlKey ||
            canScrollInDirection(target, shard, wheelEvent.deltaX, wheelEvent.deltaY)
          ) {
            wheelEvent.stopPropagation();
          }
        };

        const handleTouchStart = (event: Event) => {
          const touchEvent = event as TouchEvent;
          const touch = touchEvent.touches[0];
          lastTouch = touch ? { x: touch.clientX, y: touch.clientY } : null;
        };

        const handleTouchMove = (event: Event) => {
          if (!isTopmostOverlay()) {
            return;
          }
          const touchEvent = event as TouchEvent;
          const target = touchEvent.composedPath()[0] ?? touchEvent.target;
          if (!isNode(target)) {
            return;
          }
          const shard = findMatchingShard(touchEvent, target);
          if (!shard) {
            return;
          }
          if (touchEvent.touches.length > 1) {
            touchEvent.stopPropagation();
            return;
          }
          const touch = touchEvent.touches[0];
          if (!touch || !lastTouch) {
            return;
          }
          const deltaX = lastTouch.x - touch.clientX;
          const deltaY = lastTouch.y - touch.clientY;
          lastTouch = { x: touch.clientX, y: touch.clientY };
          if (canScrollInDirection(target, shard, deltaX, deltaY)) {
            touchEvent.stopPropagation();
          }
        };

        shadowRoot.addEventListener('wheel', handleWheel);
        shadowRoot.addEventListener('touchstart', handleTouchStart);
        shadowRoot.addEventListener('touchmove', handleTouchMove);
        cleanups.push(() => {
          shadowRoot.removeEventListener('wheel', handleWheel);
          shadowRoot.removeEventListener('touchstart', handleTouchStart);
          shadowRoot.removeEventListener('touchmove', handleTouchMove);
        });
      }

      return () => {
        for (const cleanup of cleanups) {
          cleanup();
        }
      };
    }, [context.content, context.contentRef, context.branchNodes, context.open]);

    return (
      // Make sure `Content` is scrollable even when it doesn't live inside
      // `RemoveScroll` (eg. when `Overlay` and `Content` are siblings). Nested
      // layers are registered as branches and added as shards so they remain
      // scrollable too. See https://github.com/radix-ui/primitives/issues/3423
      <RemoveScroll
        as={Slot}
        allowPinchZoom
        shards={React.useMemo(
          () => [context.contentRef, ...context.branchNodes.map((node) => ({ current: node }))],
          [context.contentRef, context.branchNodes],
        )}
      >
        <Primitive.div
          data-state={getState(context.open)}
          {...overlayProps}
          ref={composedRefs}
          // We re-enable pointer-events prevented by `Dialog.Content` to allow scrolling the overlay.
          style={{ pointerEvents: 'auto', ...overlayProps.style }}
        />
      </RemoveScroll>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * DialogContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'DialogContent';

type DialogContentElement = DialogContentTypeElement;
interface DialogContentProps extends DialogContentTypeProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const DialogContent = /* @__PURE__ */ React.forwardRef<DialogContentElement, DialogContentProps>(
  function DialogContent(props: ScopedProps<DialogContentProps>, forwardedRef) {
    const portalContext = usePortalContext(CONTENT_NAME, props.__scopeDialog);
    const { forceMount = portalContext.forceMount, ...contentProps } = props;
    const context = useDialogContext(CONTENT_NAME, props.__scopeDialog);
    return (
      <Presence present={forceMount || context.open}>
        {context.modal ? (
          <DialogContentModal {...contentProps} ref={forwardedRef} />
        ) : (
          <DialogContentNonModal {...contentProps} ref={forwardedRef} />
        )}
      </Presence>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

type DialogContentTypeElement = DialogContentImplElement;
interface DialogContentTypeProps extends Omit<
  DialogContentImplProps,
  'trapFocus' | 'disableOutsidePointerEvents'
> {}

const DialogContentModal = /* @__PURE__ */ React.forwardRef<
  DialogContentTypeElement,
  DialogContentTypeProps
>(
  // blank line to reduce diff noise
  function DialogContentModal(props: ScopedProps<DialogContentTypeProps>, forwardedRef) {
    const context = useDialogContext(CONTENT_NAME, props.__scopeDialog);
    const contentRef = React.useRef<HTMLDivElement>(null);
    const composedRefs = useComposedRefs(
      forwardedRef,
      context.contentRef,
      context.onContentChange,
      contentRef,
    );
    const portalRegistry = usePortalRegistry();

    // aria-hide everything except the content and layers portalled from within
    // it (better supported equivalent to setting aria-modal)
    React.useEffect(() => {
      if (!context.open) {
        return;
      }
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
    }, [context.open, portalRegistry]);

    return (
      <PortalRegistryProvider registry={portalRegistry}>
        <DialogContentImpl
          {...props}
          ref={composedRefs}
          // we make sure focus isn't trapped once `DialogContent` has been closed
          // (closed !== unmounted when animating out)
          trapFocus={context.open}
          disableOutsidePointerEvents={context.open}
          onCloseAutoFocus={composeEventHandlers(props.onCloseAutoFocus, (event) => {
            event.preventDefault();
            context.triggerRef.current?.focus();
          })}
          onPointerDownOutside={composeEventHandlers(props.onPointerDownOutside, (event) => {
            const originalEvent = event.detail.originalEvent;
            const ctrlLeftClick = originalEvent.button === 0 && originalEvent.ctrlKey === true;
            const isRightClick = originalEvent.button === 2 || ctrlLeftClick;

            // If the event is a right-click, we shouldn't close because
            // it is effectively as if we right-clicked the `Overlay`.
            if (isRightClick) event.preventDefault();
          })}
          // When focus is trapped, a `focusout` event may still happen.
          // We make sure we don't trigger our `onDismiss` in such case.
          onFocusOutside={composeEventHandlers(props.onFocusOutside, (event) =>
            event.preventDefault(),
          )}
        />
      </PortalRegistryProvider>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

const DialogContentNonModal = /* @__PURE__ */ React.forwardRef<
  DialogContentTypeElement,
  DialogContentTypeProps
>(
  // blank line to reduce diff noise
  function DialogContentNonModal(props: ScopedProps<DialogContentTypeProps>, forwardedRef) {
    const context = useDialogContext(CONTENT_NAME, props.__scopeDialog);
    const hasInteractedOutsideRef = React.useRef(false);
    const hasPointerDownOutsideRef = React.useRef(false);

    return (
      <DialogContentImpl
        {...props}
        ref={forwardedRef}
        trapFocus={false}
        disableOutsidePointerEvents={false}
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

          if (!event.defaultPrevented) {
            hasInteractedOutsideRef.current = true;
            if (event.detail.originalEvent.type === 'pointerdown') {
              hasPointerDownOutsideRef.current = true;
            }
          }

          // Prevent dismissing when clicking the trigger.
          // As the trigger is already setup to close, without doing so would
          // cause it to close and immediately open.
          const target = event.target as HTMLElement;
          const targetIsTrigger = context.triggerRef.current?.contains(target);
          if (targetIsTrigger) event.preventDefault();

          // On Safari if the trigger is inside a container with tabIndex={0}, when clicked
          // we will get the pointer down outside event on the trigger, but then a subsequent
          // focus outside event on the container, we ignore any focus outside event when we've
          // already had a pointer down outside event.
          if (event.detail.originalEvent.type === 'focusin' && hasPointerDownOutsideRef.current) {
            event.preventDefault();
          }
        }}
      />
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

type DialogContentImplElement = React.ComponentRef<typeof DismissableLayer>;
type DismissableLayerProps = React.ComponentPropsWithoutRef<typeof DismissableLayer>;
type FocusScopeProps = React.ComponentPropsWithoutRef<typeof FocusScope>;
interface DialogContentImplProps extends Omit<DismissableLayerProps, 'onDismiss'> {
  /**
   * When `true`, focus cannot escape the `Content` via keyboard,
   * pointer, or a programmatic focus.
   * @defaultValue false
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
}

const DialogContentImpl = /* @__PURE__ */ React.forwardRef<
  DialogContentImplElement,
  DialogContentImplProps
>(
  // blank line to reduce diff noise
  function DialogContentImpl(props: ScopedProps<DialogContentImplProps>, forwardedRef) {
    const {
      __scopeDialog,
      trapFocus,
      onOpenAutoFocus,
      onCloseAutoFocus,
      'aria-describedby': ariaDescribedby,
      children,
      id: idProp,
      ...contentProps
    } = props;
    const context = useDialogContext(CONTENT_NAME, __scopeDialog);
    const [content, setContent] = React.useState<DialogContentImplElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setContent);

    // Make sure the whole tree has focus guards as our `Dialog` will be
    // the last element in the DOM (because of the `Portal`)
    useFocusGuards(content ? getOwnerDocument(content) : null);

    const { setContentId } = context;
    useLayoutEffect(() => {
      setContentId(toValidId(idProp) || undefined);
      return () => setContentId(undefined);
    }, [idProp, setContentId]);

    return (
      <FocusScopeBranchProvider registry={context.branchRegistry}>
        <FocusScope
          asChild
          loop
          trapped={trapFocus}
          branches={context.branchNodes}
          onMountAutoFocus={onOpenAutoFocus}
          onUnmountAutoFocus={onCloseAutoFocus}
        >
          <DismissableLayer
            role="dialog"
            id={context.contentId}
            aria-labelledby={context.titlePresent ? context.titleId : undefined}
            aria-describedby={
              context.descriptionPresent
                ? concatAriaDescribedby(ariaDescribedby, ...context.descriptionIds)
                : ariaDescribedby
            }
            data-state={getState(context.open)}
            {...contentProps}
            ref={composedRefs}
            deferPointerDownOutside
            onDismiss={() => context.onOpenChange(false)}
          >
            {children}
          </DismissableLayer>
        </FocusScope>
      </FocusScopeBranchProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * DialogTitle
 * -----------------------------------------------------------------------------------------------*/

type DialogTitleElement = React.ComponentRef<typeof Primitive.h2>;
type PrimitiveHeading2Props = React.ComponentPropsWithoutRef<typeof Primitive.h2>;
interface DialogTitleProps extends PrimitiveHeading2Props {}

const DialogTitle = /* @__PURE__ */ React.forwardRef<DialogTitleElement, DialogTitleProps>(
  function DialogTitle(props: ScopedProps<DialogTitleProps>, forwardedRef) {
    const { __scopeDialog, id: idProp, ...titleProps } = props;
    const context = useDialogContext('DialogTitle', __scopeDialog);
    const { setTitleCount, setTitleId } = context;
    useLayoutEffect(() => {
      setTitleCount((count) => count + 1);
      return () => setTitleCount((count) => count - 1);
    }, [setTitleCount]);
    useLayoutEffect(() => {
      setTitleId(toValidId(idProp) || undefined);
      return () => setTitleId(undefined);
    }, [idProp, setTitleId]);
    return <Primitive.h2 id={context.titleId} {...titleProps} ref={forwardedRef} />;
  },
);

/* -------------------------------------------------------------------------------------------------
 * DialogDescription
 * -----------------------------------------------------------------------------------------------*/

type DialogDescriptionElement = React.ComponentRef<typeof Primitive.p>;
type PrimitiveParagraphProps = React.ComponentPropsWithoutRef<typeof Primitive.p>;
interface DialogDescriptionProps extends PrimitiveParagraphProps {}

const DialogDescription = /* @__PURE__ */ React.forwardRef<
  DialogDescriptionElement,
  DialogDescriptionProps
>(
  // blank line to reduce diff noise
  function DialogDescription(props: ScopedProps<DialogDescriptionProps>, forwardedRef) {
    const { __scopeDialog, id: idProp, ...descriptionProps } = props;
    const context = useDialogContext('DialogDescription', __scopeDialog);
    const { setDescriptionIds } = context;

    const generatedId = useId();
    const id = toValidId(idProp) || generatedId;

    useLayoutEffect(() => {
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
          return newDescriptionIds.size === descriptionIds.size
            ? descriptionIds
            : newDescriptionIds;
        });
      };
    }, [setDescriptionIds, id]);

    return <Primitive.p id={id} {...descriptionProps} ref={forwardedRef} />;
  },
);

/* -------------------------------------------------------------------------------------------------
 * DialogClose
 * -----------------------------------------------------------------------------------------------*/

const CLOSE_NAME = 'DialogClose';

type DialogCloseElement = React.ComponentRef<typeof Primitive.button>;
interface DialogCloseProps extends PrimitiveButtonProps {}

const DialogClose = /* @__PURE__ */ React.forwardRef<DialogCloseElement, DialogCloseProps>(
  function DialogClose(props: ScopedProps<DialogCloseProps>, forwardedRef) {
    const { __scopeDialog, ...closeProps } = props;
    const context = useDialogContext(CLOSE_NAME, __scopeDialog);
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

/** @deprecated Noop component to avoid breaking changes. */
export const WarningProvider: React.FC<
  ScopedProps<{
    children?: React.ReactNode | undefined;
    contentName: string;
    titleName: string;
    docsSlug: 'dialog';
  }>
> = (props) => {
  return props.children;
};

/* -----------------------------------------------------------------------------------------------*/

function getState(open: boolean) {
  return open ? 'open' : 'closed';
}

function toValidId(value: number | string | undefined) {
  // We type id's internally as strings, but in some version of React's types a
  // number can be passed without type errors.
  if (typeof value === 'number') {
    return String(value);
  }
  return value;
}

function isScrollableOverflow(overflow: string) {
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';
}

function getComposedParentElement(node: Node): Element | null {
  if (node.parentElement) {
    return node.parentElement;
  }
  const parent = node.parentNode;
  return parent && isShadowRoot(parent) ? parent.host : null;
}

function canScrollInDirection(
  target: Node,
  boundary: HTMLElement,
  deltaX: number,
  deltaY: number,
): boolean {
  let current: Element | null = isDOMElement(target) ? target : getComposedParentElement(target);
  while (current) {
    const ownerWindow = getOwnerWindow(current);
    const styles = ownerWindow.getComputedStyle(current);
    if (
      deltaY !== 0 &&
      Math.abs(deltaY) >= Math.abs(deltaX) &&
      current.scrollHeight > current.clientHeight &&
      isScrollableOverflow(styles.overflowY)
    ) {
      if (deltaY > 0 && current.scrollTop + current.clientHeight < current.scrollHeight) {
        return true;
      }
      if (deltaY < 0 && current.scrollTop > 0) {
        return true;
      }
    }
    if (
      deltaX !== 0 &&
      Math.abs(deltaX) >= Math.abs(deltaY) &&
      current.scrollWidth > current.clientWidth &&
      isScrollableOverflow(styles.overflowX)
    ) {
      if (styles.direction === 'rtl') {
        const maxScrollLeft = current.scrollWidth - current.clientWidth;
        if (deltaX < 0 && Math.abs(current.scrollLeft) < maxScrollLeft) {
          return true;
        }
        if (deltaX > 0 && current.scrollLeft < 0) {
          return true;
        }
      } else {
        if (deltaX > 0 && current.scrollLeft + current.clientWidth < current.scrollWidth) {
          return true;
        }
        if (deltaX < 0 && current.scrollLeft > 0) {
          return true;
        }
      }
    }
    if (current === boundary) {
      break;
    }
    current = getComposedParentElement(current);
  }
  return false;
}

export {
  createDialogScope,
  //
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
  //
  Dialog as Root,
  DialogTrigger as Trigger,
  DialogPortal as Portal,
  DialogOverlay as Overlay,
  DialogContent as Content,
  DialogTitle as Title,
  DialogDescription as Description,
  DialogClose as Close,
};
export type {
  DialogProps,
  DialogTriggerProps,
  DialogPortalProps,
  DialogOverlayProps,
  DialogContentProps,
  DialogTitleProps,
  DialogDescriptionProps,
  DialogCloseProps,
};
