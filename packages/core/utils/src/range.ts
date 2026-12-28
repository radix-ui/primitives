const DEFAULT_MIN = 0;
const DEFAULT_MAX = 100;

/**
 * Returns the range to use for a component's `min` and `max` props. Logs an
 * error and falls back to the default range if they don't form a valid one.
 */
export function resolveRange(
  minProp: number | undefined,
  maxProp: number | undefined,
  componentName: string,
): { min: number; max: number } {
  let min = DEFAULT_MIN;
  if (minProp != null) {
    if (Number.isFinite(minProp)) {
      min = minProp;
    } else {
      console.error(
        `Invalid prop \`min\` of value \`${minProp}\` supplied to \`${componentName}\`. Only finite numbers are valid min values. Defaulting to \`${DEFAULT_MIN}\`.`,
      );
    }
  }

  if (typeof maxProp === 'number' && maxProp > min) {
    return { min, max: maxProp };
  }

  if (maxProp || maxProp === 0) {
    const minFallback = min === DEFAULT_MIN ? '' : ` and \`min\` to \`${DEFAULT_MIN}\``;
    console.error(
      `Invalid prop \`max\` of value \`${maxProp}\` supplied to \`${componentName}\`. Only numbers greater than ${min} are valid max values. Defaulting to \`${DEFAULT_MAX}\`${minFallback}.`,
    );
    return { min: DEFAULT_MIN, max: DEFAULT_MAX };
  }

  if (min >= DEFAULT_MAX) {
    console.error(
      `Invalid prop \`min\` of value \`${min}\` supplied to \`${componentName}\`. The \`min\` prop must be less than \`max\`, which is ${DEFAULT_MAX} if no \`max\` prop is set. Defaulting to \`${DEFAULT_MIN}\`.`,
    );
    return { min: DEFAULT_MIN, max: DEFAULT_MAX };
  }

  return { min, max: DEFAULT_MAX };
}

export function isValueInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && value >= min && value <= max;
}

/**
 * Formats a value with `format` if there is one, and as a percentage of its
 * range otherwise. `Intl` is only used when `format` or `locale` is set.
 */
export function formatRangeValue(
  value: number,
  {
    min,
    max,
    format,
    locale,
  }: {
    min: number;
    max: number;
    format: Intl.NumberFormatOptions | undefined;
    locale: Intl.LocalesArgument | undefined;
  },
): string {
  if (format) {
    return new Intl.NumberFormat(locale, format).format(value);
  }
  const ratio = (value - min) / (max - min);
  if (locale !== undefined) {
    return new Intl.NumberFormat(locale, { style: 'percent' }).format(ratio);
  }
  return `${Math.round(ratio * 100)}%`;
}
