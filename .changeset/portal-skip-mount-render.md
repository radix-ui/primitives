---
'@radix-ui/react-portal': patch
'radix-ui': patch
---

Fixed `Portal` re-rendering right after it mounts in React 18 and later, except during hydration.
