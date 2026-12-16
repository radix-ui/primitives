---
'@radix-ui/react-slider': patch
'radix-ui': patch
---

Fixed `onValueCommit` being called during render for keyboard interactions in uncontrolled sliders, which caused a React warning and could call it twice in Strict Mode.
