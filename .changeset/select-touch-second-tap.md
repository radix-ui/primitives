---
"@radix-ui/react-dismissable-layer": patch
"@radix-ui/react-select": patch
"radix-ui": patch
---

Fixed outside touch and pen taps dismissing layers before the tap completes, which could reopen a `Select` when tapping its trigger.
