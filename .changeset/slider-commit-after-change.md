---
'@radix-ui/react-slider': patch
'radix-ui': patch
---

Fixed `onValueCommit` being called before `onValueChange` for keyboard interactions. Each key press now calls `onValueChange` and then `onValueCommit`, matching pointer interactions.
