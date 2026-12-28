/* oxlint-disable radix/no-global-dom -- Feature-detects global DOM availability before any node exists. */
export const canUseDOM = !!(
  typeof window !== 'undefined' &&
  window.document &&
  window.document.createElement
);
