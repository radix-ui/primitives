import * as React from 'react';
import {
  addFormResetListener,
  composeEventHandlers,
  getOwnerDocument,
  isFormElement,
} from '@radix-ui/utils/dom';
import { useFieldsetDisabled } from '@radix-ui/utils/react/use-fieldset-disabled';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { Primitive } from '@radix-ui/react-primitive';
import * as RovingFocusGroup from '@radix-ui/react-roving-focus';
import { createRovingFocusGroupScope } from '@radix-ui/react-roving-focus';
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { useDirection } from '@radix-ui/react-direction';
import {
  type Radio,
  RadioProvider,
  RadioTrigger,
  RadioBubbleInput,
  RadioIndicator,
  createRadioScope,
  useRadioContext,
} from './radio.js';

import type { Scope } from '@radix-ui/react-context';

/* -------------------------------------------------------------------------------------------------
 * RadioGroup
 * -----------------------------------------------------------------------------------------------*/
const RADIO_GROUP_NAME = 'RadioGroup';

type ScopedProps<P> = P & { __scopeRadioGroup?: Scope | undefined };
const [createRadioGroupContext, createRadioGroupScope] = createContextScope(RADIO_GROUP_NAME, [
  createRovingFocusGroupScope,
  createRadioScope,
]);
const useRovingFocusGroupScope = createRovingFocusGroupScope();
const useRadioScope = createRadioScope();

type RadioGroupContextValue = {
  name?: string | undefined;
  form?: string | undefined;
  required: boolean;
  disabled: boolean;
  value: string | null;
  resetValue: string | null;
  onValueChange(value: string): void;
  orientation?: React.ComponentPropsWithoutRef<typeof RovingFocusGroup.Root>['orientation'];
};

const [RadioGroupProvider, useRadioGroupContext] =
  createRadioGroupContext<RadioGroupContextValue>(RADIO_GROUP_NAME);

type RadioGroupElement = React.ComponentRef<typeof Primitive.div>;
type RovingFocusGroupProps = React.ComponentPropsWithoutRef<typeof RovingFocusGroup.Root>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface RadioGroupProps extends PrimitiveDivProps {
  name?: RadioGroupContextValue['name'] | undefined;
  form?: React.ComponentPropsWithoutRef<typeof Radio>['form'] | undefined;
  required?: React.ComponentPropsWithoutRef<typeof Radio>['required'] | undefined;
  disabled?: React.ComponentPropsWithoutRef<typeof Radio>['disabled'] | undefined;
  dir?: RovingFocusGroupProps['dir'] | undefined;
  orientation?: RovingFocusGroupProps['orientation'] | undefined;
  loop?: RovingFocusGroupProps['loop'] | undefined;
  defaultValue?: string | undefined;
  value?: string | null | undefined;
  onValueChange?: RadioGroupContextValue['onValueChange'] | undefined;
}

