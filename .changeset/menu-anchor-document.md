---
'@radix-ui/react-collection': patch
'@radix-ui/react-menu': patch
'radix-ui': patch
---

Fixed a maximum update depth error when mounting components one at a time in a list. This affects the following primitives:
- `Accordion`
- `ContextMenu`
- `DropdownMenu`
- `Menubar`
