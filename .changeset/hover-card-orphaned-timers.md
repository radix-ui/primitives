---
"@radix-ui/react-hover-card": patch
---

Fixed `HoverCard` leaving an open or close timer running when the trigger is hovered and focused at the same time (for example after a click). The card could open after the pointer had left, close while hovered again, or update state after unmounting.
