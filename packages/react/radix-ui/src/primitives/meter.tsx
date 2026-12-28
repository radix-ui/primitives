/**
 * Adapted from BaseUI
 * MIT License, Copyright (c) 2019 Material-UI SAS.
 * https://github.com/mui/base-ui/tree/master/packages/react/src/meter
 */

import * as React from 'react';
import { createContext, createContextScope } from '@radix-ui/react-context';
import { Primitive } from '@radix-ui/react-primitive';
import { useIsHydrated } from '@radix-ui/react-use-is-hydrated';
import { clamp, valueToPercent } from '@radix-ui/utils/math';
import { formatRangeValue, isValueInRange, resolveRange } from '@radix-ui/utils/range';
import { useId } from '@radix-ui/utils/react/use-id';
import { useLabelId } from '@radix-ui/utils/react/use-label-id';
import type { Scope } from '@radix-ui/react-context';
import { getRadixDataAttributes } from '@radix-ui/utils/dom';

/* -------------------------------------------------------------------------------------------------
 * Meter
 * -----------------------------------------------------------------------------------------------*/

const METER_NAME = 'Meter';

type ScopedProps<P> = P & { __scopeMeter?: Scope | undefined };
const [createMeterContext, createMeterScope] = createContextScope(METER_NAME);

interface MeterContextValue {
  value: number | null;
  min: number;
  max: number;
  format: Intl.NumberFormatOptions | undefined;
  locale: Intl.LocalesArgument | undefined;
  labelId: string | undefined;
  setLabelId: React.Dispatch<React.SetStateAction<string | undefined>>;
}

const [MeterProvider, useMeterContext] = createMeterContext<MeterContextValue>(METER_NAME);

type MeterElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface MeterProps extends PrimitiveDivProps {
  /**
   * The current value. Must be between `min` and `max`.
   */
  value: number;
  /**
   * The minimum value.
   * @defaultValue 0
   */
  min?: number | undefined;
  /**
   * The maximum value.
   * @defaultValue 100
   */
  max?: number | undefined;
  /**
   * Options to format the value. Formatted as a percentage of the range by
   * default.
   */
  format?: Intl.NumberFormatOptions | undefined;
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value. When only
   * `format` is set, this defaults to the user's runtime locale, and to `en-US`
   * when server rendering until hydration.
   */
  locale?: Intl.LocalesArgument | undefined;
  /**
   * A function that returns a string value that provides a human-readable text
   * alternative for `aria-valuenow`, the current value of the meter. Called with
   * an empty string and `null` if the value is invalid.
   */
  getAriaValueText?:
    | {
        bivarianceHack(formattedValue: string, value: number | null): string;
      }['bivarianceHack']
    | undefined;
}

const Meter = /* @__PURE__ */ React.forwardRef<MeterElement, MeterProps>(function Meter(
  props: ScopedProps<MeterProps>,
  forwardedRef,
) {
  const {
    __scopeMeter,
    value: valueProp,
    min: minProp,
    max: maxProp,
    format,
    locale,
    getAriaValueText,
    ...meterProps
  } = props;

  const [labelId, setLabelId] = React.useState<string | undefined>(undefined);

  const { min, max } = resolveRange(minProp, maxProp, METER_NAME);
  const value = isValueInRange(valueProp, min, max) ? valueProp : null;
  if (value === null) {
    console.error(getInvalidValueError(`${valueProp}`, min, max));
  }

  // `role="meter"` requires `aria-valuenow`, so an invalid value falls back to
  // the nearest one in range, or to `min` if it isn't a number.
  const clampedValue = clamp(valueProp, [min, max]);
  const ariaValueNow = Number.isNaN(clampedValue) ? min : clampedValue;

  const formattedValue = useFormattedValue({ value, min, max, format, locale });
  const ariaValueText = getAriaValueText
    ? getAriaValueText(formattedValue ?? '', value)
    : (formattedValue ?? 'indeterminate');

  return (
    <MeterProvider
      scope={__scopeMeter}
      value={value}
      min={min}
      max={max}
      format={format}
      locale={locale}
      labelId={labelId}
      setLabelId={setLabelId}
    >
      <Primitive.div
        aria-labelledby={labelId}
        aria-valuemax={max}
        aria-valuemin={min}
        aria-valuenow={ariaValueNow}
        aria-valuetext={ariaValueText}
        role="meter"
        data-value={value ?? undefined}
        data-min={min}
        data-max={max}
        {...meterProps}
        {...getRadixDataAttributes('meter', 'root')}
        ref={forwardedRef}
      />
    </MeterProvider>
  );
});

