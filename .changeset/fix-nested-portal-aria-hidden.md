---
'@radix-ui/react-portal': patch
'@radix-ui/react-dialog': patch
'@radix-ui/react-popover': patch
'@radix-ui/react-menu': patch
'@radix-ui/react-select': patch
'radix-ui': patch
---

Fixed portalled layers (eg. a `Popover`) nested inside a modal `Dialog`, `Popover`, `Menu` or `Select` being hidden from assistive technology when both open in the same update.
