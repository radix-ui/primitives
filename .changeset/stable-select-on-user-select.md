---
'@radix-ui/react-select': patch
---

Stabilized the `onUserSelect` callback passed through `Select` context so parent re-renders no longer bust the context memo and re-render every select item.
