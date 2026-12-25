---
'@radix-ui/react-checkbox': patch
'@radix-ui/react-radio-group': patch
'@radix-ui/react-select': patch
'@radix-ui/react-switch': patch
'@radix-ui/utils': patch
'radix-ui': patch
---

Fixed controlled `Checkbox`, `RadioGroup`, `Select`, and `Switch` components submitting their initial value instead of their current value when a form is submitted right after a reset that the parent ignores.
