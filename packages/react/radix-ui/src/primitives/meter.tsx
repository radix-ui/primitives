/**
 * Adapted from BaseUI
 * MIT License, Copyright (c) 2019 Material-UI SAS.
 * https://github.com/mui/base-ui/tree/master/packages/react/src/meter
 */

import * as React from 'react';
import { createContext, createContextScope } from '@radix-ui/react-context';
import { useId } from '@radix-ui/react-id';
import { Primitive } from '@radix-ui/react-primitive';
import { useIsHydrated } from '@radix-ui/react-use-is-hydrated';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';
import { VISUALLY_HIDDEN_STYLES } from '@radix-ui/react-visually-hidden';
import { clamp } from '@radix-ui/utils/math';
import type { Scope } from '@radix-ui/react-context';
import { getRadixDataAttributes } from '@radix-ui/utils/dom';

/* -------------------------------------------------------------------------------------------------
 * Meter
 * -----------------------------------------------------------------------------------------------*/

const METER_NAME = 'Meter';
const DEFAULT_MIN = 0;
const DEFAULT_MAX = 100;

type ScopedProps<P> = P & { __scopeMeter?: Scope | undefined };
const [createMeterContext, createMeterScope] = createContextScope(METER_NAME);

interface MeterContextValue {
  value: number;
  clampedValue: number;
  percentageValue: number;
  format: Intl.NumberFormatOptions | undefined;
  locale: Intl.LocalesArgument | undefined;
  setLabelId: React.Dispatch<React.SetStateAction<string | undefined>>;
}

const [MeterProvider, useMeterContext] = createMeterContext<MeterContextValue>(METER_NAME);

type MeterElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface MeterProps extends PrimitiveDivProps {
  /**
   * The current value.
   */
  value: number;
  /**
   * The minimum value.
   * @default 0
   */
  min?: number | undefined;
  /**
   * The maximum value.
   * @default 100
   */
  max?: number | undefined;
  /**
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined;
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value. Defaults
   * to the user's runtime locale. When server rendering, `en-US` is used until
   * hydration.
   */
  locale?: Intl.LocalesArgument | undefined;
  /**
   * A function that returns a string value that provides a human-readable text
   * alternative for `aria-valuenow`, the current value of the meter.
   */
  getAriaValueText?:
    | {
        bivarianceHack(formattedValue: string, value: number): string;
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
    min = DEFAULT_MIN,
    max = DEFAULT_MAX,
    format,
    locale,
    getAriaValueText,
    asChild,
    children,
    ...meterProps
  } = props;

  const [labelId, setLabelId] = React.useState<string | undefined>(undefined);
  const formatLocale = useFormatLocale(locale);

  // `clamp` handles infinity, but NaN needs an explicit fallback before
  // normalizing range outputs.
  const rawPercentage = valueToPercent(valueProp, min, max);
  const percentageValue = clamp(Number.isNaN(rawPercentage) ? 0 : rawPercentage, [0, 100]);
  const clampedValue = clamp(Number.isNaN(valueProp) ? min : valueProp, [min, max]);

  // Format the clamped value so visible and accessible text stay in sync with
  // `aria-valuenow` and the indicator fill. The raw value remains available as
  // the second `getAriaValueText` argument.
  const formattedValue = formatRangeValue(clampedValue, percentageValue, formatLocale, format);
  const ariaValueText = getAriaValueText
    ? getAriaValueText(formattedValue, valueProp)
    : formattedValue;

  return (
    <MeterProvider
      scope={__scopeMeter}
      value={valueProp}
      clampedValue={clampedValue}
      percentageValue={percentageValue}
      format={format}
      locale={locale}
      setLabelId={setLabelId}
    >
      <Primitive.div
        aria-labelledby={labelId}
        aria-valuemax={max}
        aria-valuemin={min}
        aria-valuenow={clampedValue}
        aria-valuetext={ariaValueText}
        role="meter"
        data-value={clampedValue}
        data-min={min}
        data-max={max}
        asChild={asChild}
        {...meterProps}
        {...getRadixDataAttributes('meter', 'root')}
        ref={forwardedRef}
      >
        {getMeterChildren(children, asChild)}
      </Primitive.div>
    </MeterProvider>
  );
});

