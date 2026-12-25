---
'@radix-ui/react-roving-focus': patch
'@radix-ui/react-radio-group': patch
'@radix-ui/react-tabs': patch
'@radix-ui/react-toggle-group': patch
'@radix-ui/react-toolbar': patch
'@radix-ui/react-menu': patch
'@radix-ui/react-dropdown-menu': patch
'@radix-ui/react-context-menu': patch
'@radix-ui/react-menubar': patch
'@radix-ui/react-one-time-password-field': patch
'radix-ui': patch
---

Fixed arrow key navigation landing on the wrong item inside an open shadow root in components built on `RovingFocusGroup`, including `RadioGroup`, `Tabs`, `ToggleGroup`, `Toolbar`, `DropdownMenu`, `ContextMenu`, `Menubar`, and `OneTimePasswordField`.
