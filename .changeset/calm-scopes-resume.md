---
'@radix-ui/react-focus-scope': patch
"radix-ui": patch
---

Fixed `FocusScope` losing its original stacking order after being hidden and revealed by Suspense, which let underlying dialogs reclaim focus from newer modal layers.
