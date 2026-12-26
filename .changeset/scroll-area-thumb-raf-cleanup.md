---
'@radix-ui/react-scroll-area': patch
'radix-ui': patch
---

Fixed `ScrollAreaThumb` leaking its `requestAnimationFrame` scroll loop when unmounted while scrolling.
