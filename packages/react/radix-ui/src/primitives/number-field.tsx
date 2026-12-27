/**
 * Adapted from BaseUI
 * MIT License, Copyright (c) 2019 Material-UI SAS.
 * https://github.com/mui/base-ui/tree/master/packages/react/src/number-field
 */

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { useId } from '@radix-ui/react-id';
import { Portal as PortalPrimitive } from '@radix-ui/react-portal';
import { Primitive } from '@radix-ui/react-primitive';
import { useCallbackRef } from '@radix-ui/react-use-callback-ref';
import { useControllableState } from '@radix-ui/react-use-controllable-state';
import { useIsHydrated } from '@radix-ui/react-use-is-hydrated';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';
import { VISUALLY_HIDDEN_STYLES } from '@radix-ui/react-visually-hidden';
import {
  addFormResetListener,
  composeEventHandlers,
  getOwnerDocument,
  getOwnerWindow,
  getRadixDataAttributes,
  getRootActiveElement,
} from '@radix-ui/utils/dom';
import { clamp, getDecimalCount, multiplyValues } from '@radix-ui/utils/math';
import { platform } from '@radix-ui/utils/platform';
import { useFieldsetDisabled } from '@radix-ui/utils/react/use-fieldset-disabled';
import { useSyncAfterFormReset } from '@radix-ui/utils/react/use-sync-after-form-reset';
import type { Scope } from '@radix-ui/react-context';

const NUMBER_FIELD_NAME = 'NumberField';

type ScopedProps<P> = P & { __scopeNumberField?: Scope | undefined };
const [createNumberFieldContext, createNumberFieldScope] = createContextScope(NUMBER_FIELD_NAME);

type StepDirection = -1 | 1;
type InvalidTextStrategy = 'restore' | 'keep' | 'clear';

/**
 * - `'text'`: The user typed, pasted or cleared the value, or it was applied when
 *   the user finished editing.
 * - `'autofill'`: The browser filled in the hidden input.
 * - `'step'`: The value was stepped, or set to a bound with Home or End.
 */
type ValueSource = 'text' | 'autofill' | 'step';

interface StepValueOptions {
  direction: StepDirection;
  /** The event that caused the step. Its modifier keys determine the amount. */
  event: KeyboardEvent | MouseEvent;
  /** How many steps to move by. @defaultValue 1 */
  count?: number | undefined;
}

interface ValueChangeResult {
  /** The value that was requested, after it was clamped and rounded. */
  value: number | null;
  /** Whether `onValueChange` was called. */
  hasChanged: boolean;
}

interface SetValueOptions {
  step?: ValueStep | undefined;
  /**
   * Whether the consumer stopped the event that changed the value from
   * propagating, in which case the form shouldn't be notified either.
   */
  hasConsumerStoppedPropagation?: boolean | undefined;
  /**
   * The draft that led to the change. This only needs to be passed if the change
   * ends the draft, since it's the current one otherwise.
   */
  draft?: Draft | null | undefined;
}

interface UserChange {
  value: number | null;
  hasConsumerStoppedPropagation: boolean;
}

interface Draft {
  /**
   * The number the text parsed to when it was entered. Parsing it again later
   * could read it differently, since `locale` and `format` may have changed.
   */
  value: number | null;
  /**
   * The value that `onValueChange` was last called with for this draft, if any.
   * It differs from the value of the field if a controlled parent refused it.
   */
  reportedValue?: number | null | undefined;
  /**
   * The values that `onValueChange` was called with for this draft that haven't
   * been applied. A controlled parent can apply them later, or refuse them.
   */
  unappliedValues?: Array<number | null> | undefined;
  /**
   * Whether `onValueChange` was called for this draft since the last render. A
   * controlled parent may apply a different value in response, e.g. to round
   * it.
   */
  isAwaitingRender?: boolean | undefined;
}

interface KeptText {
  text: string;
  /** The value of the field when the text was kept. */
  value: number | null;
}

interface NumberFieldContextValue {
  value: number | null;
  resetValue: number | null;
  /**
   * The latest change requested by the user, unless the form was reset since.
   * The hidden input notifies the form of it once the value has changed.
   */
  userChange: UserChange | null;
  /**
   * Whether the user is still changing the value, e.g. while typing or holding
   * a button. The hidden input dispatches `change` once they are done.
   */
  hasUncommittedChange: boolean;
  inputValue: string;
  setInputValue: React.Dispatch<React.SetStateAction<string>>;
  input: HTMLInputElement | null;
  setInput: React.Dispatch<React.SetStateAction<HTMLInputElement | null>>;
  hiddenInput: HTMLInputElement | null;
  setHiddenInput: React.Dispatch<React.SetStateAction<HTMLInputElement | null>>;
  inputId: string;
  setCustomInputId: React.Dispatch<React.SetStateAction<string | undefined>>;
  inputMode: 'numeric' | 'decimal' | 'text';
  name: string | undefined;
  form: string | undefined;
  min: number | undefined;
  max: number | undefined;
  step: number | 'any';
  isAtMin: boolean;
  isAtMax: boolean;
  allowNegative: boolean;
  format: Intl.NumberFormatOptions | undefined;
  locale: Intl.LocalesArgument | undefined;
  disabled: boolean;
  readOnly: boolean;
  required: boolean;
  isScrubbing: boolean;
  setIsScrubbing: React.Dispatch<React.SetStateAction<boolean>>;
  /**
   * Set while the input shows text the user entered that hasn't been formatted.
   */
  draftRef: React.RefObject<Draft | null>;
  invalidTextStrategy: InvalidTextStrategy;
  /**
   * Set while the input shows text that isn't a number after the user finished
   * editing it.
   */
  keptTextRef: React.RefObject<KeptText | null>;
  setValue(value: number | null, source: ValueSource, options?: SetValueOptions): ValueChangeResult;
  stepValue(options: StepValueOptions): ValueChangeResult;
  /**
   * Calls `onValueCommit` if the user changed the value since it was last
   * committed. This commits the current value, which a controlled parent may have
   * adjusted or kept. A change that hasn't rendered yet needs to be passed.
   */
  commitValue(requestedValue?: number | null): void;
  /**
   * Commits a change that hasn't rendered yet once it has, so that a controlled
   * parent can still adjust or refuse it.
   */
  commitValueAfterRender(requestedValue: number | null): void;
  focusInput(): void;
}

const [NumberFieldProvider, useNumberFieldContext] =
  createNumberFieldContext<NumberFieldContextValue>(NUMBER_FIELD_NAME);

type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;

/* -------------------------------------------------------------------------------------------------
 * NumberField
 * -----------------------------------------------------------------------------------------------*/

interface NumberFieldOwnProps {
  children?: React.ReactNode | undefined;
  /** The controlled value of the field. Use `null` for an empty field. */
  value?: number | null | undefined;
  /** The initial value of the uncontrolled field. Use `null` for an empty field. */
  defaultValue?: number | null | undefined;
  /**
   * The callback that fires when the value of the field changes, including while
   * the user is typing. The value is `null` when the field is empty.
   */
  onValueChange?:
    | {
        bivarianceHack(value: number | null): void;
      }['bivarianceHack']
    | undefined;
  /**
   * The callback that fires when the user finishes changing the value. After
   * typing, this is when the input loses focus or Enter is pressed. After
   * scrubbing or pressing a button, this is when the pointer is released. It
   * doesn't fire if the value ends up the same as before.
   *
   * Steps from the keyboard, the mouse wheel, a quick tap or assistive
   * technology are committed immediately. These pass the requested value, even
   * if a controlled parent refuses it.
   */
  onValueCommit?:
    | {
        bivarianceHack(value: number | null): void;
      }['bivarianceHack']
    | undefined;
  /** The minimum value. */
  min?: number | undefined;
  /** The maximum value. */
  max?: number | undefined;
  /**
   * When `true`, values entered outside of the `min` and `max` range are kept
   * instead of being clamped so that native form validation can report them if
   * `NumberFieldHiddenInput` is rendered. Stepping always clamps the value.
   * @defaultValue false
   */
  allowOutOfRange?: boolean | undefined;
  /**
   * What happens to text that isn't a number, such as `-`, when the input loses
   * focus or Enter is pressed.
   *
   * - `'restore'`: The text is replaced with the current value.
   * - `'keep'`: The text stays in the input until it is edited or the value
   *   changes. It doesn't affect the value, which is still submitted.
   * - `'clear'`: The text is removed and the value is set to `null`.
   *
   * @defaultValue 'restore'
   */
  invalidTextStrategy?: InvalidTextStrategy | undefined;
  /**
   * The amount to step by. Native form validation only checks the step when
   * `min` is set and `NumberFieldHiddenInput` is rendered. Use `'any'` to step
   * by `1` without this validation.
   * @defaultValue 1
   */
  step?: number | 'any' | undefined;
  /**
   * The amount to step by while the Alt key is held. When not provided, this is
   * the same as `step`. When native form validation checks the step, it rejects
   * values that aren't a multiple of `step` from `min`.
   */
  smallStep?: number | undefined;
  /**
   * The amount to step by while the Shift key is held. When not provided, this is
   * 10 times the `step`.
   */
  largeStep?: number | undefined;
  /**
   * When `true`, stepping snaps the value to a multiple of the step, counted
   * from `min` if it is set.
   * @defaultValue false
   */
  snapOnStep?: boolean | undefined;
  /**
   * When `true`, the mouse wheel steps the value while the input is focused and
   * hovered.
   * @defaultValue false
   */
  allowWheelScrub?: boolean | undefined;
  /**
   * The `Intl.NumberFormat` options used to format and parse the value.
   * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#options
   */
  format?: Intl.NumberFormatOptions | undefined;
  /**
   * The locale used to format and parse the value. When not provided, this is
   * the browser's locale, or `en-US` during server rendering and hydration.
   */
  locale?: Intl.LocalesArgument | undefined;
  /**
   * Whether the field is disabled from user interaction.
   * @defaultValue false
   */
  disabled?: boolean | undefined;
  /**
   * Whether the user is prevented from changing the value.
   * @defaultValue false
   */
  readOnly?: boolean | undefined;
  /**
   * Whether a value is required to submit the form.
   * @defaultValue false
   */
  required?: boolean | undefined;
  /**
   * The name submitted along with the field's value when the form data is
   * submitted. This requires `NumberFieldHiddenInput`.
   */
  name?: string | undefined;
  /**
   * The id of the `form` element that the field is associated with. This is
   * useful when the field is rendered outside of the form.
   */
  form?: string | undefined;
}

interface NumberFieldProps
  extends
    Omit<PrimitiveDivProps, keyof NumberFieldOwnProps | 'defaultValue' | 'onChange'>,
    NumberFieldOwnProps {}

