---
"@radix-ui/react-presence": patch
"radix-ui": patch
---

Improved the performance of components that use `Presence` with a render function by avoiding extra synchronous renders when a DOM node is attached.
