import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { createContextScope } from '@radix-ui/react-context';
import {
  composeEventHandlers,
  getNextTabbableCandidates,
  getOwnerWindow,
  getRootActiveElement,
  getTabbableCandidates,
  isTabbableCandidate,
} from '@radix-ui/utils/dom';
import { whenMouse } from '@radix-ui/utils/react';
import { Primitive, dispatchDiscreteCustomEvent } from '@radix-ui/react-primitive';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { useDirection } from '@radix-ui/react-direction';
import {
  Portal as PortalPrimitive,
  unstable_PortalRegistryProvider as PortalRegistryProvider,
  unstable_usePortalRegistry as usePortalRegistry,
} from '@radix-ui/react-portal';
import type { unstable_PortalRegistry as PortalRegistry } from '@radix-ui/react-portal';
import { Presence } from '@radix-ui/react-presence';
import { createSlottable } from '@radix-ui/react-slot';
import { useId } from '@radix-ui/utils/react/use-id';
import { createCollection } from '@radix-ui/react-collection';
import { DismissableLayer } from '@radix-ui/react-dismissable-layer';
import { usePrevious } from '@radix-ui/react-use-previous';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import * as VisuallyHiddenPrimitive from '@radix-ui/react-visually-hidden';

import type { Scope } from '@radix-ui/react-context';

const ActivationMode = {
  Automatic: 'automatic',
  Manual: 'manual',
} as const;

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
type ActivationMode = (typeof ActivationMode)[keyof typeof ActivationMode];

/* -------------------------------------------------------------------------------------------------
 * NavigationMenu
 * -----------------------------------------------------------------------------------------------*/

const NAVIGATION_MENU_NAME = 'NavigationMenu';

const [Collection, useCollection, createCollectionScope] = createCollection<
  NavigationMenuTriggerElement,
  { value: string }
>(NAVIGATION_MENU_NAME);

const [FocusGroupCollection, useFocusGroupCollection, createFocusGroupCollectionScope] =
  createCollection<FocusGroupItemElement, {}>(NAVIGATION_MENU_NAME);

type ScopedProps<P> = P & { __scopeNavigationMenu?: Scope | undefined };
const [createNavigationMenuContext, createNavigationMenuScope] = createContextScope(
  NAVIGATION_MENU_NAME,
  [createCollectionScope, createFocusGroupCollectionScope],
);

type ContentData = {
  ref?: React.Ref<ViewportContentMounterElement> | undefined;
} & ViewportContentMounterProps;

interface NavigationMenuContextValue {
  isRootMenu: boolean;
  isParentOpen: boolean;
  value: string;
  previousValue: string;
  baseId: string;
  dir: Direction;
  orientation: Orientation;
  activationMode: ActivationMode;
  rootNavigationMenu: NavigationMenuElement | null;
  onPortalRegistryRegister(registry: PortalRegistry): () => void;
  getRootContent(): NavigationMenuContentImplElement | null;
  onRootContentRegister(content: NavigationMenuContentImplElement): () => void;
  isNodeInMenu(node: Node | null): boolean;
  indicatorTrack: HTMLDivElement | null;
  onIndicatorTrackChange(indicatorTrack: HTMLDivElement | null): void;
  viewport: NavigationMenuViewportElement | null;
  onViewportChange(viewport: NavigationMenuViewportElement | null): void;
  onViewportContentChange(contentValue: string, contentData: ContentData): void;
  onViewportContentRemove(contentValue: string): void;
  onTriggerEnter(itemValue: string): void;
  onTriggerLeave(): void;
  onContentEnter(): void;
  onContentLeave(): void;
  onItemSelect(itemValue: string): void;
  onItemDismiss(): void;
}

const [NavigationMenuProviderImpl, useNavigationMenuContext] =
  createNavigationMenuContext<NavigationMenuContextValue>(NAVIGATION_MENU_NAME);

const [ViewportContentProvider, useViewportContentContext] = createNavigationMenuContext<{
  items: Map<string, ContentData>;
}>(NAVIGATION_MENU_NAME);

const [ContentOpenProvider, useContentOpenContext] = createNavigationMenuContext<{
  isOpen: boolean;
}>(NAVIGATION_MENU_NAME, { isOpen: true });

type NavigationMenuElement = React.ComponentRef<typeof Primitive.nav>;
type PrimitiveNavProps = React.ComponentPropsWithoutRef<typeof Primitive.nav>;
interface NavigationMenuProps
  extends
    Omit<NavigationMenuProviderProps, keyof NavigationMenuProviderPrivateProps>,
    PrimitiveNavProps {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: { bivarianceHack(value: string): void }['bivarianceHack'] | undefined;
  dir?: Direction | undefined;
  orientation?: Orientation | undefined;
  /**
   * The duration from when the pointer enters the trigger until the tooltip
   * gets opened. When `activationMode` is `manual`, this prop is ignored.
   *
   * @default 200
   */
  delayDuration?: number | undefined;
  /**
   * How much time a user has to enter another trigger without incurring a delay
   * again. When `activationMode` is `manual`, this prop is ignored.
   *
   * @default 300
   */
  skipDelayDuration?: number | undefined;
  /**
   * Whether an item is activated automatically or manually.
   * - `"automatic"`: hovering or focusing a trigger opens its item, and moving
   *   away closes it after a short delay.
   * - `"manual"`: clicking a trigger toggles the item; hover and focus are ignored
   *
   * @default "automatic"
   */
  activationMode?: ActivationMode | undefined;
}

