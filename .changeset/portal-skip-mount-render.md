---
'@radix-ui/react-portal': patch
'radix-ui': patch
---

- Fixed `Portal` re-rendering right after it mounts in React 18 and later, except during hydration. 
- Fixed a hydration error when a `Portal` is given a `container` that already exists while hydrating.