const NumberField = /* @__PURE__ */ React.forwardRef<HTMLDivElement, NumberFieldProps>(
  function NumberField(props: ScopedProps<NumberFieldProps>, forwardedRef) {
    const {
      __scopeNumberField,
      value: valueProp,
      defaultValue = null,
      onValueChange,
      onValueCommit,
      min,
      max,
      allowOutOfRange = false,
      invalidTextStrategy = 'restore',
      step = 1,
      smallStep,
      largeStep,
      snapOnStep = false,
      allowWheelScrub = false,
      format,
      locale,
      disabled: disabledProp = false,
      readOnly = false,
      required = false,
      name,
      form,
      children,
      ...rootProps
    } = props;

    const minWithDefault = min ?? Number.MIN_SAFE_INTEGER;
    const maxWithDefault = max ?? Number.MAX_SAFE_INTEGER;

    const [root, setRoot] = React.useState<HTMLDivElement | null>(null);
    const [input, setInput] = React.useState<HTMLInputElement | null>(null);
    const [hiddenInput, setHiddenInput] = React.useState<HTMLInputElement | null>(null);
    const isFieldsetDisabled = useFieldsetDisabled(root);
    const disabled = disabledProp || isFieldsetDisabled;

    const defaultInputId = useId();
    const [customInputId, setCustomInputId] = React.useState<string | undefined>(undefined);
    const inputId = customInputId ?? defaultInputId;

    // `onValueChange` is also called when the user returns to the current value
    // after a controlled parent refused a change, so it's called directly rather
    // than through here.
    const [value, setValueState] = useControllableState<number | null>({
      caller: NUMBER_FIELD_NAME,
      prop: valueProp,
      defaultProp: defaultValue,
    });

    // The hidden input notifies the form of this change once it has been applied,
    // since a controlled parent can apply it later or replace it.
    const [userChange, setUserChange] = React.useState<UserChange | null>(null);
    const [hasUncommittedChange, setHasUncommittedChange] = React.useState(false);

    const isHydrated = useIsHydrated();
    const formatLocale = locale ?? (isHydrated ? undefined : 'en-US');
    const [inputValue, setInputValue] = React.useState(() =>
      formatNumber(value, formatLocale, format),
    );

    const [isScrubbing, setIsScrubbing] = React.useState(false);
    const draftRef = React.useRef<Draft | null>(null);
    const keptTextRef = React.useRef<KeptText | null>(null);
    // The value before the user's first change since the last commit, if any
    const valueBeforeChangeRef = React.useRef<{ value: number | null } | null>(null);

    const allowNegative = minWithDefault < 0 || allowOutOfRange;

    // The numeric keyboard on iOS has no minus or decimal keys, and the decimal
    // keyboard has no minus key. Common numeric keyboards on Android have both,
    // but Samsung's decimal keyboard has no minus key.
    let inputMode: NumberFieldContextValue['inputMode'] = 'numeric';
    if (isHydrated && platform.os.ios) {
      inputMode = allowNegative ? 'text' : 'decimal';
    }

    const setValue = useCallbackRef(
      (
        requestedValue: number | null,
        source: ValueSource,
        {
          step: valueStep,
          hasConsumerStoppedPropagation = false,
          draft = draftRef.current,
        }: SetValueOptions = {},
      ): ValueChangeResult => {
        const isTextEntry = source !== 'step';
        const nextValue = getValidValue(requestedValue, {
          min: minWithDefault,
          max: maxWithDefault,
          shouldClamp: !allowOutOfRange || !isTextEntry,
          snapOrigin: snapOnStep ? (min ?? 0) : undefined,
          format,
          step: valueStep,
        });

        // Different text can result in the same number, which is only reported
        // once. It's compared with the last reported number, so that a controlled
        // parent that refused it knows when the user returns to the current value.
        // Every step is reported, even if the parent refused the same one before.
        const reportedValue = draft?.reportedValue === undefined ? value : draft.reportedValue;
        const hasChanged = nextValue !== reportedValue || (!isTextEntry && nextValue !== value);

        if (hasChanged) {
          if (draft) {
            draft.reportedValue = nextValue;
            draft.unappliedValues = [...(draft.unappliedValues ?? []), nextValue];
            draft.isAwaitingRender = true;
          }
          if (!valueBeforeChangeRef.current) {
            valueBeforeChangeRef.current = { value };
          }
          onValueChange?.(nextValue);
          setValueState(nextValue);
          // The browser already notified the form if it filled in the hidden input
          if (hiddenInput && source !== 'autofill') {
            setHasUncommittedChange(true);
            setUserChange({ value: nextValue, hasConsumerStoppedPropagation });
          }
        }

        // Text that is being entered isn't formatted until the user is done.
        // If the number was reported before, the parent may have refused it.
        if (!draftRef.current) {
          setInputValue(formatNumber(hasChanged ? nextValue : value, locale, format));
        }

        return { value: nextValue, hasChanged };
      },
    );

    const stepValue = useCallbackRef(
      ({ direction, event, count = 1 }: StepValueOptions): ValueChangeResult => {
        // Steps start from the text being entered, if any, and replace it. Text
        // that has been formatted may be rounded, so the value is used instead.
        const draft = draftRef.current;
        const currentValue = draft?.value ?? value;
        draftRef.current = null;

        if (currentValue === null) {
          // The first step of an empty field sets it to the valid value nearest 0
          return setValue(0, 'step', { draft });
        }

        const isSmallStep = event.altKey && smallStep !== undefined;
        let amount = step === 'any' ? 1 : step;
        if (isSmallStep) {
          amount = smallStep;
        } else if (event.shiftKey) {
          amount = largeStep ?? multiplyValues(amount, 10);
        }
        return setValue(currentValue, 'step', {
          step: { size: amount * direction, count, shouldSnapToNearest: isSmallStep },
          draft,
        });
      },
    );

    const commitValue = useCallbackRef((requestedValue: number | null = value) => {
      setHasUncommittedChange(false);
      const valueBeforeChange = valueBeforeChangeRef.current;
      valueBeforeChangeRef.current = null;
      if (valueBeforeChange && valueBeforeChange.value !== requestedValue) {
        onValueCommit?.(requestedValue);
      }
    });

    const commitRequestRef = React.useRef<{ value: number | null } | null>(null);
    const [, forceRender] = React.useReducer((renderCount: number) => renderCount + 1, 0);
    const commitValueAfterRender = useCallbackRef((requestedValue: number | null) => {
      commitRequestRef.current = { value: requestedValue };
      setHasUncommittedChange(false);
      forceRender();
    });
    React.useEffect(() => {
      if (commitRequestRef.current) {
        commitRequestRef.current = null;
        commitValue();
      }
    });
    React.useEffect(() => {
      return () => {
        // The field can be removed as it loses focus, e.g. by an inline editor
        if (commitRequestRef.current) {
          commitValue(commitRequestRef.current.value);
          commitRequestRef.current = null;
        }
      };
    }, [commitValue]);

    // Focusing an input from a script leaves the caret at the start or selects
    // the text, depending on the browser. They all restore the selection the
    // input had, so this moves the caret to the end first.
    const focusInput = useCallbackRef(() => {
      if (input) {
        input.setSelectionRange(input.value.length, input.value.length);
        input.focus();
      }
    });

    // Keep the text in sync when `value`, `format` or `locale` change, or when a
    // controlled parent ignores a change. This has no dependencies because
    // the text can be outdated even if none of them changed.
    const prevValueRef = React.useRef(value);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    useLayoutEffect(() => {
      const hasValueChanged = !Object.is(value, prevValueRef.current);
      prevValueRef.current = value;

      const draft = draftRef.current;
      if (draft) {
        // Text that is being entered is kept, unless a controlled parent changed
        // the value for another reason, e.g. to clear it after a form is submitted
        const { unappliedValues = [], isAwaitingRender = false } = draft;
        const appliedIndex = unappliedValues.indexOf(value);
        const isReplaced = hasValueChanged && !isAwaitingRender && appliedIndex === -1;
        if (!isReplaced) {
          draft.isAwaitingRender = false;
          if (hasValueChanged) {
            draft.unappliedValues =
              appliedIndex === -1 ? [] : unappliedValues.slice(appliedIndex + 1);
          }
          return;
        }
        draftRef.current = null;
        valueBeforeChangeRef.current = null;
      }

      const keptText = keptTextRef.current;
      if (keptText?.text === inputValue && keptText.value === value) {
        return;
      }
      keptTextRef.current = null;
      const nextInputValue = formatNumber(value, formatLocale, format);
      if (nextInputValue !== inputValue) {
        setInputValue(nextInputValue);
      }
    });

    const handleWheel = useCallbackRef((event: WheelEvent) => {
      const isPinchZoom = event.ctrlKey;
      if (isPinchZoom || !input || getRootActiveElement(input) !== input) {
        return;
      }

      // Some browsers swap the axis while Shift is held. Otherwise horizontal
      // gestures are left to scroll the page. The axes are compared because
      // touch-pads report small movements on the other axis.
      const isHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = event.shiftKey && isHorizontal ? event.deltaX : event.deltaY;
      if (delta === 0 || (isHorizontal && !event.shiftKey)) {
        return;
      }

      event.preventDefault();
      // Flushed so that the next event steps from the new value, since several can
      // be dispatched before React renders.
      const result = ReactDOM.flushSync(() => stepValue({ direction: delta > 0 ? -1 : 1, event }));
      if (result.hasChanged) {
        commitValue(result.value);
      }
    });

    // React's `onWheel` is passive, so it can't prevent the page from scrolling
    React.useEffect(() => {
      if (!input || !allowWheelScrub || disabled || readOnly) {
        return;
      }
      input.addEventListener('wheel', handleWheel, { passive: false });
      return () => input.removeEventListener('wheel', handleWheel);
    }, [input, allowWheelScrub, disabled, readOnly, handleWheel]);

    // An uncontrolled field resets to its current `defaultValue`, like a native
    // input.
    const [initialValue] = React.useState(value);
    const resetValue = valueProp === undefined ? defaultValue : initialValue;
    const handleReset = useCallbackRef(() => {
      draftRef.current = null;
      valueBeforeChangeRef.current = null;
      if (value !== resetValue) {
        // This replaces any change that a controlled parent hasn't applied, so that
        // the form isn't notified of it if it's the same as the restored value.
        setUserChange(null);
        onValueChange?.(resetValue);
        setValueState(resetValue);
      }
      setInputValue(formatNumber(resetValue, locale, format));
    });

    React.useEffect(() => {
      // The hidden input's form owner resolves a `form` id within its own tree
      const associatedForm = hiddenInput ? hiddenInput.form : input?.form;
      if (associatedForm) {
        return addFormResetListener(associatedForm, handleReset);
      }
    }, [hiddenInput, input, form, handleReset]);

    const context: NumberFieldContextValue = {
      value,
      resetValue,
      userChange,
      hasUncommittedChange,
      inputValue,
      setInputValue,
      input,
      setInput,
      hiddenInput,
      setHiddenInput,
      inputId,
      setCustomInputId,
      inputMode,
      name,
      form,
      min,
      max,
      step,
      isAtMin: value !== null && value <= minWithDefault,
      isAtMax: value !== null && value >= maxWithDefault,
      allowNegative,
      format,
      locale,
      disabled,
      readOnly,
      required,
      isScrubbing,
      setIsScrubbing,
      draftRef,
      invalidTextStrategy,
      keptTextRef,
      setValue,
      stepValue,
      commitValue,
      commitValueAfterRender,
      focusInput,
    };

    const composedRefs = useComposedRefs(forwardedRef, setRoot);

    return (
      <NumberFieldProvider scope={__scopeNumberField} {...context}>
        <Primitive.div
          {...getStateAttributes(context)}
          {...rootProps}
          {...getRadixDataAttributes('number-field', 'root')}
          ref={composedRefs}
        >
          {children}
        </Primitive.div>
      </NumberFieldProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * NumberFieldHiddenInput
 * -----------------------------------------------------------------------------------------------*/

const HIDDEN_INPUT_NAME = 'NumberFieldHiddenInput';

type NumberFieldHiddenInputElement = React.ComponentRef<typeof Primitive.input>;
type PrimitiveInputProps = React.ComponentPropsWithoutRef<typeof Primitive.input>;
interface NumberFieldHiddenInputProps extends Omit<PrimitiveInputProps, 'defaultValue' | 'value'> {}

/**
 * `NumberFieldHiddenInput` is a visually hidden input that is validated and
 * submitted with the form. It should be rendered inside of a `NumberField` that
 * is used in a form, since the text in `NumberFieldInput` is formatted.
 *
 * Browsers count this as another text field in the form, so pressing Enter only
 * submits the form if it has a submit button.
 *
 * To show validation messages with `Form`, wrap this part in `FormControl`
 * rather than `NumberFieldInput`, since this is the input that is validated.
 * Use ids to associate the label and message with `NumberFieldInput`.
 *
 * @example
 * <Form.Field name="amount">
 *   <Form.Label htmlFor="amount">Amount</Form.Label>
 *   <NumberField.Root min={10} allowOutOfRange>
 *     <NumberField.Input id="amount" aria-describedby="amount-message" />
 *     <Form.Control asChild>
 *       <NumberField.HiddenInput />
 *     </Form.Control>
 *   </NumberField.Root>
 *   <Form.Message id="amount-message" match="rangeUnderflow">
 *     Enter at least 10
 *   </Form.Message>
 * </Form.Field>
 */
const NumberFieldHiddenInput = /* @__PURE__ */ React.forwardRef<
  NumberFieldHiddenInputElement,
  NumberFieldHiddenInputProps
>(function NumberFieldHiddenInput(
  { __scopeNumberField, onFocus, onChange, ...props }: ScopedProps<NumberFieldHiddenInputProps>,
  forwardedRef,
) {
  const context = useNumberFieldContext(HIDDEN_INPUT_NAME, __scopeNumberField);
  const { value, resetValue, userChange, hasUncommittedChange, hiddenInput, disabled, readOnly } =
    context;
  const composedRefs = useComposedRefs(forwardedRef, context.setHiddenInput);

  const formValue = value === null ? '' : String(value);
  const prevFormValueRef = React.useRef(formValue);
  const prevUserChangeRef = React.useRef(userChange);
  // The user change this input last accounted for, so each one notifies the
  // form once.
  const handledUserChangeRef = React.useRef(userChange);
  // Whether the user changed the value since `change` was last dispatched
  const isChangeEventPendingRef = React.useRef(false);
  const isDispatchingRef = React.useRef(false);
  // Updated whenever the browser fills in this input, so that it's synced even
  // if the value stays the same because the change was ignored.
  const [autofillCount, setAutofillCount] = React.useState(0);

  // Bubble value change to parents (e.g form change event)
  React.useEffect(() => {
    if (!hiddenInput) {
      return;
    }

    const isNewUserChange = userChange !== null && userChange !== prevUserChangeRef.current;
    prevUserChangeRef.current = userChange;

    let isUserDriven = false;
    if (prevFormValueRef.current !== formValue) {
      prevFormValueRef.current = formValue;
      // A controlled parent can replace the requested value when it changes in
      // the same render. If it changes later, only the requested value can be
      // told apart from a programmatic update.
      const isUnhandled = userChange !== handledUserChangeRef.current;
      handledUserChangeRef.current = userChange;
      isUserDriven = isNewUserChange || (isUnhandled && userChange?.value === value);
    }

    const hasConsumerStoppedPropagation = userChange?.hasConsumerStoppedPropagation ?? false;
    const inputProto = getOwnerWindow(hiddenInput).HTMLInputElement.prototype;
    const setNativeValue = Object.getOwnPropertyDescriptor(inputProto, 'value')?.set;
    if (isUserDriven && !hasConsumerStoppedPropagation && setNativeValue) {
      setNativeValue.call(hiddenInput, formValue);
      isDispatchingRef.current = true;
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
      isDispatchingRef.current = false;
    } else {
      // Programmatic updates don't notify the form, like native inputs
      hiddenInput.value = formValue;
    }

    if (isUserDriven) {
      isChangeEventPendingRef.current = true;
    }

    // `FormControl` clears its validity on `input` and validates on `change`,
    // so this is dispatched even if the user returned to the original value.
    if (isChangeEventPendingRef.current && !hasUncommittedChange) {
      isChangeEventPendingRef.current = false;
      isDispatchingRef.current = true;
      hiddenInput.dispatchEvent(new Event('change', { bubbles: !hasConsumerStoppedPropagation }));
      isDispatchingRef.current = false;
    }
  }, [hiddenInput, value, formValue, userChange, hasUncommittedChange, autofillCount]);

  const syncAfterReset = useCallbackRef(() => {
    isChangeEventPendingRef.current = false;
    if (hiddenInput) {
      hiddenInput.value = formValue;
    }
  });
  useSyncAfterFormReset(hiddenInput, context.form, syncAfterReset);

  /**
   * We purposefully do not add the `value` attribute here to allow the value
   * to be set programmatically and bubble to any parent form `onChange` event.
   * Adding the `value` will cause React to consider the programmatic
   * dispatch a duplicate and it will get swallowed.
   *
   * We use visually hidden styles rather than `display: "none"` because the
   * browser can't focus the input to report that it's invalid otherwise.
   */
  return (
    <Primitive.input
      type="number"
      aria-hidden
      name={context.name}
      form={context.form}
      min={context.min}
      max={context.max}
      // Without a `min`, the browser validates steps relative to the default
      // value, which would reject values that the field can step to
      step={context.min === undefined ? 'any' : context.step}
      disabled={disabled}
      readOnly={readOnly}
      required={context.required}
      {...props}
      {...getRadixDataAttributes('number-field', 'hidden-input')}
      tabIndex={-1}
      ref={composedRefs}
      // The input mounts with the current value and then switches to the value
      // that a reset restores
      defaultValue={(hiddenInput ? resetValue : value) ?? ''}
      style={{ ...VISUALLY_HIDDEN_STYLES, ...props.style }}
      // The browser focuses this input when it is invalid
      onFocus={composeEventHandlers(onFocus, context.focusInput)}
      // Called when the browser autofills the field
      onChange={composeEventHandlers(onChange, (event) => {
        if (isDispatchingRef.current) {
          return;
        }
        setAutofillCount((prevAutofillCount) => prevAutofillCount + 1);
        if (disabled || readOnly) {
          return;
        }
        const { valueAsNumber } = event.currentTarget;
        context.setValue(Number.isNaN(valueAsNumber) ? null : valueAsNumber, 'autofill');
      })}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldGroup
 * -----------------------------------------------------------------------------------------------*/

const GROUP_NAME = 'NumberFieldGroup';

type NumberFieldGroupElement = React.ComponentRef<typeof Primitive.div>;
interface NumberFieldGroupProps extends PrimitiveDivProps {}

const NumberFieldGroup = /* @__PURE__ */ React.forwardRef<
  NumberFieldGroupElement,
  NumberFieldGroupProps
>(function NumberFieldGroup(props: ScopedProps<NumberFieldGroupProps>, forwardedRef) {
  const { __scopeNumberField, ...groupProps } = props;
  const context = useNumberFieldContext(GROUP_NAME, __scopeNumberField);
  return (
    <Primitive.div
      role="group"
      {...getStateAttributes(context)}
      {...groupProps}
      {...getRadixDataAttributes('number-field', 'group')}
      ref={forwardedRef}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldInput
 * -----------------------------------------------------------------------------------------------*/

const INPUT_NAME = 'NumberFieldInput';

const NATIVE_EDITING_KEYS = [
  'Backspace',
  'Delete',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
  'Enter',
  'Escape',
];

type NumberFieldInputElement = React.ComponentRef<typeof Primitive.input>;
interface NumberFieldInputProps extends Omit<
  PrimitiveInputProps,
  | 'defaultValue'
  | 'disabled'
  | 'max'
  | 'min'
  | 'name'
  | 'readOnly'
  | 'required'
  | 'step'
  | 'type'
  | 'value'
> {
  /**
   * An author-localized description of the input's role for screen reader users.
   * This is not a label for the input, which should be provided separately.
   * @defaultValue 'Number field'
   */
  'aria-roledescription'?: string | undefined;
}

const NumberFieldInput = /* @__PURE__ */ React.forwardRef<
  NumberFieldInputElement,
  NumberFieldInputProps
>(function NumberFieldInput(props: ScopedProps<NumberFieldInputProps>, forwardedRef) {
  const {
    __scopeNumberField,
    id: idProp,
    // These are set on the root. `Form.Control` passes a `name`, which would
    // submit the formatted text along with the value.
    // @ts-expect-error
    defaultValue: _defaultValue,
    // @ts-expect-error
    disabled: _disabled,
    // @ts-expect-error
    max: _max,
    // @ts-expect-error
    min: _min,
    // @ts-expect-error
    name: _name,
    // @ts-expect-error
    readOnly: _readOnly,
    // @ts-expect-error
    required: _required,
    // @ts-expect-error
    step: _step,
    // @ts-expect-error
    type: _type,
    // @ts-expect-error
    value: _value,
    ...inputProps
  } = props;
  const context = useNumberFieldContext(INPUT_NAME, __scopeNumberField);
  const {
    value,
    inputValue,
    setInputValue,
    input,
    hiddenInput,
    setCustomInputId,
    min,
    max,
    format,
    locale,
    disabled,
    readOnly,
    draftRef,
    invalidTextStrategy,
    keptTextRef,
    setValue,
    stepValue,
    commitValue,
    commitValueAfterRender,
  } = context;
  const composedRefs = useComposedRefs(forwardedRef, context.setInput);

  useLayoutEffect(() => {
    setCustomInputId(idProp);
    return () => setCustomInputId(undefined);
  }, [idProp, setCustomInputId]);

  // Setting the value moves the caret to the end, so put it back after the
  // pasted text.
  const caretPositionToRestoreRef = React.useRef<number | null>(null);
  useLayoutEffect(() => {
    const caretPosition = caretPositionToRestoreRef.current;
    if (caretPosition !== null) {
      caretPositionToRestoreRef.current = null;
      input?.setSelectionRange(caretPosition, caretPosition);
    }
  });

  function getAllowedCharacters() {
    const { characters, signedCharacters } = getLocaleDetails(locale, format);
    return context.allowNegative ? signedCharacters : characters;
  }

  return (
    <Primitive.input
      id={idProp ?? context.inputId}
      type="text"
      inputMode={context.inputMode}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      aria-roledescription="Number field"
      form={context.form}
      {...getStateAttributes(context)}
      {...inputProps}
      {...getRadixDataAttributes('number-field', 'input')}
      ref={composedRefs}
      value={inputValue}
      disabled={disabled}
      readOnly={readOnly}
      required={context.required}
      // The text can differ if this hydrates after the root, e.g. inside
      // Suspense, or if the server has different locale data than the
      // browser.
      suppressHydrationWarning
      onBlur={composeEventHandlers(props.onBlur, () => {
        if (!disabled && !readOnly) {
          finishEditing();
        }
      })}
      onInput={composeEventHandlers(props.onInput, (event) => {
        if (hiddenInput) {
          event.stopPropagation();
        }
      })}
      onChange={composeEventHandlers(props.onChange, (event) => {
        const hasConsumerStoppedPropagation = event.isPropagationStopped();
        if (hiddenInput) {
          // Only propagate the event from the hidden input, so that the form is
          // notified once and after its data is updated.
          event.stopPropagation();
        }

        // https://github.com/facebook/react/issues/9023
        if (event.nativeEvent.defaultPrevented) {
          return;
        }

        const text = event.currentTarget.value;
        if (text.trim() === '') {
          draftRef.current = { ...draftRef.current, value: null };
          setInputValue(text);
          setValue(null, 'text', {
            hasConsumerStoppedPropagation,
          });
          return;
        }

        const allowedCharacters = getAllowedCharacters();
        const isAllowed = Array.from(text).every(
          (character) =>
            isNumeral(character) ||
            MINUS_SIGN_REGEX.test(character) ||
            FORMAT_CONTROL_REGEX.test(character) ||
            allowedCharacters.includes(character),
        );
        if (!isAllowed) {
          return;
        }

        // The text is always updated so that partial input and IME composition
        // work, but the value only changes once the text can be parsed.
        const nextValue = parseNumber(text, locale, format);
        draftRef.current = { ...draftRef.current, value: nextValue };
        setInputValue(text);
        if (nextValue !== null) {
          setValue(nextValue, 'text', {
            hasConsumerStoppedPropagation,
          });
        }
      })}
      onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
        if (disabled || readOnly) {
          return;
        }

        const { key, nativeEvent } = event;
        const isStepKey = key === 'ArrowUp' || key === 'ArrowDown';
        // `isComposing` is not reliable in Safari
        // https://bugs.webkit.org/show_bug.cgi?id=165004
        const isComposing = event.which === 229;
        if (key === 'Enter' && !isComposing) {
          // Flushed so that the form is up to date by the time that the browser, or
          // a parent that handles this event, submits it.
          ReactDOM.flushSync(() => finishEditing());
          return;
        }

        if (
          isComposing ||
          event.ctrlKey ||
          event.metaKey ||
          // Alt steps by `smallStep`
          (event.altKey && !isStepKey) ||
          isNumeral(key) ||
          NATIVE_EDITING_KEYS.includes(key) ||
          isAllowedSymbol(key, event.currentTarget)
        ) {
          return;
        }

        // Shift selects the text up to the start or end instead
        let boundary: number | undefined;
        if (key === 'Home' && !event.shiftKey) {
          boundary = min;
        } else if (key === 'End' && !event.shiftKey) {
          boundary = max;
        }

        const isCharacter = key.length === 1;
        if (!isCharacter && !isStepKey && boundary === undefined) {
          return;
        }

        // Prevents characters that aren't allowed from being inserted, and the
        // caret from moving
        event.preventDefault();

        let result: ValueChangeResult;
        if (isStepKey) {
          result = stepValue({
            direction: key === 'ArrowUp' ? 1 : -1,
            event: nativeEvent,
          });
        } else if (boundary !== undefined) {
          const draft = draftRef.current;
          draftRef.current = null;
          result = setValue(boundary, 'step', { draft });
        } else {
          return;
        }

        if (result.hasChanged) {
          commitValue(result.value);
        }
      })}
      onPaste={composeEventHandlers(props.onPaste, (event) => {
        if (disabled || readOnly) {
          return;
        }

        let pastedText: string;
        try {
          pastedText = event.clipboardData?.getData('text/plain') ?? '';
        } catch {
          // The browser blocked access to the clipboard, so let it paste natively
          return;
        }

        event.preventDefault();
        const selectionStart = event.currentTarget.selectionStart ?? inputValue.length;
        const selectionEnd = event.currentTarget.selectionEnd ?? inputValue.length;
        let textBefore = inputValue.slice(0, selectionStart);
        let textAfter = inputValue.slice(selectionEnd);
        const isNumberReplaced = !DIGIT_REGEX.test(textBefore + textAfter);
        if (isNumberReplaced) {
          textBefore = removeReplacedSymbols(textBefore, pastedText, locale, format);
          textAfter = removeReplacedSymbols(textAfter, pastedText, locale, format);
        }

        const text = textBefore + pastedText + textAfter;
        const nextValue = parseNumber(text, locale, format, 'pasted');
        if (nextValue !== null) {
          draftRef.current = { ...draftRef.current, value: nextValue };
          caretPositionToRestoreRef.current = textBefore.length + pastedText.length;
          setValue(nextValue, 'text');
          setInputValue(text);
        }
      })}
    />
  );

  /**
   * Applies, formats and commits the text that is being entered, if any.
   */
  function finishEditing() {
    const draft = draftRef.current;
    draftRef.current = null;

    // The value can be more precise than its formatted text, so it's left as it
    // is unless the user edited the text.
    if (!draft) {
      const isTextKept = keptTextRef.current?.text === inputValue;
      if (!isTextKept) {
        commitValue();
      }
      return;
    }

    if (inputValue.trim() === '') {
      applyText(null, draft);
      return;
    }

    let nextValue = parseNumber(inputValue, locale, format);
    if (nextValue === null) {
      switch (invalidTextStrategy) {
        case 'restore': {
          setInputValue(formatNumber(value, locale, format));
          commitValue();
          break;
        }
        case 'keep': {
          keptTextRef.current = { text: inputValue, value };
          commitValue();
          break;
        }
        case 'clear': {
          applyText(null, draft);
          break;
        }
        default: {
          invalidTextStrategy satisfies never;
        }
      }
      return;
    }

    if (hasRoundingOptions(format)) {
      nextValue = removeFloatingPointError(nextValue, format);
    }

    if (nextValue === value || Number.isNaN(nextValue)) {
      setInputValue(formatNumber(nextValue, locale, format));
      commitValue();
      return;
    }

    applyText(nextValue, draft);
  }

  function applyText(nextValue: number | null, draft: Draft | null) {
    const result = setValue(nextValue, 'text', { draft });
    if (result.hasChanged) {
      commitValueAfterRender(result.value);
    } else {
      commitValue();
    }
  }

  function isAllowedSymbol(key: string, element: HTMLInputElement) {
    if (key.length !== 1 || !getAllowedCharacters().includes(key)) {
      return false;
    }

    const { decimal, currency, percentSign, exponentSeparator, labels, compactExponents } =
      getLocaleDetails(locale, format);
    const isSign = SIGN_REGEX.test(key);
    if (!isSign && ![decimal, currency, percentSign].includes(key)) {
      return true;
    }

    function hasSymbol(text: string) {
      return isSign ? SIGN_REGEX.test(text) : text.includes(key);
    }

    // There can only be one of these, so another one is only allowed if it
    // replaces the current one.
    const selectionStart = element.selectionStart ?? inputValue.length;
    const selectionEnd = element.selectionEnd ?? inputValue.length;
    let textBefore = inputValue.slice(0, selectionStart);
    let textAfter = inputValue.slice(selectionEnd);
    const isReplaced = hasSymbol(inputValue.slice(selectionStart, selectionEnd));
    if (isReplaced || !hasSymbol(textBefore + textAfter)) {
      return true;
    }

    // A compact label can have the same symbol as the currency, e.g. `K1.2K` in
    // Zambia. Where each one goes depends on the locale.
    if (key === currency && compactExponents.has(key)) {
      return parseNumber(textBefore + key + textAfter, locale, format) !== null;
    }

    // The exponent has its own sign, e.g. `-1.5E-3`
    if (isSign && exponentSeparator) {
      const separator = exponentSeparator.toLowerCase();
      textBefore = textBefore.toLowerCase().split(separator).pop() ?? '';
      textAfter = textAfter.toLowerCase().split(separator)[0] ?? '';
    }

    // Labels can include a sign or dot as well, e.g. `B/.1.50` in Panama
    const isInLabel = labels.some((label) => label !== key && hasSymbol(label));
    if (isInLabel && (isSign || key === decimal)) {
      if (LABEL_END_REGEX.test(textBefore)) {
        return true;
      }

      textBefore = textBefore.replace(LABEL_PUNCTUATION_GLOBAL_REGEX, '');
      textAfter = textAfter.replace(LABEL_PUNCTUATION_GLOBAL_REGEX, '');
    }
    return !hasSymbol(textBefore + textAfter);
  }
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldIncrement
 * -----------------------------------------------------------------------------------------------*/

const INCREMENT_NAME = 'NumberFieldIncrement';

type NumberFieldIncrementElement = NumberFieldStepperElement;
interface NumberFieldIncrementProps extends PrimitiveButtonProps {}

const NumberFieldIncrement = /* @__PURE__ */ React.forwardRef<
  NumberFieldIncrementElement,
  NumberFieldIncrementProps
>(function NumberFieldIncrement(props: ScopedProps<NumberFieldIncrementProps>, forwardedRef) {
  const context = useNumberFieldContext(INCREMENT_NAME, props.__scopeNumberField);
  return (
    <NumberFieldStepper
      aria-label="Increase"
      {...props}
      {...getRadixDataAttributes('number-field', 'increment')}
      ref={forwardedRef}
      direction={1}
      isAtBoundary={context.isAtMax}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldDecrement
 * -----------------------------------------------------------------------------------------------*/

const DECREMENT_NAME = 'NumberFieldDecrement';

type NumberFieldDecrementElement = NumberFieldStepperElement;
interface NumberFieldDecrementProps extends PrimitiveButtonProps {}

const NumberFieldDecrement = /* @__PURE__ */ React.forwardRef<
  NumberFieldDecrementElement,
  NumberFieldDecrementProps
>(function NumberFieldDecrement(props: ScopedProps<NumberFieldDecrementProps>, forwardedRef) {
  const context = useNumberFieldContext(DECREMENT_NAME, props.__scopeNumberField);
  return (
    <NumberFieldStepper
      aria-label="Decrease"
      {...props}
      {...getRadixDataAttributes('number-field', 'decrement')}
      ref={forwardedRef}
      direction={-1}
      isAtBoundary={context.isAtMin}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldStepper
 * -----------------------------------------------------------------------------------------------*/

const STEPPER_NAME = 'NumberFieldStepper';

type NumberFieldStepperElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface NumberFieldStepperProps extends PrimitiveButtonProps {
  direction: StepDirection;
  isAtBoundary: boolean;
}

const NumberFieldStepper = /* @__PURE__ */ React.forwardRef<
  NumberFieldStepperElement,
  NumberFieldStepperProps
>(function NumberFieldStepper(props: ScopedProps<NumberFieldStepperProps>, forwardedRef) {
  const {
    __scopeNumberField,
    direction,
    isAtBoundary,
    disabled: disabledProp = false,
    ...stepperProps
  } = props;
  const context = useNumberFieldContext(STEPPER_NAME, __scopeNumberField);
  const { readOnly, stepValue, commitValue, focusInput } = context;
  const disabled = disabledProp || context.disabled;
  // The button isn't natively disabled in these cases because the value can
  // reach a boundary while the button is pressed. Browsers don't reliably
  // dispatch events on disabled buttons, so the release could be missed.
  const isUnavailable = readOnly || isAtBoundary;

  const { shouldIgnoreClick, ...pressHandlers } = usePressAndHold({
    disabled: disabled || isUnavailable,
    onStep(event) {
      return stepValue({ direction, event }).hasChanged;
    },
    onRelease() {
      commitValue();
    },
  });

  return (
    <Primitive.button
      type="button"
      // The arrow keys do the same from the input. The buttons are still exposed
      // to assistive technology for screen readers on touch devices.
      tabIndex={-1}
      aria-controls={context.inputId}
      aria-disabled={isUnavailable || undefined}
      {...getStateAttributes({ ...context, disabled: disabled || isAtBoundary })}
      {...stepperProps}
      ref={forwardedRef}
      disabled={disabled}
      style={{ WebkitUserSelect: 'none', userSelect: 'none', ...props.style }}
      onClick={composeEventHandlers(props.onClick, (event) => {
        if (disabled || isUnavailable || shouldIgnoreClick(event)) {
          return;
        }
        const result = stepValue({ direction, event: event.nativeEvent });
        if (result.hasChanged) {
          commitValue(result.value);
        }
      })}
      onPointerDown={composeEventHandlers(props.onPointerDown, (event) => {
        if (disabled || isUnavailable) {
          // Keeps the input focused
          event.preventDefault();
          return;
        }
        if (event.button !== 0) {
          return;
        }
        // Focusing the input on touch devices would open the software keyboard
        if (!isTouchLikePointer(event.pointerType)) {
          focusInput();
        }
        pressHandlers.onPointerDown(event);
      })}
      onPointerMove={composeEventHandlers(props.onPointerMove, pressHandlers.onPointerMove)}
      onPointerUp={composeEventHandlers(props.onPointerUp, pressHandlers.onPointerUp)}
      onPointerCancel={composeEventHandlers(props.onPointerCancel, pressHandlers.onPointerCancel)}
      onTouchStart={composeEventHandlers(props.onTouchStart, pressHandlers.onTouchStart)}
      onTouchEnd={composeEventHandlers(props.onTouchEnd, pressHandlers.onTouchEnd)}
      onTouchCancel={composeEventHandlers(props.onTouchCancel, pressHandlers.onTouchCancel)}
      onMouseEnter={composeEventHandlers(props.onMouseEnter, pressHandlers.onMouseEnter)}
      onMouseLeave={composeEventHandlers(props.onMouseLeave, pressHandlers.onMouseLeave)}
      onMouseUp={composeEventHandlers(props.onMouseUp, pressHandlers.onMouseUp)}
    />
  );
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldScrubArea
 * -----------------------------------------------------------------------------------------------*/

const SCRUB_AREA_NAME = 'NumberFieldScrubArea';

interface NumberFieldScrubAreaContextValue {
  isCursorVisible: boolean;
  cursorRef: React.RefObject<HTMLSpanElement | null>;
}

const [NumberFieldScrubAreaProvider, useNumberFieldScrubAreaContext] =
  createNumberFieldContext<NumberFieldScrubAreaContextValue>(SCRUB_AREA_NAME);

type NumberFieldScrubAreaElement = React.ComponentRef<typeof Primitive.span>;
type PrimitiveSpanProps = React.ComponentPropsWithoutRef<typeof Primitive.span>;
interface NumberFieldScrubAreaProps extends PrimitiveSpanProps {
  /**
   * The axis the pointer is dragged along to change the value.
   * @defaultValue 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined;
  /**
   * Distance in pixels that the pointer must move to change the value by one
   * step. Increase this to make scrubbing less sensitive.
   * @defaultValue 2
   */
  pixelSensitivity?: number | undefined;
  /**
   * Distance in pixels that the cursor can move outside of the scrub area before
   * it wraps around to the other side. This is split between opposite edges, so
   * `100` allows 50 pixels past each one. When not provided, the cursor wraps at
   * the edges of the viewport.
   */
  teleportDistance?: number | undefined;
}

const NumberFieldScrubArea = /* @__PURE__ */ React.forwardRef<
  NumberFieldScrubAreaElement,
  NumberFieldScrubAreaProps
>(function NumberFieldScrubArea(props: ScopedProps<NumberFieldScrubAreaProps>, forwardedRef) {
  const {
    __scopeNumberField,
    orientation = 'horizontal',
    pixelSensitivity = 2,
    teleportDistance,
    ...scrubAreaProps
  } = props;
  const context = useNumberFieldContext(SCRUB_AREA_NAME, __scopeNumberField);
  const { disabled, readOnly, stepValue, commitValue, focusInput } = context;
  const setIsFieldScrubbing = context.setIsScrubbing;

  const [scrubArea, setScrubArea] = React.useState<NumberFieldScrubAreaElement | null>(null);
  const composedRefs = useComposedRefs(forwardedRef, setScrubArea);

  // A field can have several scrub areas, so each one tracks its own state
  const [isScrubbing, setIsScrubbing] = React.useState(false);
  const [isTouch, setIsTouch] = React.useState(false);
  const [isPointerLockDenied, setIsPointerLockDenied] = React.useState(false);
  const isScrubbingRef = React.useRef(false);
  const isPointerLockedRef = React.useRef(false);

  const cursorRef = React.useRef<HTMLSpanElement>(null);
  const cursorPositionRef = React.useRef({ x: 0, y: 0 });

  // The distance moved that hasn't changed the value yet
  const movedDistanceRef = React.useRef(0);

  const pointerIdRef = React.useRef<number | null>(null);
  const pointerPositionRef = React.useRef({ x: 0, y: 0 });
  const hasMovedRef = React.useRef(false);
  const pressedTargetRef = React.useRef<EventTarget | null>(null);
  const hasReceivedClickRef = React.useRef(false);
  const clickTimerRef = React.useRef(0);
  const releaseTimerRef = React.useRef(0);

  function moveCursor(cursor: HTMLSpanElement, x: number, y: number) {
    cursorPositionRef.current = { x, y };
    // The native cursor doesn't scale when the page is pinch-zoomed
    const scale = getOwnerWindow(cursor).visualViewport?.scale ?? 1;
    cursor.style.transform = `translate3d(${x}px,${y}px,0) scale(${1 / scale})`;
  }

  // Flushed so that the cursor is mounted before it's positioned
  function startScrubbing(event: PointerEvent) {
    ReactDOM.flushSync(() => {
      setIsScrubbing(true);
      setIsFieldScrubbing(true);
    });
    const cursor = cursorRef.current;
    if (cursor) {
      moveCursor(
        cursor,
        event.clientX - cursor.offsetWidth / 2,
        event.clientY - cursor.offsetHeight / 2,
      );
    }
  }

  const stopScrubbing = useCallbackRef(() => {
    window.clearTimeout(releaseTimerRef.current);
    if (isScrubbingRef.current) {
      isScrubbingRef.current = false;
      exitPointerLock(scrubArea);
      setIsScrubbing(false);
      setIsFieldScrubbing(false);
    }
  });

  async function lockPointer(event: PointerEvent) {
    let isDenied = false;
    try {
      await getOwnerDocument(scrubArea).body.requestPointerLock();
    } catch {
      isDenied = true;
    }

    if (isScrubbingRef.current) {
      setIsPointerLockDenied(isDenied);
      startScrubbing(event);
    } else {
      // The pointer was released before it was locked
      setIsPointerLockDenied(isDenied);
      exitPointerLock(scrubArea);
    }
  }

  function getMovement(event: PointerEvent) {
    // The position of a locked pointer doesn't change
    if (event.pointerType !== 'touch') {
      return { movementX: event.movementX, movementY: event.movementY };
    }

    // Chrome on Android doesn't report `movementX` and `movementY` reliably
    const previousPosition = pointerPositionRef.current;
    pointerPositionRef.current = { x: event.clientX, y: event.clientY };
    return {
      movementX: event.clientX - previousPosition.x,
      movementY: event.clientY - previousPosition.y,
    };
  }

  const handlePointerMove = useCallbackRef((event: PointerEvent) => {
    if (!isScrubbingRef.current || event.pointerId !== pointerIdRef.current) {
      return;
    }

    // Prevents text from being selected
    event.preventDefault();

    const { movementX, movementY } = getMovement(event);
    const cursor = cursorRef.current;
    if (cursor && scrubArea) {
      const bounds = getCursorBounds(scrubArea, teleportDistance);
      const { x, y } = cursorPositionRef.current;
      moveCursor(
        cursor,
        wrapPosition(Math.round(x + movementX), cursor.offsetWidth, [bounds.left, bounds.right]),
        wrapPosition(Math.round(y + movementY), cursor.offsetHeight, [bounds.top, bounds.bottom]),
      );
    }

    // The remaining distance is kept so that the value doesn't depend on how many
    // events the browser splits the movement into
    const pixelsPerStep = pixelSensitivity > 0 ? pixelSensitivity : 1;
    movedDistanceRef.current += orientation === 'vertical' ? -movementY : movementX;
    const stepCount = Math.trunc(movedDistanceRef.current / pixelsPerStep);
    if (stepCount === 0) {
      return;
    }

    movedDistanceRef.current -= stepCount * pixelsPerStep;
    hasMovedRef.current = true;
    // Flushed so that the next event steps from the new value, since several
    // can be dispatched before React renders.
    ReactDOM.flushSync(() =>
      stepValue({
        direction: stepCount > 0 ? 1 : -1,
        count: Math.abs(stepCount),
        event,
      }),
    );
  });

  const handleRelease = useCallbackRef((event: Event) => {
    stopScrubbing();
    // Text can still be edited after the scrub area is pressed without moving
    if (hasMovedRef.current) {
      commitValue();
    }

    // The browser dispatches the click on the element that locked the pointer,
    // so dispatch it on the pressed element instead. If the pointer wasn't
    // locked, that element receives the native click before the timer runs.
    const pressedTarget = pressedTargetRef.current;
    pressedTargetRef.current = null;
    if (pressedTarget && !hasMovedRef.current && event.type === 'pointerup') {
      const { MouseEvent } = getOwnerWindow(scrubArea);
      clickTimerRef.current = window.setTimeout(() => {
        if (!hasReceivedClickRef.current) {
          pressedTarget.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        }
      });
    }
  });

  const handlePointerUp = useCallbackRef((event: PointerEvent) => {
    if (!isScrubbingRef.current || event.pointerId !== pointerIdRef.current) {
      return;
    }
    if (platform.engine.gecko) {
      // Firefox doesn't unlock the pointer if it was only just locked
      window.clearTimeout(releaseTimerRef.current);
      releaseTimerRef.current = window.setTimeout(() => handleRelease(event), 20);
    } else {
      handleRelease(event);
    }
  });

  // The browser can take over a touch, in which case it's never released
  const handlePointerCancel = useCallbackRef((event: PointerEvent) => {
    if (
      isScrubbingRef.current &&
      event.pointerId === pointerIdRef.current &&
      event.pointerType === 'touch'
    ) {
      handleRelease(event);
    }
  });

  // The browser unlocks the pointer if the user presses Escape or leaves the
  // window
  const handlePointerLockChange = useCallbackRef((event: Event) => {
    if (getOwnerDocument(scrubArea).pointerLockElement) {
      isPointerLockedRef.current = true;
    } else if (isScrubbingRef.current && isPointerLockedRef.current) {
      handleRelease(event);
    }
  });

  React.useEffect(() => {
    if (!isScrubbing || !scrubArea) {
      return;
    }
    const ownerDocument = getOwnerDocument(scrubArea);
    const ownerWindow = getOwnerWindow(scrubArea);
    ownerDocument.addEventListener('pointerlockchange', handlePointerLockChange);
    ownerWindow.addEventListener('pointermove', handlePointerMove, true);
    ownerWindow.addEventListener('pointerup', handlePointerUp, true);
    ownerWindow.addEventListener('pointercancel', handlePointerCancel, true);
    return () => {
      ownerDocument.removeEventListener('pointerlockchange', handlePointerLockChange);
      ownerWindow.removeEventListener('pointermove', handlePointerMove, true);
      ownerWindow.removeEventListener('pointerup', handlePointerUp, true);
      ownerWindow.removeEventListener('pointercancel', handlePointerCancel, true);
    };
  }, [
    isScrubbing,
    scrubArea,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handlePointerLockChange,
  ]);

  // Don't leave the pointer locked if the field can't be scrubbed anymore
  React.useEffect(() => {
    if (disabled || readOnly) {
      stopScrubbing();
    }
  }, [disabled, readOnly, stopScrubbing]);
  React.useEffect(() => {
    return () => {
      window.clearTimeout(clickTimerRef.current);
      stopScrubbing();
    };
  }, [stopScrubbing]);

  // React's `onTouchStart` is passive, so it can't prevent the page from
  // scrolling
  React.useEffect(() => {
    if (!scrubArea || disabled || readOnly) {
      return;
    }
    const handleTouchStart = (event: TouchEvent) => {
      const isPinchZoom = event.touches.length > 1;
      if (!isPinchZoom) {
        event.preventDefault();
      }
    };
    scrubArea.addEventListener('touchstart', handleTouchStart, { passive: false });
    return () => scrubArea.removeEventListener('touchstart', handleTouchStart);
  }, [scrubArea, disabled, readOnly]);

  return (
    <NumberFieldScrubAreaProvider
      scope={__scopeNumberField}
      isCursorVisible={isScrubbing && !isTouch && !isPointerLockDenied && !platform.engine.webkit}
      cursorRef={cursorRef}
    >
      <Primitive.span
        role="presentation"
        data-orientation={orientation}
        {...getStateAttributes(context)}
        {...scrubAreaProps}
        {...getRadixDataAttributes('number-field', 'scrub-area')}
        ref={composedRefs}
        style={{
          // Touch browsers otherwise take over a drag to scroll the page
          touchAction: disabled || readOnly ? undefined : 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          ...props.style,
        }}
        onClickCapture={(event) => {
          props.onClickCapture?.(event);
          hasReceivedClickRef.current = true;
        }}
        onPointerDown={composeEventHandlers(props.onPointerDown, (event) => {
          if (disabled || readOnly || event.button !== 0) {
            return;
          }

          if (event.pointerType === 'mouse') {
            // Prevents the browser from moving focus away from the input
            event.preventDefault();
            focusInput();
          }

          window.clearTimeout(clickTimerRef.current);
          window.clearTimeout(releaseTimerRef.current);
          isScrubbingRef.current = true;
          // The pointer may still be unlocking from the previous drag
          isPointerLockedRef.current = false;
          pointerIdRef.current = event.pointerId;
          pointerPositionRef.current = { x: event.clientX, y: event.clientY };
          movedDistanceRef.current = 0;
          hasMovedRef.current = false;
          hasReceivedClickRef.current = false;
          pressedTargetRef.current = event.nativeEvent.composedPath()[0] ?? event.target;

          const isTouchPointer = event.pointerType === 'touch';
          setIsTouch(isTouchPointer);
          startScrubbing(event.nativeEvent);

          // Safari shifts the layout to show a message when the pointer is locked
          if (!isTouchPointer && !platform.engine.webkit) {
            lockPointer(event.nativeEvent);
          }
        })}
      />
    </NumberFieldScrubAreaProvider>
  );
});

/* -------------------------------------------------------------------------------------------------
 * NumberFieldScrubAreaCursor
 * -----------------------------------------------------------------------------------------------*/

const SCRUB_AREA_CURSOR_NAME = 'NumberFieldScrubAreaCursor';

type NumberFieldScrubAreaCursorElement = React.ComponentRef<typeof Primitive.span>;
type PortalProps = React.ComponentPropsWithoutRef<typeof PortalPrimitive>;
interface NumberFieldScrubAreaCursorProps extends PrimitiveSpanProps {
  /**
   * Specify a container element to portal the cursor into.
   */
  container?: PortalProps['container'] | undefined;
}

/**
 * `NumberFieldScrubAreaCursor` replaces the native cursor while scrubbing with a
 * mouse. Scrubbing locks the pointer so that it isn't stopped by the edges of the
 * screen, and some browsers notify the user when this happens. The cursor is not
 * rendered in Safari, where that notification shifts the layout.
 *
 * The cursor is portaled so that it isn't clipped or offset by the styles of the
 * scrub area's ancestors.
 */
const NumberFieldScrubAreaCursor = /* @__PURE__ */ React.forwardRef<
  NumberFieldScrubAreaCursorElement,
  NumberFieldScrubAreaCursorProps
>(function NumberFieldScrubAreaCursor(
  props: ScopedProps<NumberFieldScrubAreaCursorProps>,
  forwardedRef,
) {
  const { __scopeNumberField, container, ...cursorProps } = props;
  const context = useNumberFieldContext(SCRUB_AREA_CURSOR_NAME, __scopeNumberField);
  const { isCursorVisible, cursorRef } = useNumberFieldScrubAreaContext(
    SCRUB_AREA_CURSOR_NAME,
    __scopeNumberField,
  );
  const composedRefs = useComposedRefs(forwardedRef, cursorRef);

  if (!isCursorVisible) {
    return null;
  }

  return (
    <PortalPrimitive asChild container={container}>
      <Primitive.span
        role="presentation"
        {...getStateAttributes(context)}
        {...cursorProps}
        {...getRadixDataAttributes('number-field', 'scrub-area-cursor')}
        ref={composedRefs}
        style={{ position: 'fixed', top: 0, left: 0, pointerEvents: 'none', ...props.style }}
      />
    </PortalPrimitive>
  );
});

/* ---------------------------------------------------------------------------------------------- */

function getStateAttributes({
  disabled,
  readOnly,
  required,
  isScrubbing,
}: Pick<NumberFieldContextValue, 'disabled' | 'readOnly' | 'required' | 'isScrubbing'>) {
  return {
    'data-disabled': disabled ? '' : undefined,
    'data-readonly': readOnly ? '' : undefined,
    'data-required': required ? '' : undefined,
    'data-scrubbing': isScrubbing ? '' : undefined,
  };
}

/* -------------------------------------------------------------------------------------------------
 * usePressAndHold
 * -----------------------------------------------------------------------------------------------*/

const HOLD_DELAY = 400;
const HOLD_INTERVAL = 60;
const TOUCH_DELAY = 50;
const MAX_TOUCH_MOVES = 3;
const MAX_TOUCH_DISTANCE = 8;

interface PressAndHoldOptions {
  disabled: boolean;
  /**
   * Called when the button is pressed, then repeatedly while it is held.
   * Returning `false` stops it from repeating.
   */
  onStep(event: MouseEvent): boolean;
  /**
   * Called when the button is released, including after it stopped repeating.
   */
  onRelease(): void;
}

/**
 * Steps when a button is pressed and keeps stepping while it is held.
 *
 * A mouse steps as soon as the button is pressed. Touch waits to tell whether
 * the user is scrolling, so a quick tap steps from its click instead.
 *
 * Steps that React wouldn't render before the next event are flushed, so that the
 * new value is current by the time the button is released.
 */
function usePressAndHold(options: PressAndHoldOptions) {
  const { disabled } = options;
  const onStep = useCallbackRef(options.onStep);
  const onRelease = useCallbackRef(options.onRelease);

  const touchTimerRef = React.useRef(0);
  const holdTimerRef = React.useRef(0);
  const holdIntervalRef = React.useRef(0);

  const isPressedRef = React.useRef(false);
  const isTouchingRef = React.useRef(false);
  const pointerTypeRef = React.useRef('');
  const pressPositionRef = React.useRef({ x: 0, y: 0 });
  const touchMovesRef = React.useRef(0);
  const hasHeldTouchRef = React.useRef(false);

  const removeContextMenuListenerRef = React.useRef(() => {});
  const removeReleaseListenersRef = React.useRef(() => {});

  const stop = React.useCallback(() => {
    window.clearTimeout(touchTimerRef.current);
    window.clearTimeout(holdTimerRef.current);
    window.clearInterval(holdIntervalRef.current);
    removeContextMenuListenerRef.current();
    touchMovesRef.current = 0;
  }, []);

  const start = React.useCallback(
    (event: MouseEvent, ownerWindow: Window) => {
      stop();

      // A long press can open the context menu, even just outside of the button
      const handleContextMenu = (event: Event) => event.preventDefault();
      ownerWindow.addEventListener('contextmenu', handleContextMenu);
      removeContextMenuListenerRef.current = () =>
        ownerWindow.removeEventListener('contextmenu', handleContextMenu);

      // These aren't removed by `stop`, since the button is still pressed after
      // it stops repeating at a boundary.
      const handleRelease = () => {
        removeReleaseListenersRef.current();
        isPressedRef.current = false;
        stop();
        onRelease();
      };
      removeReleaseListenersRef.current();
      ownerWindow.addEventListener('pointerup', handleRelease);
      ownerWindow.addEventListener('pointercancel', handleRelease);
      removeReleaseListenersRef.current = () => {
        ownerWindow.removeEventListener('pointerup', handleRelease);
        ownerWindow.removeEventListener('pointercancel', handleRelease);
      };

      if (!onStep(event)) {
        stop();
        return;
      }

      holdTimerRef.current = window.setTimeout(() => {
        holdIntervalRef.current = window.setInterval(() => {
          if (!ReactDOM.flushSync(() => onStep(event))) {
            stop();
          }
        }, HOLD_INTERVAL);
      }, HOLD_DELAY);
    },
    [onRelease, onStep, stop],
  );

  React.useEffect(() => {
    if (disabled) {
      isPressedRef.current = false;
      isTouchingRef.current = false;
      pointerTypeRef.current = '';
      stop();
    }
  }, [disabled, stop]);

  React.useEffect(() => {
    return () => {
      stop();
      removeReleaseListenersRef.current();
    };
  }, [stop]);

  return {
    /**
     * Whether a click was already handled when the button was pressed.
     */
    shouldIgnoreClick(event: React.MouseEvent) {
      if (isTouchLikePointer(pointerTypeRef.current)) {
        return hasHeldTouchRef.current;
      }
      // Clicks from assistive technology have no `detail`
      return event.detail !== 0;
    },
    onPointerDown(event: React.PointerEvent) {
      const { nativeEvent, pointerType } = event;
      const ownerWindow = getOwnerWindow(event.currentTarget);
      pointerTypeRef.current = pointerType;
      pressPositionRef.current = { x: event.clientX, y: event.clientY };
      isPressedRef.current = true;
      hasHeldTouchRef.current = false;

      if (!isTouchLikePointer(pointerType)) {
        // Prevents the browser from moving focus away from the input
        event.preventDefault();
        start(nativeEvent, ownerWindow);
        return;
      }

      window.clearTimeout(touchTimerRef.current);
      touchTimerRef.current = window.setTimeout(() => {
        const isScrolling = touchMovesRef.current >= MAX_TOUCH_MOVES;
        touchMovesRef.current = 0;
        if (isPressedRef.current && !isScrolling) {
          hasHeldTouchRef.current = true;
          ReactDOM.flushSync(() => start(nativeEvent, ownerWindow));
        } else {
          stop();
        }
      }, TOUCH_DELAY);
    },
    onPointerMove(event: React.PointerEvent) {
      if (disabled || !isPressedRef.current || !isTouchLikePointer(event.pointerType)) {
        return;
      }
      touchMovesRef.current += 1;
      const { x, y } = pressPositionRef.current;
      if (Math.hypot(event.clientX - x, event.clientY - y) > MAX_TOUCH_DISTANCE) {
        stop();
      }
    },
    onPointerUp(event: React.PointerEvent) {
      if (isTouchLikePointer(event.pointerType)) {
        isPressedRef.current = false;
      }
    },
    // The browser can cancel a touch before it is held, e.g. to scroll
    onPointerCancel(event: React.PointerEvent) {
      if (isTouchLikePointer(event.pointerType)) {
        isPressedRef.current = false;
      }
    },
    onTouchStart() {
      isTouchingRef.current = true;
    },
    onTouchEnd() {
      isTouchingRef.current = false;
    },
    onTouchCancel() {
      isTouchingRef.current = false;
    },
    onMouseEnter(event: React.MouseEvent) {
      const isTouchPress = isTouchingRef.current || isTouchLikePointer(pointerTypeRef.current);
      if (!disabled && isPressedRef.current && !isTouchPress) {
        const ownerWindow = getOwnerWindow(event.currentTarget);
        ReactDOM.flushSync(() => start(event.nativeEvent, ownerWindow));
      }
    },
    onMouseLeave() {
      if (!isTouchingRef.current) {
        stop();
      }
    },
    // The window doesn't receive `pointerup` if its propagation is stopped
    onMouseUp() {
      if (!isTouchingRef.current) {
        stop();
      }
    },
  };
}

/**
 * Pens are treated like touch, since they also use the software keyboard.
 */
function isTouchLikePointer(pointerType: string) {
  return pointerType === 'touch' || pointerType === 'pen';
}

/* -------------------------------------------------------------------------------------------------
 * Scrubbing
 * -----------------------------------------------------------------------------------------------*/

function exitPointerLock(element: Element | null) {
  try {
    getOwnerDocument(element).exitPointerLock();
  } catch {
    // Not supported
  }
}

function getCursorBounds(scrubArea: HTMLElement, teleportDistance: number | undefined) {
  if (teleportDistance !== undefined) {
    const rect = scrubArea.getBoundingClientRect();
    return {
      left: rect.left - teleportDistance / 2,
      right: rect.right + teleportDistance / 2,
      top: rect.top - teleportDistance / 2,
      bottom: rect.bottom + teleportDistance / 2,
    };
  }

  const { visualViewport } = getOwnerWindow(scrubArea);
  if (visualViewport) {
    const { offsetLeft, offsetTop, width, height } = visualViewport;
    return {
      left: offsetLeft,
      right: offsetLeft + width,
      top: offsetTop,
      bottom: offsetTop + height,
    };
  }

  const { clientWidth, clientHeight } = getOwnerDocument(scrubArea).documentElement;
  return { left: 0, right: clientWidth, top: 0, bottom: clientHeight };
}

/**
 * Moves the cursor to the other side once its center is out of bounds.
 */
function wrapPosition(position: number, size: number, [start, end]: [number, number]) {
  const center = position + size / 2;
  if (center < start) {
    return end - size / 2;
  }
  if (center > end) {
    return start - size / 2;
  }
  return position;
}

/* -------------------------------------------------------------------------------------------------
 * Formatting
 * -----------------------------------------------------------------------------------------------*/

// Creating a formatter is slow, and parsing needs several of them on each keystroke
const formatterCache = /* @__PURE__ */ new Map<string, Intl.NumberFormat>();

function getFormatter(
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
) {
  const cacheKey = JSON.stringify([String(locale ?? ''), options]);
  let formatter = formatterCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    formatterCache.set(cacheKey, formatter);
  }
  return formatter;
}

function formatNumber(
  value: number | null,
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
) {
  return value === null ? '' : getFormatter(locale, options).format(value);
}

/* -------------------------------------------------------------------------------------------------
 * Parsing
 * -----------------------------------------------------------------------------------------------*/

const MINUS_SIGNS = '-−－‒–—﹣';
const PLUS_SIGNS = '+＋﹢';
const PERCENT_SIGNS = '%٪％﹪';
const PERMILLE_SIGNS = '‰؉';
// Both forms of zero come first, so a digit is its index minus one
const HAN_NUMERALS = '零〇一二三四五六七八九';

const MINUS_SIGN_REGEX = /[-−－‒–—﹣]/;
const MINUS_SIGN_GLOBAL_REGEX = /[-−－‒–—﹣]/g;
const PLUS_SIGN_GLOBAL_REGEX = /[+＋﹢]/g;
const SIGN_REGEX = /[-−－‒–—﹣+＋﹢]/;
const PERCENT_REGEX = /[%٪％﹪]/;
const PERMILLE_REGEX = /[‰؉]/;
const NUMERAL_REGEX = /[0-9٠-٩۰-۹０-９零〇一二三四五六七八九]/;
const ARABIC_NUMERAL_REGEX = /[٠-٩۰-۹]/;
const HAN_NUMERAL_REGEX = /[零〇一二三四五六七八九]/;
// Includes the digits of locales that aren't listed above
const DIGIT_REGEX = /[\p{Nd}零〇一二三四五六七八九]/u;
const SPACE_REGEX = /\p{Zs}/u;
const APOSTROPHE_REGEX = /['’]/;
// Invisible characters that some locales add around signs, such as the
// left-to-right mark
const FORMAT_CONTROL_REGEX = /\p{Cf}/u;
const FORMAT_CONTROL_GLOBAL_REGEX = /\p{Cf}/gu;
// Punctuation in a label follows a letter, or a slash in `B/.`
const LABEL_END_REGEX = /[\p{L}\p{M}/]$/u;
const LABEL_PUNCTUATION_GLOBAL_REGEX = /[\p{L}\p{M}/][-−－‒–—﹣+＋﹢.,٫]/gu;
const COMPLETE_NUMBER_REGEX = /^(\d+|\d*\.\d+)(e[+-]?\d+)?$/i;

function isNumeral(character: string) {
  return NUMERAL_REGEX.test(character);
}

// The first two find the separators in locales that only group large numbers or
// that abbreviate millions. The rest find the plural forms of units and
// currency names.
const SAMPLE_NUMBERS = [
  1111111.1, 11111.1, 0, 1, 2, 3, 5, 6, 7, 11, 21, 100, 0.02, 1.01, 1.5, 1.49, 1e6,
];
// Has every digit once, in descending order, and a fraction
const DIGITS_SAMPLE_NUMBER = 9876543210.1;
// These find the plural forms of compact suffixes, and are short enough to not
// be rounded by them.
const COMPACT_SAMPLE_COEFFICIENTS = [1, 2, 3, 5, 6, 7, 11, 21, 100, 1.1, 1.2, 1.5];
const MAX_COMPACT_SAMPLE_EXPONENT = 14;

/**
 * Finds the labels that compact notation uses, such as `K`, and the power of 10
 * that each one stands for. This is `null` for labels with several meanings.
 */
function readCompactExponents(
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
) {
  const exponents = new Map<string, number | null>();
  if (options?.notation !== 'compact') {
    return exponents;
  }

  // Leaves out the options that round the samples. Percentages are formatted as
  // decimals since they'd be multiplied by 100.
  const { style, currency, currencyDisplay, unit, unitDisplay, compactDisplay } = options;
  const formatter = getFormatter(locale, {
    style: style === 'percent' ? 'decimal' : style,
    currency,
    currencyDisplay,
    unit,
    unitDisplay,
    notation: 'compact',
    compactDisplay,
    numberingSystem: 'latn',
    useGrouping: false,
  });

  for (let sampleExponent = 3; sampleExponent <= MAX_COMPACT_SAMPLE_EXPONENT; sampleExponent++) {
    for (const coefficient of COMPACT_SAMPLE_COEFFICIENTS) {
      const sample = shiftDecimal(coefficient, sampleExponent);
      const labels: string[] = [];
      let displayedNumber = '';
      for (const { type, value } of formatter.formatToParts(sample)) {
        if (type === 'compact') {
          labels.push(value.replace(FORMAT_CONTROL_GLOBAL_REGEX, ''));
        } else if (type === 'integer' || type === 'fraction') {
          displayedNumber += value;
        } else if (type === 'decimal') {
          displayedNumber += '.';
        }
      }

      // Burmese combines labels, which are also used separately
      const [label] = labels;
      if (label === undefined || labels.length > 1) {
        continue;
      }
      // There is no number if the label includes it, e.g. `mille` in French
      const exponent = Math.round(Math.log10(sample / Number(displayedNumber || 1)));
      const isAmbiguous = exponents.has(label) && exponents.get(label) !== exponent;
      exponents.set(label, isAmbiguous ? null : exponent);
    }
  }
  return exponents;
}

/**
 * Finds the symbols a format uses by formatting sample numbers.
 */
function readLocaleDetails(
  formatter: Intl.NumberFormat,
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
) {
  const symbols: Partial<Record<Intl.NumberFormatPartTypes, string>> = {};
  const labels = new Set<string>();
  const groups = new Set<string>();
  const decimals = new Set<string>();
  const digits: string[] = [];
  let characters = '.,．，٫٬' + PLUS_SIGNS;

  function readParts(source: Intl.NumberFormat, sample: number, shouldReadDigits = false) {
    let integer = '';
    for (const { type, value } of source.formatToParts(sample)) {
      symbols[type] ??= value;

      if (type === 'decimal') {
        decimals.add(value);
      } else if (type === 'group') {
        groups.add(value);
      } else if (
        type === 'currency' ||
        type === 'unit' ||
        (type === 'literal' && /\p{L}/u.test(value))
      ) {
        labels.add(value.replace(FORMAT_CONTROL_GLOBAL_REGEX, ''));
      } else if (type === 'integer' && shouldReadDigits) {
        integer += value;
      }

      if (type === 'group' && APOSTROPHE_REGEX.test(value)) {
        characters += "'’";
      } else if (type !== 'compact') {
        characters += value;
      }
    }
    if (shouldReadDigits) {
      digits.unshift(...Array.from(integer).reverse());
    }
  }

  for (const sample of SAMPLE_NUMBERS) {
    readParts(formatter, sample);
  }
  const displayGroup = symbols.group;

  // Grouped and fractional numbers can be entered even if the format doesn't
  // display them. Currencies can have their own separators, so those come first.
  if (options?.style === 'currency') {
    const { style, currency, currencyDisplay, numberingSystem } = options;
    const currencyFormatter = getFormatter(locale, {
      style,
      currency,
      currencyDisplay,
      numberingSystem,
      minimumFractionDigits: 1,
      useGrouping: true,
    });
    readParts(currencyFormatter, DIGITS_SAMPLE_NUMBER);
  }
  if (options?.numberingSystem) {
    const { numberingSystem } = options;
    const numberingSystemFormatter = getFormatter(locale, { numberingSystem, useGrouping: true });
    readParts(numberingSystemFormatter, DIGITS_SAMPLE_NUMBER, true);
  }
  readParts(getFormatter(locale, { useGrouping: true }), DIGITS_SAMPLE_NUMBER, true);

  // Compact labels can be entered in another case, unless that could be part of
  // a different label.
  const compactExponents = readCompactExponents(locale, options);
  const displayedLabels = [...labels, ...compactExponents.keys()];
  for (const [label, exponent] of Array.from(compactExponents)) {
    for (const variant of [label.toLowerCase(), label.toUpperCase()]) {
      if (!displayedLabels.some((displayedLabel) => displayedLabel.includes(variant))) {
        compactExponents.set(variant, exponent);
      }
    }
  }
  characters += Array.from(compactExponents.keys()).join('');
  characters += symbols.exponentSeparator?.toLowerCase() ?? '';

  const sampleParts = formatter.formatToParts(1).map(({ type }) => type);
  const currencyIndex = sampleParts.indexOf('currency');

  if (SPACE_REGEX.test(characters)) {
    characters += ' ';
  }
  const unit = options?.style === 'unit' ? options.unit : undefined;
  if (options?.style === 'percent' || unit === 'percent') {
    characters += PERCENT_SIGNS;
  }
  if (options?.style === 'percent' || unit === 'permille') {
    characters += PERMILLE_SIGNS;
  }
  // Exponents and labels can include a minus sign
  if (MINUS_SIGN_REGEX.test(characters)) {
    characters += MINUS_SIGNS;
  }

  return {
    decimal: symbols.decimal ?? '.',
    currency: symbols.currency,
    percentSign: symbols.percentSign,
    exponentSeparator: symbols.exponentSeparator,
    /**
     * The group separator that the format displays, if any.
     */
    displayGroup,
    groups,
    decimals: Array.from(decimals),
    /**
     * The digits from 0 to 9 in each numeral system that the format uses.
     */
    digits,
    /**
     * Units, currencies and compact labels. The longest come first, so that `g`
     * isn't removed from `grams`.
     */
    labels: Array.from(new Set([...labels, ...compactExponents.keys()])).sort(
      (a, b) => b.length - a.length,
    ),
    compactExponents,
    /**
     * Whether a label is a unit or currency, which can also be a compact label.
     */
    isUnitLabel: (label: string) => labels.has(label),
    isCurrencyFirst: currencyIndex !== -1 && currencyIndex < sampleParts.indexOf('integer'),
    /**
     * The characters that can be entered, other than digits.
     */
    characters,
    signedCharacters:
      characters + MINUS_SIGNS + (options?.currencySign === 'accounting' ? '()' : ''),
  };
}

const localeDetailsCache = /* @__PURE__ */ new WeakMap<
  Intl.NumberFormat,
  ReturnType<typeof readLocaleDetails>
>();

function getLocaleDetails(
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
) {
  const formatter = getFormatter(locale, options);
  let localeDetails = localeDetailsCache.get(formatter);
  if (!localeDetails) {
    localeDetails = readLocaleDetails(formatter, locale, options);
    localeDetailsCache.set(formatter, localeDetails);
  }
  return localeDetails;
}

/**
 * Parses text that was formatted or that is being entered by the user. Returns
 * `null` if it isn't a number.
 *
 * Typed text can end with other characters, since part of a label is left while
 * the user deletes it. Pasted text can't, because it could be something else
 * that starts with a number, such as a date or an amount in another unit.
 */
function parseNumber(
  formattedText: string,
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
  source: 'typed' | 'pasted' = 'typed',
): number | null {
  let text = formattedText.replace(FORMAT_CONTROL_GLOBAL_REGEX, '').trim();

  let parseLocale = locale;
  if (parseLocale === undefined) {
    if (ARABIC_NUMERAL_REGEX.test(text)) {
      parseLocale = 'ar';
    } else if (HAN_NUMERAL_REGEX.test(text)) {
      parseLocale = 'zh';
    }
  }
  const {
    decimal,
    displayGroup,
    groups,
    decimals,
    digits,
    labels,
    compactExponents,
    isUnitLabel,
    isCurrencyFirst,
    exponentSeparator,
  } = getLocaleDetails(parseLocale, options);

  text = text.replace(MINUS_SIGN_GLOBAL_REGEX, '-').replace(PLUS_SIGN_GLOBAL_REGEX, '+');

  // Labels are removed first because they can contain punctuation. A currency
  // can also be the decimal separator, such as `12$50` in Cape Verde.
  const textWithLabels = text;
  let compactExponent = 0;
  for (const label of labels) {
    if (label === decimal || !text.includes(label)) {
      continue;
    }

    const labelExponent = compactExponents.get(label);
    if (labelExponent === undefined) {
      // A label that is repeated can be a different one, e.g. `mm` in meters
      text = source === 'pasted' ? text.replace(label, '') : text.replaceAll(label, '');
      continue;
    }

    // A currency can have the same symbol, e.g. `K1.2K` in Zambia
    if (isUnitLabel(label)) {
      const isBeforeNumber = !DIGIT_REGEX.test(text.slice(0, text.indexOf(label)));
      if (isBeforeNumber || !isCurrencyFirst) {
        text = text.replace(label, '');
      }
      if (!text.includes(label)) {
        continue;
      }
    }

    const [textBefore = '', textAfter = '', ...rest] = text.split(label);
    const isWithinNumber = DIGIT_REGEX.test(textBefore) && DIGIT_REGEX.test(textAfter);
    // The currency is already removed, so this would be a second one
    const isRepeatedCurrency = isUnitLabel(label) && !DIGIT_REGEX.test(textBefore);
    if (labelExponent === null || isWithinNumber || isRepeatedCurrency || rest.length > 0) {
      return null;
    }
    text = textBefore + textAfter;
    // Labels can be combined, e.g. to thousands of ten millions in Burmese
    compactExponent += labelExponent;
  }

  const isPercent = PERCENT_REGEX.test(text);
  const isPermille = PERMILLE_REGEX.test(text);
  // Whether the text has parts that only this format would display, which means
  // that its punctuation is likely to be from this format as well.
  let isDisplayText = text !== textWithLabels || isPercent || isPermille;
  text = text.replace(/[%٪％﹪‰؉]/g, '');

  if (Array.from(text).some((character) => digits.indexOf(character) >= 10)) {
    isDisplayText = true;
  }
  text = toAsciiDigits(text, digits);

  // The rest could be a compact label that is incomplete or from another
  // locale, so the number alone could have the wrong magnitude.
  if (options?.notation === 'compact' && /\p{L}/u.test(text)) {
    return null;
  }

  if (exponentSeparator) {
    // This can include digits, e.g. `×۱۰^` in Persian
    text = text.replaceAll(toAsciiDigits(exponentSeparator, digits), 'e');
  }

  if (options?.currencySign === 'accounting') {
    // The closing parenthesis may not have been entered yet
    text = text.replace(/^\s*\(/, '-').replace(/\)\s*$/, '');
  }

  // The sign can be at either end. A trailing one that follows a letter belongs
  // to a partial label (`US-`) or exponent (`1.3e-`) instead.
  let isNegative = false;
  text = text.replace(/^\s*[+-]\s*|[+-]\s*$/g, (sign, offset: number) => {
    if (/[\p{L}\p{M}]$/u.test(text.slice(0, offset))) {
      return sign;
    }
    isNegative ||= sign.includes('-');
    return '';
  });

  // Text grouped with spaces can have another locale's decimal separator, e.g.
  // `1 234,56` in English. It has to be replaced before groups are removed.
  text = text
    .replace(/(\d\p{Zs}+\d+)[.,](?=\d+(?![\d.,]))/u, (_match, integer) => integer + decimal)
    .replace(/(\d)\p{Zs}+(?=\d)/gu, '$1');

  // The separator that is certain to be a group because of where it is, even if
  // it could also be a decimal in another locale.
  let knownGroup: string | undefined;
  if (isDisplayText) {
    const firstSeparator = /^\s*\d+(\D+)/.exec(text)?.[1];
    knownGroup =
      displayGroup && firstSeparator === displayGroup
        ? // This group may be incomplete because the user is editing it
          displayGroup
        : /^\s*[1-9]\d{0,2}(\D+)\d{3}(?!\d)/.exec(text)?.[1];
  }

  const textWithGroups = text;
  const lastDecimalIndex = Math.max(...decimals.map((mark) => textWithGroups.lastIndexOf(mark)));
  for (const group of groups) {
    const index = textWithGroups.indexOf(group);
    const isOnlyOne = index !== -1 && index === textWithGroups.lastIndexOf(group);
    // A single dot after the last decimal separator is the actual decimal, e.g.
    // `1,234.56` in German, unless the format displays dots as groups.
    const isAfterDecimal = lastDecimalIndex < index && group === '.' && group !== displayGroup;
    const isDecimal =
      isOnlyOne &&
      (index === lastDecimalIndex || isAfterDecimal) &&
      (group === decimal || group !== knownGroup);

    if (isDecimal) {
      if (lastDecimalIndex >= 0 && index > lastDecimalIndex) {
        // Keep the decimal of `100,000.` so that the comma is read as a group
        text = text.replace(/(,\d{3})\.\s*$/, '$1.0');
      }
      continue;
    }

    if (SPACE_REGEX.test(group)) {
      text = text.replace(/\p{Zs}/gu, '');
    } else if (APOSTROPHE_REGEX.test(group)) {
      text = text.replace(/['’]/g, '');
    } else {
      text = text.replaceAll(group, '');
    }
  }

  for (const mark of decimals) {
    text = text.replaceAll(mark, '.');
  }

  if (text.includes('∞')) {
    return null;
  }

  text = text
    .replace(/[．٫]/g, '.')
    .replace(/[，٬]/g, '')
    // Dots that aren't followed by a digit are from a partial label
    .replace(/\.(?!\d)/g, '')
    .trim()
    // Only the last dot can be the decimal
    .replace(/\.(?=[^.]*\.)/g, '');

  if (source === 'pasted' && !COMPLETE_NUMBER_REGEX.test(text)) {
    return null;
  }

  let value = shiftDecimal(parseFloat((isNegative ? '-' : '') + text), compactExponent);
  const isPercentUnit = options?.style === 'unit' && options.unit === 'percent';
  if (isPermille) {
    value = shiftDecimal(value, -3);
  } else if (!isPercentUnit && (isPercent || options?.style === 'percent')) {
    value = shiftDecimal(value, -2);
  }
  return Number.isFinite(value) ? value : null;
}

/**
 * Removes the sign and labels that were next to a number, if the text that is
 * pasted over that number has its own. Otherwise pasting `$12` over the digits of
 * `$5` would repeat the currency.
 */
function removeReplacedSymbols(
  text: string,
  pastedText: string,
  locale: Intl.LocalesArgument | undefined,
  options: Intl.NumberFormatOptions | undefined,
) {
  const { labels, compactExponents, isUnitLabel } = getLocaleDetails(locale, options);
  const originalText = text.replace(FORMAT_CONTROL_GLOBAL_REGEX, '');
  let remainingText = originalText;
  let pastedNumber = pastedText.replace(FORMAT_CONTROL_GLOBAL_REGEX, '');

  const pastedLabels = labels.filter((label) => pastedNumber.includes(label));
  const hasUnit = pastedLabels.some((label) => isUnitLabel(label));
  // An amount with a unit or currency is complete, so `$3` doesn't become `$3K`
  const hasMagnitude = hasUnit || pastedLabels.some((label) => compactExponents.has(label));
  for (const label of labels) {
    if ((hasUnit && isUnitLabel(label)) || (hasMagnitude && compactExponents.has(label))) {
      remainingText = remainingText.replaceAll(label, '');
    }
    // Labels can include a minus sign
    pastedNumber = pastedNumber.replaceAll(label, '');
  }

  if (PERCENT_REGEX.test(pastedNumber) || PERMILLE_REGEX.test(pastedNumber)) {
    remainingText = remainingText.replace(/[%٪％﹪‰؉]/g, '');
  }
  // Negative numbers are in parentheses in accounting formats
  if (/^\s*[-−－‒–—﹣+＋﹢(]|[-−－‒–—﹣+＋﹢)]\s*$/.test(pastedNumber)) {
    remainingText = remainingText.replace(/[-−－‒–—﹣+＋﹢()]/g, '');
  }
  return remainingText === originalText ? text : remainingText.trim();
}

function toAsciiDigits(text: string, localeDigits: string[]) {
  return text.replace(/[\p{Nd}零〇一二三四五六七八九]/gu, (character) => {
    const localeIndex = localeDigits.indexOf(character);
    if (localeIndex !== -1) {
      return String(localeIndex % 10);
    }
    const hanIndex = HAN_NUMERALS.indexOf(character);
    if (hanIndex !== -1) {
      return String(Math.max(hanIndex - 1, 0));
    }
    // The other numerals all start at a multiple of 16
    return isNumeral(character) ? String(character.charCodeAt(0) % 16) : character;
  });
}

/* -------------------------------------------------------------------------------------------------
 * Stepping and rounding
 * -----------------------------------------------------------------------------------------------*/

// How far from a step a value can be to still count as on it, relative to the step
const STEP_TOLERANCE = 1e-10;
// The most that removing floating-point error can change a value by
const MAX_FLOATING_POINT_ERROR = 1e-10;

interface ValueStep {
  /**
   * The amount to step by, which is negative when stepping down.
   */
  size: number;
  /**
   * How many steps to move by. This is fractional when scrubbing on displays
   * that report fractional movement.
   */
  count: number;
  /**
   * Whether to snap to the nearest step rather than in the step's direction.
   */
  shouldSnapToNearest: boolean;
}

interface ValidValueOptions {
  min: number;
  max: number;
  shouldClamp: boolean;
  /**
   * The value that steps are counted from when they snap.
   */
  snapOrigin: number | undefined;
  format: Intl.NumberFormatOptions | undefined;
  step?: ValueStep | undefined;
}

/**
 * Applies a step to a value, if any, then clamps and rounds it.
 */
function getValidValue(value: number | null, options: ValidValueOptions): number | null {
  if (value === null) {
    return null;
  }

  const { min, max, shouldClamp, snapOrigin, format, step } = options;
  const hasExplicitRounding = hasRoundingOptions(format);
  const steppedValue = step ? value + step.size * step.count : value;
  const isWholeStep = step !== undefined && Number.isInteger(step.count);
  const exactValue = isWholeStep && step.size !== 0 ? stepExactly(value, step, snapOrigin) : null;

  let nextValue = steppedValue;
  if (exactValue !== null) {
    nextValue = exactValue;
  } else if (step && step.size !== 0 && snapOrigin !== undefined) {
    const distance = steppedValue - snapOrigin + step.size * STEP_TOLERANCE;
    nextValue = snapOrigin + snapDistance(distance, step.size, step.shouldSnapToNearest);
  }

  // Clamped before rounding as well, since `min` and `max` can be more precise
  // than the format.
  if (shouldClamp) {
    nextValue = clamp(nextValue, [min, max]);
  }

  // Only inexact steps add floating-point error. Rounding in other cases could
  // remove digits that are part of the value.
  if ((!step || exactValue !== null) && !hasExplicitRounding) {
    return nextValue;
  }
  nextValue = removeFloatingPointError(nextValue, format);

  // Snapping and rounding can undo the step when the value is too large to be
  // represented precisely.
  if (
    isWholeStep &&
    !hasExplicitRounding &&
    Math.sign(nextValue - value) !== Math.sign(steppedValue - value)
  ) {
    nextValue = steppedValue;
  }

  return shouldClamp ? clamp(nextValue, [min, max]) : nextValue;
}

/**
 * Steps without floating-point error by scaling the operands to integers.
 * Returns `null` if they are too large for that.
 */
function stepExactly(value: number, step: ValueStep, snapOrigin: number | undefined) {
  const shouldSnap = snapOrigin !== undefined;
  const stepPrecision = getDecimalCount(step.size);
  const origin = cleanStepOperand(snapOrigin ?? 0, step.size, stepPrecision);
  const gridPrecision = Math.max(stepPrecision, getDecimalCount(origin));
  const startValue = cleanStepOperand(
    value,
    step.size,
    gridPrecision,
    shouldSnap && !step.shouldSnapToNearest,
  );
  const precision = Math.max(getDecimalCount(startValue), gridPrecision);

  const scaledStart = shiftDecimal(startValue, precision);
  const scaledStep = shiftDecimal(step.size, precision);
  const scaledOrigin = shiftDecimal(origin, precision);
  const scaledDelta = step.count * scaledStep;
  let result = scaledStart + scaledDelta;
  const operands = [scaledStart, scaledStep, scaledOrigin, scaledDelta, result];
  if (!operands.every(Number.isSafeInteger)) {
    return null;
  }

  if (shouldSnap) {
    // The distance between two safe integers may not be safe, so compare where
    // they are within a step instead.
    const size = Math.abs(scaledStep);
    const distance = getPositiveRemainder(result, size) - getPositiveRemainder(scaledOrigin, size);
    result += snapDistance(distance, scaledStep, step.shouldSnapToNearest) - distance;
  }

  return Number.isSafeInteger(result) ? shiftDecimal(result, -precision) : null;
}

/**
 * Removes floating-point error from a number that is more precise than the
 * steps, such as `0.7000000000000001` from `7 * 0.1`.
 */
function cleanStepOperand(
  value: number,
  stepSize: number,
  precision: number,
  shouldRoundToPrecision = false,
) {
  if (getDecimalCount(value) <= precision) {
    return value;
  }

  const tolerance = Math.abs(stepSize) * STEP_TOLERANCE;
  if (shouldRoundToPrecision) {
    // Subtracting similar numbers can leave a larger error than usual
    const roundedValue = shiftDecimal(Math.round(shiftDecimal(value, precision)), -precision);
    return roundWithinTolerance(value, roundedValue, tolerance);
  }
  return roundWithinTolerance(
    value,
    Number(value.toPrecision(15)),
    Math.min(Number.EPSILON * Math.abs(value), tolerance),
  );
}

/**
 * Dividing by the signed step rounds down when stepping up and up when stepping
 * down.
 */
function snapDistance(distance: number, stepSize: number, shouldSnapToNearest: boolean) {
  const steps = distance / stepSize;
  return (shouldSnapToNearest ? Math.round(steps) : Math.floor(steps)) * stepSize;
}

function getPositiveRemainder(value: number, size: number) {
  const remainder = value % size;
  return remainder < 0 ? remainder + size : remainder;
}

function roundWithinTolerance(value: number, roundedValue: number, tolerance: number) {
  const maxError = Math.min(tolerance, MAX_FLOATING_POINT_ERROR);
  return Math.abs(roundedValue - value) <= maxError ? roundedValue : value;
}

function hasRoundingOptions(
  format: Intl.NumberFormatOptions | undefined,
): format is Intl.NumberFormatOptions {
  return (
    format?.maximumFractionDigits != null ||
    format?.minimumFractionDigits != null ||
    format?.maximumSignificantDigits != null ||
    format?.minimumSignificantDigits != null ||
    format?.roundingIncrement != null ||
    format?.roundingMode != null ||
    format?.roundingPriority != null
  );
}

/**
 * Rounds a value as the format does if it has rounding options. Otherwise only
 * floating-point error is removed.
 */
function removeFloatingPointError(value: number, format: Intl.NumberFormatOptions | undefined) {
  if (!Number.isFinite(value)) {
    return value;
  }

  if (!hasRoundingOptions(format)) {
    const tolerance = Number.EPSILON * Math.max(1, Math.abs(value));
    return roundWithinTolerance(value, Number(value.toPrecision(15)), tolerance);
  }

  // Round by formatting the value, without the options that only affect how it
  // is displayed.
  const formatter = getFormatter('en-US', {
    ...format,
    signDisplay: 'auto',
    currencySign: 'standard',
    notation: format.notation === 'compact' ? 'standard' : format.notation,
    useGrouping: false,
  });
  const roundedText = formatter.format(value);
  const roundedValue = parseNumber(roundedText, 'en-US', format);
  return roundedValue !== null && formatter.format(roundedValue) === roundedText
    ? roundedValue
    : value;
}

/**
 * Multiplies by a power of 10 without floating-point error.
 */
function shiftDecimal(value: number, places: number) {
  if (places === 0) {
    return value;
  }
  const [coefficient, exponent = '0'] = String(value).split('e');
  return Number(`${coefficient}e${Number(exponent) + places}`);
}

export {
  createNumberFieldScope,
  //
  NumberField,
  NumberFieldHiddenInput,
  NumberFieldGroup,
  NumberFieldInput,
  NumberFieldIncrement,
  NumberFieldDecrement,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
  //
  NumberField as Root,
  NumberFieldHiddenInput as HiddenInput,
  NumberFieldGroup as Group,
  NumberFieldInput as Input,
  NumberFieldIncrement as Increment,
  NumberFieldDecrement as Decrement,
  NumberFieldScrubArea as ScrubArea,
  NumberFieldScrubAreaCursor as ScrubAreaCursor,
};
export type {
  NumberFieldProps,
  NumberFieldHiddenInputProps,
  NumberFieldGroupProps,
  NumberFieldInputProps,
  NumberFieldIncrementProps,
  NumberFieldDecrementProps,
  NumberFieldScrubAreaProps,
  NumberFieldScrubAreaCursorProps,
};
