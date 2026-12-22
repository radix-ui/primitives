---
'@radix-ui/react-menu': patch
'@radix-ui/react-dropdown-menu': patch
'@radix-ui/react-context-menu': patch
'@radix-ui/react-menubar': patch
'radix-ui': patch
---

Fixed a menu reopened while its content was still mounted, for example during its exit animation, not taking focus and keeping the previous opening's highlighted item and typeahead state. Reopening now behaves like a fresh opening.
