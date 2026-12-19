---
'@radix-ui/react-menu': patch
'@radix-ui/react-dropdown-menu': patch
'@radix-ui/react-context-menu': patch
'radix-ui': patch
---

Fixed a modal `DropdownMenu` or `ContextMenu` taking focus back after its exit animation when the user had moved focus elsewhere while it animated out.
