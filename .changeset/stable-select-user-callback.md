---
"@radix-ui/react-select": patch
---

Stabilize the `onUserSelect` callback passed through `Select` context so it no longer gets a new identity on every render of `SelectProvider`.
