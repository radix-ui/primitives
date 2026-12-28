/**
 * Returns whether 2 rects are equal in values
 */
export function rectEquals(rect1: DOMRect, rect2: DOMRect): boolean {
  return (
    rect1.width === rect2.width &&
    rect1.height === rect2.height &&
    rect1.top === rect2.top &&
    rect1.right === rect2.right &&
    rect1.bottom === rect2.bottom &&
    rect1.left === rect2.left
  );
}

export function clamp(value: number, [min, max]: [number, number]): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Returns the position of a value within a range as a percentage from 0 to 100.
 * Falls back to 0 when the position can't be determined, e.g. when the value is
 * `NaN` or when the value, min and max are all equal.
 */
export function valueToPercent(value: number, min: number, max: number): number {
  const percentage = ((value - min) * 100) / (max - min);
  // `clamp` handles infinity, but NaN needs an explicit fallback.
  return clamp(Number.isNaN(percentage) ? 0 : percentage, [0, 100]);
}

/**
 * Returns a function that maps a value from the input range to the output
 * range. Values outside of the input range are extrapolated rather than
 * clamped.
 *
 * https://github.com/tmcw-up-for-adoption/simple-linear-scale/blob/master/index.js
 */
export function linearScale(
  input: readonly [number, number],
  output: readonly [number, number],
): (value: number) => number {
  return (value) => {
    if (input[0] === input[1] || output[0] === output[1]) {
      return output[0];
    }
    const ratio = (output[1] - output[0]) / (input[1] - input[0]);
    return output[0] + ratio * (value - input[0]);
  };
}
