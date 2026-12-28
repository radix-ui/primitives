---
"@radix-ui/react-dialog": patch
"@radix-ui/react-popover": patch
"@radix-ui/utils": patch
"radix-ui": patch
---

Fixed broken `aria-labelledby` and `aria-describedby` references in `Dialog`, `AlertDialog` and `Popover` when a title or description has a custom `id`, including one set on its child with `asChild`.
