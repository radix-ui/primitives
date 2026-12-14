---
'@radix-ui/react-dismissable-layer': patch
'radix-ui': patch
---

Fixed a modal layer that opens over another modal layer (for example, a `Dialog` or `AlertDialog` opened from an open `Dialog`) refusing pointer events until passive effects ran.
