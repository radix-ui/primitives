---
'@radix-ui/react-collapsible': patch
'radix-ui': patch
---

Define `--radix-collapsible-content-height` and `--radix-collapsible-content-width` when the measured content size is `0`, so nested collapsibles no longer inherit an ancestor's values.
