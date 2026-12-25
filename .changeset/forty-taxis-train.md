---
"@radix-ui/react-one-time-password-field": minor
"radix-ui": minor
---

**Breaking:** `OneTimePasswordField.Root` now forwards `autoFocus` to its rendered element

To auto-focus the field itself, pass `autoFocus` to the first `OneTimePasswordField.Input` instead.

```tsx
<OneTimePasswordField.Root>
  <OneTimePasswordField.Input autoFocus />
  <OneTimePasswordField.Input />
  <OneTimePasswordField.Input />
</OneTimePasswordField.Root>
```

Previously `autoFocus` was documented as part of the `Root` API, but it was never passed to a rendered input element so it was effectively a no-op.
