---
"@radix-ui/react-one-time-password-field": minor
"radix-ui": minor
---

**Breaking:** Passing `autoFocus` to the `OneTimePasswordField.Root` component will now be forwarded directly to its rendered element. To auto-focus the field itself, you should now pass `autoFocus` to the first `OneTimePasswordField.Input` field instead.

```tsx
<OneTimePasswordField.Root>
  <OneTimePasswordField.Input autoFocus />
  <OneTimePasswordField.Input />
  <OneTimePasswordField.Input />
</OneTimePasswordField.Root>
```

Previously `autoFocus` was documented as part of the `Root` API, but it was never actually passed to a rendered input element so it was effectively a no-op.
