---
'@radix-ui/react-collapsible': patch
'radix-ui': patch
---

Fixed `Collapsible` and `Accordion` content playing its close animation twice when its CSS sets a `display` value such as `flex` or `grid`.
