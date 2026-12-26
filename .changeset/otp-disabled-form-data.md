---
"@radix-ui/react-one-time-password-field": patch
"radix-ui": patch
---

Omit disabled `OneTimePasswordField` values from `FormData` and associate `HiddenInput` with external forms by forwarding `disabled` and `form` from context.
