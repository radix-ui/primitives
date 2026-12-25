---
"@radix-ui/react-one-time-password-field": patch
"radix-ui": patch
---

Added new data attributes to `OneTimePasswordField` parts

Each part has an identifier that can be used to query a specific element in the DOM.

- `data-radix-one-time-password-field-<root | input | hidden-input>`

> [!NOTE]
> The `data-radix-otp-input` attribute is deprecated and will be removed in the
> next major version. Use `data-radix-one-time-password-field-input` instead.
