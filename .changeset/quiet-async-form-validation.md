---
'@radix-ui/react-form': patch
'radix-ui': patch
---

Fixed outdated asynchronous custom `Form` matchers overwriting newer validation results, or restoring errors after the control is edited, unmounts, or its form resets.