/* -------------------------------------------------------------------------------------------------
 * MeterTrack
 * -----------------------------------------------------------------------------------------------*/

const TRACK_NAME = 'MeterTrack';

const [MeterTrackProvider, useMeterTrackContext] = createMeterContext<{ isInTrack: boolean }>(
  TRACK_NAME,
  { isInTrack: false },
);

type MeterTrackElement = React.ComponentRef<typeof Primitive.div>;
interface MeterTrackProps extends PrimitiveDivProps {}

const MeterTrack = /* @__PURE__ */ React.forwardRef<MeterTrackElement, MeterTrackProps>(
  function MeterTrack(props: ScopedProps<MeterTrackProps>, forwardedRef) {
    const { __scopeMeter, ...trackProps } = props;
    return (
      <MeterTrackProvider scope={__scopeMeter} isInTrack>
        <Primitive.div
          {...trackProps}
          {...getRadixDataAttributes('meter', 'track')}
          ref={forwardedRef}
        />
      </MeterTrackProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * MeterIndicator
 * -----------------------------------------------------------------------------------------------*/

const INDICATOR_NAME = 'MeterIndicator';

type MeterIndicatorElement = React.ComponentRef<typeof Primitive.div>;
interface MeterIndicatorProps extends PrimitiveDivProps {}

const MeterIndicator = /* @__PURE__ */ React.forwardRef<MeterIndicatorElement, MeterIndicatorProps>(
  function MeterIndicator(props: ScopedProps<MeterIndicatorProps>, forwardedRef) {
    const { __scopeMeter, style, ...indicatorProps } = props;
    const { value, min, max } = useMeterContext(INDICATOR_NAME, __scopeMeter);
    const { isInTrack } = useMeterTrackContext(INDICATOR_NAME, __scopeMeter);

    // Without a track, sizing the indicator is left to the consumer.
    const sizeStyle: React.CSSProperties | undefined =
      isInTrack && value !== null
        ? {
            insetInlineStart: 0,
            height: 'inherit',
            width: `${valueToPercent(value, min, max)}%`,
          }
        : undefined;

    return (
      <Primitive.div
        data-value={value ?? undefined}
        data-min={min}
        data-max={max}
        {...indicatorProps}
        {...getRadixDataAttributes('meter', 'indicator')}
        ref={forwardedRef}
        style={{ ...sizeStyle, ...style }}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * MeterValue
 * -----------------------------------------------------------------------------------------------*/

const VALUE_NAME = 'MeterValue';

interface MeterValueContextValue {
  /**
   * The formatted value, or `null` if the value is invalid.
   */
  formattedValue: string | null;
  /**
   * The current value, or `null` if it is invalid.
   */
  value: number | null;
}

const [MeterValueProvider, useMeterValue] = createContext<MeterValueContextValue>('MeterValue');

type MeterValueElement = React.ComponentRef<typeof Primitive.span>;
type PrimitiveSpanProps = React.ComponentPropsWithoutRef<typeof Primitive.span>;
type MeterValueRender = (args: {
  context: MeterValueContextValue;
  props: React.ComponentProps<'span'>;
}) => React.ReactNode;
type MeterValueChildren =
  | {
      bivarianceHack(context: MeterValueContextValue): React.ReactNode;
    }['bivarianceHack']
  | React.ReactNode
  | null
  | undefined;
type MeterValueProps = Omit<PrimitiveSpanProps, 'children'> &
  (
    | {
        children?: MeterValueChildren;
        render?: never | undefined;
      }
    | {
        children?: never | undefined;
        render: MeterValueRender;
      }
  );

const MeterValue = /* @__PURE__ */ React.forwardRef<MeterValueElement, MeterValueProps>(
  function MeterValue(props: ScopedProps<MeterValueProps>, forwardedRef) {
    const { __scopeMeter, children, render, ...valueProps } = props;
    const context = useMeterContext(VALUE_NAME, __scopeMeter);
    // Formatted here rather than in Root, since this part can hydrate later,
    // e.g. inside Suspense.
    const formattedValue = useFormattedValue(context);

    const valueContext: MeterValueContextValue = React.useMemo(
      () => ({
        formattedValue,
        value: context.value,
      }),
      [formattedValue, context.value],
    );

    const domProps = {
      'aria-hidden': true,
      ...valueProps,
      ...getRadixDataAttributes('meter', 'value'),
      ref: forwardedRef,
    } satisfies React.ComponentProps<'span'>;

    return (
      <MeterValueProvider formattedValue={valueContext.formattedValue} value={valueContext.value}>
        {typeof render === 'function' ? (
          render({ context: valueContext, props: domProps })
        ) : (
          <Primitive.span {...domProps}>
            {(() => {
              if (typeof children === 'function') {
                return children(valueContext);
              }

              if (children !== undefined) {
                return children;
              }

              return formattedValue;
            })()}
          </Primitive.span>
        )}
      </MeterValueProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * MeterLabel
 * -----------------------------------------------------------------------------------------------*/

const LABEL_NAME = 'MeterLabel';

type MeterLabelElement = React.ComponentRef<typeof Primitive.span>;
interface MeterLabelProps extends PrimitiveSpanProps {}

const MeterLabel = /* @__PURE__ */ React.forwardRef<MeterLabelElement, MeterLabelProps>(
  function MeterLabel(props: ScopedProps<MeterLabelProps>, forwardedRef) {
    const { __scopeMeter, id: idProp, asChild, children, ...labelProps } = props;
    const context = useMeterContext(LABEL_NAME, __scopeMeter);
    const generatedId = useId();
    const id = useLabelId({
      id: idProp,
      generatedId,
      asChild,
      children,
      labelId: context.labelId,
      setLabelId: context.setLabelId,
    });

    return (
      <Primitive.span
        id={id}
        role="presentation"
        asChild={asChild}
        {...labelProps}
        {...getRadixDataAttributes('meter', 'label')}
        ref={forwardedRef}
      >
        {children}
      </Primitive.span>
    );
  },
);

/* ---------------------------------------------------------------------------------------------- */

function useFormattedValue({
  value,
  min,
  max,
  format,
  locale,
}: Pick<MeterContextValue, 'value' | 'min' | 'max' | 'format' | 'locale'>) {
  const isHydrated = useIsHydrated();
  if (value === null) {
    return null;
  }
  // The server can't know the visitor's locale, so format with a fixed one
  // until hydration finishes.
  const defaultLocale = format && !isHydrated ? 'en-US' : undefined;
  return formatRangeValue(value, { min, max, format, locale: locale ?? defaultLocale });
}

function getInvalidValueError(propValue: string, min: number, max: number) {
  return `Invalid prop \`value\` of value \`${propValue}\` supplied to \`${METER_NAME}\`. The \`value\` prop must be a number between \`min\` (${min}) and \`max\` (${max}).`;
}

export {
  createMeterScope,
  useMeterValue,
  //
  Meter,
  MeterTrack,
  MeterIndicator,
  MeterValue,
  MeterLabel,
  //
  Meter as Root,
  MeterTrack as Track,
  MeterIndicator as Indicator,
  MeterValue as Value,
  MeterLabel as Label,
};
export type {
  MeterProps,
  MeterTrackProps,
  MeterIndicatorProps,
  MeterValueProps,
  MeterLabelProps,
  MeterValueContextValue,
};
