export function concatAriaDescribedby(...values: unknown[]): string | undefined {
  const ids = new Set<string>();
  for (const value of values) {
    if (typeof value !== 'string') {
      continue;
    }
    for (const id of value.trim().split(/\s+/)) {
      if (id) {
        ids.add(id);
      }
    }
  }

  return ids.size > 0 ? Array.from(ids).join(' ') : undefined;
}
