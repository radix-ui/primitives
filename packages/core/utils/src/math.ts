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

export function getDecimalCount(value: number) {
  if (!Number.isFinite(value)) return 0;

  const str = value.toString();

  // Numbers with a magnitude below 1e-6 (or very large numbers) are serialized
  // in scientific notation (e.g. `1e-7`), so we can't just count the digits
  // after the decimal point.
  // https://github.com/radix-ui/primitives/issues/3852
  if (str.includes('e')) {
    const [coefficient, exponent] = str.split('e');
    const decimalPart = coefficient!.split('.')[1] || '';
    const exponentNum = Number(exponent);
    return Math.max(0, decimalPart.length - exponentNum);
  }

  const decimalPart = str.split('.')[1];
  return decimalPart ? decimalPart.length : 0;
}

export function roundValue(value: number, decimalCount: number) {
  const rounder = Math.pow(10, decimalCount);
  const scaled = value * rounder;
  return Number.isFinite(scaled) ? Math.round(scaled) / rounder : value;
}

/**
 * Adds two numbers, rounding the result to the precision of its operands so
 * that it doesn't carry floating-point error.
 *
 * @example
 * // returns 0.325 rather than 0.32499999999999996
 * addValues(0.425, -0.1);
 */
export function addValues(a: number, b: number) {
  const decimalCount = Math.max(getDecimalCount(a), getDecimalCount(b));
  return roundToOperandPrecision(a + b, decimalCount, Math.abs(a) + Math.abs(b));
}

/**
 * Multiplies two numbers, rounding the result to the precision of its operands
 * so that it doesn't carry floating-point error.
 *
 * @example
 * // returns 0.3 rather than 0.30000000000000004
 * multiplyValues(3, 0.1);
 */
export function multiplyValues(a: number, b: number) {
  const decimalCount = getDecimalCount(a) + getDecimalCount(b);
  return roundToOperandPrecision(a * b, decimalCount, Math.abs(a * b));
}

/**
 * Rounds the result of an operation to `decimalCount` places when `magnitude`
 * fits in the 15 significant digits that doubles hold reliably. Beyond that,
 * rounding would shift the result instead of removing floating-point error.
 */
export function roundToOperandPrecision(value: number, decimalCount: number, magnitude: number) {
  if (magnitude * Math.pow(10, decimalCount) >= 1e15) {
    return value;
  }
  return roundValue(value, decimalCount);
}
