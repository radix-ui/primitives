---
'@radix-ui/react-avatar': patch
'radix-ui': patch
---

Fixed `Avatar.Image` calling `onLoadingStatusChange` with `idle` when a loaded image is hidden and shown again by `<Activity>`.
