---
'@radix-ui/react-dismissable-layer': patch
'@radix-ui/react-focus-scope': patch
'@radix-ui/react-portal': patch
'@radix-ui/react-dialog': patch
'@radix-ui/react-popover': patch
'@radix-ui/react-menu': patch
'@radix-ui/react-select': patch
'radix-ui': patch
---

Fixed [portal regression](#4382) with nested layers inside a modal `Dialog`, `Popover`, `Menu` or `Select` when both open in the same update.