const NavigationMenu = /* @__PURE__ */ React.forwardRef<NavigationMenuElement, NavigationMenuProps>(
  function NavigationMenu(props: ScopedProps<NavigationMenuProps>, forwardedRef) {
    const {
      __scopeNavigationMenu,
      value: valueProp,
      onValueChange,
      defaultValue,
      delayDuration = 200,
      skipDelayDuration = 300,
      orientation = Orientation.Horizontal,
      dir,
      activationMode = ActivationMode.Automatic,
      ...NavigationMenuProps
    } = props;
    const [navigationMenu, setNavigationMenu] = React.useState<NavigationMenuElement | null>(null);
    const composedRef = useComposedRefs(forwardedRef, setNavigationMenu);
    const direction = useDirection(dir);
    const openTimerRef = React.useRef(0);
    const closeTimerRef = React.useRef(0);
    const skipDelayTimerRef = React.useRef(0);
    const isOpenDelayedRef = React.useRef(true);
    const rootContentRef = React.useRef<NavigationMenuContentImplElement | null>(null);
    const portalRegistriesRef = React.useRef<Set<PortalRegistry>>(new Set());

    const getRootContent = React.useCallback(() => rootContentRef.current, []);

    const handleRootContentRegister = React.useCallback(
      (content: NavigationMenuContentImplElement) => {
        rootContentRef.current = content;
        return () => {
          if (rootContentRef.current === content) {
            rootContentRef.current = null;
          }
        };
      },
      [],
    );

    const handlePortalRegistryRegister = React.useCallback((registry: PortalRegistry) => {
      portalRegistriesRef.current.add(registry);
      return () => {
        portalRegistriesRef.current.delete(registry);
      };
    }, []);

    const isNodeInMenu = React.useCallback(
      (node: Node | null) => {
        if (!node) {
          return false;
        }
        if (navigationMenu?.contains(node)) {
          return true;
        }
        for (const registry of portalRegistriesRef.current) {
          for (const element of registry.elements) {
            if (element.contains(node)) {
              return true;
            }
          }
        }
        return false;
      },
      [navigationMenu],
    );
    const [value, setValue] = useControllableState({
      prop: valueProp,
      onChange: (value) => {
        const isOpen = value !== '';
        const hasSkipDelayDuration = skipDelayDuration > 0;

        if (isOpen) {
          window.clearTimeout(skipDelayTimerRef.current);
          if (hasSkipDelayDuration) {
            isOpenDelayedRef.current = false;
          }
        } else {
          window.clearTimeout(skipDelayTimerRef.current);
          skipDelayTimerRef.current = window.setTimeout(
            () => (isOpenDelayedRef.current = true),
            skipDelayDuration,
          );
        }

        onValueChange?.(value);
      },
      defaultProp: defaultValue ?? '',
      caller: NAVIGATION_MENU_NAME,
    });

    const startCloseTimer = React.useCallback(() => {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = window.setTimeout(() => setValue(''), 150);
    }, [setValue]);

    const handleOpen = React.useCallback(
      (itemValue: string) => {
        window.clearTimeout(closeTimerRef.current);
        setValue(itemValue);
      },
      [setValue],
    );

    const handleDelayedOpen = React.useCallback(
      (itemValue: string) => {
        const isOpenItem = value === itemValue;
        if (isOpenItem) {
          // If the item is already open (e.g. we're transitioning from the content to the trigger)
          // then we want to clear the close timer immediately.
          window.clearTimeout(closeTimerRef.current);
        } else {
          openTimerRef.current = window.setTimeout(() => {
            window.clearTimeout(closeTimerRef.current);
            setValue(itemValue);
          }, delayDuration);
        }
      },
      [value, setValue, delayDuration],
    );

    React.useEffect(() => {
      return () => {
        window.clearTimeout(openTimerRef.current);
        window.clearTimeout(closeTimerRef.current);
        window.clearTimeout(skipDelayTimerRef.current);
      };
    }, []);

    return (
      <NavigationMenuProvider
        scope={__scopeNavigationMenu}
        isRootMenu={true}
        isParentOpen={true}
        value={value}
        dir={direction}
        orientation={orientation}
        activationMode={activationMode}
        rootNavigationMenu={navigationMenu}
        onPortalRegistryRegister={handlePortalRegistryRegister}
        getRootContent={getRootContent}
        onRootContentRegister={handleRootContentRegister}
        isNodeInMenu={isNodeInMenu}
        onTriggerEnter={(itemValue) => {
          if (activationMode === ActivationMode.Automatic) {
            window.clearTimeout(openTimerRef.current);
            if (isOpenDelayedRef.current) {
              handleDelayedOpen(itemValue);
            } else {
              handleOpen(itemValue);
            }
          }
        }}
        onTriggerLeave={() => {
          if (activationMode === ActivationMode.Automatic) {
            window.clearTimeout(openTimerRef.current);
            startCloseTimer();
          }
        }}
        onContentEnter={() => {
          if (activationMode === ActivationMode.Automatic) {
            window.clearTimeout(closeTimerRef.current);
          }
        }}
        onContentLeave={() => {
          if (activationMode === ActivationMode.Automatic) {
            startCloseTimer();
          }
        }}
        onItemSelect={(itemValue) => {
          setValue((prevValue) => (prevValue === itemValue ? '' : itemValue));
        }}
        onItemDismiss={() => setValue('')}
      >
        <Primitive.nav
          aria-label="Main"
          data-orientation={orientation}
          dir={direction}
          {...NavigationMenuProps}
          ref={composedRef}
        />
      </NavigationMenuProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuSub
 * -----------------------------------------------------------------------------------------------*/

const SUB_NAME = 'NavigationMenuSub';

type NavigationMenuSubElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface NavigationMenuSubProps
  extends
    Omit<NavigationMenuProviderProps, keyof NavigationMenuProviderPrivateProps>,
    PrimitiveDivProps {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: { bivarianceHack(value: string): void }['bivarianceHack'] | undefined;
  orientation?: Orientation | undefined;
  /**
   * Whether an item is activated automatically or manually.
   * - `"automatic"`: hovering or focusing a trigger opens its item, and moving
   *   away closes it after a short delay.
   * - `"manual"`: clicking a trigger toggles the item; hover and focus are
   *   ignored
   *
   * The default value is inherited from the parent Navigation Menu root
   * component. If no value is provided to the parent, the default value is
   * `"automatic"`.
   */
  activationMode?: ActivationMode | undefined;
  /**
   * When true, clicking a sub-menu item's trigger once it's active will not deactivate it.
   *
   * @default true
   */
  disableToggle?: boolean | undefined;
}

const NavigationMenuSub = /* @__PURE__ */ React.forwardRef<
  NavigationMenuSubElement,
  NavigationMenuSubProps
>(
  // blank line to reduce diff noise
  function NavigationMenuSub(props: ScopedProps<NavigationMenuSubProps>, forwardedRef) {
    const {
      __scopeNavigationMenu,
      value: valueProp,
      onValueChange,
      defaultValue,
      orientation = Orientation.Horizontal,
      activationMode: activationModeProp,
      disableToggle = true,
      ...subProps
    } = props;
    const context = useNavigationMenuContext(SUB_NAME, __scopeNavigationMenu);
    const parentContentOpenContext = useContentOpenContext(SUB_NAME, __scopeNavigationMenu);
    const isParentOpen = context.isParentOpen && parentContentOpenContext.isOpen;
    const activationMode = activationModeProp ?? context.activationMode;
    const [value, setValue] = useControllableState({
      prop: valueProp,
      onChange: onValueChange,
      defaultProp: defaultValue ?? '',
      caller: SUB_NAME,
    });

    return (
      <NavigationMenuProvider
        scope={__scopeNavigationMenu}
        isRootMenu={false}
        isParentOpen={isParentOpen}
        value={value}
        dir={context.dir}
        orientation={orientation}
        activationMode={activationMode}
        rootNavigationMenu={context.rootNavigationMenu}
        onPortalRegistryRegister={context.onPortalRegistryRegister}
        getRootContent={context.getRootContent}
        onRootContentRegister={context.onRootContentRegister}
        isNodeInMenu={context.isNodeInMenu}
        onTriggerEnter={(itemValue) => {
          if (activationMode === ActivationMode.Automatic) {
            setValue(itemValue);
          }
        }}
        onItemSelect={(itemValue) => {
          setValue((prevValue) => (disableToggle || prevValue !== itemValue ? itemValue : ''));
        }}
        onItemDismiss={() => setValue('')}
      >
        <Primitive.div data-orientation={orientation} {...subProps} ref={forwardedRef} />
      </NavigationMenuProvider>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

interface NavigationMenuProviderPrivateProps {
  isRootMenu: boolean;
  isParentOpen: boolean;
  scope: Scope;
  children: React.ReactNode;
  orientation: Orientation;
  dir: Direction;
  activationMode: ActivationMode;
  rootNavigationMenu: NavigationMenuElement | null;
  onPortalRegistryRegister(registry: PortalRegistry): () => void;
  getRootContent(): NavigationMenuContentImplElement | null;
  onRootContentRegister(content: NavigationMenuContentImplElement): () => void;
  isNodeInMenu(node: Node | null): boolean;
  value: string;
  onTriggerEnter(itemValue: string): void;
  onTriggerLeave?: (() => void) | undefined;
  onContentEnter?: (() => void) | undefined;
  onContentLeave?: (() => void) | undefined;
  onItemSelect(itemValue: string): void;
  onItemDismiss(): void;
}

interface NavigationMenuProviderProps extends NavigationMenuProviderPrivateProps {}

const NavigationMenuProvider: React.FC<NavigationMenuProviderProps> = (
  props: ScopedProps<NavigationMenuProviderProps>,
) => {
  const {
    scope,
    isRootMenu,
    isParentOpen,
    rootNavigationMenu,
    onPortalRegistryRegister,
    getRootContent,
    onRootContentRegister,
    isNodeInMenu,
    dir,
    orientation,
    activationMode,
    children,
    value,
    onItemSelect,
    onItemDismiss,
    onTriggerEnter,
    onTriggerLeave,
    onContentEnter,
    onContentLeave,
  } = props;
  const [viewport, setViewport] = React.useState<NavigationMenuViewportElement | null>(null);
  const [viewportContent, setViewportContent] = React.useState<Map<string, ContentData>>(new Map());
  const [indicatorTrack, setIndicatorTrack] = React.useState<HTMLDivElement | null>(null);

  return (
    <NavigationMenuProviderImpl
      scope={scope}
      isRootMenu={isRootMenu}
      isParentOpen={isParentOpen}
      rootNavigationMenu={rootNavigationMenu}
      onPortalRegistryRegister={onPortalRegistryRegister}
      getRootContent={getRootContent}
      onRootContentRegister={onRootContentRegister}
      isNodeInMenu={isNodeInMenu}
      value={value}
      previousValue={usePrevious(value)}
      baseId={useId()}
      dir={dir}
      orientation={orientation}
      activationMode={activationMode}
      viewport={viewport}
      onViewportChange={setViewport}
      indicatorTrack={indicatorTrack}
      onIndicatorTrackChange={setIndicatorTrack}
      onTriggerEnter={useCallbackRef(onTriggerEnter)}
      onTriggerLeave={useCallbackRef(onTriggerLeave)}
      onContentEnter={useCallbackRef(onContentEnter)}
      onContentLeave={useCallbackRef(onContentLeave)}
      onItemSelect={useCallbackRef(onItemSelect)}
      onItemDismiss={useCallbackRef(onItemDismiss)}
      onViewportContentChange={React.useCallback((contentValue, contentData) => {
        setViewportContent((prevContent) => {
          prevContent.set(contentValue, contentData);
          return new Map(prevContent);
        });
      }, [])}
      onViewportContentRemove={React.useCallback((contentValue) => {
        setViewportContent((prevContent) => {
          if (!prevContent.has(contentValue)) return prevContent;
          prevContent.delete(contentValue);
          return new Map(prevContent);
        });
      }, [])}
    >
      <Collection.Provider scope={scope}>
        <ViewportContentProvider scope={scope} items={viewportContent}>
          {children}
        </ViewportContentProvider>
      </Collection.Provider>
    </NavigationMenuProviderImpl>
  );
};

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuList
 * -----------------------------------------------------------------------------------------------*/

const LIST_NAME = 'NavigationMenuList';

type NavigationMenuListElement = React.ComponentRef<typeof Primitive.ul>;
type PrimitiveUnorderedListProps = React.ComponentPropsWithoutRef<typeof Primitive.ul>;
interface NavigationMenuListProps extends PrimitiveUnorderedListProps {}

const NavigationMenuList = /* @__PURE__ */ React.forwardRef<
  NavigationMenuListElement,
  NavigationMenuListProps
>(
  // blank line to reduce diff noise
  function NavigationMenuList(props: ScopedProps<NavigationMenuListProps>, forwardedRef) {
    const { __scopeNavigationMenu, ...listProps } = props;
    const context = useNavigationMenuContext(LIST_NAME, __scopeNavigationMenu);

    const list = (
      <Primitive.ul data-orientation={context.orientation} {...listProps} ref={forwardedRef} />
    );

    return (
      <Primitive.div style={{ position: 'relative' }} ref={context.onIndicatorTrackChange}>
        <Collection.Slot scope={__scopeNavigationMenu}>
          {context.isRootMenu ? <FocusGroup asChild>{list}</FocusGroup> : list}
        </Collection.Slot>
      </Primitive.div>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuItem
 * -----------------------------------------------------------------------------------------------*/

const ITEM_NAME = 'NavigationMenuItem';

type FocusProxyElement = React.ComponentRef<typeof VisuallyHiddenPrimitive.Root>;

type NavigationMenuItemContextValue = {
  menuId: string;
  value: string;
  triggerRef: React.RefObject<NavigationMenuTriggerElement | null>;
  contentRef: React.RefObject<NavigationMenuContentElement | null>;
  focusProxyRef: React.RefObject<FocusProxyElement | null>;
  wasEscapeCloseRef: React.MutableRefObject<boolean>;
  hasTabbableContent: boolean;
  isContentPortaled: boolean;
  onContentPortalChange(portaled: boolean): void;
  onEntryKeyDown(): void;
  onFocusProxyEnter(side: 'start' | 'end'): void;
  onRootContentClose(): void;
  onContentFocusOutside(): void;
  onContentChange(): void;
};

const [NavigationMenuItemContextProvider, useNavigationMenuItemContext] =
  createNavigationMenuContext<NavigationMenuItemContextValue>(ITEM_NAME);

type NavigationMenuItemElement = React.ComponentRef<typeof Primitive.li>;
type PrimitiveListItemProps = React.ComponentPropsWithoutRef<typeof Primitive.li>;
interface NavigationMenuItemProps extends PrimitiveListItemProps {
  value?: string | undefined;
}

const NavigationMenuItem = /* @__PURE__ */ React.forwardRef<
  NavigationMenuItemElement,
  NavigationMenuItemProps
>(
  // blank line to reduce diff noise
  function NavigationMenuItem(props: ScopedProps<NavigationMenuItemProps>, forwardedRef) {
    const { __scopeNavigationMenu, value: valueProp, ...itemProps } = props;
    const context = useNavigationMenuContext(ITEM_NAME, __scopeNavigationMenu);
    const autoValue = useId();
    // We need to provide an initial deterministic value as `useId` will return
    // empty string on the first render and we don't want to match our internal "closed" value.
    const value = valueProp || autoValue || 'LEGACY_REACT_AUTO_VALUE';
    const contentRef = React.useRef<NavigationMenuContentElement>(null);
    const triggerRef = React.useRef<NavigationMenuTriggerElement>(null);
    const focusProxyRef = React.useRef<FocusProxyElement>(null);
    const restoreContentTabOrderRef = React.useRef<(() => void) | null>(null);
    const wasEscapeCloseRef = React.useRef(false);
    const [hasTabbableContent, setHasTabbableContent] = React.useState(true);
    const [isContentPortaled, setIsContentPortaled] = React.useState(false);

    const handleContentEntry = React.useCallback((side = 'start') => {
      if (contentRef.current) {
        restoreContentTabOrderRef.current?.();
        restoreContentTabOrderRef.current = null;
        const candidates = getTabbableCandidates(contentRef.current);
        if (candidates.length) focusFirst(side === 'start' ? candidates : candidates.reverse());
      }
    }, []);

    const handleContentExit = React.useCallback(() => {
      if (contentRef.current) {
        const candidates = getTabbableCandidates(contentRef.current, {
          acceptNode: (node) => {
            // We accept any tabbable candidate, including unchecked radios in a
            // group. The browser moves on to the unchecked radios in a group
            // when the checked one is taken out of the tab order.
            return isTabbableCandidate(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          },
        });
        if (candidates.length) restoreContentTabOrderRef.current = removeFromTabOrder(candidates);
      }
    }, []);

    const handleContentChange = React.useCallback(() => {
      if (contentRef.current) {
        // Candidates removed from the tab order on exit are restored on entry,
        // so they still count as tabbable content
        const isRemovedFromTabOrder = restoreContentTabOrderRef.current !== null;
        const candidates = getTabbableCandidates(contentRef.current);
        setHasTabbableContent(isRemovedFromTabOrder || candidates.length > 0);
      }
    }, []);

    return (
      <NavigationMenuItemContextProvider
        scope={__scopeNavigationMenu}
        menuId={context.baseId}
        value={value}
        triggerRef={triggerRef}
        contentRef={contentRef}
        focusProxyRef={focusProxyRef}
        wasEscapeCloseRef={wasEscapeCloseRef}
        hasTabbableContent={hasTabbableContent}
        isContentPortaled={isContentPortaled}
        onContentPortalChange={setIsContentPortaled}
        onEntryKeyDown={handleContentEntry}
        onFocusProxyEnter={handleContentEntry}
        onRootContentClose={handleContentExit}
        onContentFocusOutside={handleContentExit}
        onContentChange={handleContentChange}
      >
        <Primitive.li {...itemProps} ref={forwardedRef} />
      </NavigationMenuItemContextProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuTrigger
 * -----------------------------------------------------------------------------------------------*/

const TRIGGER_NAME = 'NavigationMenuTrigger';

type NavigationMenuTriggerElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface NavigationMenuTriggerProps extends PrimitiveButtonProps {}

const NavigationMenuTrigger = /* @__PURE__ */ React.forwardRef<
  NavigationMenuTriggerElement,
  NavigationMenuTriggerProps
>(function NavigationMenuTrigger(props: ScopedProps<NavigationMenuTriggerProps>, forwardedRef) {
  const { __scopeNavigationMenu, disabled, ...triggerProps } = props;
  const context = useNavigationMenuContext(TRIGGER_NAME, props.__scopeNavigationMenu);
  const itemContext = useNavigationMenuItemContext(TRIGGER_NAME, props.__scopeNavigationMenu);
  const ref = React.useRef<NavigationMenuTriggerElement>(null);
  const composedRefs = useComposedRefs(ref, itemContext.triggerRef, forwardedRef);
  const triggerId = makeTriggerId(context.baseId, itemContext.value);
  const contentId = makeContentId(context.baseId, itemContext.value);
  const hasPointerMoveOpenedRef = React.useRef(false);
  const wasClickCloseRef = React.useRef(false);
  const open = itemContext.value === context.value;

  return (
    <>
      <Collection.ItemSlot scope={__scopeNavigationMenu} value={itemContext.value}>
        <FocusGroupItem asChild>
          <Primitive.button
            id={triggerId}
            disabled={disabled}
            data-disabled={disabled ? '' : undefined}
            data-state={getOpenState(open)}
            aria-expanded={open}
            aria-controls={open ? contentId : undefined}
            {...triggerProps}
            ref={composedRefs}
            onPointerEnter={composeEventHandlers(props.onPointerEnter, () => {
              wasClickCloseRef.current = false;
              itemContext.wasEscapeCloseRef.current = false;
            })}
            onPointerMove={composeEventHandlers(
              props.onPointerMove,
              whenMouse(() => {
                if (
                  disabled ||
                  wasClickCloseRef.current ||
                  itemContext.wasEscapeCloseRef.current ||
                  hasPointerMoveOpenedRef.current
                )
                  return;
                context.onTriggerEnter(itemContext.value);
                hasPointerMoveOpenedRef.current = true;
              }),
            )}
            onPointerLeave={composeEventHandlers(
              props.onPointerLeave,
              whenMouse(() => {
                if (disabled) return;
                context.onTriggerLeave();
                hasPointerMoveOpenedRef.current = false;
              }),
            )}
            onClick={composeEventHandlers(props.onClick, () => {
              context.onItemSelect(itemContext.value);
              wasClickCloseRef.current = open;
            })}
            onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
              const verticalEntryKey = context.dir === Direction.RTL ? 'ArrowLeft' : 'ArrowRight';
              const entryKey = { horizontal: 'ArrowDown', vertical: verticalEntryKey }[
                context.orientation
              ];
              if (open && event.key === entryKey) {
                itemContext.onEntryKeyDown();
                // Prevent FocusGroupItem from handling the event
                event.preventDefault();
              }
            })}
          />
        </FocusGroupItem>
      </Collection.ItemSlot>

      {/* Proxy tab order between trigger and content */}
      {open && (
        <>
          <VisuallyHiddenPrimitive.Root
            aria-hidden
            // Only a tab stop when there is content to move focus into
            tabIndex={itemContext.hasTabbableContent ? 0 : -1}
            ref={itemContext.focusProxyRef}
            onFocus={(event) => {
              const content = itemContext.contentRef.current;
              const prevFocusedElement = event.relatedTarget as HTMLElement | null;
              const wasTriggerFocused = prevFocusedElement === ref.current;
              const wasFocusFromContent = content?.contains(prevFocusedElement);

              if (wasTriggerFocused || !wasFocusFromContent) {
                itemContext.onFocusProxyEnter(wasTriggerFocused ? 'start' : 'end');
              }
            }}
          />

          {/* Restructure a11y tree to make content accessible to screen reader when using the viewport or portal */}
          {(context.viewport || itemContext.isContentPortaled) && <span aria-owns={contentId} />}
        </>
      )}
    </>
  );
});

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuLink
 * -----------------------------------------------------------------------------------------------*/
const LINK_SELECT = 'navigationMenu.linkSelect';

type NavigationMenuLinkElement = React.ComponentRef<typeof Primitive.a>;
type PrimitiveLinkProps = React.ComponentPropsWithoutRef<typeof Primitive.a>;
interface NavigationMenuLinkProps extends Omit<PrimitiveLinkProps, 'onSelect'> {
  active?: boolean | undefined;
  onSelect?: { bivarianceHack(event: Event): void }['bivarianceHack'] | undefined;
}

const NavigationMenuLink = /* @__PURE__ */ React.forwardRef<
  NavigationMenuLinkElement,
  NavigationMenuLinkProps
>(
  // blank line to reduce diff noise
  function NavigationMenuLink(props: ScopedProps<NavigationMenuLinkProps>, forwardedRef) {
    const { __scopeNavigationMenu, active, onSelect, ...linkProps } = props;

    return (
      <FocusGroupItem asChild>
        <Primitive.a
          data-active={active ? '' : undefined}
          aria-current={active ? 'page' : undefined}
          {...linkProps}
          ref={forwardedRef}
          onClick={composeEventHandlers(
            props.onClick,
            (event) => {
              const target = event.target as HTMLElement;
              const linkSelectEvent = new CustomEvent(LINK_SELECT, {
                bubbles: true,
                cancelable: true,
              });
              target.addEventListener(LINK_SELECT, (event) => onSelect?.(event), { once: true });
              dispatchDiscreteCustomEvent(target, linkSelectEvent);

              if (!linkSelectEvent.defaultPrevented && !event.metaKey) {
                const rootContentDismissEvent = new CustomEvent(ROOT_CONTENT_DISMISS, {
                  bubbles: true,
                  cancelable: true,
                });
                dispatchDiscreteCustomEvent(target, rootContentDismissEvent);
              }
            },
            { checkForDefaultPrevented: false },
          )}
        />
      </FocusGroupItem>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuIndicator
 * -----------------------------------------------------------------------------------------------*/

const INDICATOR_NAME = 'NavigationMenuIndicator';

type NavigationMenuIndicatorElement = NavigationMenuIndicatorImplElement;
interface NavigationMenuIndicatorProps extends NavigationMenuIndicatorImplProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const NavigationMenuIndicator = /* @__PURE__ */ React.forwardRef<
  NavigationMenuIndicatorElement,
  NavigationMenuIndicatorProps
>(function NavigationMenuIndicator(props: ScopedProps<NavigationMenuIndicatorProps>, forwardedRef) {
  const { forceMount, ...indicatorProps } = props;
  const context = useNavigationMenuContext(INDICATOR_NAME, props.__scopeNavigationMenu);
  const isVisible = Boolean(context.value);

  return context.indicatorTrack
    ? ReactDOM.createPortal(
        <Presence present={forceMount || isVisible}>
          <NavigationMenuIndicatorImpl
            {...indicatorProps}
            forceMount={forceMount}
            ref={forwardedRef}
          />
        </Presence>,
        context.indicatorTrack,
      )
    : null;
});

type NavigationMenuIndicatorImplElement = React.ComponentRef<typeof Primitive.div>;
interface NavigationMenuIndicatorImplProps extends PrimitiveDivProps {
  forceMount?: true | undefined;
}

type IndicatorHiddenStyleProperty = {
  value: string;
  priority: string;
};

type IndicatorHiddenStyleBackup = {
  node: NavigationMenuIndicatorImplElement;
  visibility: IndicatorHiddenStyleProperty;
  pointerEvents: IndicatorHiddenStyleProperty;
  callerVisibility: string | undefined;
  callerPointerEvents: string | undefined;
  observer: MutationObserver | null;
};

const NavigationMenuIndicatorImpl = /* @__PURE__ */ React.forwardRef<
  NavigationMenuIndicatorImplElement,
  NavigationMenuIndicatorImplProps
>(function NavigationMenuIndicatorImpl(
  props: ScopedProps<NavigationMenuIndicatorImplProps>,
  forwardedRef,
) {
  const { __scopeNavigationMenu, forceMount, ...indicatorProps } = props;
  const context = useNavigationMenuContext(INDICATOR_NAME, __scopeNavigationMenu);
  const getItems = useCollection(__scopeNavigationMenu);
  const indicatorRef = React.useRef<NavigationMenuIndicatorImplElement | null>(null);
  const [, setIndicatorNode] = React.useState<NavigationMenuIndicatorImplElement | null>(null);
  const handleIndicatorRef = React.useCallback(
    (node: NavigationMenuIndicatorImplElement | null) => {
      indicatorRef.current = node;
      setIndicatorNode(node);
    },
    [],
  );
  const composedRefs = useComposedRefs(forwardedRef, handleIndicatorRef);
  const hiddenStyleBackupRef = React.useRef<IndicatorHiddenStyleBackup | null>(null);
  const [activeTrigger, setActiveTrigger] = React.useState<NavigationMenuTriggerElement | null>(
    null,
  );
  const [position, setPosition] = React.useState<{
    size: number;
    offset: number;
    hidden: boolean;
  } | null>(null);
  const isHorizontal = context.orientation === Orientation.Horizontal;
  const isVisible = Boolean(context.value);
  const isHidden = Boolean(position?.hidden && forceMount);
  const children = indicatorProps.children;
  const isIntrinsicAsChild =
    Boolean(indicatorProps.asChild) &&
    React.isValidElement<{ style?: React.CSSProperties | undefined }>(children) &&
    typeof children.type === 'string';
  const isDirectStyleOwner = !indicatorProps.asChild || isIntrinsicAsChild;
  const directCallerStyle = isDirectStyleOwner
    ? isIntrinsicAsChild
      ? { ...indicatorProps.style, ...children.props.style }
      : indicatorProps.style
    : undefined;
  const directCallerVisibility =
    typeof directCallerStyle?.visibility === 'string'
      ? directCallerStyle.visibility.trim().toLowerCase()
      : undefined;
  const directCallerPointerEvents =
    typeof directCallerStyle?.pointerEvents === 'string'
      ? directCallerStyle.pointerEvents.trim().toLowerCase()
      : undefined;

  React.useEffect(() => {
    const items = getItems();
    const triggerNode = items.find((item) => item.value === context.value)?.ref.current;
    if (triggerNode) setActiveTrigger(triggerNode);
  }, [getItems, context.value]);

  /**
   * Update position when the trigger, parent track, intermediate ancestor size, or scroll position changes
   */
  const handlePositionChange = useCallbackRef(() => {
    if (activeTrigger) {
      const nextPosition = getIndicatorPosition(
        activeTrigger,
        context.indicatorTrack,
        isHorizontal,
      );
      setPosition((prevPosition) => {
        if (
          prevPosition === nextPosition ||
          (prevPosition &&
            nextPosition &&
            prevPosition.size === nextPosition.size &&
            prevPosition.offset === nextPosition.offset &&
            prevPosition.hidden === nextPosition.hidden)
        ) {
          return prevPosition;
        }
        return nextPosition;
      });
    }
  });
  useTriggerPositionObserver(activeTrigger, context.indicatorTrack, handlePositionChange);

  useLayoutEffect(() => {
    handlePositionChange();
  }, [isHorizontal, handlePositionChange]);

  // Apply and restore clipped hiding imperatively on the committed DOM node
  // rather than injecting `visibility` / `pointerEvents` into React's `style`
  // prop. This preserves ref-applied inline styles across clip/unclip cycles,
  // enforces hiding when `asChild` children override or mutate styles
  // independently, and immediately re-attaches when a child replaces its root
  // DOM node while clipped.
  useLayoutEffect(() => {
    const node = indicatorRef.current;
    const backup = hiddenStyleBackupRef.current;

    if (backup && (backup.node !== node || !isHidden)) {
      cleanupIndicatorHiddenStyle(backup);
      hiddenStyleBackupRef.current = null;
    }

    if (isHidden && node) {
      if (!hiddenStyleBackupRef.current) {
        hiddenStyleBackupRef.current = createIndicatorHiddenStyleBackup(
          node,
          directCallerVisibility,
          directCallerPointerEvents,
          (activeBackup) => {
            if (hiddenStyleBackupRef.current === activeBackup) {
              syncIndicatorHiddenStyle(activeBackup);
            }
          },
        );
      } else {
        const activeBackup = hiddenStyleBackupRef.current;
        const { visibilityChanged, pointerEventsChanged } = syncIndicatorHiddenStyle(activeBackup);
        if (isDirectStyleOwner) {
          if (directCallerVisibility !== activeBackup.callerVisibility) {
            activeBackup.callerVisibility = directCallerVisibility;
            if (!visibilityChanged && directCallerVisibility === 'hidden') {
              activeBackup.visibility = { value: 'hidden', priority: '' };
            }
          }
          if (directCallerPointerEvents !== activeBackup.callerPointerEvents) {
            activeBackup.callerPointerEvents = directCallerPointerEvents;
            if (!pointerEventsChanged && directCallerPointerEvents === 'none') {
              activeBackup.pointerEvents = { value: 'none', priority: '' };
            }
          }
        }
      }
    }
  });

  useLayoutEffect(() => {
    return () => {
      const backup = hiddenStyleBackupRef.current;
      if (backup) {
        cleanupIndicatorHiddenStyle(backup);
        hiddenStyleBackupRef.current = null;
      }
    };
  }, []);

  // We need to wait for the indicator position to be available before rendering to
  // snap immediately into position rather than transitioning from initial
  if (!position || (position.hidden && !forceMount)) {
    return null;
  }

  return (
    <Primitive.div
      aria-hidden
      data-state={isVisible ? 'visible' : 'hidden'}
      data-orientation={context.orientation}
      {...indicatorProps}
      ref={composedRefs}
      style={{
        position: 'absolute',
        ...(isHorizontal
          ? {
              left: 0,
              width: position.size + 'px',
              transform: `translateX(${position.offset}px)`,
              '--radix-navigation-menu-indicator-translate-x': `${position.offset}px`,
            }
          : {
              top: 0,
              height: position.size + 'px',
              transform: `translateY(${position.offset}px)`,
              '--radix-navigation-menu-indicator-translate-y': `${position.offset}px`,
            }),
        ...indicatorProps.style,
      }}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuPortal
 * -----------------------------------------------------------------------------------------------*/

const PORTAL_NAME = 'NavigationMenuPortal';

type PortalContextValue = {
  forceMount?: true | undefined;
  menuId?: string | undefined;
  onPresenceMount?: (() => () => void) | undefined;
};
const [PortalProvider, usePortalContext] = createNavigationMenuContext<PortalContextValue>(
  PORTAL_NAME,
  { forceMount: undefined, menuId: undefined, onPresenceMount: undefined },
);

type PortalProps = React.ComponentPropsWithoutRef<typeof PortalPrimitive>;
interface NavigationMenuPortalProps {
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

const NavigationMenuPortal: React.FC<NavigationMenuPortalProps> = (
  props: ScopedProps<NavigationMenuPortalProps>,
) => {
  const { __scopeNavigationMenu, forceMount, children, container } = props;
  const context = useNavigationMenuContext(PORTAL_NAME, __scopeNavigationMenu);
  const itemContext = useNavigationMenuItemContext(PORTAL_NAME, __scopeNavigationMenu, {
    optional: true,
  });
  const isInsideItem = itemContext !== undefined && itemContext.menuId === context.baseId;
  const onContentPortalChange = isInsideItem ? itemContext.onContentPortalChange : undefined;

  useLayoutEffect(() => {
    if (!onContentPortalChange) {
      return;
    }
    onContentPortalChange(true);
    return () => onContentPortalChange(false);
  }, [onContentPortalChange]);

  const [mountedPresenceCount, setMountedPresenceCount] = React.useState(0);
  const handlePresenceMount = React.useCallback(() => {
    setMountedPresenceCount((count) => count + 1);
    return () => {
      setMountedPresenceCount((count) => Math.max(0, count - 1));
    };
  }, []);

  const open =
    context.isParentOpen &&
    (isInsideItem ? itemContext.value === context.value : Boolean(context.value));
  const present = Boolean(
    forceMount || open || mountedPresenceCount > 0 || (isInsideItem && context.viewport),
  );

  const portalRegistry = usePortalRegistry();
  const { onPortalRegistryRegister } = context;

  useLayoutEffect(() => {
    return onPortalRegistryRegister(portalRegistry);
  }, [onPortalRegistryRegister, portalRegistry]);

  return (
    <PortalProvider
      scope={__scopeNavigationMenu}
      forceMount={forceMount}
      menuId={context.baseId}
      onPresenceMount={handlePresenceMount}
    >
      <PortalRegistryProvider registry={portalRegistry}>
        {React.Children.map(children, (child) => (
          <Presence present={present}>
            <PortalPrimitive asChild container={container}>
              {child}
            </PortalPrimitive>
          </Presence>
        ))}
      </PortalRegistryProvider>
    </PortalProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'NavigationMenuContent';

type NavigationMenuContentElement = NavigationMenuContentImplElement;
interface NavigationMenuContentProps extends Omit<
  NavigationMenuContentImplProps,
  keyof NavigationMenuContentImplPrivateProps
> {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const NavigationMenuContent = /* @__PURE__ */ React.forwardRef<
  NavigationMenuContentElement,
  NavigationMenuContentProps
>(function NavigationMenuContent(props: ScopedProps<NavigationMenuContentProps>, forwardedRef) {
  const portalContext = usePortalContext(CONTENT_NAME, props.__scopeNavigationMenu);
  const context = useNavigationMenuContext(CONTENT_NAME, props.__scopeNavigationMenu);
  const isInPortal = portalContext.menuId === context.baseId;
  const portalForceMount = isInPortal ? portalContext.forceMount : undefined;
  const { forceMount = portalForceMount, ...contentProps } = props;
  const itemContext = useNavigationMenuItemContext(CONTENT_NAME, props.__scopeNavigationMenu);
  const composedRefs = useComposedRefs(itemContext.contentRef, forwardedRef);
  const open = (isInPortal ? context.isParentOpen : true) && itemContext.value === context.value;
  const openState = getOpenState(open);

  const commonProps = {
    value: itemContext.value,
    triggerRef: itemContext.triggerRef,
    focusProxyRef: itemContext.focusProxyRef,
    wasEscapeCloseRef: itemContext.wasEscapeCloseRef,
    onContentFocusOutside: itemContext.onContentFocusOutside,
    onRootContentClose: itemContext.onRootContentClose,
    onContentChange: itemContext.onContentChange,
    ...contentProps,
  };

  const onPortalPresenceMount =
    !forceMount && portalContext.menuId === context.baseId
      ? portalContext.onPresenceMount
      : undefined;

  return !context.viewport ? (
    <Presence present={forceMount || open}>
      <NavigationMenuContentImpl
        data-state={openState}
        onPortalPresenceMount={onPortalPresenceMount}
        {...commonProps}
        ref={composedRefs}
        onPointerEnter={composeEventHandlers(props.onPointerEnter, context.onContentEnter)}
        onPointerLeave={composeEventHandlers(
          props.onPointerLeave,
          whenMouse(context.onContentLeave),
        )}
        style={{
          // Prevent interaction when animating out
          pointerEvents:
            !open && (context.isRootMenu || (isInPortal && !context.isParentOpen))
              ? 'none'
              : undefined,
          ...commonProps.style,
        }}
      />
    </Presence>
  ) : (
    <ViewportContentMounter
      data-state={openState}
      forceMount={forceMount}
      {...commonProps}
      ref={composedRefs}
    />
  );
});

/* -----------------------------------------------------------------------------------------------*/

type ViewportContentMounterElement = NavigationMenuContentImplElement;
interface ViewportContentMounterProps extends NavigationMenuContentImplProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const ViewportContentMounter = /* @__PURE__ */ React.forwardRef<
  ViewportContentMounterElement,
  ViewportContentMounterProps
>(function ViewportContentMounter(props: ScopedProps<ViewportContentMounterProps>, forwardedRef) {
  const context = useNavigationMenuContext(CONTENT_NAME, props.__scopeNavigationMenu);
  const { onViewportContentChange, onViewportContentRemove } = context;

  useLayoutEffect(() => {
    onViewportContentChange(props.value, {
      ref: forwardedRef,
      ...props,
    });
  }, [props, forwardedRef, onViewportContentChange]);

  useLayoutEffect(() => {
    return () => onViewportContentRemove(props.value);
  }, [props.value, onViewportContentRemove]);

  // Content is proxied into the viewport
  return null;
});

/* -----------------------------------------------------------------------------------------------*/

const ROOT_CONTENT_DISMISS = 'navigationMenu.rootContentDismiss';

type MotionAttribute = 'to-start' | 'to-end' | 'from-start' | 'from-end';
type NavigationMenuContentImplElement = React.ComponentRef<typeof DismissableLayer>;
type DismissableLayerProps = React.ComponentPropsWithoutRef<typeof DismissableLayer>;

interface NavigationMenuContentImplPrivateProps {
  value: string;
  triggerRef: React.RefObject<NavigationMenuTriggerElement | null>;
  focusProxyRef: React.RefObject<FocusProxyElement | null>;
  wasEscapeCloseRef: React.MutableRefObject<boolean>;
  onContentFocusOutside(): void;
  onRootContentClose(): void;
  onContentChange(): void;
  onPortalPresenceMount?: (() => () => void) | undefined;
}
interface NavigationMenuContentImplProps
  extends
    Omit<DismissableLayerProps, 'onDismiss' | 'disableOutsidePointerEvents'>,
    NavigationMenuContentImplPrivateProps {}

const NavigationMenuContentImpl = /* @__PURE__ */ React.forwardRef<
  NavigationMenuContentImplElement,
  NavigationMenuContentImplProps
>(function NavigationMenuContentImpl(
  props: ScopedProps<NavigationMenuContentImplProps>,
  forwardedRef,
) {
  const {
    __scopeNavigationMenu,
    value,
    triggerRef,
    focusProxyRef,
    wasEscapeCloseRef,
    onRootContentClose,
    onContentFocusOutside,
    onContentChange,
    onPortalPresenceMount,
    ...contentProps
  } = props;
  const context = useNavigationMenuContext(CONTENT_NAME, __scopeNavigationMenu);

  useLayoutEffect(() => {
    return onPortalPresenceMount?.();
  }, [onPortalPresenceMount]);

  const ref = React.useRef<NavigationMenuContentImplElement>(null);
  // Tracked in state too so the observer below follows an element replaced via `asChild`
  const [content, setContent] = React.useState<NavigationMenuContentImplElement | null>(null);
  const composedRefs = useComposedRefs(ref, forwardedRef, setContent);
  const triggerId = makeTriggerId(context.baseId, value);
  const contentId = makeContentId(context.baseId, value);
  const getItems = useCollection(__scopeNavigationMenu);
  const prevMotionAttributeRef = React.useRef<MotionAttribute | null>(null);

  const { onItemDismiss, onRootContentRegister, getRootContent } = context;

  React.useEffect(() => {
    if (context.isRootMenu && value === context.value && content) {
      return onRootContentRegister(content);
    }
  }, [context.isRootMenu, context.value, value, content, onRootContentRegister]);

  React.useEffect(() => {
    // Bubble dismiss to the root content node and focus its trigger
    if (context.isRootMenu && content) {
      const handleClose = (event: Event) => {
        onItemDismiss();
        onRootContentClose();
        const shouldFocusTrigger =
          (event as CustomEvent<{ focusTrigger?: boolean }>).detail?.focusTrigger ||
          content.contains(getRootActiveElement(content));
        if (shouldFocusTrigger) {
          triggerRef.current?.focus();
        }
      };
      content.addEventListener(ROOT_CONTENT_DISMISS, handleClose);
      return () => {
        content.removeEventListener(ROOT_CONTENT_DISMISS, handleClose);
      };
    }

    if (!context.isRootMenu && content) {
      const handleSubClose = (event: Event) => {
        const rootContent = getRootContent();
        if (rootContent && !rootContent.contains(content)) {
          event.stopPropagation();
          const wasActiveInSubContent = content.contains(getRootActiveElement(content));
          const rootContentDismissEvent = new CustomEvent(ROOT_CONTENT_DISMISS, {
            bubbles: true,
            cancelable: true,
            detail: { focusTrigger: wasActiveInSubContent },
          });
          rootContent.dispatchEvent(rootContentDismissEvent);
        }
      };
      content.addEventListener(ROOT_CONTENT_DISMISS, handleSubClose);
      return () => content.removeEventListener(ROOT_CONTENT_DISMISS, handleSubClose);
    }
  }, [
    content,
    context.isRootMenu,
    getRootContent,
    props.value,
    triggerRef,
    onItemDismiss,
    onRootContentClose,
  ]);

  // Keep the item informed as tabbable elements are added to or removed from the content
  React.useEffect(() => {
    if (content) {
      const observer = new MutationObserver(onContentChange);
      observer.observe(content, { attributes: true, childList: true, subtree: true });
      onContentChange();
      return () => observer.disconnect();
    }
  }, [content, onContentChange]);

  const motionAttribute = React.useMemo(() => {
    const items = getItems();
    const values = items.map((item) => item.value);
    if (context.dir === Direction.RTL) values.reverse();
    const index = values.indexOf(context.value);
    const prevIndex = values.indexOf(context.previousValue);
    const isSelected = value === context.value;
    const wasSelected = prevIndex === values.indexOf(value);

    // We only want to update selected and the last selected content
    // this avoids animations being interrupted outside of that range
    if (!isSelected && !wasSelected) return prevMotionAttributeRef.current;

    const attribute = (() => {
      // Don't provide a direction on the initial open
      if (index !== prevIndex) {
        // If we're moving to this item from another
        if (isSelected && prevIndex !== -1) return index > prevIndex ? 'from-end' : 'from-start';
        // If we're leaving this item for another
        if (wasSelected && index !== -1) return index > prevIndex ? 'to-start' : 'to-end';
      }
      // Otherwise we're entering from closed or leaving the list
      // entirely and should not animate in any direction
      return null;
    })();

    prevMotionAttributeRef.current = attribute;
    return attribute;
  }, [context.previousValue, context.value, context.dir, getItems, value]);

  return (
    <ContentOpenProvider
      scope={__scopeNavigationMenu}
      isOpen={context.isParentOpen && value === context.value}
    >
      <FocusGroup asChild>
        <DismissableLayer
          id={contentId}
          aria-labelledby={triggerId}
          data-motion={motionAttribute}
          data-orientation={context.orientation}
          {...contentProps}
          ref={composedRefs}
          disableOutsidePointerEvents={false}
          onDismiss={() => {
            const rootContentDismissEvent = new Event(ROOT_CONTENT_DISMISS, {
              bubbles: true,
              cancelable: true,
            });
            ref.current?.dispatchEvent(rootContentDismissEvent);
          }}
          onFocusOutside={composeEventHandlers(props.onFocusOutside, (event) => {
            onContentFocusOutside();
            const target = event.target;
            const relatedTarget = event.detail.originalEvent.relatedTarget;
            const focusMovedIntoMenu = context.isNodeInMenu(target as Node);
            const focusCameFromMenu = context.isNodeInMenu(relatedTarget as Node);
            // Only dismiss content when focus actually leaves the menu. If focus
            // moves into the menu, or it never originated from within the menu
            // (e.g. an external layer such as a Dialog auto-focusing on open),
            // keep the content open.
            // See https://github.com/radix-ui/primitives/issues/3473
            if (focusMovedIntoMenu || !focusCameFromMenu) {
              event.preventDefault();
            }
          })}
          onPointerDownOutside={composeEventHandlers(props.onPointerDownOutside, (event) => {
            const target = event.target as HTMLElement;
            const isTrigger = getItems().some((item) => item.ref.current?.contains(target));
            const isRootViewport = context.isRootMenu && context.viewport?.contains(target);
            if (isTrigger || isRootViewport || !context.isRootMenu) event.preventDefault();
          })}
          onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
            const isMetaKey = event.altKey || event.ctrlKey || event.metaKey;
            const isTabKey = event.key === 'Tab' && !isMetaKey;
            if (isTabKey) {
              const focusedElement = getRootActiveElement(event.currentTarget);
              const candidates = getTabbableCandidates(event.currentTarget, {
                position: focusedElement,
              });
              const isMovingBackwards = event.shiftKey;
              const nextCandidates = getNextTabbableCandidates(
                isMovingBackwards ? candidates.reverse() : candidates,
                focusedElement,
              );

              if (focusFirst(nextCandidates)) {
                // prevent browser tab keydown because we've handled focus
                event.preventDefault();
              } else {
                // If we can't focus that means we're at the edges
                // so focus the proxy and let browser handle
                // tab/shift+tab keypress on the proxy instead
                focusProxyRef.current?.focus();
              }
            }
          })}
          onEscapeKeyDown={composeEventHandlers(props.onEscapeKeyDown, (_event) => {
            // prevent the dropdown from reopening
            // after the escape key has been pressed
            wasEscapeCloseRef.current = true;
          })}
        />
      </FocusGroup>
    </ContentOpenProvider>
  );
});

/* -------------------------------------------------------------------------------------------------
 * NavigationMenuViewport
 * -----------------------------------------------------------------------------------------------*/

const VIEWPORT_NAME = 'NavigationMenuViewport';
const Slottable = createSlottable(VIEWPORT_NAME);

type NavigationMenuViewportElement = NavigationMenuViewportImplElement;
interface NavigationMenuViewportProps extends Omit<
  NavigationMenuViewportImplProps,
  'activeContentValue' | 'onPortalPresenceMount'
> {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const NavigationMenuViewport = /* @__PURE__ */ React.forwardRef<
  NavigationMenuViewportElement,
  NavigationMenuViewportProps
>(function NavigationMenuViewport(props: ScopedProps<NavigationMenuViewportProps>, forwardedRef) {
  const portalContext = usePortalContext(VIEWPORT_NAME, props.__scopeNavigationMenu);
  const context = useNavigationMenuContext(VIEWPORT_NAME, props.__scopeNavigationMenu);
  const isInPortal = portalContext.menuId === context.baseId;
  const portalForceMount = isInPortal ? portalContext.forceMount : undefined;
  const { forceMount = portalForceMount, ...viewportProps } = props;
  const open = (isInPortal ? context.isParentOpen : true) && Boolean(context.value);
  const onPortalPresenceMount =
    !forceMount && isInPortal ? portalContext.onPresenceMount : undefined;

  return (
    <Presence present={forceMount || open}>
      <NavigationMenuViewportImpl
        {...viewportProps}
        onPortalPresenceMount={onPortalPresenceMount}
        ref={forwardedRef}
      />
    </Presence>
  );
});

/* -----------------------------------------------------------------------------------------------*/

type NavigationMenuViewportImplElement = React.ComponentRef<typeof Primitive.div>;
interface NavigationMenuViewportImplProps extends PrimitiveDivProps {
  onPortalPresenceMount?: (() => () => void) | undefined;
}

const NavigationMenuViewportImpl = /* @__PURE__ */ React.forwardRef<
  NavigationMenuViewportImplElement,
  NavigationMenuViewportImplProps
>(function NavigationMenuViewportImpl(
  props: ScopedProps<NavigationMenuViewportImplProps>,
  forwardedRef,
) {
  const { __scopeNavigationMenu, children, onPortalPresenceMount, ...viewportImplProps } = props;
  const portalContext = usePortalContext(VIEWPORT_NAME, __scopeNavigationMenu);
  const context = useNavigationMenuContext(VIEWPORT_NAME, __scopeNavigationMenu);
  const isInPortal = portalContext.menuId === context.baseId;

  useLayoutEffect(() => {
    return onPortalPresenceMount?.();
  }, [onPortalPresenceMount]);

  const composedRefs = useComposedRefs(forwardedRef, context.onViewportChange);
  const viewportContentContext = useViewportContentContext(
    CONTENT_NAME,
    props.__scopeNavigationMenu,
  );
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  const [content, setContent] = React.useState<NavigationMenuContentElement | null>(null);
  const viewportWidth = size ? size?.width + 'px' : undefined;
  const viewportHeight = size ? size?.height + 'px' : undefined;
  const open = (isInPortal ? context.isParentOpen : true) && Boolean(context.value);
  // We persist the last active content value as the viewport may be animating out
  // and we want the content to remain mounted for the lifecycle of the viewport.
  const activeContentValue = open ? context.value : context.value || context.previousValue;

  /**
   * Update viewport size to match the active content node.
   * We prefer offset dimensions over `getBoundingClientRect` as the latter respects CSS transform.
   * For example, if content animates in from `scale(0.5)` the dimensions would be anything
   * from `0.5` to `1` of the intended size.
   */
  const handleSizeChange = () => {
    if (content) setSize({ width: content.offsetWidth, height: content.offsetHeight });
  };
  useResizeObserver(content, handleSizeChange);

  const triggerPosition = useViewportTriggerPosition(context, __scopeNavigationMenu);

  return (
    <Primitive.div
      data-state={getOpenState(open)}
      data-orientation={context.orientation}
      dir={context.dir}
      {...viewportImplProps}
      ref={composedRefs}
      style={{
        // Prevent interaction when animating out
        pointerEvents:
          !open && (context.isRootMenu || (isInPortal && !context.isParentOpen))
            ? 'none'
            : undefined,
        '--radix-navigation-menu-viewport-width': viewportWidth,
        '--radix-navigation-menu-viewport-height': viewportHeight,
        ...(triggerPosition && {
          '--radix-navigation-menu-trigger-left': `${triggerPosition.left}px`,
          '--radix-navigation-menu-trigger-top': `${triggerPosition.top}px`,
          '--radix-navigation-menu-trigger-width': `${triggerPosition.width}px`,
          '--radix-navigation-menu-trigger-height': `${triggerPosition.height}px`,
        }),
        ...viewportImplProps.style,
      }}
      onPointerEnter={composeEventHandlers(props.onPointerEnter, context.onContentEnter)}
      onPointerLeave={composeEventHandlers(props.onPointerLeave, whenMouse(context.onContentLeave))}
    >
      {/*
       * `Slottable` marks the consumer element as the `asChild` slot target.
       * Without it, `Slot` sees multiple children (consumer element + proxied
       * content) and throws. Consumer children render before proxied content,
       * matching the non-`asChild` order.
       */}
      <Slottable>{children}</Slottable>
      {Array.from(viewportContentContext.items).map(([value, { ref, forceMount, ...props }]) => {
        const isActive = activeContentValue === value;
        return (
          <Presence key={value} present={forceMount || isActive}>
            <NavigationMenuViewportItem
              {...props}
              contentRef={ref}
              isActive={isActive}
              onActiveContentChange={setContent}
            />
          </Presence>
        );
      })}
    </Primitive.div>
  );
});

/* -----------------------------------------------------------------------------------------------*/

interface NavigationMenuViewportItemProps extends NavigationMenuContentImplProps {
  contentRef?: React.Ref<ViewportContentMounterElement> | undefined;
  isActive: boolean;
  onActiveContentChange: (node: NavigationMenuContentElement | null) => void;
}

const NavigationMenuViewportItem = ({
  contentRef,
  isActive,
  onActiveContentChange,
  ...props
}: ScopedProps<NavigationMenuViewportItemProps>) => {
  const handleContentChange = React.useCallback(
    (node: NavigationMenuContentElement | null) => {
      // We only want to update the stored node when another is available
      // as we need to smoothly transition between them.
      if (isActive && node) {
        onActiveContentChange(node);
      }
    },
    [isActive, onActiveContentChange],
  );
  const composedRefs = useComposedRefs(contentRef, handleContentChange);
  return <NavigationMenuContentImpl {...props} ref={composedRefs} />;
};

/* -----------------------------------------------------------------------------------------------*/

const FOCUS_GROUP_NAME = 'FocusGroup';

type FocusGroupElement = React.ComponentRef<typeof Primitive.div>;
interface FocusGroupProps extends PrimitiveDivProps {}

const FocusGroup = /* @__PURE__ */ React.forwardRef<FocusGroupElement, FocusGroupProps>(
  function FocusGroup(props: ScopedProps<FocusGroupProps>, forwardedRef) {
    const { __scopeNavigationMenu, ...groupProps } = props;
    const context = useNavigationMenuContext(FOCUS_GROUP_NAME, __scopeNavigationMenu);

    return (
      <FocusGroupCollection.Provider scope={__scopeNavigationMenu}>
        <FocusGroupCollection.Slot scope={__scopeNavigationMenu}>
          <Primitive.div dir={context.dir} {...groupProps} ref={forwardedRef} />
        </FocusGroupCollection.Slot>
      </FocusGroupCollection.Provider>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

const ARROW_KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'];
const FOCUS_GROUP_ITEM_NAME = 'FocusGroupItem';

type FocusGroupItemElement = React.ComponentRef<typeof Primitive.button>;
interface FocusGroupItemProps extends PrimitiveButtonProps {}

const FocusGroupItem = /* @__PURE__ */ React.forwardRef<FocusGroupItemElement, FocusGroupItemProps>(
  function FocusGroupItem(props: ScopedProps<FocusGroupItemProps>, forwardedRef) {
    const { __scopeNavigationMenu, ...groupProps } = props;
    const getItems = useFocusGroupCollection(__scopeNavigationMenu);
    const context = useNavigationMenuContext(FOCUS_GROUP_ITEM_NAME, __scopeNavigationMenu);

    return (
      <FocusGroupCollection.ItemSlot scope={__scopeNavigationMenu}>
        <Primitive.button
          {...groupProps}
          ref={forwardedRef}
          onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
            const isFocusNavigationKey = ['Home', 'End', ...ARROW_KEYS].includes(event.key);
            if (isFocusNavigationKey) {
              let candidateNodes = getItems().map((item) => item.ref.current!);
              const prevItemKey = context.dir === Direction.RTL ? 'ArrowRight' : 'ArrowLeft';
              const prevKeys = [prevItemKey, 'ArrowUp', 'End'];
              if (prevKeys.includes(event.key)) candidateNodes.reverse();
              if (ARROW_KEYS.includes(event.key)) {
                const currentIndex = candidateNodes.indexOf(event.currentTarget);
                candidateNodes = candidateNodes.slice(currentIndex + 1);
              }
              /**
               * Imperative focus during keydown is risky so we prevent React's batching updates
               * to avoid potential bugs. See: https://github.com/facebook/react/issues/20332
               */
              setTimeout(() => focusFirst(candidateNodes));

              // Prevent page scroll while navigating
              event.preventDefault();
            }
          })}
        />
      </FocusGroupCollection.ItemSlot>
    );
  },
);

function focusFirst(candidates: HTMLElement[]) {
  return candidates.some((candidate) => {
    const previouslyFocusedElement = getRootActiveElement(candidate);
    // if focus is already where we want to go, we don't want to keep going through the candidates
    if (candidate === previouslyFocusedElement) return true;
    candidate.focus();
    return getRootActiveElement(candidate) !== previouslyFocusedElement;
  });
}

function removeFromTabOrder(candidates: HTMLElement[]) {
  candidates.forEach((candidate) => {
    candidate.dataset.tabindex = candidate.getAttribute('tabindex') || '';
    candidate.setAttribute('tabindex', '-1');
  });
  return () => {
    candidates.forEach((candidate) => {
      const prevTabIndex = candidate.dataset.tabindex as string;
      candidate.setAttribute('tabindex', prevTabIndex);
    });
  };
}

function readInlineStyleProperty(
  node: HTMLElement,
  property: string,
): IndicatorHiddenStyleProperty {
  return {
    value: node.style.getPropertyValue(property),
    priority: node.style.getPropertyPriority(property),
  };
}

function createIndicatorHiddenStyleBackup(
  node: NavigationMenuIndicatorImplElement,
  callerVisibility: string | undefined,
  callerPointerEvents: string | undefined,
  onMutation: (backup: IndicatorHiddenStyleBackup) => void,
): IndicatorHiddenStyleBackup {
  const backup: IndicatorHiddenStyleBackup = {
    node,
    visibility: readInlineStyleProperty(node, 'visibility'),
    pointerEvents: readInlineStyleProperty(node, 'pointer-events'),
    callerVisibility,
    callerPointerEvents,
    observer: null,
  };

  if (backup.visibility.value !== 'hidden' || backup.visibility.priority !== 'important') {
    node.style.setProperty('visibility', 'hidden', 'important');
  }
  if (backup.pointerEvents.value !== 'none' || backup.pointerEvents.priority !== 'important') {
    node.style.setProperty('pointer-events', 'none', 'important');
  }

  const ownerWindow = getOwnerWindow(node);
  const MutationObserverConstructor =
    ownerWindow.MutationObserver ??
    (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined);
  if (MutationObserverConstructor) {
    const observer = new MutationObserverConstructor(() => {
      onMutation(backup);
    });
    observer.observe(node, { attributes: true, attributeFilter: ['style'] });
    backup.observer = observer;
  }

  return backup;
}

function syncIndicatorHiddenStyle(backup: IndicatorHiddenStyleBackup) {
  const { node, observer } = backup;
  let visibilityChanged = false;
  let pointerEventsChanged = false;

  const visibilityValue = node.style.getPropertyValue('visibility');
  const visibilityPriority = node.style.getPropertyPriority('visibility');
  if (visibilityValue !== 'hidden') {
    backup.visibility = {
      value: visibilityValue,
      priority: visibilityPriority === 'important' ? '' : visibilityPriority,
    };
    node.style.setProperty('visibility', 'hidden', 'important');
    visibilityChanged = true;
  } else if (visibilityPriority !== 'important') {
    backup.visibility = { value: 'hidden', priority: visibilityPriority };
    node.style.setProperty('visibility', 'hidden', 'important');
    visibilityChanged = true;
  }

  const pointerEventsValue = node.style.getPropertyValue('pointer-events');
  const pointerEventsPriority = node.style.getPropertyPriority('pointer-events');
  if (pointerEventsValue !== 'none') {
    backup.pointerEvents = {
      value: pointerEventsValue,
      priority: pointerEventsPriority === 'important' ? '' : pointerEventsPriority,
    };
    node.style.setProperty('pointer-events', 'none', 'important');
    pointerEventsChanged = true;
  } else if (pointerEventsPriority !== 'important') {
    backup.pointerEvents = { value: 'none', priority: pointerEventsPriority };
    node.style.setProperty('pointer-events', 'none', 'important');
    pointerEventsChanged = true;
  }

  if ((visibilityChanged || pointerEventsChanged) && observer) {
    // Discard mutations produced by our own overrides so the observer only
    // reacts to external style updates (such as independent child re-renders).
    observer.takeRecords();
  }

  return { visibilityChanged, pointerEventsChanged };
}

function restoreInlineStyleProperty(
  node: HTMLElement,
  property: string,
  expectedHiddenValue: string,
  backup: IndicatorHiddenStyleProperty,
) {
  if (
    node.style.getPropertyValue(property) !== expectedHiddenValue ||
    node.style.getPropertyPriority(property) !== 'important'
  ) {
    return;
  }

  if (backup.value === expectedHiddenValue && backup.priority === 'important') {
    return;
  }

  if (backup.value) {
    if (backup.priority !== 'important') {
      // Remove first so non-CSSOM engines (such as jsdom's cssstyle) re-serialize
      // the inline `style` attribute without a stale `!important` flag.
      node.style.removeProperty(property);
    }
    node.style.setProperty(property, backup.value, backup.priority);
  } else {
    node.style.removeProperty(property);
  }
}

function cleanupIndicatorHiddenStyle(backup: IndicatorHiddenStyleBackup) {
  backup.observer?.disconnect();
  restoreInlineStyleProperty(backup.node, 'visibility', 'hidden', backup.visibility);
  restoreInlineStyleProperty(backup.node, 'pointer-events', 'none', backup.pointerEvents);
}

const CLIPPING_OVERFLOW_VALUES = new Set(['auto', 'scroll', 'hidden', 'clip', 'overlay']);

function getOffsetRelativeToTrack(
  element: HTMLElement,
  indicatorTrack: HTMLElement,
  isHorizontal: boolean,
) {
  let offset = isHorizontal ? element.offsetLeft : element.offsetTop;

  // Accumulate layout offsets across any positioned ancestors between the
  // element and the indicator track (for example a relatively positioned list or item).
  let offsetParent = element.offsetParent;
  while (offsetParent && offsetParent !== indicatorTrack && indicatorTrack.contains(offsetParent)) {
    const parentElement = offsetParent as HTMLElement;
    offset += isHorizontal
      ? parentElement.offsetLeft + parentElement.clientLeft
      : parentElement.offsetTop + parentElement.clientTop;
    const nextOffsetParent = parentElement.offsetParent;
    if (nextOffsetParent === offsetParent) {
      break;
    }
    offsetParent = nextOffsetParent;
  }

  // Subtract scroll offsets of any scrollable containers between the element
  // and the indicator track.
  let parent = element.parentElement;
  while (parent && parent !== indicatorTrack) {
    offset -= isHorizontal ? parent.scrollLeft : parent.scrollTop;
    parent = parent.parentElement;
  }

  return offset;
}

function getIndicatorPosition(
  trigger: HTMLElement,
  indicatorTrack: HTMLElement | null,
  isHorizontal: boolean,
): { size: number; offset: number; hidden: boolean } {
  const triggerSize = isHorizontal ? trigger.offsetWidth : trigger.offsetHeight;

  if (!indicatorTrack || !indicatorTrack.contains(trigger)) {
    return {
      size: triggerSize,
      offset: isHorizontal ? trigger.offsetLeft : trigger.offsetTop,
      hidden: false,
    };
  }

  let start = getOffsetRelativeToTrack(trigger, indicatorTrack, isHorizontal);
  let end = start + triggerSize;

  // Intersect the trigger's span with each clipping/scrollable ancestor
  // between the trigger and the indicator track. The indicator is portalled
  // into the track, outside those ancestors' clips, so clamping/hiding
  // prevents it from rendering outside the visible scrollport (for example
  // under an inactive sibling next to a nested scroller).
  let ownerWindow: Window | null = null;
  let parent = trigger.parentElement;
  while (parent && parent !== indicatorTrack) {
    const clientSize = isHorizontal ? parent.clientWidth : parent.clientHeight;
    const scrollSize = isHorizontal ? parent.scrollWidth : parent.scrollHeight;

    // Skip when layout dimensions are unavailable (e.g. non-layout environments like jsdom).
    if (clientSize > 0 || scrollSize > 0) {
      const clipStart =
        getOffsetRelativeToTrack(parent, indicatorTrack, isHorizontal) +
        (isHorizontal ? parent.clientLeft : parent.clientTop);
      const clipEnd = clipStart + clientSize;

      // Only check overflow style when the indicator span actually extends
      // outside this ancestor's inner bounds and the ancestor is not already scrolled.
      if (start < clipStart || end > clipEnd) {
        const scrollOffset = isHorizontal ? parent.scrollLeft : parent.scrollTop;
        let clipsAxis = scrollOffset !== 0;

        if (!clipsAxis) {
          if (!ownerWindow) {
            ownerWindow = getOwnerWindow(trigger);
          }
          const style = ownerWindow.getComputedStyle(parent);
          const overflow = isHorizontal ? style.overflowX : style.overflowY;
          clipsAxis = CLIPPING_OVERFLOW_VALUES.has(overflow);
        }

        if (clipsAxis) {
          const clippedStart = Math.max(start, clipStart);
          const clippedEnd = Math.min(end, clipEnd);

          if (clippedEnd < clippedStart || (end > start && clippedEnd === clippedStart)) {
            return {
              size: 0,
              offset: Math.min(Math.max(start, clipStart), clipEnd),
              hidden: true,
            };
          }

          start = clippedStart;
          end = clippedEnd;
        }
      }
    }

    parent = parent.parentElement;
  }

  return {
    size: end - start,
    offset: start,
    hidden: false,
  };
}

function getIndicatorResizeTargets(
  trigger: HTMLElement | null,
  indicatorTrack: HTMLElement | null,
): HTMLElement[] {
  const targets: HTMLElement[] = [];

  if (trigger) {
    targets.push(trigger);
    // Also observe every ancestor between the trigger and the indicator track
    // (including nested clipping/scrollable containers) so resizing a scroller
    // without scrolling immediately re-clamps or hides the indicator.
    if (indicatorTrack && indicatorTrack !== trigger && indicatorTrack.contains(trigger)) {
      let parent = trigger.parentElement;
      while (parent && parent !== indicatorTrack) {
        targets.push(parent);
        parent = parent.parentElement;
      }
    }
  }

  return targets;
}

function observeResize(
  elements: HTMLElement[],
  onResize: () => void,
  { observeItems = false } = {},
) {
  const firstElement = elements[0];
  if (!firstElement) {
    return;
  }

  const ownerWindow = getOwnerWindow(firstElement);
  const ResizeObserverConstructor =
    ownerWindow.ResizeObserver ??
    (typeof ResizeObserver !== 'undefined' ? ResizeObserver : undefined);
  if (!ResizeObserverConstructor) {
    return;
  }

  let rAF = 0;
  /**
   * Resize Observer will throw an often benign error that says `ResizeObserver loop
   * completed with undelivered notifications`. This means that ResizeObserver was not
   * able to deliver all observations within a single animation frame, so we use
   * `requestAnimationFrame` to ensure we don't deliver unnecessary observations.
   * Further reading: https://github.com/WICG/resize-observer/issues/38
   */
  const resizeObserver = new ResizeObserverConstructor(() => {
    ownerWindow.cancelAnimationFrame(rAF);
    rAF = ownerWindow.requestAnimationFrame(onResize);
  });

  // The track wraps the list. A sibling can move the trigger without resizing either.
  const list = observeItems ? firstElement.firstElementChild : null;
  const observe = () => {
    for (const element of elements) {
      resizeObserver.observe(element);
    }
    if (list) {
      for (const item of list.children) {
        resizeObserver.observe(item, { box: 'border-box' });
      }
    }
  };
  observe();

  let mutations: MutationObserver | undefined;
  if (list) {
    const MutationObserverConstructor =
      ownerWindow.MutationObserver ??
      (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined);
    if (MutationObserverConstructor) {
      mutations = new MutationObserverConstructor(() => {
        resizeObserver.disconnect();
        observe();
      });
      mutations.observe(list, { childList: true });
    }
  }

  return () => {
    ownerWindow.cancelAnimationFrame(rAF);
    mutations?.disconnect();
    resizeObserver.disconnect();
  };
}

function useResizeObserver(
  element: HTMLElement | null,
  onResize: () => void,
  { observeItems = false } = {},
) {
  const handleResize = useCallbackRef(onResize);
  useLayoutEffect(() => {
    if (element) {
      return observeResize([element], handleResize, { observeItems });
    }
  }, [element, handleResize, observeItems]);
}

/**
 * Calls `onChange` when the trigger, a sibling, the list or an ancestor in between can have moved
 * the trigger inside the indicator track.
 */
function useTriggerPositionObserver(
  trigger: HTMLElement | null,
  indicatorTrack: HTMLElement | null,
  onChange: () => void,
) {
  const handleChange = useCallbackRef(onChange);
  useResizeObserver(indicatorTrack, handleChange, { observeItems: true });

  useLayoutEffect(() => {
    const observedElements = getIndicatorResizeTargets(trigger, indicatorTrack);
    const cleanup = observeResize(observedElements, handleChange);
    if (!cleanup && trigger) {
      handleChange();
    }
    return cleanup;
  }, [trigger, indicatorTrack, handleChange]);

  useLayoutEffect(() => {
    if (!indicatorTrack || !trigger) {
      return;
    }

    const handleScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (target && target !== indicatorTrack && target !== trigger && target.contains(trigger)) {
        handleChange();
      }
    };

    indicatorTrack.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      indicatorTrack.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [indicatorTrack, trigger, handleChange]);
}

type TriggerPosition = { left: number; top: number; width: number; height: number };

function useViewportTriggerPosition(context: NavigationMenuContextValue, scope: Scope) {
  const { value, viewport, indicatorTrack, rootNavigationMenu, dir, orientation } = context;
  const open = Boolean(value);
  const getItems = useCollection(scope);
  const [trigger, setTrigger] = React.useState<NavigationMenuTriggerElement | null>(null);
  const [position, setPosition] = React.useState<TriggerPosition | null>(null);

  // The last trigger stays while the viewport animates out
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- An item can register without a change of any dependency.
  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    const triggerNode = getItems().find((item) => item.value === value)?.ref.current;
    if (triggerNode && triggerNode !== trigger) {
      setTrigger(triggerNode);
    }
  });

  const updatePosition = useCallbackRef(() => {
    if (!open || !trigger || !viewport) {
      return;
    }
    const next = getViewportTriggerPosition(trigger, viewport, rootNavigationMenu);
    if (!next) {
      return;
    }
    setPosition((prev) =>
      prev &&
      prev.left === next.left &&
      prev.top === next.top &&
      prev.width === next.width &&
      prev.height === next.height
        ? prev
        : next,
    );
  });
  useTriggerPositionObserver(open ? trigger : null, open ? indicatorTrack : null, updatePosition);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    }
  }, [updatePosition, trigger, viewport, open, dir, orientation]);

  useLayoutEffect(() => {
    if (!open || !viewport) {
      return;
    }
    const containers = [viewport.offsetParent, rootNavigationMenu].filter(
      (node): node is HTMLElement => node !== null,
    );
    const cleanupResize = observeResize(containers, updatePosition);

    const ownerWindow = getOwnerWindow(viewport);
    const isFixed =
      viewport.offsetParent === null && ownerWindow.getComputedStyle(viewport).position === 'fixed';
    const isPortaled = Boolean(rootNavigationMenu && !rootNavigationMenu.contains(viewport));

    if (!isFixed && !isPortaled) {
      return cleanupResize;
    }

    let rAF = 0;
    const scheduleUpdate = () => {
      ownerWindow.cancelAnimationFrame(rAF);
      rAF = ownerWindow.requestAnimationFrame(updatePosition);
    };

    ownerWindow.addEventListener('scroll', scheduleUpdate, { capture: true, passive: true });
    ownerWindow.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      cleanupResize?.();
      ownerWindow.cancelAnimationFrame(rAF);
      ownerWindow.removeEventListener('scroll', scheduleUpdate, { capture: true });
      ownerWindow.removeEventListener('resize', scheduleUpdate);
    };
  }, [viewport, rootNavigationMenu, open, updatePosition]);

  return position;
}

function isElementLaidOut(element: HTMLElement): boolean {
  if (element.offsetParent !== null) {
    return true;
  }
  const style = getOwnerWindow(element).getComputedStyle(element);
  return style.position === 'fixed' && style.display !== 'none';
}

function reachesOffsetAncestor(element: HTMLElement, ancestor: HTMLElement): boolean {
  let offsetParent = element.offsetParent;
  while (offsetParent && offsetParent !== ancestor && ancestor.contains(offsetParent)) {
    const nextOffsetParent = (offsetParent as HTMLElement).offsetParent;
    if (nextOffsetParent === offsetParent) {
      break;
    }
    offsetParent = nextOffsetParent;
  }
  return offsetParent === ancestor;
}

/**
 * Returns the position of the trigger in the containing block of the viewport.
 */
function getViewportTriggerPosition(
  trigger: HTMLElement,
  viewport: HTMLElement,
  rootNavigationMenu: HTMLElement | null,
): TriggerPosition | null {
  if (!trigger.isConnected || !viewport.isConnected || !isElementLaidOut(trigger)) {
    return null;
  }

  const container = viewport.offsetParent as HTMLElement | null;
  if (!container) {
    const viewportStyle = getOwnerWindow(viewport).getComputedStyle(viewport);
    if (viewportStyle.position !== 'fixed' || viewportStyle.display === 'none') {
      return null;
    }
    const rect = trigger.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }

  const isPortaled = Boolean(rootNavigationMenu && !rootNavigationMenu.contains(viewport));
  if (!isPortaled) {
    const { body } = container.ownerDocument;
    // The container is often a wrapper next to the list, so it does not contain the trigger
    let ancestor = container;
    while (ancestor !== body && !ancestor.contains(trigger)) {
      ancestor = (ancestor.offsetParent ?? body) as HTMLElement;
    }

    if (
      reachesOffsetAncestor(trigger, ancestor) &&
      (ancestor === container || reachesOffsetAncestor(container, ancestor))
    ) {
      const getOffset = (isHorizontal: boolean) => {
        const offset = getOffsetRelativeToTrack(trigger, ancestor, isHorizontal);
        if (ancestor === container) {
          return offset;
        }
        const border = isHorizontal ? container.clientLeft : container.clientTop;
        return offset - getOffsetRelativeToTrack(container, ancestor, isHorizontal) - border;
      };

      return {
        left: getOffset(true),
        top: getOffset(false),
        width: trigger.offsetWidth,
        height: trigger.offsetHeight,
      };
    }
  }

  const ownerWindow = getOwnerWindow(container);
  const triggerRect = trigger.getBoundingClientRect();
  if (
    container === container.ownerDocument.body &&
    ownerWindow.getComputedStyle(container).position === 'static'
  ) {
    return {
      left: triggerRect.left + ownerWindow.scrollX,
      top: triggerRect.top + ownerWindow.scrollY,
      width: triggerRect.width,
      height: triggerRect.height,
    };
  }

  const containerRect = container.getBoundingClientRect();
  return {
    left: triggerRect.left - containerRect.left - container.clientLeft + container.scrollLeft,
    top: triggerRect.top - containerRect.top - container.clientTop + container.scrollTop,
    width: triggerRect.width,
    height: triggerRect.height,
  };
}

function getOpenState(open: boolean) {
  return open ? 'open' : 'closed';
}

function makeTriggerId(baseId: string, value: string) {
  return `${baseId}-trigger-${value}`;
}

function makeContentId(baseId: string, value: string) {
  return `${baseId}-content-${value}`;
}

/* -----------------------------------------------------------------------------------------------*/

export {
  createNavigationMenuScope,
  //
  NavigationMenu,
  NavigationMenuSub,
  NavigationMenuList,
  NavigationMenuItem,
  NavigationMenuTrigger,
  NavigationMenuLink,
  NavigationMenuIndicator,
  NavigationMenuPortal,
  NavigationMenuContent,
  NavigationMenuViewport,
  //
  NavigationMenu as Root,
  NavigationMenuSub as Sub,
  NavigationMenuList as List,
  NavigationMenuItem as Item,
  NavigationMenuTrigger as Trigger,
  NavigationMenuLink as Link,
  NavigationMenuIndicator as Indicator,
  NavigationMenuPortal as Portal,
  NavigationMenuContent as Content,
  NavigationMenuViewport as Viewport,
};
export type {
  NavigationMenuProps,
  NavigationMenuSubProps,
  NavigationMenuListProps,
  NavigationMenuItemProps,
  NavigationMenuTriggerProps,
  NavigationMenuLinkProps,
  NavigationMenuIndicatorProps,
  NavigationMenuPortalProps,
  NavigationMenuContentProps,
  NavigationMenuViewportProps,
};
