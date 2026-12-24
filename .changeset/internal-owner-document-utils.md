---
'@radix-ui/react-dismissable-layer': patch
'@radix-ui/react-portal': patch
'@radix-ui/react-use-escape-keydown': patch
'@radix-ui/react-use-layout-effect': patch
---

Internal changes to use shared `canUseDOM` and `getOwnerDocument` utilities instead of `globalThis?.document` fallbacks.
