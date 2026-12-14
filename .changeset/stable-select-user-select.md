---
'@radix-ui/react-select': patch
---

Keep the Select context stable across parent re-renders so memoized items of a closed Select do not re-render.
