---
'@radix-ui/react-roving-focus': patch
'radix-ui': patch
---

Fixed consecutive arrow keys pressed before a deferred focus move completes in `RovingFocusGroup` (`Tabs`, `RadioGroup`, `ToggleGroup`, `Toolbar`, `Menu`, `Menubar`) being swallowed.
