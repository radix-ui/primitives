import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { wrapArray } from '@radix-ui/utils/array';
import {
  addFormResetListener,
  composeEventHandlers,
  getOwnerDocument,
  getOwnerWindow,
  getRootActiveElement,
  isFormElement,
  isShadowRoot,
} from '@radix-ui/utils/dom';
import { useFieldsetDisabled } from '@radix-ui/utils/react/use-fieldset-disabled';
import { useSyncAfterFormReset } from '@radix-ui/utils/react/use-sync-after-form-reset';
import { createCollection } from '@radix-ui/react-collection';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { useDirection } from '@radix-ui/react-direction';
import { DismissableLayer } from '@radix-ui/react-dismissable-layer';
import { useFocusGuards } from '@radix-ui/react-focus-guards';
import { FocusScope } from '@radix-ui/react-focus-scope';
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
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { VISUALLY_HIDDEN_STYLES } from '@radix-ui/react-visually-hidden';
import { hideOthers } from '@radix-ui/utils/aria-hidden';
import { clamp } from '@radix-ui/utils/math';
import { useLabelId } from '@radix-ui/utils/react/use-label-id';
import { RemoveScroll } from 'react-remove-scroll';

import type { Scope } from '@radix-ui/react-context';

const Position = {
  ItemAligned: 'item-aligned',
  Popper: 'popper',
} as const;

const Direction = {
  LTR: 'ltr',
  RTL: 'rtl',
} as const;

type Position = (typeof Position)[keyof typeof Position];
type Direction = (typeof Direction)[keyof typeof Direction];

const OPEN_KEYS = [' ', 'Enter', 'ArrowUp', 'ArrowDown'];
const SELECTION_KEYS = [' ', 'Enter'];

/* -------------------------------------------------------------------------------------------------
 * Select
 * -----------------------------------------------------------------------------------------------*/

const SELECT_NAME = 'Select';

type ItemData = { value: string; disabled: boolean; textValue: string };
const [Collection, useCollection, createCollectionScope] = createCollection<
  SelectItemElement,
  ItemData
>(SELECT_NAME);

type ScopedProps<P> = P & { __scopeSelect?: Scope | undefined };
const [createSelectContext, createSelectScope] = createContextScope(SELECT_NAME, [
  createCollectionScope,
  createPopperScope,
]);
const usePopperScope = createPopperScope();

interface SelectUserSelection {
  value: string;
  hasConsumerStoppedPropagation: boolean;
}

interface SelectContextValue {
  trigger: SelectTriggerElement | null;
  onTriggerChange(node: SelectTriggerElement | null): void;
  valueNode: SelectValueElement | null;
  onValueNodeChange(node: SelectValueElement): void;
  valueNodeHasChildren: boolean;
  onValueNodeHasChildrenChange(hasChildren: boolean): void;
  contentId: string;
  value: string | undefined;
  resetValue: string | undefined;
  onValueChange(value: string): void;
  hasConsumerStoppedPropagationRef: React.RefObject<boolean>;
  userSelection: SelectUserSelection | null;
  onUserSelect(value: string): void;
  open: boolean;
  required?: boolean | undefined;
  onOpenChange(open: boolean): void;
  dir: SelectProps['dir'];
  triggerPointerDownPosRef: React.MutableRefObject<{ x: number; y: number } | null>;
  disabled?: boolean | undefined;
  name?: string | undefined;
  autoComplete?: string | undefined;
  form?: string | undefined;
  nativeOptions: Set<NativeOption>;
  nativeSelectKey: string;
  isFormControl: boolean;
}

const [SelectProviderImpl, useSelectContext] = createSelectContext<SelectContextValue>(SELECT_NAME);

type NativeOption = React.ReactElement<React.ComponentProps<'option'>>;

type SelectNativeOptionsContextValue = {
  onNativeOptionAdd(option: NativeOption): void;
  onNativeOptionRemove(option: NativeOption): void;
};
const [SelectNativeOptionsProvider, useSelectNativeOptionsContext] =
  createSelectContext<SelectNativeOptionsContextValue>(SELECT_NAME);

interface ControlledClearableSelectProps {
  value: string | undefined;
  defaultValue?: never | undefined;
  onValueChange: (value: string | undefined) => void;
}

interface ControlledUnclearableSelectProps {
  value: string;
  defaultValue?: never | undefined;
  onValueChange: (value: string) => void;
}

interface UncontrolledSelectProps {
  value?: never | undefined;
  defaultValue?: string | undefined;
  onValueChange?:
    | {
        (value: string): void;
        (value: string | undefined): void;
      }
    | undefined;
}

type SelectControlProps =
  | ControlledClearableSelectProps
  | ControlledUnclearableSelectProps
  | UncontrolledSelectProps;

export interface SelectSharedProps {
  children?: React.ReactNode | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: { bivarianceHack(open: boolean): void }['bivarianceHack'] | undefined;
  dir?: Direction | undefined;
  name?: string | undefined;
  autoComplete?: string | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  form?: string | undefined;
}

// TODO: Should improve typing somewhat, but this would be a breaking change.
// Consider using in the next major version (along with some testing to be sure
// it works as expected and doesn't cause problems)
type _FutureSelectProps = SelectSharedProps & SelectControlProps;

type SelectProps = SelectSharedProps & {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: { bivarianceHack(value: string): void }['bivarianceHack'] | undefined;
};

/* -------------------------------------------------------------------------------------------------
 * SelectProvider
 * -----------------------------------------------------------------------------------------------*/

interface SelectProviderProps extends SelectSharedProps {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: { bivarianceHack(value: string): void }['bivarianceHack'] | undefined;
}

function SelectProvider(props: ScopedProps<SelectProviderProps>) {
  const {
    __scopeSelect,
    children,
    open: openProp,
    defaultOpen,
    onOpenChange,
    value: valueProp,
    defaultValue,
    onValueChange,
    dir,
    name,
    autoComplete,
    disabled: disabledProp,
    required,
    form,
    // @ts-expect-error internal render prop used by `Select` to compose its default parts
    internal_do_not_use_render,
  } = props;
  const popperScope = usePopperScope(__scopeSelect);
  const [trigger, setTrigger] = React.useState<SelectTriggerElement | null>(null);
  const isFieldsetDisabled = useFieldsetDisabled(trigger);
  const disabled = disabledProp || isFieldsetDisabled;
  const [valueNode, setValueNode] = React.useState<SelectValueElement | null>(null);
  const [valueNodeHasChildren, setValueNodeHasChildren] = React.useState(false);
  const direction = useDirection(dir);
  const [open, setOpen] = useControllableState({
    prop: openProp,
    defaultProp: defaultOpen ?? false,
    onChange: onOpenChange,
    caller: SELECT_NAME,
  });
  const [value, setValue] = useControllableState({
    prop: valueProp,
    defaultProp: defaultValue,
    onChange: onValueChange as any,
    caller: SELECT_NAME,
  });
  const triggerPointerDownPosRef = React.useRef<{ x: number; y: number } | null>(null);
  const hasConsumerStoppedPropagationRef = React.useRef(false);

  // The latest value selected by the user. The bubble input notifies the form
  // of it once React has handled the selection, whether or not the value
  // changes in the same render.
  //
  // See https://github.com/radix-ui/primitives/issues/4102
  const [userSelection, setUserSelection] = React.useState<SelectUserSelection | null>(null);
  const handleUserSelect = React.useCallback(
    (nextValue: string) => {
      setUserSelection({
        value: nextValue,
        hasConsumerStoppedPropagation: hasConsumerStoppedPropagationRef.current,
      });
      setValue(nextValue);
    },
    [setValue],
  );

  // An uncontrolled select resets to its current `defaultValue`, like a native
  // select
  const [initialValue] = React.useState(value);
  const resetValue = valueProp === undefined ? defaultValue : initialValue;
  const handleReset = useCallbackRef(() => setValue(resetValue));
  React.useEffect(() => {
    const associatedForm =
      form && trigger ? getOwnerDocument(trigger).getElementById(form) : trigger?.form;
    if (isFormElement(associatedForm)) {
      return addFormResetListener(associatedForm, handleReset);
    }
  }, [form, trigger, handleReset]);

  // We set this to true by default so that events bubble to forms without JS (SSR)
  const isFormControl = trigger ? !!form || !!trigger.closest('form') : true;
  const [nativeOptionsSet, setNativeOptionsSet] = React.useState(new Set<NativeOption>());
  const contentId = useId();

  // The native `select` only associates the correct default value if the corresponding
  // `option` is rendered as a child **at the same time** as itself.
  // Because it might take a few renders for our items to gather the information to build
  // the native `option`(s), we generate a key on the `select` to make sure React re-builds it
  // each time the options change.
  const nativeSelectKey = Array.from(nativeOptionsSet)
    .map((option) => option.props.value)
    .join(';');

  const handleNativeOptionAdd = React.useCallback((option: NativeOption) => {
    setNativeOptionsSet((prev) => new Set(prev).add(option));
  }, []);

  const handleNativeOptionRemove = React.useCallback((option: NativeOption) => {
    setNativeOptionsSet((prev) => {
      const optionsSet = new Set(prev);
      optionsSet.delete(option);
      return optionsSet;
    });
  }, []);

  const context: SelectContextValue = {
    required,
    trigger,
    onTriggerChange: setTrigger,
    valueNode,
    onValueNodeChange: setValueNode,
    valueNodeHasChildren,
    onValueNodeHasChildrenChange: setValueNodeHasChildren,
    contentId,
    value,
    resetValue,
    onValueChange: setValue,
    hasConsumerStoppedPropagationRef,
    userSelection,
    onUserSelect: handleUserSelect,
    open,
    onOpenChange: setOpen,
    dir: direction,
    triggerPointerDownPosRef,
    disabled,
    name,
    autoComplete,
    form,
    nativeOptions: nativeOptionsSet,
    nativeSelectKey,
    isFormControl,
  };

  return (
    <PopperPrimitive.Root {...popperScope}>
      <SelectProviderImpl scope={__scopeSelect} {...context}>
        <Collection.Provider scope={__scopeSelect}>
          <SelectNativeOptionsProvider
            scope={__scopeSelect}
            onNativeOptionAdd={handleNativeOptionAdd}
            onNativeOptionRemove={handleNativeOptionRemove}
          >
            {isFunction(internal_do_not_use_render)
              ? internal_do_not_use_render(context)
              : children}
          </SelectNativeOptionsProvider>
        </Collection.Provider>
      </SelectProviderImpl>
    </PopperPrimitive.Root>
  );
}

/* -------------------------------------------------------------------------------------------------
 * Select
 * -----------------------------------------------------------------------------------------------*/

const Select: React.FC<SelectProps> = (props: ScopedProps<SelectProps>) => {
  const { __scopeSelect, children, ...providerProps } = props;
  return (
    <SelectProvider
      __scopeSelect={__scopeSelect}
      {...providerProps}
      // @ts-expect-error internal render prop
      internal_do_not_use_render={({ isFormControl }: SelectContextValue) => (
        <>
          {children}
          {isFormControl ? (
            <SelectBubbleInput
              // @ts-expect-error
              __scopeSelect={__scopeSelect}
            />
          ) : null}
        </>
      )}
    />
  );
};