const RadioGroup = /* @__PURE__ */ React.forwardRef<RadioGroupElement, RadioGroupProps>(
  function RadioGroup(props: ScopedProps<RadioGroupProps>, forwardedRef) {
    const {
      __scopeRadioGroup,
      name,
      form,
      defaultValue,
      value: valueProp,
      required = false,
      disabled: disabledProp = false,
      orientation,
      dir,
      loop = true,
      onValueChange,
      ...groupProps
    } = props;
    const rovingFocusGroupScope = useRovingFocusGroupScope(__scopeRadioGroup);
    const direction = useDirection(dir);
    const [value, setValue] = useControllableState({
      prop: valueProp,
      defaultProp: defaultValue ?? null,
      onChange: onValueChange as (value: string | null) => void,
      caller: RADIO_GROUP_NAME,
    });
    // An uncontrolled group resets to its current `defaultValue`, like native
    // radios
    const [initialValue] = React.useState(value);
    const resetValue = valueProp === undefined ? (defaultValue ?? null) : initialValue;

    // The group is only kept in state if a form or a fieldset can affect it.
    // Otherwise every group would render again as soon as it mounts.
    // See: https://github.com/radix-ui/primitives/issues/4339
    const [control, setControl] = React.useState<RadioGroupElement | null>(null);
    const controlRef = React.useRef<RadioGroupElement | null>(null);
    const handleControlChange = useCallbackRef((element: RadioGroupElement | null) => {
      controlRef.current = element;
      const isInFormOrFieldset = !!element?.closest('form, fieldset');
      if (!element || form || isInFormOrFieldset) {
        setControl(element);
      }
    });
    // The `form` prop can be added after the group mounts
    useLayoutEffect(() => {
      if (form) {
        setControl(controlRef.current);
      }
    }, [form]);

    const isFieldsetDisabled = useFieldsetDisabled(control);
    const disabled = disabledProp || isFieldsetDisabled;
    const composedRefs = useComposedRefs(forwardedRef, handleControlChange);

    const handleReset = useCallbackRef(() => setValue(resetValue));
    React.useEffect(() => {
      const associatedForm =
        form && control ? getOwnerDocument(control).getElementById(form) : control?.closest('form');
      if (isFormElement(associatedForm)) {
        return addFormResetListener(associatedForm, handleReset);
      }
    }, [control, form, handleReset]);

    return (
      <RadioGroupProvider
        scope={__scopeRadioGroup}
        name={name}
        form={form}
        required={required}
        disabled={disabled}
        value={value}
        resetValue={resetValue}
        onValueChange={setValue}
        orientation={orientation}
      >
        {/* Radio groups support all arrow keys regardless of orientation, so
            `orientation` is not passed to `RovingFocusGroup`. It is only used
            for `aria-orientation` and `data-orientation` below. */}
        <RovingFocusGroup.Root asChild {...rovingFocusGroupScope} dir={direction} loop={loop}>
          <Primitive.div
            role="radiogroup"
            aria-required={required}
            aria-orientation={orientation}
            data-orientation={orientation}
            aria-disabled={disabled || undefined}
            data-disabled={disabled ? '' : undefined}
            dir={direction}
            {...groupProps}
            ref={composedRefs}
          />
        </RovingFocusGroup.Root>
      </RadioGroupProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * RadioGroupItemProvider
 * -----------------------------------------------------------------------------------------------*/
const ITEM_PROVIDER_NAME = 'RadioGroupItemProvider';
const ITEM_TRIGGER_NAME = 'RadioGroupItemTrigger';

interface RadioGroupItemProviderProps {
  value: string;
  disabled?: boolean | undefined;
  children?: React.ReactNode | undefined;
}

function RadioGroupItemProvider(props: ScopedProps<RadioGroupItemProviderProps>) {
  const {
    __scopeRadioGroup,
    value,
    disabled,
    children,
    // @ts-expect-error
    internal_do_not_use_render,
  } = props;
  const context = useRadioGroupContext(ITEM_PROVIDER_NAME, __scopeRadioGroup);
  const radioScope = useRadioScope(__scopeRadioGroup);
  const isDisabled = context.disabled || disabled;

  return (
    <RadioProvider
      {...radioScope}
      checked={context.value === value}
      resetChecked={context.resetValue === value}
      disabled={isDisabled}
      required={context.required}
      name={context.name}
      form={context.form}
      value={value}
      onCheck={() => context.onValueChange(value)}
      // @ts-expect-error
      internal_do_not_use_render={internal_do_not_use_render}
    >
      {children}
    </RadioProvider>
  );
}

/* -------------------------------------------------------------------------------------------------
 * RadioGroupItemTrigger
 * -----------------------------------------------------------------------------------------------*/

type RadioGroupItemTriggerElement = React.ComponentRef<typeof RadioTrigger>;
interface RadioGroupItemTriggerProps extends React.ComponentPropsWithoutRef<typeof RadioTrigger> {}

const RadioGroupItemTrigger = /* @__PURE__ */ React.forwardRef<
  RadioGroupItemTriggerElement,
  RadioGroupItemTriggerProps
>(function RadioGroupItemTrigger(props: ScopedProps<RadioGroupItemTriggerProps>, forwardedRef) {
  const { __scopeRadioGroup, ...triggerProps } = props;
  const rovingFocusGroupScope = useRovingFocusGroupScope(__scopeRadioGroup);
  const radioScope = useRadioScope(__scopeRadioGroup);
  const { orientation } = useRadioGroupContext(ITEM_TRIGGER_NAME, __scopeRadioGroup);
  const { checked, disabled } = useRadioContext(ITEM_TRIGGER_NAME, radioScope.__scopeRadio);
  const ref = React.useRef<RadioGroupItemTriggerElement>(null);
  const composedRefs = useComposedRefs(forwardedRef, ref);

  return (
    <RovingFocusGroup.Item
      asChild
      {...rovingFocusGroupScope}
      focusable={!disabled}
      active={checked}
      onRovingFocus={(intent) => {
        /**
         * Our `RovingFocusGroup` will focus the radio when navigating with
         * arrow keys and we need to "check" it in that case. We click it to
         * "check" it (instead of updating `context.value`) so that the radio
         * change event fires.
         */
        switch (intent) {
          case 'prev':
          case 'next': {
            ref.current?.click();
            break;
          }
          case 'first':
          case 'last': {
            break;
          }
          default: {
            intent satisfies never;
          }
        }
      }}
    >
      <RadioTrigger
        {...radioScope}
        data-orientation={orientation}
        {...triggerProps}
        ref={composedRefs}
        onKeyDown={composeEventHandlers(triggerProps.onKeyDown, (event) => {
          // According to WAI ARIA, radio groups don't activate items on enter
          // keypress
          if (event.key === 'Enter') event.preventDefault();
        })}
      />
    </RovingFocusGroup.Item>
  );
});

/* -------------------------------------------------------------------------------------------------
 * RadioGroupItem
 * -----------------------------------------------------------------------------------------------*/

type RadioGroupItemElement = React.ComponentRef<typeof Radio>;
type RadioProps = React.ComponentPropsWithoutRef<typeof Radio>;
interface RadioGroupItemProps extends Omit<RadioProps, 'onCheck' | 'name'> {
  value: string;
}

const RadioGroupItem = /* @__PURE__ */ React.forwardRef<RadioGroupItemElement, RadioGroupItemProps>(
  function RadioGroupItem(props: ScopedProps<RadioGroupItemProps>, forwardedRef) {
    const { __scopeRadioGroup, value, disabled, ...itemProps } = props;

    return (
      <RadioGroupItemProvider
        __scopeRadioGroup={__scopeRadioGroup}
        value={value}
        disabled={disabled}
        // @ts-expect-error
        internal_do_not_use_render={({ isFormControl }: { isFormControl: boolean }) => (
          <>
            <RadioGroupItemTrigger
              {...itemProps}
              ref={forwardedRef}
              // @ts-expect-error
              __scopeRadioGroup={__scopeRadioGroup}
            />
            {isFormControl && (
              <RadioGroupItemBubbleInput
                // @ts-expect-error
                __scopeRadioGroup={__scopeRadioGroup}
              />
            )}
          </>
        )}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * RadioGroupItemBubbleInput
 * -----------------------------------------------------------------------------------------------*/

type RadioGroupItemBubbleInputElement = React.ComponentRef<typeof RadioBubbleInput>;
interface RadioGroupItemBubbleInputProps extends React.ComponentPropsWithoutRef<
  typeof RadioBubbleInput
> {}

const RadioGroupItemBubbleInput = /* @__PURE__ */ React.forwardRef<
  RadioGroupItemBubbleInputElement,
  RadioGroupItemBubbleInputProps
>(function RadioGroupItemBubbleInput(
  props: ScopedProps<RadioGroupItemBubbleInputProps>,
  forwardedRef,
) {
  const { __scopeRadioGroup, ...bubbleProps } = props;
  const radioScope = useRadioScope(__scopeRadioGroup);
  return <RadioBubbleInput {...radioScope} {...bubbleProps} ref={forwardedRef} />;
});

/* -------------------------------------------------------------------------------------------------
 * RadioGroupIndicator
 * -----------------------------------------------------------------------------------------------*/

type RadioGroupIndicatorElement = React.ComponentRef<typeof RadioIndicator>;
type RadioIndicatorProps = React.ComponentPropsWithoutRef<typeof RadioIndicator>;
interface RadioGroupIndicatorProps extends RadioIndicatorProps {}

const RadioGroupIndicator = /* @__PURE__ */ React.forwardRef<
  RadioGroupIndicatorElement,
  RadioGroupIndicatorProps
>(
  // blank line to reduce diff noise
  function RadioGroupIndicator(props: ScopedProps<RadioGroupIndicatorProps>, forwardedRef) {
    const { __scopeRadioGroup, ...indicatorProps } = props;
    const radioScope = useRadioScope(__scopeRadioGroup);
    return <RadioIndicator {...radioScope} {...indicatorProps} ref={forwardedRef} />;
  },
);

/* ---------------------------------------------------------------------------------------------- */

export {
  createRadioGroupScope,
  //
  RadioGroup,
  RadioGroupItem,
  RadioGroupItemProvider,
  RadioGroupItemTrigger,
  RadioGroupItemBubbleInput,
  RadioGroupIndicator,
  //
  RadioGroup as Root,
  RadioGroupItem as Item,
  RadioGroupItemProvider as ItemProvider,
  RadioGroupItemTrigger as ItemTrigger,
  RadioGroupItemBubbleInput as ItemBubbleInput,
  RadioGroupIndicator as Indicator,
};
export type {
  RadioGroupProps,
  RadioGroupItemProps,
  RadioGroupItemProviderProps,
  RadioGroupItemTriggerProps,
  RadioGroupItemBubbleInputProps,
  RadioGroupIndicatorProps,
};
