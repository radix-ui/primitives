---
'@radix-ui/react-scroll-area': patch
'radix-ui': patch
---

Fixed `ScrollArea.Thumb` leaking its `requestAnimationFrame` scroll loop when unmounted while scrolling.
