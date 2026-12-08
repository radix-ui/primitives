---
'@radix-ui/react-presence': patch
'radix-ui': patch
---

Fixed `Presence` re-rendering right after it mounts while not present, which could make lists that grow from an effect hit React 19's "Maximum update depth exceeded" error.
