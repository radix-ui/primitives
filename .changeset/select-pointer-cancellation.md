---
'@radix-ui/react-select': patch
'radix-ui': patch
---

Fixed `Select` closing as soon as an outside press starts instead of when it is released, so the press can be canceled.
