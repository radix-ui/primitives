---
'@radix-ui/react-dismissable-layer': patch
'radix-ui': patch
---

Fixed `DismissableLayer` unexpectedly dismissing via `onFocusOutside` when returning to a browser tab or window while focus was already on an outside element.