/* -------------------------------------------------------------------------------------------------
 * SelectTrigger
 * -----------------------------------------------------------------------------------------------*/

const TRIGGER_NAME = 'SelectTrigger';

type SelectTriggerElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface SelectTriggerProps extends PrimitiveButtonProps {}

const SelectTrigger = /* @__PURE__ */ React.forwardRef<SelectTriggerElement, SelectTriggerProps>(
  function SelectTrigger(props: ScopedProps<SelectTriggerProps>, forwardedRef) {
    const { __scopeSelect, disabled = false, ...triggerProps } = props;
    const popperScope = usePopperScope(__scopeSelect);
    const context = useSelectContext(TRIGGER_NAME, __scopeSelect);
    const isDisabled = context.disabled || disabled;
    const composedRefs = useComposedRefs(forwardedRef, context.onTriggerChange);
    const getItems = useCollection(__scopeSelect);
    const pointerTypeRef = React.useRef<React.PointerEvent['pointerType']>('touch');

    const [searchRef, handleTypeaheadSearch, resetTypeahead] = useTypeaheadSearch((search) => {
      const enabledItems = getItems().filter((item) => !item.disabled);
      const currentItem = enabledItems.find((item) => item.value === context.value);
      const nextItem = findNextItem(enabledItems, search, currentItem);
      if (nextItem !== undefined) {
        context.onUserSelect(nextItem.value);
      }
    });

    const handleOpen = (pointerEvent?: React.PointerEvent) => {
      if (!isDisabled) {
        context.onOpenChange(true);
        // reset typeahead when we open
        resetTypeahead();
      }

      if (pointerEvent) {
        context.triggerPointerDownPosRef.current = {
          x: Math.round(pointerEvent.pageX),
          y: Math.round(pointerEvent.pageY),
        };
      }
    };

    return (
      <PopperPrimitive.Anchor asChild {...popperScope}>
        <Primitive.button
          type="button"
          role="combobox"
          aria-controls={context.open ? context.contentId : undefined}
          aria-expanded={context.open}
          aria-required={context.required}
          aria-autocomplete="none"
          dir={context.dir}
          data-state={context.open ? 'open' : 'closed'}
          disabled={isDisabled}
          data-disabled={isDisabled ? '' : undefined}
          data-placeholder={shouldShowPlaceholder(context.value) ? '' : undefined}
          {...triggerProps}
          ref={composedRefs}
          // Enable compatibility with native label or custom `Label` "click" for Safari:
          onClick={composeEventHandlers(triggerProps.onClick, (event) => {
            // Whilst browsers generally have no issue focusing the trigger when clicking
            // on a label, Safari seems to struggle with the fact that there's no `onClick`.
            // We force `focus` in this case. Note: this doesn't create any other side-effect
            // because we are preventing default in `onPointerDown` so effectively
            // this only runs for a label "click"
            event.currentTarget.focus();

            // Open on click when using a touch or pen device
            if (pointerTypeRef.current !== 'mouse' && !context.open) {
              handleOpen();
            }
          })}
          onPointerDown={composeEventHandlers(triggerProps.onPointerDown, (event) => {
            pointerTypeRef.current = event.pointerType;

            // prevent implicit pointer capture
            // https://www.w3.org/TR/pointerevents3/#implicit-pointer-capture
            const target = event.target as HTMLElement;
            if (target.hasPointerCapture(event.pointerId)) {
              target.releasePointerCapture(event.pointerId);
            }

            // only call handler if it's the left button (mousedown gets triggered by all mouse buttons)
            // but not when the control key is pressed (avoiding MacOS right click); also not for touch
            // devices because that would open the menu on scroll. (pen devices behave as touch on iOS).
            if (event.button === 0 && event.ctrlKey === false && event.pointerType === 'mouse') {
              handleOpen(event);
              // prevent trigger from stealing focus from the active item after opening.
              event.preventDefault();
            }
          })}
          onKeyDown={composeEventHandlers(triggerProps.onKeyDown, (event) => {
            const isTypingAhead = searchRef.current !== '';
            const isModifierKey = event.ctrlKey || event.altKey || event.metaKey;
            if (!isModifierKey && event.key.length === 1) {
              context.hasConsumerStoppedPropagationRef.current = event.isPropagationStopped();
              handleTypeaheadSearch(event.key);
            }
            if (isTypingAhead && event.key === ' ') return;
            if (OPEN_KEYS.includes(event.key)) {
              handleOpen();
              event.preventDefault();
            }
          })}
        />
      </PopperPrimitive.Anchor>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectValue
 * -----------------------------------------------------------------------------------------------*/

const VALUE_NAME = 'SelectValue';

type SelectValueElement = React.ComponentRef<typeof Primitive.span>;
type PrimitiveSpanProps = React.ComponentPropsWithoutRef<typeof Primitive.span>;
interface SelectValueProps extends Omit<PrimitiveSpanProps, 'placeholder'> {
  placeholder?: React.ReactNode | undefined;
}

const SelectValue = /* @__PURE__ */ React.forwardRef<SelectValueElement, SelectValueProps>(
  function SelectValue(props: ScopedProps<SelectValueProps>, forwardedRef) {
    // We ignore `className` and `style` as this part shouldn't be styled.
    const { __scopeSelect, className, style, children, placeholder = '', ...valueProps } = props;
    const context = useSelectContext(VALUE_NAME, __scopeSelect);
    const { onValueNodeHasChildrenChange } = context;
    const hasChildren = children !== undefined;
    const composedRefs = useComposedRefs(forwardedRef, context.onValueNodeChange);

    useLayoutEffect(() => {
      onValueNodeHasChildrenChange(hasChildren);
    }, [onValueNodeHasChildrenChange, hasChildren]);

    const showPlaceholder = shouldShowPlaceholder(context.value);

    return (
      <Primitive.span
        {...valueProps}
        asChild={showPlaceholder ? false : valueProps.asChild}
        ref={composedRefs}
        // we don't want events from the portalled `SelectValue` children to bubble
        // through the item they came from
        style={{ pointerEvents: 'none' }}
      >
        <React.Fragment key={showPlaceholder ? 'placeholder' : 'value'}>
          {showPlaceholder ? placeholder : children}
        </React.Fragment>
      </Primitive.span>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectIcon
 * -----------------------------------------------------------------------------------------------*/

type SelectIconElement = React.ComponentRef<typeof Primitive.span>;
interface SelectIconProps extends PrimitiveSpanProps {}

const SelectIcon = /* @__PURE__ */ React.forwardRef<SelectIconElement, SelectIconProps>(
  function SelectIcon(props: ScopedProps<SelectIconProps>, forwardedRef) {
    const { __scopeSelect, children, ...iconProps } = props;
    return (
      <Primitive.span aria-hidden {...iconProps} ref={forwardedRef}>
        {children || '▼'}
      </Primitive.span>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectPortal
 * -----------------------------------------------------------------------------------------------*/

const PORTAL_NAME = 'SelectPortal';

type PortalContextValue = { forceMount?: true | undefined };
const [PortalProvider, usePortalContext] = createSelectContext<PortalContextValue>(PORTAL_NAME, {
  forceMount: undefined,
});

type PortalProps = React.ComponentPropsWithoutRef<typeof PortalPrimitive>;
interface SelectPortalProps {
  children?: React.ReactNode | undefined;
  /**
   * Specify a container element to portal the content into.
   */
  container?: PortalProps['container'] | undefined;
  /**
   * Used to force mounting when more control is needed. Useful when controlling
   * animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const SelectPortal: React.FC<SelectPortalProps> = (props: ScopedProps<SelectPortalProps>) => {
  const { __scopeSelect, forceMount, ...portalProps } = props;
  return (
    <PortalProvider scope={props.__scopeSelect} forceMount={forceMount}>
      <PortalPrimitive asChild {...portalProps} />
    </PortalProvider>
  );
};

/* -------------------------------------------------------------------------------------------------
 * SelectContent
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_NAME = 'SelectContent';

type SelectContentElement = SelectContentImplElement;
interface SelectContentProps extends SelectContentImplProps {
  /**
   * Used to force mounting when more control is needed. Useful when
   * controlling animation with React animation libraries.
   */
  forceMount?: true | undefined;
}

const SelectContent = /* @__PURE__ */ React.forwardRef<SelectContentElement, SelectContentProps>(
  function SelectContent(props: ScopedProps<SelectContentProps>, forwardedRef) {
    const portalContext = usePortalContext(CONTENT_NAME, props.__scopeSelect);
    const { forceMount = portalContext.forceMount, ...contentProps } = props;
    const context = useSelectContext(CONTENT_NAME, props.__scopeSelect);
    const [fragment, setFragment] = React.useState<DocumentFragment>();

    // setting the fragment in `useLayoutEffect` as `DocumentFragment` doesn't exist on the server
    useLayoutEffect(() => {
      setFragment(new DocumentFragment());
    }, []);

    // The `Select` items collect their data (e.g. to build the native `option`s
    // and to display the selected value) by mounting their children. We keep
    // them mounted in a detached fragment whenever the content isn't present so
    // that this data stays up to date even while the select is closed (or
    // animating out).
    return (
      <Presence present={forceMount || context.open}>
        {({ present }) =>
          present ? (
            <SelectContentImpl {...contentProps} ref={forwardedRef} />
          ) : (
            <SelectContentFragment {...contentProps} fragment={fragment} />
          )
        }
      </Presence>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectContentFragment
 * -----------------------------------------------------------------------------------------------*/

type SelectContentFragmentElement = React.ComponentRef<typeof Primitive.div>;
interface SelectContentFragmentProps extends SelectContentImplProps {
  fragment?: DocumentFragment | undefined;
}

const SelectContentFragment = /* @__PURE__ */ React.forwardRef<
  SelectContentFragmentElement,
  SelectContentFragmentProps
>(function SelectContentFragment(props: ScopedProps<SelectContentFragmentProps>, forwardedRef) {
  const { __scopeSelect, children, fragment } = props;
  if (!fragment) return null;

  return ReactDOM.createPortal(
    <SelectContentProvider scope={__scopeSelect}>
      <Collection.Slot scope={__scopeSelect}>
        <div ref={forwardedRef}>{children}</div>
      </Collection.Slot>
    </SelectContentProvider>,
    fragment,
  );
});

/* -------------------------------------------------------------------------------------------------
 * SelectContentImpl
 * -----------------------------------------------------------------------------------------------*/

const CONTENT_MARGIN = 10;

type SelectContentContextValue = {
  content?: SelectContentElement | null | undefined;
  viewport?: SelectViewportElement | null | undefined;
  onViewportChange?:
    | { bivarianceHack(node: SelectViewportElement | null): void }['bivarianceHack']
    | undefined;
  itemRefCallback?:
    | {
        bivarianceHack(node: SelectItemElement | null, value: string, disabled: boolean): void;
      }['bivarianceHack']
    | undefined;
  selectedItem?: SelectItemElement | null | undefined;
  onItemLeave?: (() => void) | undefined;
  itemTextRefCallback?:
    | {
        bivarianceHack(node: SelectItemTextElement | null, value: string, disabled: boolean): void;
      }['bivarianceHack']
    | undefined;
  focusSelectedItem?: (() => void) | undefined;
  selectedItemText?: SelectItemTextElement | null | undefined;
  position?: SelectContentProps['position'] | undefined;
  isPositioned?: boolean | undefined;
  placementCount?: number | undefined;
  searchRef?: React.RefObject<string> | undefined;
};

const [SelectContentProvider, useSelectContentContext] =
  createSelectContext<SelectContentContextValue>(CONTENT_NAME);

type SelectContentImplElement = SelectPopperPositionElement | SelectItemAlignedPositionElement;
type DismissableLayerProps = React.ComponentPropsWithoutRef<typeof DismissableLayer>;
type PointerDownOutsideEvent = Parameters<
  NonNullable<DismissableLayerProps['onPointerDownOutside']>
>[0];
type FocusScopeProps = React.ComponentPropsWithoutRef<typeof FocusScope>;

type SelectPopperPrivateProps = { onPlaced?: PopperContentProps['onPlaced'] | undefined };

interface SelectContentImplProps
  extends
    Omit<SelectPopperPositionProps, keyof SelectPopperPrivateProps>,
    Omit<SelectItemAlignedPositionProps, keyof SelectPopperPrivateProps> {
  /**
   * Event handler called when auto-focusing on close.
   * Can be prevented.
   */
  onCloseAutoFocus?: FocusScopeProps['onUnmountAutoFocus'] | undefined;
  /**
   * Event handler called when the escape key is down.
   * Can be prevented.
   */
  onEscapeKeyDown?: DismissableLayerProps['onEscapeKeyDown'] | undefined;
  /**
   * Event handler called when the a `pointerdown` event happens outside of the `DismissableLayer`.
   * Can be prevented.
   */
  onPointerDownOutside?: DismissableLayerProps['onPointerDownOutside'] | undefined;

  position?: Position | undefined;
}

const Slot = createSlot('SelectContent.RemoveScroll');

const SelectContentImpl = /* @__PURE__ */ React.forwardRef<
  SelectContentImplElement,
  SelectContentImplProps
>(
  // blank line to reduce diff noise
  function SelectContentImpl(props: ScopedProps<SelectContentImplProps>, forwardedRef) {
    const { __scopeSelect } = props;
    const {
      position = Position.ItemAligned,
      onCloseAutoFocus,
      onEscapeKeyDown,
      onPointerDownOutside,
      //
      // PopperContent props
      side,
      sideOffset,
      align,
      alignOffset,
      arrowPadding,
      collisionBoundary,
      collisionPadding,
      collisionStrategy,
      sticky,
      hideWhenDetached,
      avoidCollisions,
      //
      ...contentProps
    } = props;
    const context = useSelectContext(CONTENT_NAME, __scopeSelect);
    const [content, setContent] = React.useState<SelectContentImplElement | null>(null);
    const [viewport, setViewport] = React.useState<SelectViewportElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setContent);
    const [selectedItem, setSelectedItem] = React.useState<SelectItemElement | null>(null);
    const [selectedItemText, setSelectedItemText] = React.useState<SelectItemTextElement | null>(
      null,
    );
    const getItems = useCollection(__scopeSelect);
    const [placementCount, setPlacementCount] = React.useState(0);
    const isPositioned = placementCount > 0;
    const handlePlaced = React.useCallback(() => {
      setPlacementCount((count) => count + 1);
    }, []);
    const firstValidItemFoundRef = React.useRef(false);
    const firstItemFoundRef = React.useRef(false);
    const firstItemTextFoundRef = React.useRef(false);

    const portalRegistry = usePortalRegistry();
    // Make sure the whole tree has focus guards as our `Select` may be
    // the last element in the DOM (because of the `Portal`)
    useFocusGuards(content ? getOwnerDocument(content) : null);

    const focusFirst = React.useCallback(
      (candidates: Array<HTMLElement | null>) => {
        const [firstItem, ...restItems] = getItems().map((item) => item.ref.current);
        const [lastItem] = restItems.slice(-1);

        for (const candidate of candidates) {
          if (!candidate) continue;
          const PREVIOUSLY_FOCUSED_ELEMENT = getRootActiveElement(candidate);
          // if focus is already where we want to go, we don't want to keep going through the candidates
          if (candidate === PREVIOUSLY_FOCUSED_ELEMENT) return;
          candidate.scrollIntoView({ block: 'nearest' });
          // viewport might have padding so scroll to its edges when focusing first/last items.
          if (candidate === firstItem && viewport) viewport.scrollTop = 0;
          if (candidate === lastItem && viewport) viewport.scrollTop = viewport.scrollHeight;
          candidate.focus();
          if (getRootActiveElement(candidate) !== PREVIOUSLY_FOCUSED_ELEMENT) return;
        }
      },
      [getItems, viewport],
    );

    const focusSelectedItem = React.useCallback(
      () => focusFirst([selectedItem, content]),
      [focusFirst, selectedItem, content],
    );

    // Since this is not dependent on layout, we want to ensure this runs at the same time as
    // other effects across components. Hence why we don't call `focusSelectedItem` inside `position`.
    React.useEffect(() => {
      if (isPositioned) {
        focusSelectedItem();
      }
    }, [isPositioned, focusSelectedItem]);

    // aria-hide everything except the content and layers portalled from within
    // it (better supported equivalent to setting aria-modal).
    // Gated on `isPositioned` so focus moves into the content before outside elements are hidden.
    React.useEffect(() => {
      if (content && isPositioned) {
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
    }, [content, isPositioned, portalRegistry]);

    // prevent selecting items on `pointerup` in some cases after opening from `pointerdown`
    // and close on `pointerup` outside.
    const { onOpenChange, trigger, triggerPointerDownPosRef } = context;
    React.useEffect(() => {
      if (content) {
        const ownerDocuments = new Set([getOwnerDocument(content), getOwnerDocument(trigger)]);
        let pointerMoveDelta = { x: 0, y: 0 };

        const handlePointerMove = (event: PointerEvent) => {
          pointerMoveDelta = {
            x: Math.abs(Math.round(event.pageX) - (triggerPointerDownPosRef.current?.x ?? 0)),
            y: Math.abs(Math.round(event.pageY) - (triggerPointerDownPosRef.current?.y ?? 0)),
          };
        };
        const handlePointerUp = (event: PointerEvent) => {
          // If the pointer hasn't moved by a certain threshold then we prevent selecting item on `pointerup`.
          if (pointerMoveDelta.x <= 10 && pointerMoveDelta.y <= 10) {
            event.preventDefault();
          } else {
            // otherwise, if the event was outside the content, close.
            // `event.target` is retargeted to the shadow host for this
            // document-level listener, so use `composedPath()` which pierces
            // open shadow roots to reliably detect events inside the content.
            if (!event.composedPath().includes(content)) {
              onOpenChange(false);
            }
          }
          for (const ownerDocument of ownerDocuments) {
            ownerDocument.removeEventListener('pointermove', handlePointerMove);
            ownerDocument.removeEventListener('pointerup', handlePointerUp, { capture: true });
          }
          triggerPointerDownPosRef.current = null;
        };

        if (triggerPointerDownPosRef.current !== null) {
          for (const ownerDocument of ownerDocuments) {
            ownerDocument.addEventListener('pointermove', handlePointerMove);
            ownerDocument.addEventListener('pointerup', handlePointerUp, {
              capture: true,
              once: true,
            });
          }
        }

        return () => {
          for (const ownerDocument of ownerDocuments) {
            ownerDocument.removeEventListener('pointermove', handlePointerMove);
            ownerDocument.removeEventListener('pointerup', handlePointerUp, { capture: true });
          }
        };
      }
    }, [content, trigger, onOpenChange, triggerPointerDownPosRef]);

    React.useEffect(() => {
      const ownerWindow = getOwnerWindow(content);
      const close = () => onOpenChange(false);
      ownerWindow.addEventListener('blur', close);
      ownerWindow.addEventListener('resize', close);
      return () => {
        ownerWindow.removeEventListener('blur', close);
        ownerWindow.removeEventListener('resize', close);
      };
    }, [content, onOpenChange]);

    // A primary pointer press outside the content closes the select on release rather than on
    // press, and releasing back inside the content cancels it. This satisfies WCAG 2.5.2 Pointer
    // Cancellation: https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html
    const cancelPendingOutsidePressRef = React.useRef<(() => void) | null>(null);
    React.useEffect(() => {
      return () => cancelPendingOutsidePressRef.current?.();
    }, []);

    // The last pointer to be released, if it was released inside the content.
    const releasedInsidePointerIdRef = React.useRef<number | null>(null);
    React.useEffect(() => {
      if (content) {
        const ownerDocument = getOwnerDocument(content);
        const handlePointerUp = (event: PointerEvent) => {
          releasedInsidePointerIdRef.current = isReleaseInsideContent(event, content)
            ? event.pointerId
            : null;
        };
        ownerDocument.addEventListener('pointerup', handlePointerUp, { capture: true });
        return () => {
          ownerDocument.removeEventListener('pointerup', handlePointerUp, { capture: true });
        };
      }
    }, [content]);

    const handlePointerDownOutside = (event: PointerDownOutsideEvent) => {
      onPointerDownOutside?.(event);
      if (event.defaultPrevented || !content) {
        return;
      }

      const pointerDownEvent = event.detail.originalEvent;
      // Non-primary buttons keep dismissing on press, matching `DismissableLayer`.
      if (pointerDownEvent.button !== 0) {
        return;
      }

      // `DismissableLayer` only reports touch and pen presses once they end in a `click`, so the
      // pointer has already been released and there is no `pointerup` left to wait for.
      if (pointerDownEvent.pointerType === 'touch' || pointerDownEvent.pointerType === 'pen') {
        if (releasedInsidePointerIdRef.current === pointerDownEvent.pointerId) {
          event.preventDefault();
        }
        return;
      }

      // Stop `DismissableLayer` from dismissing on press; we decide on release instead.
      event.preventDefault();
      cancelPendingOutsidePressRef.current?.();

      const ownerDocument = getOwnerDocument(content);
      const handlePointerUp = (pointerUpEvent: PointerEvent) => {
        if (pointerUpEvent.pointerId !== pointerDownEvent.pointerId) {
          return;
        }
        cancelPendingOutsidePress();
        if (isReleaseInsideContent(pointerUpEvent, content)) {
          // Released back inside the content: abort, and don't let this release select an item.
          pointerUpEvent.preventDefault();
        } else {
          onOpenChange(false);
        }
      };
      const handlePointerCancel = (pointerCancelEvent: PointerEvent) => {
        if (pointerCancelEvent.pointerId === pointerDownEvent.pointerId) {
          cancelPendingOutsidePress();
        }
      };
      function cancelPendingOutsidePress() {
        ownerDocument.removeEventListener('pointerup', handlePointerUp, { capture: true });
        ownerDocument.removeEventListener('pointercancel', handlePointerCancel, { capture: true });
        cancelPendingOutsidePressRef.current = null;
      }

      ownerDocument.addEventListener('pointerup', handlePointerUp, { capture: true });
      ownerDocument.addEventListener('pointercancel', handlePointerCancel, { capture: true });
      cancelPendingOutsidePressRef.current = cancelPendingOutsidePress;
    };

    const [searchRef, handleTypeaheadSearch] = useTypeaheadSearch((search) => {
      const enabledItems = getItems().filter((item) => !item.disabled);
      const activeElement = content ? getRootActiveElement(content) : null;
      const currentItem = enabledItems.find((item) => item.ref.current === activeElement);
      const nextItem = findNextItem(enabledItems, search, currentItem);
      if (nextItem) {
        /**
         * Imperative focus during keydown is risky so we prevent React's batching updates
         * to avoid potential bugs. See: https://github.com/facebook/react/issues/20332
         */
        setTimeout(() => nextItem.ref.current?.focus());
      }
    });

    const itemRefCallback = React.useCallback(
      (node: SelectItemElement | null, value: string, disabled: boolean) => {
        const isFirstItem = !firstItemFoundRef.current;
        if (isFirstItem) firstItemFoundRef.current = true;

        const isFirstValidItem = !firstValidItemFoundRef.current && !disabled;
        const isSelectedItem = context.value !== undefined && context.value === value;
        if (isSelectedItem || isFirstValidItem) {
          setSelectedItem(node);
          if (isFirstValidItem) firstValidItemFoundRef.current = true;
        } else if (isFirstItem) {
          setSelectedItem(node);
        }
      },
      [context.value],
    );
    const handleItemLeave = React.useCallback(() => content?.focus(), [content]);
    const itemTextRefCallback = React.useCallback(
      (node: SelectItemTextElement | null, value: string, disabled: boolean) => {
        if (!node) return;

        const isFirstItem = !firstItemTextFoundRef.current;
        if (isFirstItem) firstItemTextFoundRef.current = true;

        const isFirstValidItem = !firstValidItemFoundRef.current && !disabled;
        const isSelectedItem = context.value !== undefined && context.value === value;
        if (isSelectedItem || isFirstValidItem) {
          setSelectedItemText(node);
        } else if (isFirstItem) {
          setSelectedItemText(node);
        }
      },
      [context.value],
    );

    const SelectPosition =
      position === Position.Popper ? SelectPopperPosition : SelectItemAlignedPosition;

    // Silently ignore props that are not supported by `SelectItemAlignedPosition`
    const popperContentProps =
      SelectPosition === SelectPopperPosition
        ? {
            side,
            sideOffset,
            align,
            alignOffset,
            arrowPadding,
            collisionBoundary,
            collisionPadding,
            collisionStrategy,
            sticky,
            hideWhenDetached,
            avoidCollisions,
          }
        : {};

    return (
      <SelectContentProvider
        scope={__scopeSelect}
        content={content}
        viewport={viewport}
        onViewportChange={setViewport}
        itemRefCallback={itemRefCallback}
        selectedItem={selectedItem}
        onItemLeave={handleItemLeave}
        itemTextRefCallback={itemTextRefCallback}
        focusSelectedItem={focusSelectedItem}
        selectedItemText={selectedItemText}
        position={position}
        isPositioned={isPositioned}
        placementCount={placementCount}
        searchRef={searchRef}
      >
        <PortalRegistryProvider registry={portalRegistry}>
          <RemoveScroll as={Slot} allowPinchZoom>
            <FocusScope
              asChild
              // we make sure we're not trapping once it's been closed
              // (closed !== unmounted when animating out)
              trapped={context.open}
              onMountAutoFocus={(event) => {
                // we prevent open autofocus because we manually focus the selected item
                event.preventDefault();
              }}
              onUnmountAutoFocus={composeEventHandlers(onCloseAutoFocus, (event) => {
                context.trigger?.focus({ preventScroll: true });
                event.preventDefault();
              })}
            >
              <DismissableLayer
                asChild
                disableOutsidePointerEvents
                onEscapeKeyDown={onEscapeKeyDown}
                onPointerDownOutside={handlePointerDownOutside}
                // When focus is trapped, a focusout event may still happen.
                // We make sure we don't trigger our `onDismiss` in such case.
                onFocusOutside={(event) => event.preventDefault()}
                onDismiss={() => context.onOpenChange(false)}
              >
                <SelectPosition
                  role="listbox"
                  id={context.contentId}
                  data-state={context.open ? 'open' : 'closed'}
                  dir={context.dir}
                  onContextMenu={(event) => event.preventDefault()}
                  {...contentProps}
                  {...popperContentProps}
                  onPlaced={handlePlaced}
                  ref={composedRefs}
                  style={{
                    // flex layout so we can place the scroll buttons properly
                    display: 'flex',
                    flexDirection: 'column',
                    // reset the outline by default as the content MAY get focused
                    outline: 'none',
                    ...contentProps.style,
                  }}
                  onKeyDown={composeEventHandlers(contentProps.onKeyDown, (event) => {
                    const isModifierKey = event.ctrlKey || event.altKey || event.metaKey;

                    // select should not be navigated using tab key so we prevent it
                    if (event.key === 'Tab') event.preventDefault();

                    if (!isModifierKey && event.key.length === 1) handleTypeaheadSearch(event.key);

                    if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
                      const items = getItems().filter((item) => !item.disabled);
                      let candidateNodes = items.map((item) => item.ref.current!);

                      if (['ArrowUp', 'End'].includes(event.key)) {
                        candidateNodes = candidateNodes.slice().reverse();
                      }
                      if (['ArrowUp', 'ArrowDown'].includes(event.key)) {
                        const currentElement = event.target as SelectItemElement;
                        const currentIndex = candidateNodes.indexOf(currentElement);
                        candidateNodes = candidateNodes.slice(currentIndex + 1);
                      }

                      /**
                       * Imperative focus during keydown is risky so we prevent React's batching updates
                       * to avoid potential bugs. See: https://github.com/facebook/react/issues/20332
                       */
                      setTimeout(() => focusFirst(candidateNodes));

                      event.preventDefault();
                    }
                  })}
                />
              </DismissableLayer>
            </FocusScope>
          </RemoveScroll>
        </PortalRegistryProvider>
      </SelectContentProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectItemAlignedPosition
 * -----------------------------------------------------------------------------------------------*/

type SelectItemAlignedPositionElement = React.ComponentRef<typeof Primitive.div>;
interface SelectItemAlignedPositionProps extends PrimitiveDivProps, SelectPopperPrivateProps {}

const SelectItemAlignedPosition = /* @__PURE__ */ React.forwardRef<
  SelectItemAlignedPositionElement,
  SelectItemAlignedPositionProps
>(function SelectItemAlignedPosition(
  props: ScopedProps<SelectItemAlignedPositionProps>,
  forwardedRef,
) {
  const { __scopeSelect, onPlaced, ...popperProps } = props;
  const context = useSelectContext(CONTENT_NAME, __scopeSelect);
  const contentContext = useSelectContentContext(CONTENT_NAME, __scopeSelect);
  const [contentWrapper, setContentWrapper] = React.useState<HTMLDivElement | null>(null);
  const [content, setContent] = React.useState<SelectItemAlignedPositionElement | null>(null);
  const composedRefs = useComposedRefs(forwardedRef, setContent);
  const getItems = useCollection(__scopeSelect);
  const shouldExpandOnScrollRef = React.useRef(false);
  const shouldRepositionRef = React.useRef(true);

  const { viewport, selectedItem, selectedItemText, focusSelectedItem } = contentContext;
  const position = React.useCallback(() => {
    if (context.trigger && context.valueNode && contentWrapper && content && viewport) {
      // Client rects include CSS zoom, but offsets and styles on the fixed wrapper
      // are in its local CSS pixels. The trigger may live outside the portal.
      const ownerWindow = getOwnerWindow(content);
      const zoom = getCSSZoom(contentWrapper);
      const viewportWidth = ownerWindow.innerWidth / zoom;
      const triggerRect = context.trigger.getBoundingClientRect();
      const contentRect = content.getBoundingClientRect();

      const applyHorizontalPosition = (leftOrRight: number, minContentWidth: number) => {
        const contentWidth = Math.max(minContentWidth, contentRect.width / zoom);
        const maxEdge = viewportWidth - CONTENT_MARGIN;
        const clamped = clamp(leftOrRight, [
          CONTENT_MARGIN,
          // Prevents the content from going off the starting edge of the
          // viewport. It may still go off the ending edge, but this can be
          // controlled by the user since they may want to manage overflow in a
          // specific way.
          // https://github.com/radix-ui/primitives/issues/2049
          Math.max(CONTENT_MARGIN, maxEdge - contentWidth),
        ]);
        contentWrapper.style.minWidth = minContentWidth + 'px';
        if (context.dir !== Direction.RTL) {
          contentWrapper.style.left = clamped + 'px';
        } else {
          contentWrapper.style.right = clamped + 'px';
        }
      };

      if (!selectedItem || !selectedItemText) {
        // When the list has no items, item-aligned geometry cannot run, but we still
        // position the empty wrapper within the viewport and notify placement so focus
        // and `hideOthers` settle as they do for populated lists.
        if (getItems().length === 0) {
          const minContentWidth = triggerRect.width / zoom;
          const horizontalPos =
            context.dir !== Direction.RTL
              ? triggerRect.left / zoom
              : viewportWidth - triggerRect.right / zoom;
          applyHorizontalPosition(horizontalPos, minContentWidth);

          const availableHeight = ownerWindow.innerHeight / zoom - CONTENT_MARGIN * 2;
          const top = clamp(triggerRect.top / zoom - CONTENT_MARGIN, [
            0,
            Math.max(0, availableHeight - contentRect.height / zoom),
          ]);
          contentWrapper.style.bottom = '';
          contentWrapper.style.top = top + 'px';
          contentWrapper.style.height = '';
          contentWrapper.style.minHeight = '';
          contentWrapper.style.margin = `${CONTENT_MARGIN}px 0`;
          contentWrapper.style.maxHeight = availableHeight + 'px';

          onPlaced?.();
        }
        return;
      }

      // -----------------------------------------------------------------------------------------
      //  Horizontal positioning
      // -----------------------------------------------------------------------------------------
      const valueNodeRect = context.valueNode.getBoundingClientRect();
      const itemTextRect = selectedItemText.getBoundingClientRect();

      if (context.dir !== Direction.RTL) {
        const itemTextOffset = itemTextRect.left - contentRect.left;
        const left = (valueNodeRect.left - itemTextOffset) / zoom;
        const leftDelta = triggerRect.left / zoom - left;
        const minContentWidth = triggerRect.width / zoom + leftDelta;
        applyHorizontalPosition(left, minContentWidth);
      } else {
        const itemTextOffset = contentRect.right - itemTextRect.right;
        const right = viewportWidth - (valueNodeRect.right + itemTextOffset) / zoom;
        const rightDelta = viewportWidth - triggerRect.right / zoom - right;
        const minContentWidth = triggerRect.width / zoom + rightDelta;
        applyHorizontalPosition(right, minContentWidth);
      }

      // -----------------------------------------------------------------------------------------
      // Vertical positioning
      // -----------------------------------------------------------------------------------------
      const items = getItems();
      const availableHeight = ownerWindow.innerHeight / zoom - CONTENT_MARGIN * 2;
      const itemsHeight = viewport.scrollHeight;

      const contentStyles = ownerWindow.getComputedStyle(content);
      const contentBorderTopWidth = parseFloat(contentStyles.borderTopWidth) || 0;
      const contentPaddingTop = parseFloat(contentStyles.paddingTop) || 0;
      const contentBorderBottomWidth = parseFloat(contentStyles.borderBottomWidth) || 0;
      const contentPaddingBottom = parseFloat(contentStyles.paddingBottom) || 0;
      const fullContentHeight =
        contentBorderTopWidth +
        contentPaddingTop +
        itemsHeight +
        contentPaddingBottom +
        contentBorderBottomWidth;
      const minContentHeight = Math.min(selectedItem.offsetHeight * 5, fullContentHeight);

      const viewportStyles = ownerWindow.getComputedStyle(viewport);
      const viewportPaddingTop = parseFloat(viewportStyles.paddingTop) || 0;
      const viewportPaddingBottom = parseFloat(viewportStyles.paddingBottom) || 0;

      const topEdgeToTriggerMiddle =
        (triggerRect.top + triggerRect.height / 2) / zoom - CONTENT_MARGIN;
      const triggerMiddleToBottomEdge = availableHeight - topEdgeToTriggerMiddle;

      const selectedItemHalfHeight = selectedItem.offsetHeight / 2;
      const itemOffsetMiddle = selectedItem.offsetTop + selectedItemHalfHeight;
      const contentTopToItemMiddle = contentBorderTopWidth + contentPaddingTop + itemOffsetMiddle;
      const itemMiddleToContentBottom = fullContentHeight - contentTopToItemMiddle;

      const willAlignWithoutTopOverflow = contentTopToItemMiddle <= topEdgeToTriggerMiddle;

      if (willAlignWithoutTopOverflow) {
        const isLastItem =
          items.length > 0 && selectedItem === items[items.length - 1]!.ref.current;
        contentWrapper.style.top = '';
        contentWrapper.style.bottom = 0 + 'px';
        const viewportOffsetBottom =
          content.clientHeight - viewport.offsetTop - viewport.offsetHeight;
        const clampedTriggerMiddleToBottomEdge = Math.max(
          triggerMiddleToBottomEdge,
          selectedItemHalfHeight +
            // viewport might have padding bottom, include it to avoid a scrollable viewport
            (isLastItem ? viewportPaddingBottom : 0) +
            viewportOffsetBottom +
            contentBorderBottomWidth,
        );
        const height = contentTopToItemMiddle + clampedTriggerMiddleToBottomEdge;
        contentWrapper.style.height = height + 'px';
      } else {
        const isFirstItem = items.length > 0 && selectedItem === items[0]!.ref.current;
        contentWrapper.style.bottom = '';
        contentWrapper.style.top = 0 + 'px';
        const clampedTopEdgeToTriggerMiddle = Math.max(
          topEdgeToTriggerMiddle,
          contentBorderTopWidth +
            viewport.offsetTop +
            // viewport might have padding top, include it to avoid a scrollable viewport
            (isFirstItem ? viewportPaddingTop : 0) +
            selectedItemHalfHeight,
        );
        const height = clampedTopEdgeToTriggerMiddle + itemMiddleToContentBottom;
        contentWrapper.style.height = height + 'px';
        viewport.scrollTop = contentTopToItemMiddle - topEdgeToTriggerMiddle + viewport.offsetTop;
      }

      contentWrapper.style.margin = `${CONTENT_MARGIN}px 0`;
      contentWrapper.style.minHeight = minContentHeight + 'px';
      contentWrapper.style.maxHeight = availableHeight + 'px';
      // -----------------------------------------------------------------------------------------

      onPlaced?.();

      // we don't want the initial scroll position adjustment to trigger "expand on scroll"
      // so we explicitly turn it on only after they've registered.
      requestAnimationFrame(() => (shouldExpandOnScrollRef.current = true));
    }
  }, [
    getItems,
    context.trigger,
    context.valueNode,
    contentWrapper,
    content,
    viewport,
    selectedItem,
    selectedItemText,
    context.dir,
    onPlaced,
  ]);

  useLayoutEffect(() => position(), [position]);

  // copy z-index from content to wrapper
  const [contentZIndex, setContentZIndex] = React.useState<string>();
  useLayoutEffect(() => {
    if (content) setContentZIndex(getOwnerWindow(content).getComputedStyle(content).zIndex);
  }, [content]);

  // When the viewport becomes scrollable at the top, the scroll up button will mount.
  // Because it is part of the normal flow, it will push down the viewport, thus throwing our
  // trigger => selectedItem alignment off by the amount the viewport was pushed down.
  // We wait for this to happen and then re-run the positining logic one more time to account for it.
  const handleScrollButtonChange = React.useCallback(
    (node: SelectScrollButtonImplElement | null) => {
      if (node && shouldRepositionRef.current === true) {
        position();
        focusSelectedItem?.();
        shouldRepositionRef.current = false;
      }
    },
    [position, focusSelectedItem],
  );

  return (
    <SelectViewportProvider
      scope={__scopeSelect}
      contentWrapper={contentWrapper}
      shouldExpandOnScrollRef={shouldExpandOnScrollRef}
      onScrollButtonChange={handleScrollButtonChange}
    >
      <div
        ref={setContentWrapper}
        style={{
          display: 'flex',
          flexDirection: 'column',
          position: 'fixed',
          zIndex: contentZIndex,
        }}
      >
        <Primitive.div
          {...popperProps}
          ref={composedRefs}
          style={{
            // When we get the height of the content, it includes borders. If we were to set
            // the height without having `boxSizing: 'border-box'` it would be too big.
            boxSizing: 'border-box',
            // We need to ensure the content doesn't get taller than the wrapper
            maxHeight: '100%',
            ...popperProps.style,
          }}
        />
      </div>
    </SelectViewportProvider>
  );
});

/* -------------------------------------------------------------------------------------------------
 * SelectPopperPosition
 * -----------------------------------------------------------------------------------------------*/

type SelectPopperPositionElement = React.ComponentRef<typeof PopperPrimitive.Content>;
type PopperContentProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Content>;
interface SelectPopperPositionProps extends PopperContentProps, SelectPopperPrivateProps {}

const SelectPopperPosition = /* @__PURE__ */ React.forwardRef<
  SelectPopperPositionElement,
  SelectPopperPositionProps
>(function SelectPopperPosition(props: ScopedProps<SelectPopperPositionProps>, forwardedRef) {
  const {
    __scopeSelect,
    align = 'start',
    collisionPadding = CONTENT_MARGIN,
    ...popperProps
  } = props;
  const popperScope = usePopperScope(__scopeSelect);

  return (
    <PopperPrimitive.Content
      {...popperScope}
      {...popperProps}
      ref={forwardedRef}
      align={align}
      collisionPadding={collisionPadding}
      style={{
        // Ensure border-box for floating-ui calculations
        boxSizing: 'border-box',
        ...popperProps.style,
        // re-namespace exposed content custom properties
        ...{
          '--radix-select-content-transform-origin': 'var(--radix-popper-transform-origin)',
          '--radix-select-content-available-width': 'var(--radix-popper-available-width)',
          '--radix-select-content-available-height': 'var(--radix-popper-available-height)',
          '--radix-select-trigger-width': 'var(--radix-popper-anchor-width)',
          '--radix-select-trigger-height': 'var(--radix-popper-anchor-height)',
        },
      }}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * SelectViewport
 * -----------------------------------------------------------------------------------------------*/

type SelectViewportContextValue = {
  contentWrapper?: HTMLDivElement | null | undefined;
  shouldExpandOnScrollRef?: React.RefObject<boolean> | undefined;
  onScrollButtonChange?:
    | { bivarianceHack(node: SelectScrollButtonImplElement | null): void }['bivarianceHack']
    | undefined;
};

const [SelectViewportProvider, useSelectViewportContext] =
  createSelectContext<SelectViewportContextValue>(CONTENT_NAME, {});

const VIEWPORT_NAME = 'SelectViewport';

type SelectViewportElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface SelectViewportProps extends PrimitiveDivProps {
  nonce?: string | undefined;
}

const SelectViewport = /* @__PURE__ */ React.forwardRef<SelectViewportElement, SelectViewportProps>(
  function SelectViewport(props: ScopedProps<SelectViewportProps>, forwardedRef) {
    const { __scopeSelect, nonce, ...viewportProps } = props;
    const contentContext = useSelectContentContext(VIEWPORT_NAME, __scopeSelect);
    const viewportContext = useSelectViewportContext(VIEWPORT_NAME, __scopeSelect);
    const composedRefs = useComposedRefs(forwardedRef, contentContext.onViewportChange);
    const prevScrollTopRef = React.useRef(0);
    return (
      <>
        {/* Hide scrollbars cross-browser and enable momentum scroll for touch devices */}
        <style
          dangerouslySetInnerHTML={{
            __html: `[data-radix-select-viewport]{scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch;}[data-radix-select-viewport]::-webkit-scrollbar{display:none}`,
          }}
          nonce={nonce}
        />
        <Collection.Slot scope={__scopeSelect}>
          <Primitive.div
            data-radix-select-viewport=""
            role="presentation"
            {...viewportProps}
            ref={composedRefs}
            style={{
              // we use position: 'relative' here on the `viewport` so that when we call
              // `selectedItem.offsetTop` in calculations, the offset is relative to the viewport
              // (independent of the scrollUpButton).
              position: 'relative',
              flex: 1,
              // Viewport should only be scrollable in the vertical direction.
              // This won't work in vertical writing modes, so we'll need to
              // revisit this if/when that is supported
              // https://developer.chrome.com/blog/vertical-form-controls
              overflowX: 'hidden',
              overflowY: 'auto',
              ...viewportProps.style,
            }}
            onScroll={composeEventHandlers(viewportProps.onScroll, (event) => {
              const viewport = event.currentTarget;
              const { contentWrapper, shouldExpandOnScrollRef } = viewportContext;
              if (shouldExpandOnScrollRef?.current && contentWrapper) {
                const scrolledBy = Math.abs(prevScrollTopRef.current - viewport.scrollTop);
                if (scrolledBy > 0) {
                  const zoom = getCSSZoom(contentWrapper);
                  const availableHeight =
                    getOwnerWindow(contentWrapper).innerHeight / zoom - CONTENT_MARGIN * 2;
                  const cssMinHeight = parseFloat(contentWrapper.style.minHeight);
                  const cssHeight = parseFloat(contentWrapper.style.height);
                  const prevHeight = Math.max(cssMinHeight, cssHeight);

                  if (prevHeight < availableHeight) {
                    const nextHeight = prevHeight + scrolledBy;
                    const clampedNextHeight = Math.min(availableHeight, nextHeight);
                    const heightDiff = nextHeight - clampedNextHeight;

                    contentWrapper.style.height = clampedNextHeight + 'px';
                    if (contentWrapper.style.bottom === '0px') {
                      viewport.scrollTop = heightDiff > 0 ? heightDiff : 0;
                      // ensure the content stays pinned to the bottom
                      contentWrapper.style.justifyContent = 'flex-end';
                    }
                  }
                }
              }
              prevScrollTopRef.current = viewport.scrollTop;
            })}
          />
        </Collection.Slot>
      </>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectGroup
 * -----------------------------------------------------------------------------------------------*/

const GROUP_NAME = 'SelectGroup';

type SelectGroupContextValue = {
  labelId: string | undefined;
  setLabelId: React.Dispatch<React.SetStateAction<string | undefined>>;
};

const [SelectGroupContextProvider, useSelectGroupContext] =
  createSelectContext<SelectGroupContextValue>(GROUP_NAME);

type SelectGroupElement = React.ComponentRef<typeof Primitive.div>;
interface SelectGroupProps extends PrimitiveDivProps {}

const SelectGroup = /* @__PURE__ */ React.forwardRef<SelectGroupElement, SelectGroupProps>(
  function SelectGroup(props: ScopedProps<SelectGroupProps>, forwardedRef) {
    const { __scopeSelect, ...groupProps } = props;
    const [labelId, setLabelId] = React.useState<string | undefined>(undefined);
    return (
      <SelectGroupContextProvider scope={__scopeSelect} labelId={labelId} setLabelId={setLabelId}>
        <Primitive.div role="group" aria-labelledby={labelId} {...groupProps} ref={forwardedRef} />
      </SelectGroupContextProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectLabel
 * -----------------------------------------------------------------------------------------------*/

const LABEL_NAME = 'SelectLabel';

type SelectLabelElement = React.ComponentRef<typeof Primitive.div>;
interface SelectLabelProps extends PrimitiveDivProps {}

const SelectLabel = /* @__PURE__ */ React.forwardRef<SelectLabelElement, SelectLabelProps>(
  function SelectLabel(props: ScopedProps<SelectLabelProps>, forwardedRef) {
    const { __scopeSelect, id: idProp, ...labelProps } = props;
    const groupContext = useSelectGroupContext(LABEL_NAME, __scopeSelect);
    const generatedId = useId();
    const id = useLabelId({
      id: idProp,
      generatedId,
      asChild: labelProps.asChild,
      children: labelProps.children,
      labelId: groupContext.labelId,
      setLabelId: groupContext.setLabelId,
    });
    return <Primitive.div id={id} {...labelProps} ref={forwardedRef} />;
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectItem
 * -----------------------------------------------------------------------------------------------*/

const ITEM_NAME = 'SelectItem';

type SelectItemContextValue = {
  value: string;
  disabled: boolean;
  textId: string;
  isSelected: boolean;
  onItemTextChange(node: SelectItemTextElement | null): void;
};

const [SelectItemContextProvider, useSelectItemContext] =
  createSelectContext<SelectItemContextValue>(ITEM_NAME);

type SelectItemElement = React.ComponentRef<typeof Primitive.div>;
interface SelectItemProps extends PrimitiveDivProps {
  value: string;
  disabled?: boolean | undefined;
  textValue?: string | undefined;
}

const SelectItem = /* @__PURE__ */ React.forwardRef<SelectItemElement, SelectItemProps>(
  function SelectItem(props: ScopedProps<SelectItemProps>, forwardedRef) {
    const {
      __scopeSelect,
      value,
      disabled: disabledProp = false,
      textValue: textValueProp,
      ...itemProps
    } = props;
    const context = useSelectContext(ITEM_NAME, __scopeSelect);
    const disabled = disabledProp || context.disabled === true;
    const contentContext = useSelectContentContext(ITEM_NAME, __scopeSelect);
    const isSelected = context.value === value;
    const [textValue, setTextValue] = React.useState(textValueProp ?? '');
    const [isFocused, setIsFocused] = React.useState(false);
    const handleItemRefCallback = useCallbackRef((node: SelectItemElement | null) =>
      contentContext.itemRefCallback?.(node, value, disabled),
    );
    const composedRefs = useComposedRefs(forwardedRef, handleItemRefCallback);
    const textId = useId();
    const pointerTypeRef = React.useRef<React.PointerEvent['pointerType']>('touch');

    function handleSelect(event: { isPropagationStopped(): boolean }) {
      context.hasConsumerStoppedPropagationRef.current = event.isPropagationStopped();
      context.onUserSelect(value);
      context.onOpenChange(false);
    }

    return (
      <SelectItemContextProvider
        scope={__scopeSelect}
        value={value}
        disabled={disabled}
        textId={textId}
        isSelected={isSelected}
        onItemTextChange={React.useCallback((node) => {
          setTextValue((prevTextValue) => prevTextValue || (node?.textContent ?? '').trim());
        }, [])}
      >
        <Collection.ItemSlot
          scope={__scopeSelect}
          value={value}
          disabled={disabled}
          textValue={textValue}
        >
          <Primitive.div
            role="option"
            aria-labelledby={textId}
            data-highlighted={isFocused ? '' : undefined}
            // `isFocused` caveat fixes stuttering in VoiceOver
            aria-selected={isSelected && isFocused}
            data-state={isSelected ? 'checked' : 'unchecked'}
            aria-disabled={disabled || undefined}
            data-disabled={disabled ? '' : undefined}
            tabIndex={disabled ? undefined : -1}
            {...itemProps}
            ref={composedRefs}
            onFocus={composeEventHandlers(itemProps.onFocus, () => setIsFocused(true))}
            onBlur={composeEventHandlers(itemProps.onBlur, () => setIsFocused(false))}
            onClick={composeEventHandlers(itemProps.onClick, (event) => {
              if (disabled) {
                return;
              }

              // Open on click when using a touch or pen device
              if (pointerTypeRef.current !== 'mouse') {
                handleSelect(event);
              }
            })}
            onPointerUp={composeEventHandlers(itemProps.onPointerUp, (event) => {
              if (disabled) {
                return;
              }

              // Using a mouse you should be able to do pointer down, move through
              // the list, and release the pointer over the item to select it.
              if (pointerTypeRef.current === 'mouse') {
                handleSelect(event);
              }
            })}
            onPointerDown={composeEventHandlers(itemProps.onPointerDown, (event) => {
              pointerTypeRef.current = event.pointerType;
            })}
            onPointerEnter={composeEventHandlers(itemProps.onPointerEnter, (event) => {
              // Scrolling can move an item under the mouse without a pointermove.
              // Only take focus left on the content by onItemLeave. Keyboard navigation
              // can also scroll the list, but should keep focus on the item it chose.
              if (
                event.pointerType === 'mouse' &&
                !disabled &&
                getRootActiveElement(event.currentTarget) === contentContext.content
              ) {
                event.currentTarget.focus({ preventScroll: true });
              }
            })}
            onPointerMove={composeEventHandlers(itemProps.onPointerMove, (event) => {
              // Remember pointer type when sliding over to this item from another one
              pointerTypeRef.current = event.pointerType;
              if (disabled) {
                contentContext.onItemLeave?.();
              } else if (pointerTypeRef.current === 'mouse') {
                // even though safari doesn't support this option, it's acceptable
                // as it only means it might scroll a few pixels when using the pointer.
                event.currentTarget.focus({ preventScroll: true });
              }
            })}
            onPointerLeave={composeEventHandlers(itemProps.onPointerLeave, (event) => {
              if (event.currentTarget === getRootActiveElement(event.currentTarget)) {
                contentContext.onItemLeave?.();
              }
            })}
            onKeyDown={composeEventHandlers(itemProps.onKeyDown, (event) => {
              // Only react to keys originating from the item itself. Focusable
              // descendants (eg. an `input` inside a `Dialog` rendered within
              // the item) bubble their key events here through React's event
              // system even when portaled out of the item's DOM subtree.
              // See: https://github.com/radix-ui/primitives/issues/3232
              if (disabled || event.target !== event.currentTarget) {
                return;
              }

              const isTypingAhead = contentContext.searchRef?.current !== '';
              if (isTypingAhead && event.key === ' ') {
                return;
              }

              if (SELECTION_KEYS.includes(event.key)) {
                handleSelect(event);
              }
              // prevent page scroll if using the space key to select an item
              if (event.key === ' ') {
                event.preventDefault();
              }
            })}
          />
        </Collection.ItemSlot>
      </SelectItemContextProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectItemText
 * -----------------------------------------------------------------------------------------------*/

const ITEM_TEXT_NAME = 'SelectItemText';

type SelectItemTextElement = React.ComponentRef<typeof Primitive.span>;
interface SelectItemTextProps extends PrimitiveSpanProps {}

const SelectItemText = /* @__PURE__ */ React.forwardRef<SelectItemTextElement, SelectItemTextProps>(
  function SelectItemText(props: ScopedProps<SelectItemTextProps>, forwardedRef) {
    // We ignore `className` and `style` as this part shouldn't be styled.
    const { __scopeSelect, className, style, ...itemTextProps } = props;
    const context = useSelectContext(ITEM_TEXT_NAME, __scopeSelect);
    const contentContext = useSelectContentContext(ITEM_TEXT_NAME, __scopeSelect);
    const itemContext = useSelectItemContext(ITEM_TEXT_NAME, __scopeSelect);
    const nativeOptionsContext = useSelectNativeOptionsContext(ITEM_TEXT_NAME, __scopeSelect);
    const [itemTextNode, setItemTextNode] = React.useState<SelectItemTextElement | null>(null);
    const handleItemTextRefCallback = useCallbackRef((node: SelectItemTextElement | null) =>
      contentContext.itemTextRefCallback?.(node, itemContext.value, itemContext.disabled),
    );
    const composedRefs = useComposedRefs(
      forwardedRef,
      setItemTextNode,
      itemContext.onItemTextChange,
      handleItemTextRefCallback,
    );

    const textContent = itemTextNode?.textContent;
    const nativeOption = React.useMemo(
      () => (
        <option key={itemContext.value} value={itemContext.value} disabled={itemContext.disabled}>
          {textContent}
        </option>
      ),
      [itemContext.disabled, itemContext.value, textContent],
    );

    const { onNativeOptionAdd, onNativeOptionRemove } = nativeOptionsContext;
    useLayoutEffect(() => {
      onNativeOptionAdd(nativeOption);
      return () => onNativeOptionRemove(nativeOption);
    }, [onNativeOptionAdd, onNativeOptionRemove, nativeOption]);

    return (
      <>
        <Primitive.span id={itemContext.textId} {...itemTextProps} ref={composedRefs} />

        {/* Portal the select item text into the trigger value node.
            When the value is empty we show the placeholder instead, so a
            selected "clear" item (empty value) must not portal its text. */}
        {itemContext.isSelected &&
        context.valueNode &&
        !context.valueNodeHasChildren &&
        !shouldShowPlaceholder(context.value)
          ? ReactDOM.createPortal(itemTextProps.children, context.valueNode)
          : null}
      </>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectItemIndicator
 * -----------------------------------------------------------------------------------------------*/

const ITEM_INDICATOR_NAME = 'SelectItemIndicator';

type SelectItemIndicatorElement = React.ComponentRef<typeof Primitive.span>;
interface SelectItemIndicatorProps extends PrimitiveSpanProps {}

const SelectItemIndicator = /* @__PURE__ */ React.forwardRef<
  SelectItemIndicatorElement,
  SelectItemIndicatorProps
>(
  // blank line to reduce diff noise
  function SelectItemIndicator(props: ScopedProps<SelectItemIndicatorProps>, forwardedRef) {
    const { __scopeSelect, ...itemIndicatorProps } = props;
    const itemContext = useSelectItemContext(ITEM_INDICATOR_NAME, __scopeSelect);
    return itemContext.isSelected ? (
      <Primitive.span aria-hidden {...itemIndicatorProps} ref={forwardedRef} />
    ) : null;
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectScrollUpButton
 * -----------------------------------------------------------------------------------------------*/

const SCROLL_UP_BUTTON_NAME = 'SelectScrollUpButton';

type SelectScrollUpButtonElement = SelectScrollButtonImplElement;
interface SelectScrollUpButtonProps extends Omit<SelectScrollButtonImplProps, 'onAutoScroll'> {}

const SelectScrollUpButton = /* @__PURE__ */ React.forwardRef<
  SelectScrollUpButtonElement,
  SelectScrollUpButtonProps
>(function SelectScrollUpButton(props: ScopedProps<SelectScrollUpButtonProps>, forwardedRef) {
  const contentContext = useSelectContentContext(SCROLL_UP_BUTTON_NAME, props.__scopeSelect);
  const viewportContext = useSelectViewportContext(SCROLL_UP_BUTTON_NAME, props.__scopeSelect);
  const canScrollUp = useScrollButton(contentContext, props.__scopeSelect, 'up');
  const composedRefs = useComposedRefs(forwardedRef, viewportContext.onScrollButtonChange);

  return canScrollUp ? (
    <SelectScrollButtonImpl
      {...props}
      ref={composedRefs}
      onAutoScroll={() => {
        const { viewport, selectedItem } = contentContext;
        if (viewport && selectedItem) {
          viewport.scrollTop = viewport.scrollTop - selectedItem.offsetHeight;
        }
      }}
    />
  ) : null;
});

/* -------------------------------------------------------------------------------------------------
 * SelectScrollDownButton
 * -----------------------------------------------------------------------------------------------*/

const SCROLL_DOWN_BUTTON_NAME = 'SelectScrollDownButton';

type SelectScrollDownButtonElement = SelectScrollButtonImplElement;
interface SelectScrollDownButtonProps extends Omit<SelectScrollButtonImplProps, 'onAutoScroll'> {}

const SelectScrollDownButton = /* @__PURE__ */ React.forwardRef<
  SelectScrollDownButtonElement,
  SelectScrollDownButtonProps
>(function SelectScrollDownButton(props: ScopedProps<SelectScrollDownButtonProps>, forwardedRef) {
  const contentContext = useSelectContentContext(SCROLL_DOWN_BUTTON_NAME, props.__scopeSelect);
  const viewportContext = useSelectViewportContext(SCROLL_DOWN_BUTTON_NAME, props.__scopeSelect);
  const canScrollDown = useScrollButton(contentContext, props.__scopeSelect, 'down');
  const composedRefs = useComposedRefs(forwardedRef, viewportContext.onScrollButtonChange);

  return canScrollDown ? (
    <SelectScrollButtonImpl
      {...props}
      ref={composedRefs}
      onAutoScroll={() => {
        const { viewport, selectedItem } = contentContext;
        if (viewport && selectedItem) {
          viewport.scrollTop = viewport.scrollTop + selectedItem.offsetHeight;
        }
      }}
    />
  ) : null;
});

function useScrollButton(
  { viewport, isPositioned, placementCount }: SelectContentContextValue,
  scope: Scope | undefined,
  direction: 'up' | 'down',
) {
  const [canScroll, setCanScroll] = React.useState(false);
  const previousHeightRef = React.useRef(0);
  const getItems = useCollection(scope);

  useLayoutEffect(() => {
    if (viewport && isPositioned) {
      let wasScrollable = false;
      const handleScroll = () => {
        // When zoomed in, scrollTop can be fractional.
        const scrollable =
          direction === 'up'
            ? viewport.scrollTop > 0
            : Math.ceil(viewport.scrollTop) < viewport.scrollHeight - viewport.clientHeight;
        if (scrollable && !wasScrollable) {
          previousHeightRef.current = viewport.getBoundingClientRect().height;
        }
        wasScrollable = scrollable;
        setCanScroll(scrollable);
      };
      handleScroll();
      viewport.addEventListener('scroll', handleScroll);
      return () => viewport.removeEventListener('scroll', handleScroll);
    }
  }, [viewport, isPositioned, placementCount, direction]);

  // Mounting a scroll button can shrink the viewport. Keep the focused item visible
  // only if it was in view before the button appeared, so manual scrolling stays put.
  useLayoutEffect(() => {
    if (canScroll && viewport) {
      const activeElement = getRootActiveElement(viewport);
      const activeItem = getItems().find((item) => item.ref.current === activeElement);
      const item = activeItem?.ref.current;
      if (item) {
        const itemBottom = item.getBoundingClientRect().bottom;
        const viewportRect = viewport.getBoundingClientRect();
        const previousBottom = viewportRect.top + previousHeightRef.current;
        // Rounding scrollTop at fractional zoom can leave a row less than a pixel out of view.
        if (itemBottom > viewportRect.bottom && itemBottom < previousBottom + 1) {
          item.scrollIntoView({ block: 'nearest' });
        }
      }
    }
  }, [canScroll, viewport, getItems]);

  return canScroll;
}

type SelectScrollButtonImplElement = React.ComponentRef<typeof Primitive.div>;
interface SelectScrollButtonImplProps extends PrimitiveDivProps {
  onAutoScroll(): void;
}

const SelectScrollButtonImpl = /* @__PURE__ */ React.forwardRef<
  SelectScrollButtonImplElement,
  SelectScrollButtonImplProps
>(function SelectScrollButtonImpl(props: ScopedProps<SelectScrollButtonImplProps>, forwardedRef) {
  const { __scopeSelect, onAutoScroll, ...scrollIndicatorProps } = props;
  const contentContext = useSelectContentContext('SelectScrollButton', __scopeSelect);
  const autoScrollTimerRef = React.useRef<number | null>(null);

  const clearAutoScrollTimer = React.useCallback(() => {
    if (autoScrollTimerRef.current !== null) {
      window.clearInterval(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => clearAutoScrollTimer();
  }, [clearAutoScrollTimer]);

  return (
    <Primitive.div
      aria-hidden
      {...scrollIndicatorProps}
      ref={forwardedRef}
      style={{ flexShrink: 0, ...scrollIndicatorProps.style }}
      onPointerDown={composeEventHandlers(scrollIndicatorProps.onPointerDown, () => {
        if (autoScrollTimerRef.current === null) {
          autoScrollTimerRef.current = window.setInterval(onAutoScroll, 50);
        }
      })}
      onPointerMove={composeEventHandlers(scrollIndicatorProps.onPointerMove, () => {
        contentContext.onItemLeave?.();
        if (autoScrollTimerRef.current === null) {
          autoScrollTimerRef.current = window.setInterval(onAutoScroll, 50);
        }
      })}
      onPointerLeave={composeEventHandlers(scrollIndicatorProps.onPointerLeave, () => {
        clearAutoScrollTimer();
      })}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * SelectSeparator
 * -----------------------------------------------------------------------------------------------*/

type SelectSeparatorElement = React.ComponentRef<typeof Primitive.div>;
interface SelectSeparatorProps extends PrimitiveDivProps {}

const SelectSeparator = /* @__PURE__ */ React.forwardRef<
  SelectSeparatorElement,
  SelectSeparatorProps
>(
  // blank line to reduce diff noise
  function SelectSeparator(props: ScopedProps<SelectSeparatorProps>, forwardedRef) {
    const { __scopeSelect, ...separatorProps } = props;
    return <Primitive.div aria-hidden {...separatorProps} ref={forwardedRef} />;
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectArrow
 * -----------------------------------------------------------------------------------------------*/

const ARROW_NAME = 'SelectArrow';

type SelectArrowElement = React.ComponentRef<typeof PopperPrimitive.Arrow>;
type PopperArrowProps = React.ComponentPropsWithoutRef<typeof PopperPrimitive.Arrow>;
interface SelectArrowProps extends PopperArrowProps {}

const SelectArrow = /* @__PURE__ */ React.forwardRef<SelectArrowElement, SelectArrowProps>(
  function SelectArrow(props: ScopedProps<SelectArrowProps>, forwardedRef) {
    const { __scopeSelect, ...arrowProps } = props;
    const popperScope = usePopperScope(__scopeSelect);
    const contentContext = useSelectContentContext(ARROW_NAME, __scopeSelect);
    return contentContext.position === Position.Popper ? (
      <PopperPrimitive.Arrow {...popperScope} {...arrowProps} ref={forwardedRef} />
    ) : null;
  },
);

/* -------------------------------------------------------------------------------------------------
 * SelectBubbleInput
 * -----------------------------------------------------------------------------------------------*/

const BUBBLE_INPUT_NAME = 'SelectBubbleInput';

type SelectBubbleInputElement = React.ComponentRef<typeof Primitive.select>;
type PrimitiveSelectProps = React.ComponentPropsWithoutRef<typeof Primitive.select>;
interface SelectBubbleInputProps extends Omit<PrimitiveSelectProps, 'value'> {}

const SelectBubbleInput = /* @__PURE__ */ React.forwardRef<
  SelectBubbleInputElement,
  SelectBubbleInputProps
>(
  // blank line to reduce diff noise
  function SelectBubbleInput(
    { __scopeSelect, ...props }: ScopedProps<SelectBubbleInputProps>,
    forwardedRef,
  ) {
    const context = useSelectContext(BUBBLE_INPUT_NAME, __scopeSelect);
    const { value, onValueChange, required, disabled, name, autoComplete, form, userSelection } =
      context;
    const { resetValue, nativeOptions, nativeSelectKey } = context;
    const ref = React.useRef<SelectBubbleInputElement>(null);
    const composedRefs = useComposedRefs(forwardedRef, ref);
    const selectValue = value ?? '';
    const prevValueRef = React.useRef(selectValue);

    // React only applies `defaultValue` when the select mounts, so the option
    // the browser restores on reset is updated here before the reset happens.
    const handleReset = useCallbackRef(() => {
      const select = ref.current;
      if (!select) {
        return;
      }
      const resetSelectValue = resetValue ?? '';
      for (const option of Array.from(select.options)) {
        option.defaultSelected = option.value === resetSelectValue;
      }
    });

    React.useEffect(() => {
      const associatedForm = ref.current?.form;
      if (!associatedForm) {
        return;
      }
      return addFormResetListener(associatedForm, handleReset);
    }, [form, handleReset]);

    const syncAfterReset = useCallbackRef(() => {
      const select = ref.current;
      if (select) {
        select.value = selectValue;
      }
    });
    useSyncAfterFormReset(ref, form, syncAfterReset);

    // The user selection this input last accounted for, so each selection
    // notifies the form once.
    const handledUserSelectionRef = React.useRef(userSelection);
    const isDispatchingUserSelectionRef = React.useRef(false);

    // A consumer may render a `Select.Item` with an empty value to act as a
    // "clear" option. In that case it already provides a native `<option>` with
    // an empty value, so we avoid rendering our synthetic placeholder option to
    // prevent duplicate empty options in the native `select`.
    const hasEmptyValueOption = Array.from(nativeOptions).some(
      (option) => (option.props.value ?? '') === '',
    );

    // Bubble value change to parents (e.g form change event)
    React.useEffect(() => {
      const select = ref.current;
      if (!select) return;

      const selectProto = getOwnerWindow(select).HTMLSelectElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(
        selectProto,
        'value',
      ) as PropertyDescriptor;
      const setValue = descriptor.set;

      const isNewUserSelection =
        userSelection !== null && userSelection !== handledUserSelectionRef.current;
      handledUserSelectionRef.current = userSelection;
      const valueChanged = prevValueRef.current !== selectValue;
      prevValueRef.current = selectValue;
      const isUserInteraction = isNewUserSelection && valueChanged;

      if (
        isNewUserSelection &&
        !valueChanged &&
        userSelection.value !== selectValue &&
        !userSelection.hasConsumerStoppedPropagation &&
        setValue
      ) {
        // The user selected a value that a controlled parent hasn't applied
        // yet. Notify the form of the selection now, since applying it later
        // can't be told apart from a programmatic update.
        isDispatchingUserSelectionRef.current = true;
        try {
          setValue.call(select, userSelection.value);
          select.dispatchEvent(new Event('change', { bubbles: true }));
        } finally {
          isDispatchingUserSelectionRef.current = false;
          setValue.call(select, selectValue);
        }
        return;
      }

      // Select dispatches `change` directly. A programmatic update must still
      // sync the native select so form submission sees the value, but the event
      // must not bubble to ancestor `onChange` handlers. User-driven selections
      // bubble unless the consumer already stopped propagation.
      const bubbles = isUserInteraction && !userSelection.hasConsumerStoppedPropagation;
      if (valueChanged && setValue) {
        const event = new Event('change', { bubbles });
        setValue.call(select, selectValue);
        select.dispatchEvent(event);
      }
    }, [selectValue, userSelection]);

    /**
     * We purposefully use a `select` here to support form autofill as much as
     * possible.
     *
     * We purposefully do not add the `value` attribute here to allow the value
     * to be set programmatically and bubble a `change` event for user-driven
     * selections. Adding the `value` will cause React to consider the
     * programmatic dispatch a duplicate and it will get swallowed.
     *
     * We use visually hidden styles rather than `display: "none"` because
     * Safari autofill won't work otherwise.
     *
     * The native `select` only associates the correct default value if the
     * corresponding `option` is rendered as a child **at the same time** as
     * itself. Because it might take a few renders for our items to gather the
     * information to build the native `option`(s), we key the `select` to make
     * sure React re-builds it each time the options change.
     */
    return (
      <Primitive.select
        key={nativeSelectKey}
        aria-hidden
        required={required}
        tabIndex={-1}
        name={name}
        autoComplete={autoComplete}
        disabled={disabled}
        form={form}
        onChange={(event) => {
          // A selection the controlled parent hasn't applied must not be
          // applied again here.
          if (!isDispatchingUserSelectionRef.current) {
            onValueChange(event.target.value);
          }
        }}
        {...props}
        style={{ ...VISUALLY_HIDDEN_STYLES, ...props.style }}
        ref={composedRefs}
        defaultValue={selectValue}
      >
        {shouldShowPlaceholder(value) && !hasEmptyValueOption ? <option value="" /> : null}
        {Array.from(nativeOptions)}
      </Primitive.select>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

function isFunction(value: unknown): value is (...args: any[]) => any {
  return typeof value === 'function';
}

function shouldShowPlaceholder(value?: string) {
  return value === '' || value === undefined;
}

/**
 * Whether a `pointerup` was released over `content`. `composedPath()` pierces open shadow roots,
 * unlike `event.target` at document level, but pointer capture retargets the event to the press
 * target (touch presses are captured implicitly), so the release point is hit-tested as well.
 */
function isReleaseInsideContent(event: PointerEvent, content: HTMLElement) {
  if (event.composedPath().includes(content)) {
    return true;
  }
  let root: DocumentOrShadowRoot | null = getOwnerDocument(content);
  let previousHit: Element | null = null;
  // Descend through open shadow roots, since content may be portalled into one.
  while (root && typeof root.elementFromPoint === 'function') {
    const hit: Element | null = root.elementFromPoint(event.clientX, event.clientY);
    if (!hit || hit === previousHit) {
      break;
    }
    if (content.contains(hit)) {
      return true;
    }
    previousHit = hit;
    root = hit.shadowRoot;
  }
  return false;
}

function useTypeaheadSearch(onSearchChange: (search: string) => void) {
  const handleSearchChange = useCallbackRef(onSearchChange);
  const searchRef = React.useRef('');
  const timerRef = React.useRef(0);

  const handleTypeaheadSearch = React.useCallback(
    (key: string) => {
      const search = searchRef.current + key;
      handleSearchChange(search);

      function updateSearch(value: string) {
        searchRef.current = value;
        window.clearTimeout(timerRef.current);
        // Reset `searchRef` 1 second after it was last updated
        if (value !== '') timerRef.current = window.setTimeout(() => updateSearch(''), 1000);
      }
      updateSearch(search);
    },
    [handleSearchChange],
  );

  const resetTypeahead = React.useCallback(() => {
    searchRef.current = '';
    window.clearTimeout(timerRef.current);
  }, []);

  React.useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  return [searchRef, handleTypeaheadSearch, resetTypeahead] as const;
}

/**
 * This is the "meat" of the typeahead matching logic. It takes in a list of items,
 * the search and the current item, and returns the next item (or `undefined`).
 *
 * We normalize the search because if a user has repeatedly pressed a character,
 * we want the exact same behavior as if we only had that one character
 * (ie. cycle through items starting with that character)
 *
 * We also reorder the items by wrapping the array around the current item.
 * This is so we always look forward from the current item, and picking the first
 * item will always be the correct one.
 *
 * Finally, if the normalized search is exactly one character, we exclude the
 * current item from the values because otherwise it would be the first to match always
 * and focus would never move. This is as opposed to the regular case, where we
 * don't want focus to move if the current item still matches.
 */
function findNextItem<T extends { textValue: string }>(
  items: T[],
  search: string,
  currentItem?: T,
) {
  const isRepeated = search.length > 1 && Array.from(search).every((char) => char === search[0]);
  const normalizedSearch = isRepeated ? search[0]! : search;
  const currentItemIndex = currentItem ? items.indexOf(currentItem) : -1;
  let wrappedItems = wrapArray(items, Math.max(currentItemIndex, 0));
  const excludeCurrentItem = normalizedSearch.length === 1;
  if (excludeCurrentItem) wrappedItems = wrappedItems.filter((v) => v !== currentItem);
  const nextItem = wrappedItems.find((item) =>
    item.textValue.toLowerCase().startsWith(normalizedSearch.toLowerCase()),
  );
  return nextItem !== currentItem ? nextItem : undefined;
}

function getCSSZoom(element: HTMLElement): number {
  if (typeof element.currentCSSZoom === 'number' && element.currentCSSZoom > 0) {
    return element.currentCSSZoom;
  }
  let zoom = 1;
  let current: HTMLElement | null = element;
  while (current) {
    const rawZoom = getOwnerWindow(current).getComputedStyle(current).zoom;
    if (rawZoom && rawZoom !== 'normal') {
      const parsed = parseFloat(rawZoom);
      if (Number.isFinite(parsed) && parsed > 0) {
        zoom *= rawZoom.trim().endsWith('%') ? parsed / 100 : parsed;
      }
    }
    if (current.parentElement) {
      current = current.parentElement;
    } else {
      const root = current.getRootNode();
      current = isShadowRoot(root) ? (root.host as HTMLElement) : null;
    }
  }
  return zoom;
}

export {
  createSelectScope,
  //
  Select,
  SelectProvider,
  SelectTrigger,
  SelectValue,
  SelectIcon,
  SelectPortal,
  SelectContent,
  SelectViewport,
  SelectGroup,
  SelectLabel,
  SelectItem,
  SelectItemText,
  SelectItemIndicator,
  SelectScrollUpButton,
  SelectScrollDownButton,
  SelectSeparator,
  SelectArrow,
  SelectBubbleInput,
  //
  Select as Root,
  SelectProvider as Provider,
  SelectTrigger as Trigger,
  SelectValue as Value,
  SelectIcon as Icon,
  SelectPortal as Portal,
  SelectContent as Content,
  SelectViewport as Viewport,
  SelectGroup as Group,
  SelectLabel as Label,
  SelectItem as Item,
  SelectItemText as ItemText,
  SelectItemIndicator as ItemIndicator,
  SelectScrollUpButton as ScrollUpButton,
  SelectScrollDownButton as ScrollDownButton,
  SelectSeparator as Separator,
  SelectArrow as Arrow,
  SelectBubbleInput as BubbleInput,
};
export type {
  SelectProps,
  SelectProviderProps,
  SelectTriggerProps,
  SelectValueProps,
  SelectIconProps,
  SelectPortalProps,
  SelectContentProps,
  SelectViewportProps,
  SelectGroupProps,
  SelectLabelProps,
  SelectItemProps,
  SelectItemTextProps,
  SelectItemIndicatorProps,
  SelectScrollUpButtonProps,
  SelectScrollDownButtonProps,
  SelectSeparatorProps,
  SelectArrowProps,
  SelectBubbleInputProps,
};
