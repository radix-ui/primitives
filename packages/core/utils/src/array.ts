export function arrayRemove<T>(array: T[], item: T): T[] {
  const copy = [...array];
  const index = copy.indexOf(item);
  if (index !== -1) {
    copy.splice(index, 1);
  }
  return copy;
}

export function arrayInsert<T>(array: T[], item: T, index: number): T[] {
  return [...array.slice(0, index), item, ...array.slice(index)];
}

/**
 * Wraps an array around itself at a given start index
 * Example: `wrapArray(['a', 'b', 'c', 'd'], 2) === ['c', 'd', 'a', 'b']`
 */
export function wrapArray<T>(array: T[], index: number): T[] {
  if (!Number.isInteger(index) || index < 0) {
    return [...array];
  }
  return array.map((_, r) => array[(index + r) % array.length]!);
}
