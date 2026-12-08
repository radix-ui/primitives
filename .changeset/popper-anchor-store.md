---
'@radix-ui/react-popper': patch
'radix-ui': patch
---

Fixed closed Popper-based components, such as `DropdownMenu`, `ContextMenu` and `Popover`, re-rendering right after they mount, which could make lists that grow from an effect hit React 19's "Maximum update depth exceeded" error.
