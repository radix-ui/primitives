---
"@radix-ui/react-select": patch
"@radix-ui/utils": patch
"radix-ui": patch
---

Fixed broken `aria-labelledby` references in `Select.Group` when its `Select.Label` has a custom `id` or isn't rendered.
