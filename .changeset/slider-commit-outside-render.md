---
'@radix-ui/react-slider': patch
'radix-ui': patch
---

Fixed `onValueCommit` being called during render for keyboard interactions in uncontrolled sliders, which results in React warning and potentially calling it twice in Strict Mode.