/* -------------------------------------------------------------------------------------------------
 * MeterTrack
 * -----------------------------------------------------------------------------------------------*/

type MeterTrackElement = React.ComponentRef<typeof Primitive.div>;
interface MeterTrackProps extends PrimitiveDivProps {}

const MeterTrack = /* @__PURE__ */ React.forwardRef<MeterTrackElement, MeterTrackProps>(
  function MeterTrack(props: ScopedProps<MeterTrackProps>, forwardedRef) {
    const { __scopeMeter, ...trackProps } = props;
    return (
      <Primitive.div
        {...trackProps}
        {...getRadixDataAttributes('meter', 'track')}
        ref={forwardedRef}
      />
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
    const context = useMeterContext(INDICATOR_NAME, __scopeMeter);

    return (
      <Primitive.div
        data-value={context.clampedValue}
        {...indicatorProps}
        {...getRadixDataAttributes('meter', 'indicator')}
        ref={forwardedRef}
        style={{
          insetInlineStart: 0,
          height: 'inherit',
          width: `${context.percentageValue}%`,
          ...style,
        }}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * MeterValue
 * -----------------------------------------------------------------------------------------------*/

const VALUE_NAME = 'MeterValue';

interface MeterValueContextValue {
  formattedValue: string;
  value: number;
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
    // Resolved here rather than in Root, since this part can hydrate later,
    // e.g. inside Suspense.
    const formatLocale = useFormatLocale(context.locale);
    const formattedValue = formatRangeValue(
      context.clampedValue,
      context.percentageValue,
      formatLocale,
      context.format,
    );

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
    const generatedId = useId(idProp);
    const id = resolveLabelId(idProp, generatedId, asChild, children);
    const { setLabelId } = context;

    useLayoutEffect(() => {
      // An id-less label releases only its own id, in the cleanup of its previous id.
      if (id === undefined) {
        return undefined;
      }

      setLabelId(id);
      return () => {
        setLabelId((currentId) => (currentId === id ? undefined : currentId));
      };
    }, [id, setLabelId]);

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

function getMeterChildren(children: React.ReactNode, asChild: boolean | undefined) {
  // Force NVDA to read the label https://github.com/mui/base-ui/issues/4184
  const visuallyHiddenNvdaText = (
    <span aria-hidden style={VISUALLY_HIDDEN_STYLES}>
      x
    </span>
  );

  if (asChild) {
    if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
      return React.cloneElement(
        children,
        undefined,
        children.props.children,
        visuallyHiddenNvdaText,
      );
    }
    return children;
  }

  return (
    <>
      {children}
      {visuallyHiddenNvdaText}
    </>
  );
}

function resolveLabelId(
  idProp: string | undefined,
  generatedId: string,
  asChild: boolean | undefined,
  children: React.ReactNode,
) {
  if (asChild && React.isValidElement(children)) {
    const childProps = children.props as { id?: unknown };
    if (Object.prototype.hasOwnProperty.call(childProps, 'id')) {
      return toValidId(childProps.id);
    }
  }

  return toValidId(idProp) || generatedId || undefined;
}

function toValidId(value: unknown) {
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'string' && value !== '') {
    return value;
  }
  return undefined;
}

function useFormatLocale(locale: Intl.LocalesArgument | undefined) {
  const isHydrated = useIsHydrated();
  // The server can't know the visitor's locale, so format with a fixed one
  // until hydration finishes.
  return locale ?? (isHydrated ? undefined : 'en-US');
}

function formatRangeValue(
  value: number,
  percentageValue: number,
  locale: Intl.LocalesArgument | undefined,
  format: Intl.NumberFormatOptions | undefined,
) {
  return format
    ? formatNumber(value, locale, format)
    : formatNumber(percentageValue / 100, locale, { style: 'percent' });
}

function formatNumber(
  value: number,
  locale: Intl.LocalesArgument | undefined,
  options?: Intl.NumberFormatOptions,
) {
  return new Intl.NumberFormat(locale, options).format(value);
}

function valueToPercent(value: number, min: number, max: number) {
  return ((value - min) * 100) / (max - min);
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
