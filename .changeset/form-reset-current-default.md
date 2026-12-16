---
'@radix-ui/react-radio-group': patch
'@radix-ui/react-select': patch
'@radix-ui/react-slider': patch
'@radix-ui/react-switch': patch
'radix-ui': patch
---

Fixed uncontrolled form components resetting to a stale default on form reset. Their form values now also match their state after a reset.
