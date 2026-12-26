---
'@radix-ui/react-roving-focus': patch
'radix-ui': patch
---

Fixed Shift+Tab from an item of a `RovingFocusGroup` (`RadioGroup`, `ToggleGroup`, `Tabs`) not wrapping to the last tabbable element when the group is the first tabbable inside a `FocusScope` (`Dialog`, `AlertDialog`, `Popover`).
