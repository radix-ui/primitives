---
'@radix-ui/react-accessible-icon': patch
'radix-ui': patch
---

Fixed `AccessibleIcon` throwing when its child is a lazy reference, such as an icon rendered by an async Server Component.
