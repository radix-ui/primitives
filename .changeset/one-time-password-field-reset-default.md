---
'@radix-ui/react-one-time-password-field': patch
'radix-ui': patch
---

Changed `OneTimePasswordField` to reset to its current `defaultValue` on form reset, like a native input, instead of clearing. A controlled field resets to the value it was first rendered with.
