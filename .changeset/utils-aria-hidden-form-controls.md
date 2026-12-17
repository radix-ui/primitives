---
'@radix-ui/utils': patch
'radix-ui': patch
---

Fixed `hideOthers`, `inertOthers` and `suppressOthers` throwing, or leaving content exposed to assistive technology, when the page has a form with a control named after a DOM property (eg. `<input name="children">`). This affected modal `Dialog`, `AlertDialog`, `Popover`, `Select` and menus. The same applies to a form passed as the parent node, or to `notifyExcludedElementMounted` and `notifyExcludedElementUnmounting`.

Also fixed them throwing when a target is a link inside a shadow root.
