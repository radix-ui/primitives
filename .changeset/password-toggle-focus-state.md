---
'@radix-ui/react-password-toggle-field': patch
'radix-ui': patch
---

Fixed `PasswordToggleField` instances sharing their internal focus state, which could restore another field's text selection after toggling and move focus into the input after a keyboard toggle that followed a cancelled pointer press.
